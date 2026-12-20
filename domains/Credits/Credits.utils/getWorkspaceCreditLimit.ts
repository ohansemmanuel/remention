import { WorkspaceSubscription } from '@app/domains/Workspace/Workspace.types/WorkspaceSubscription';
import {
  PLAN_CREDIT_ALLOCATIONS,
  LTD_CREDIT_ALLOCATIONS,
  FREE_TRIAL_CREDITS,
} from '@app/constants/credits';

/**
 * Get the monthly credit limit for a workspace based on their subscription
 */
export function getWorkspaceCreditLimit(subscription: WorkspaceSubscription): number {
  switch (subscription.type) {
    case 'PAID_TIER': {
      // Regular paid subscription (Starter/Pro/Max/Business)
      const { tier } = subscription;

      if (subscription.ltd) {
        return LTD_CREDIT_ALLOCATIONS[subscription.ltd.tier as keyof typeof LTD_CREDIT_ALLOCATIONS];
      }

      if (tier in PLAN_CREDIT_ALLOCATIONS) {
        return PLAN_CREDIT_ALLOCATIONS[tier as keyof typeof PLAN_CREDIT_ALLOCATIONS];
      }

      // Fallback for unknown tiers
      return PLAN_CREDIT_ALLOCATIONS.starter;
    }

    case 'NO_CC_TRIAL': {
      // Free trial
      return FREE_TRIAL_CREDITS;
    }

    default: {
      // Unknown subscription type, default to free trial limit
      return FREE_TRIAL_CREDITS;
    }
  }
}
