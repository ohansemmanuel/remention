import { Logger } from 'tslog';
import {
  addDays,
  addWeeks,
  startOfDay,
  startOfWeek,
  fromUnixTime,
  differenceInHours,
} from 'date-fns';
import { createWorkflow } from '@upstash/workflow/nextjs';
import { WorkflowContext, Client } from '@upstash/workflow';

import { getAppUrl, getEmailFromAddress } from '@app/constants/app';
import { initializeFirebaseAdmin } from '@app/utils/initializeFirebaseAdmin';
import { redis } from '@app/utils/redis';
import { redisKeys } from '@app/constants/redisKeys';
import { isFeatureEnabled, logFeatureDisabledOnce } from '@app/utils/features';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { WorkspaceService } from '@app/domains/Workspace/Workspace.service';
import { WorkspaceMemberService } from '@app/domains/Workspace/Workspace.service/WorkspaceMemberService';
import {
  PostmarkEmailService,
  SendEmailDigestPostmarkPayload,
} from '@app/domains/Email/Email.service/PostmarkEmailService';
import { EmailPreferencesService } from '@app/domains/Email/Email.service/EmailPreferencesService';
import { EmailDigestData } from '@app/domains/Email/Email.types/EmailDigestPayload';
import { generateDigestEmailHTML } from '@app/domains/Email/Email.utils/generateDigestEmailHTML';
import { generateEmailDigestSubject } from '@app/domains/Email/Email.utils/generateEmailDigestSubject';
import { EmailDigestStatsService } from '@app/domains/EmailDigest/EmailDigest.service/EmailDigestStatsService';

import { emailDigestPayloadSchema, EmailDigestPayload } from './types';

export const maxDuration = 300; // 5 minutes

initializeFirebaseAdmin();

const logger = new Logger({ name: 'email-digest-workflow' });

const upstashWorkflowClient = new Client({ token: process.env.QSTASH_TOKEN });

const BASE_API_ENDPOINT = getAppUrl();

const API_ENDPOINT = BASE_API_ENDPOINT;

const DEFAULT_BATCH_SIZE = 50; // Fetch 50 workspaces at a time (processing is per-workspace)

/**
 * Process a single workspace - sends emails to all eligible members
 * Each workspace is its own step for fault tolerance and atomic retries
 */
