import { isPast } from 'date-fns';
import { assertNever } from '@app/utils/assertNever';
import { isBillingEnabled } from '@app/utils/isBillingEnabled';

import { WorkspaceSubscription } from '../Workspace.types/WorkspaceSubscription';

export const isSubscriptionExpired = (
  subscription: WorkspaceSubscription,
  type: 'strict' | 'loose' = 'loose'
) => {
  // Self-hosted mode: subscriptions never expire
  if (!isBillingEnabled()) {
    return { result: false, reason: 'active' } as const;
  }

  switch (subscription.type) {
    case 'NO_CC_TRIAL': {
      const result = isPast(new Date(subscription.trialEndsAt));

      if (result) {
        return {
          result: true,
          reason: 'trial_ended',
        } as const;
      }

      return {
        result: false,
        reason: 'active',
      } as const;
    }

    case 'PAID_TIER': {
      switch (type) {
        case 'loose': {
          const result = subscription.status === 'expired';

          if (result) {
            return {
              result: true,
              reason: 'expired',
            } as const;
          }

          return {
            result: false,
            reason: 'active',
          } as const;
        }

        case 'strict': {
          if (
            subscription.status === 'expired' ||
            subscription.status === 'past_due' ||
            subscription.status === 'unpaid'
          ) {
            return {
              result: true,
              reason: subscription.status,
            } as const;
          }

          return {
            result: false,
            reason: 'active',
          } as const;
        }

        default:
          return assertNever(type);
      }
    }

    default:
      return assertNever(subscription);
  }
};
