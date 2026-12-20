import { LTDTier } from './LTDRedemptionCode';

export type WorkspaceSubscriptionTier =
  | 'starter' // $49/month - heavily limited
  | 'pro' // $99/month - $20 per user
  | 'max' // $299/month - some more limits ($20 per user)
  | 'business'; // custom pricing or TBD see dub for business pricing inspiration

export type WorkspaceSubscription =
  | {
      type: 'PAID_TIER';
      tier: WorkspaceSubscriptionTier;
      /**
       * Synced from LemonSqueezy
       * https://docs.lemonsqueezy.com/api/subscriptions#the-subscription-object
       */
      itemId: number;
      renewsAt: string;
      customerId: number;
      itemQuantity: number;
      endsAt: string | null;
      cardLastFour: string | null;
      cardBrand: 'visa' | 'mastercard' | 'amex' | 'discover' | 'jcb' | 'diners' | 'unionpay' | null;
      status: 'on_trial' | 'active' | 'past_due' | 'cancelled' | 'unpaid' | 'expired';
      ltd?: {
        tier: LTDTier;
        partner: string; // e.g., 'rockethub'
        redemptionCode?: string; // the code that was used
      };
    }
  | {
      type: 'NO_CC_TRIAL';
      trialEndsAt: string;
    };