async function processSingleWorkspace(
  context: WorkflowContext,
  workspace: { id: WorkspaceId; name: string },
  frequency: 'daily' | 'weekly',
  isTestRun: boolean
): Promise<{ sent: number; skipped: number; failed: number }> {
  return context.run(`Process workspace ${workspace.id}`, async () => {
    try {
      // Check if digest was already sent for this workspace recently (duplicate prevention)
      const lastSent = await redis.get(redisKeys.emailDigest.lastSent(workspace.id, frequency));

      if (lastSent && !isTestRun) {
        const lastSentTimestamp = Number(lastSent);
        const hoursSinceLastSent = differenceInHours(Date.now(), lastSentTimestamp);

        if (hoursSinceLastSent < 20) {
          logger.debug('Skipping workspace - digest sent recently', {
            workspaceId: workspace.id,
            hoursSince: hoursSinceLastSent,
          });
          return { sent: 0, skipped: 1, failed: 0 };
        }
      }

      // Get workspace stats - if no activity, skip all members
      const mentionStats = await EmailDigestStatsService.aggregateStats(workspace.id, frequency);

      const shouldSend = EmailDigestStatsService.shouldSendEmailDigest(mentionStats);

      if (!shouldSend) {
        logger.debug('Skipping workspace - no activity', {
          workspaceId: workspace.id,
          stats: mentionStats,
        });
        return { sent: 0, skipped: 1, failed: 0 };
      }

      // Get all members of this workspace
      const members = await WorkspaceMemberService.getWorkspaceMembers(workspace.id);

      if (members.length === 0) {
        logger.debug('No members in workspace', { workspaceId: workspace.id });
        return { sent: 0, skipped: 1, failed: 0 };
      }

      // Process each member
      let workspaceSent = 0;
      let workspaceSkipped = 0;
      let workspaceFailed = 0;

      const memberResults = await Promise.allSettled(
        members.map(async (member) => {
          // Validate email
          if (!member.email || !member.email.includes('@')) {
            logger.debug('Skipping member - invalid email', {
              userId: member.userId,
              workspaceId: workspace.id,
            });
            return 'skipped';
          }

          // Check user's email preferences
          const prefsResult = await EmailPreferencesService.getPreferences(member.userId);

          if (prefsResult.type === 'error') {
            logger.warn('Failed to get preferences for user', { userId: member.userId });
            return 'failed';
          }

          const userPrefs = prefsResult.data;

          // Check if user wants emails at this frequency
          if (userPrefs.frequency === 'never') {
            logger.debug('User opted out of email digest', { userId: member.userId });
            return 'skipped';
          }

          if (userPrefs.frequency !== frequency) {
            logger.debug('User frequency mismatch', {
              userId: member.userId,
              userFrequency: userPrefs.frequency,
              requestedFrequency: frequency,
            });
            return 'skipped';
          }

          // Prepare and send email
          const emailData: EmailDigestData = {
            userName: member.name || 'there',
            workspaceName: workspace.name,
            period: frequency,
            mentionStats,
            links: {
              overview: `${API_ENDPOINT}/overview`,
            },
          };

          const htmlBody = generateDigestEmailHTML({
            userName: emailData.userName,
            period: emailData.period,
            emailDigestStats: emailData.mentionStats,
            links: emailData.links,
          });

          const subject = generateEmailDigestSubject({
            mentionStats,
            frequency,
            workspaceName: workspace.name,
          });

          const emailPayload: SendEmailDigestPostmarkPayload = {
            to: member.email,
            from: getEmailFromAddress(),
            subject,
            htmlBody,
            type: 'email_digest',
          };

          const result = await PostmarkEmailService.send(emailPayload);

          if (result.success) {
            if (!isTestRun) {
              await EmailPreferencesService.updateLastSent(member.userId);
            }

            logger.info(isTestRun ? 'Test email sent successfully' : 'Email sent successfully', {
              workspaceId: workspace.id,
              to: member.email,
              isTestRun,
            });

            return 'sent';
          }

          const errorMessage =
            !result.success && 'error' in result ? result.error : 'Unknown error';
          logger.error('Failed to send email', {
            workspaceId: workspace.id,
            userId: member.userId,
            error: errorMessage,
          });

          return 'failed';
        })
      );

      // Count results
      memberResults.forEach((result) => {
        if (result.status === 'fulfilled') {
          if (result.value === 'sent') workspaceSent += 1;
          else if (result.value === 'skipped') workspaceSkipped += 1;
          else workspaceFailed += 1;
        } else {
          workspaceFailed += 1;
        }
      });

      // Update workspace last sent timestamp if any emails were sent
      if (workspaceSent > 0 && !isTestRun) {
        await redis.set(redisKeys.emailDigest.lastSent(workspace.id, frequency), Date.now(), {
          ex: 86400 * 7,
        });
      }

      logger.info('Workspace processing complete', {
        workspaceId: workspace.id,
        sent: workspaceSent,
        skipped: workspaceSkipped,
        failed: workspaceFailed,
      });

      return { sent: workspaceSent, skipped: workspaceSkipped, failed: workspaceFailed };
    } catch (error) {
      logger.error('Failed to process workspace', {
        workspaceId: workspace.id,
        error,
      });
      return { sent: 0, skipped: 0, failed: 1 };
    }
  });
}

/**
 * Helper function to schedule next workflow run
 */
