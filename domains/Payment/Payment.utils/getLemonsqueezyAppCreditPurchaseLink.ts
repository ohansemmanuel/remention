import { isBillingEnabled } from '@app/utils/isBillingEnabled';
import { UserId } from '@app/domains/User/User.types/UserId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { CreditBundleId } from '@app/constants/credits';

import {
  CUSTOM_LEMONSQUEEZY_CHECKOUT_PURCHASE_ID_KEY,
  CUSTOM_LEMONSQUEEZY_CHECKOUT_USER_ID_KEY,
  CUSTOM_LEMONSQUEEZY_CHECKOUT_WORKSPACE_ID_KEY,
} from '../Payment.constants';

type Params = {
  uid: UserId;
  name: string;
  email: string;
  workspaceId: WorkspaceId;
  bundleId: CreditBundleId;
  purchaseId: string;
};

/**
 * Production payment links for credit bundles
 */
const paymentLink: Record<CreditBundleId, string> = {
  boost: 'https://remention.lemonsqueezy.com/checkout/buy/6fcfb874-3132-47d4-900a-97b25f23c61b', // $5 - 1,000 credits
  standard: 'https://remention.lemonsqueezy.com/checkout/buy/6f0eff73-ded2-4e85-93dc-dc5dbdb2938d', // $15 - 5,000 credits
  plus: 'https://remention.lemonsqueezy.com/checkout/buy/2dedc4fd-023d-4505-8fee-eb888e4b9f1e', // $29 - 12,000 credits
  pro: 'https://remention.lemonsqueezy.com/checkout/buy/95e26bed-1024-48ab-82a9-11f870c7c2be', // $49 - 25,000 credits
};

/**
 * Test/staging payment links
 */
export const testPaymentLink: Record<CreditBundleId, string> = {
  boost: 'https://remention.lemonsqueezy.com/checkout/buy/645446a0-291b-4ed6-977d-165cd3397992',
  standard: 'https://remention.lemonsqueezy.com/checkout/buy/ed7502a1-600d-4897-80c6-4e7ecfb6ac34',
  plus: 'https://remention.lemonsqueezy.com/checkout/buy/b6684b4a-ed22-4062-8f18-c898fd45c6d0',
  pro: 'https://remention.lemonsqueezy.com/checkout/buy/4ef7832b-bd5b-4db5-bfde-df964ea26ddc',
};

export const getLemonsqueezyAppCreditPurchaseLink = ({
  bundleId,
  uid,
  name,
  email,
  workspaceId,
  purchaseId,
}: Params) => {
  // No checkout when billing is disabled; callers render an inert button for ''
  if (!isBillingEnabled()) {
    return '';
  }

  const link =
    process.env.NODE_ENV === 'production' ? paymentLink[bundleId] : testPaymentLink[bundleId];
  const url = new URL(link);
  const params = new URLSearchParams();

  /**
   * Custom properties we need sent back in the webhook
   */
  params.append(`checkout[custom][${CUSTOM_LEMONSQUEEZY_CHECKOUT_PURCHASE_ID_KEY}]`, purchaseId);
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
