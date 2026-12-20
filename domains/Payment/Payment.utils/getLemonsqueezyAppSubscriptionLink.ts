import { isBillingEnabled } from '@app/utils/isBillingEnabled';
import { UserId } from '@app/domains/User/User.types/UserId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { WorkspaceSubscriptionTier } from '@app/domains/Workspace/Workspace.types/WorkspaceSubscription';

import {
  CUSTOM_LEMONSQUEEZY_CHECKOUT_TIER_KEY,
  CUSTOM_LEMONSQUEEZY_CHECKOUT_USER_ID_KEY,
  CUSTOM_LEMONSQUEEZY_CHECKOUT_WORKSPACE_ID_KEY,
} from '../Payment.constants';

type Params = {
  uid: UserId;
  name: string;
  email: string;
  workspaceId: WorkspaceId;
  tier: WorkspaceSubscriptionTier;
};

const paymentLink: Record<WorkspaceSubscriptionTier, string> = {
  starter: 'https://remention.lemonsqueezy.com/buy/fed29da0-b091-4842-b1c7-11e8fcd0182e',
  pro: 'https://remention.lemonsqueezy.com/buy/c5c98948-0b17-4ef1-b753-879698571e5e',
  max: 'https://remention.lemonsqueezy.com/buy/4e7af3ef-fbdf-4535-b418-9b16e8e35656',
  business: '',
};

export const testPaymentLink: Record<WorkspaceSubscriptionTier, string> = {
  starter: 'https://remention.lemonsqueezy.com/buy/f4f13072-027c-4ca1-b0d6-378593e96d05',
  pro: 'https://remention.lemonsqueezy.com/buy/897cba8c-780d-4e04-8e40-64dbeef38ad7',
  max: 'https://remention.lemonsqueezy.com/buy/8a82bc08-c5f7-4ca9-bd57-05db172068dc',
  business: '',
};

export const getLemonsqueezyAppSubscriptionLink = ({
  tier,
  uid,
  name,
  email,
  workspaceId,
}: Params) => {
  // No checkout when billing is disabled; callers render an inert button for ''
  if (!isBillingEnabled()) {
    return '';
  }

  if (tier === 'business') {
    throw new Error('Business tier is not supported');
  }
  const effectivePaymentLink =
    process.env.NODE_ENV === 'production' ? paymentLink[tier] : testPaymentLink[tier];
  const url = new URL(effectivePaymentLink);
  const params = new URLSearchParams();

  /**
   * Custom properties we need sent back in the webhook
   */
  params.append(`checkout[custom][${CUSTOM_LEMONSQUEEZY_CHECKOUT_TIER_KEY}]`, tier);
  params.append(`checkout[custom][${CUSTOM_LEMONSQUEEZY_CHECKOUT_USER_ID_KEY}]`, uid);
  params.append(`checkout[custom][${CUSTOM_LEMONSQUEEZY_CHECKOUT_WORKSPACE_ID_KEY}]`, workspaceId);

  /**
   * Customer details to be prefilled in the checkout form
   */
  params.append('checkout[email]', email);
  if (name) {
    params.append('checkout[name]', name);
  }

  url.search = params.toString();

  if (typeof window === 'undefined' || !window.LemonSqueezy) {
    return url.toString();
  }

  return window.LemonSqueezy.Url.Build(url.toString());
};