async function scheduleNextRun(context: WorkflowContext, payload: EmailDigestPayload) {
  const shouldContinue = await context.run('Validate continuation', async () => {
    if (payload.isTestRun) {
      logger.info('Skipping next run scheduling - test run');
      return false;
    }

    if (process.env.NODE_ENV !== 'production') {
      logger.info('Skipping next run scheduling in development or preview environment');
      return false;
    }

    return true;
  });

  if (!shouldContinue) {
    return;
  }

  const nextRunInfo = await context.run('Calculate next run time', async () => {
    const now = new Date();
    let nextRun: Date;

    if (payload.frequency === 'daily') {
      nextRun = addDays(startOfDay(now), 1);
      nextRun.setHours(9, 0, 0, 0);
    } else {
      nextRun = addWeeks(startOfWeek(now, { weekStartsOn: 1 }), 1);
      nextRun.setHours(9, 0, 0, 0);
    }

    const nextRunUnix = Math.floor(nextRun.getTime() / 1000);
    const nextRunIso = nextRun.toISOString();

    /**
     * Every trigger of this workflow ends by scheduling the next run, so each extra
     * manual trigger would start another chain (and duplicate emails). Only the first
     * run to claim a slot schedules it; any other chain ends here.
     * Re-running this step (a retry) finds its own run ID and keeps the claim.
     */
    const slotKey = redisKeys.emailDigest.scheduledRun(payload.frequency, nextRunUnix);
    const slotTtlSeconds = Math.max(nextRunUnix - Math.floor(now.getTime() / 1000), 0) + 86400;

    await redis.set(slotKey, context.workflowRunId, { nx: true, ex: slotTtlSeconds });

    const slotOwner = await redis.get<string>(slotKey);
    const isSlotClaimed = slotOwner === context.workflowRunId;

    logger.info(
      isSlotClaimed
        ? 'Scheduling next email digest run'
        : 'Next email digest run is already scheduled by another chain: ending this one',
      {
        frequency: payload.frequency,
        nextRun: nextRunIso,
        nextRunUnix,
      }
    );

    return { nextRunUnix, nextRunIso, isSlotClaimed };
  });

  if (!nextRunInfo.isSlotClaimed) {
    return;
  }

  await context.sleepUntil('wait-for-next-run', fromUnixTime(nextRunInfo.nextRunUnix));

  await context.run('Trigger next workflow run', async () => {
    const workflowUrl = `${BASE_API_ENDPOINT}/api/app-workflows/email-digest`;

    await upstashWorkflowClient.trigger({
      url: workflowUrl,
      body: {
        type: 'scheduled_run',
        isTestRun: payload.isTestRun,
        frequency: payload.frequency,
      } as EmailDigestPayload,
      retries: 3,
    });

    logger.info('Next email digest run triggered', {
      frequency: payload.frequency || 'weekly',
      nextRun: nextRunInfo.nextRunIso,
    });
  });
}

