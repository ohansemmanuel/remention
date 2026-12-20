/**
 * @see https://docs.lemonsqueezy.com/help/webhooks#event-types
 */
export const ALLOWED_EVENTS = [
  'subscription_created',
  'subscription_updated',
  'subscription_payment_failed',
  'subscription_payment_success',
  'subscription_payment_recovered',
  'order_created',
] as const;

export const CARD_BRANDS = [
  'visa',
  'amex',
  'jcb',
  'diners',
  'unionpay',
  'discover',
  'mastercard',
] as const;

export const SUBSCRIPTION_STATUS = [
  'on_trial',
  'active',
  'past_due',
  'cancelled',
  'unpaid',
  'expired',
] as const;

export const BILLING_REASON = [
  'initial', // The initial invoice generated when the subscription is created.
  'renewal', // A renewal invoice generated when the subscription is renewed.
  'updated', //  An invoice generated when the subscription is updated.
] as const;

export const SUBSCRIPTION_PAYMENT_STATUS = [
  'pending', //  The invoice is waiting for payment.
  'paid', //  The invoice has been paid.
  'void', // The invoice was cancelled or cannot be paid.
  'refunded', //  The invoice was paid but has since been fully refunded.
  'partial_refund', //  The invoice was paid but has since been partially refunded.
] as const;
