import { Logger } from 'tslog';
import { getAuth } from 'firebase-admin/auth';

import { redis } from '@app/utils/redis';
import { redisKeys } from '@app/constants/redisKeys';
import { getAppUrl, getEmailFromAddress } from '@app/constants/app';
import { initializeFirebaseAdmin } from '@app/utils/initializeFirebaseAdmin';
import { isFeatureEnabled, logFeatureDisabledOnce } from '@app/utils/features';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { WorkspaceSharedService } from '@app/domains/Workspace/Workspace.service/WorkspaceSharedService';
import { WorkspaceMemberService } from '@app/domains/Workspace/Workspace.service/WorkspaceMemberService';
import { PostmarkEmailService } from '@app/domains/Email/Email.service/PostmarkEmailService';
import { generateCreditsExhaustedEmailHTML } from '../Credits.utils/generateCreditsExhaustedEmailHTML';

initializeFirebaseAdmin();

const log = new Logger({ name: 'CreditNotificationService' });

// Throttle window in seconds (30 days) - prevents spam across billing periods
const THROTTLE_WINDOW_SECONDS = 30 * 24 * 60 * 60;

/**
 * Service for sending credit-related email notifications
 * Implements throttling to prevent spam (once per billing period for exhausted notifications)
 */
export class CreditNotificationService {
  /**
   * Send credits exhausted email to workspace admins
   * Throttled to once per 30 days per workspace (resets on subscription change)
   *
   * @returns true if email was sent, false if throttled or failed
   */
  public static async sendCreditsExhaustedEmail(
    workspaceId: WorkspaceId
  ): Promise<{ sent: boolean; reason?: string }> {
    if (!isFeatureEnabled('email')) {
      logFeatureDisabledOnce('email');
      return { sent: false, reason: 'email_not_configured' };
    }

    const cacheKey = redisKeys.creditNotifications.exhaustedEmailLastSent(workspaceId);

    // Check if we've already sent this billing period
    const lastSent = await redis.get<string>(cacheKey);
    if (lastSent) {
      log.debug('Credits exhausted email already sent this billing period, skipping', {
        workspaceId,
        lastSent,
      });
      return { sent: false, reason: 'already_sent_this_billing_period' };
    }

    try {
      // Get workspace details
      const workspace = await WorkspaceSharedService.getWorkspaceById(workspaceId);
      if (!workspace) {
        log.error('Workspace not found', { workspaceId });
        return { sent: false, reason: 'workspace_not_found' };
      }

      // Get workspace members (admins only for this notification)
      const members = await WorkspaceMemberService.getWorkspaceMembers(workspaceId);
      const adminMembers = members.filter((m) => m.role === 'admin');

      if (adminMembers.length === 0) {
        log.warn('No admin members found for workspace', { workspaceId });
        return { sent: false, reason: 'no_admin_members' };
      }

      // Get Firebase Auth to get user emails
      const auth = getAuth();
      const from = getEmailFromAddress();

      // Prepare emails for all admins
      const emailPayloads = await Promise.all(
        adminMembers.map(async (admin) => {
          try {
            const user = await auth.getUser(admin.userId);
            if (!user.email) return null;

            const html = generateCreditsExhaustedEmailHTML({
              userName: admin.name || user.displayName || 'there',
              workspaceName: workspace.name,
              links: {
                settings: `${getAppUrl()}/overview?aw=${workspace.slug}`,
                purchaseCredits: `${getAppUrl()}/overview?aw=${workspace.slug}`,
              },
            });

            return {
              to: user.email,
              from,
              subject: `Your AI credits are exhausted - ${workspace.name}`,
              htmlBody: html,
              type: 'email_digest' as const,
            };
          } catch (error) {
            log.error('Failed to get user for email', { userId: admin.userId, error });
            return null;
          }
        })
      );

      // Filter out nulls
      const validPayloads = emailPayloads.filter((p) => p !== null);

      if (validPayloads.length === 0) {
        log.warn('No valid email payloads to send', { workspaceId });
        return { sent: false, reason: 'no_valid_recipients' };
      }

      // Send emails
      const result = await PostmarkEmailService.sendBatch(validPayloads);

      if (result.successful > 0) {
        // Mark as sent with TTL of throttle window
        await redis.set(cacheKey, new Date().toISOString(), { ex: THROTTLE_WINDOW_SECONDS });

        log.info('Credits exhausted email sent successfully', {
          workspaceId,
          recipientCount: result.successful,
          failedCount: result.failed,
        });

        return { sent: true };
      }

      log.error('Failed to send any credits exhausted emails', {
        workspaceId,
        result,
      });

      return { sent: false, reason: 'all_sends_failed' };
    } catch (error) {
      log.error('Error sending credits exhausted email', {
        workspaceId,
        error: error instanceof Error ? error.message : 'Unknown error',
      });

      return { sent: false, reason: 'error' };
    }
  }

  /**
   * Reset the throttle for credits exhausted email
   * Called when subscription changes to allow notification for new credits
   */
  public static async resetExhaustedEmailThrottle(workspaceId: WorkspaceId): Promise<void> {
    const cacheKey = redisKeys.creditNotifications.exhaustedEmailLastSent(workspaceId);
    await redis.del(cacheKey);
    log.info('Reset credits exhausted email throttle', { workspaceId });
  }
}