const emailDigestWorkflowHandler = async (context: WorkflowContext) => {
  /**
   * Step 1: Validate payload
   */
  const validatedPayload = await context.run('Validate payload', async () => {
    logger.info('Starting email digest workflow', {
      payload: context.requestPayload,
      workflowRunId: context.workflowRunId,
    });

    const validationResult = emailDigestPayloadSchema.safeParse(context.requestPayload);

    if (!validationResult.success) {
      logger.error('Invalid email digest workflow payload', {
        errors: validationResult.error.issues,
      });

      return { errors: validationResult.error.issues, data: null };
    }

    return { data: validationResult.data, errors: null };
  });

  if (validatedPayload.errors) {
    logger.error('Payload validation failed, cancelling workflow');
    await context.cancel();
    return;
  }

  const payload = validatedPayload.data!;
  const isTestRun = payload.isTestRun || false;
  const batchSize = payload.batchSize || DEFAULT_BATCH_SIZE;
  const frequency = payload.frequency || 'weekly';
  const targetWorkspaceId = payload.workspaceId as WorkspaceId | undefined;

  /**
   * Email is optional. Without it, skip this run's sends but keep the
   * schedule, so digests start going out once email is configured.
   */
  if (!isFeatureEnabled('email')) {
    logFeatureDisabledOnce('email');
    await scheduleNextRun(context, payload);
    return;
  }

  /**
   * Step 2: Process workspaces
   * - Each workspace is processed in its own step for fault tolerance
   * - If a workspace fails, only that workspace retries (no duplicate emails)
   */
  let totalWorkspaces = 0;
  let totalSent = 0;
  let totalSkipped = 0;
  let totalFailed = 0;

  // Handle single workspace test case
  if (targetWorkspaceId) {
    const testWorkspace = await context.run('Get test workspace', async () => {
      const workspace = await WorkspaceService.getWorkspaceById(targetWorkspaceId);
      if (!workspace) {
        logger.warn('Target workspace not found', { workspaceId: targetWorkspaceId });
        return null;
      }
      return { id: workspace.id, name: workspace.name };
    });

    if (!testWorkspace) {
      logger.info('Target workspace not found, completing workflow');
      await scheduleNextRun(context, payload);
      return;
    }

    // Process the single test workspace (its own step)
    const result = await processSingleWorkspace(context, testWorkspace, frequency, isTestRun);

    totalWorkspaces = 1;
    totalSent = result.sent;
    totalSkipped = result.skipped;
    totalFailed = result.failed;
  } else {
    // Cursor-based pagination through all active workspaces
    let cursor: WorkspaceId | null = null;
    let hasMore = true;
    let fetchBatchIndex = 0;

    logger.info('Starting cursor-based workspace processing', { batchSize });

    while (hasMore) {
      // Capture current values to avoid closure issues
      const currentCursor = cursor;
      const currentBatchIndex = fetchBatchIndex;

      // Step: Fetch next batch of workspaces
      // eslint-disable-next-line no-await-in-loop
      const fetchResult = await context.run(
        `Fetch workspace batch ${currentBatchIndex + 1}`,
        async () => {
          logger.info('Fetching workspace batch', {
            cursor: currentCursor,
            batchIndex: currentBatchIndex + 1,
          });

          const result = await WorkspaceService.getActiveWorkspacesBatch(currentCursor, batchSize);

          logger.info('Fetched workspace batch', {
            count: result.workspaces.length,
            hasMore: result.hasMore,
            nextCursor: result.nextCursor,
          });

          return result;
        }
      );

      // Update pagination state
      cursor = fetchResult.nextCursor;
      hasMore = fetchResult.hasMore && fetchResult.workspaces.length > 0;

      if (fetchResult.workspaces.length === 0) {
        logger.info('No more workspaces to process');
        break;
      }

      // Process each workspace in its own step (fault-tolerant)
      // eslint-disable-next-line no-restricted-syntax
      for (const workspace of fetchResult.workspaces) {
        // eslint-disable-next-line no-await-in-loop
        const result = await processSingleWorkspace(context, workspace, frequency, isTestRun);

        totalWorkspaces += 1;
        totalSent += result.sent;
        totalSkipped += result.skipped;
        totalFailed += result.failed;
      }

      fetchBatchIndex += 1;

      // Small delay between fetch batches if there are more
      if (hasMore) {
        // eslint-disable-next-line no-await-in-loop
        await context.sleep(`delay-after-fetch-batch-${fetchBatchIndex}`, 1);
      }
    }
  }

  const processingResults = {
    totalWorkspaces,
    totalEmailsSent: totalSent,
    totalSkipped,
    totalFailed,
  };

  logger.info('Email digest workflow complete', processingResults);

  /**
   * Step 3: Schedule next run
   */
  await scheduleNextRun(context, payload);
};

export const emailDigestWorkflow = createWorkflow(emailDigestWorkflowHandler);
