import { isBillingEnabled } from '@app/utils/isBillingEnabled';
import { initializeFirebaseAdmin } from '@app/utils/initializeFirebaseAdmin';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { WorkspaceSharedService } from '@app/domains/Workspace/Workspace.service/WorkspaceSharedService';
import { WorkspaceSubscriptionTier } from '@app/domains/Workspace/Workspace.types/WorkspaceSubscription';
import { getLTDTierFromSubscription } from '@app/domains/Workspace/Workspace.utils/LTDSubscriptionUtils';

initializeFirebaseAdmin();

export type PlanCheckResult =
  | { type: 'authorized' }
  | {
      type: 'plan_unauthorized';
      currentPlan: WorkspaceSubscriptionTier;
      requiredPlan: WorkspaceSubscriptionTier;
    }
  | { type: 'not_found' };

export class PlanService {
  /**
   * Checks if a workspace's subscription tier allows access to a feature requiring a specific tier
   */
  public static async checkWorkspacePlanAccess(
    workspaceId: WorkspaceId,
    requiredPlan: WorkspaceSubscriptionTier,
    feature?: 'webhooks'
  ): Promise<PlanCheckResult> {
    const workspace = await WorkspaceSharedService.getWorkspaceById(workspaceId);

    if (!workspace) {
      return { type: 'not_found' };
    }

    // Self-hosted mode: every workspace has access to every plan feature
    if (!isBillingEnabled()) {
      return { type: 'authorized' };
    }

    const { subscription } = workspace;

    if (subscription.type === 'NO_CC_TRIAL') {
      return {
        requiredPlan,
        currentPlan: 'starter',
        type: 'plan_unauthorized',
      };
    }

    const currentLTDPlan = getLTDTierFromSubscription(subscription);
    const currentPlan = subscription.tier as WorkspaceSubscriptionTier;

    if (requiredPlan === 'max' && currentPlan !== 'max') {
      return {
        currentPlan,
        requiredPlan: 'max',
        type: 'plan_unauthorized',
      };
    }

    /**
     * Even though tier 2 maps to Starter, allow access to webhooks
     * It costs us near nothing
     */
    if (currentLTDPlan && feature === 'webhooks' && currentLTDPlan === 'tier-2') {
      return { type: 'authorized' };
    }

    if (requiredPlan === 'pro' && currentPlan !== 'pro' && currentPlan !== 'max') {
      return {
        currentPlan,
        requiredPlan: 'pro',
        type: 'plan_unauthorized',
      };
    }

    return { type: 'authorized' };
  }
}
