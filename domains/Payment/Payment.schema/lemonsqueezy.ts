import { object, string, number, InferType, boolean } from 'yup';

import { UserId } from '@app/domains/User/User.types/UserId';
import {
  CUSTOM_LEMONSQUEEZY_CHECKOUT_TIER_KEY,
  CUSTOM_LEMONSQUEEZY_CHECKOUT_USER_ID_KEY,
  CUSTOM_LEMONSQUEEZY_CHECKOUT_WORKSPACE_ID_KEY,
  CUSTOM_LEMONSQUEEZY_CHECKOUT_PURCHASE_ID_KEY,
} from '@app/domains/Payment/Payment.constants';

import {
  CARD_BRANDS,
  ALLOWED_EVENTS,
  BILLING_REASON,
  SUBSCRIPTION_STATUS,
  SUBSCRIPTION_PAYMENT_STATUS,
} from '../Payment.constants/lemonsqueezy';

export const lemonsqueezyWebhookMetaSchema = object({
  test_mode: boolean().nullable(),
  event_name: string().oneOf(ALLOWED_EVENTS).required('Event name is required'),
  custom_data: object({
    [CUSTOM_LEMONSQUEEZY_CHECKOUT_USER_ID_KEY]: string().required(),
    [CUSTOM_LEMONSQUEEZY_CHECKOUT_WORKSPACE_ID_KEY]: string().required(),
    // TODO: change this
    [CUSTOM_LEMONSQUEEZY_CHECKOUT_TIER_KEY]: string().required(),
  }).nullable(),
});

// Webhook meta schema for orders (using consistent custom_data keys)
export const lemonsqueezyOrderWebhookMetaSchema = object({
  test_mode: boolean().nullable(),
  event_name: string().oneOf(['order_created']).required('Event name is required'),
  custom_data: object({
    [CUSTOM_LEMONSQUEEZY_CHECKOUT_PURCHASE_ID_KEY]: string().required(),
    [CUSTOM_LEMONSQUEEZY_CHECKOUT_WORKSPACE_ID_KEY]: string().required(),
    [CUSTOM_LEMONSQUEEZY_CHECKOUT_USER_ID_KEY]: string().required(),
  }).nullable(),
});

const lemonsqueezySubscriptionSchema = object({
  attributes: object({
    order_item_id: number().required(),
    renews_at: string().required(), // ISOString
    customer_id: number().required(),
    first_subscription_item: object({
      id: number().required(),
      quantity: number().required(),
    }).required(),
    ends_at: string().nullable(),
    card_last_four: string().nullable(),
    card_brand: string().oneOf(CARD_BRANDS).nullable(),
    status: string().oneOf(SUBSCRIPTION_STATUS).required(),
  }),
});

const lemonsqueezySubscriptionInvoiceSchema = object({
  id: string().required(),
  type: string().oneOf(['subscription-invoices']).required(),
  attributes: object({
    subscription_id: number().required(),
    user_name: string().required(),
    user_email: string().required(),
    billing_reason: string().oneOf(BILLING_REASON).required(),
    card_brand: string().oneOf(CARD_BRANDS).nullable(),
    card_last_four: string().nullable(),
    currency: string().required(), // https://en.wikipedia.org/wiki/ISO_4217]
    currency_rate: number().required(),
    status: string().oneOf(SUBSCRIPTION_PAYMENT_STATUS).required(),
    refunded_at: string().nullable(),
    subtotal_usd: number().required(), // integer in cents
    subtotal_formatted: string().required(),
    total_usd: number().required(), // integer in cents
    total_formatted: string().required(),
    tax: number().nullable(),
    tax_formatted: string().nullable(),
    refunded_amount_usd: number().nullable(), // integer in cents
    refunded_amount_formatted: string().nullable(),
    created_at: string().required(), // ISOString
    updated_at: string().required(), // ISOString
    urls: object({
      invoice_url: string().nullable(),
    }),
    test_mode: boolean().nullable(),
  }),
});

export type LemonsqueezyInvoice = InferType<typeof lemonsqueezySubscriptionInvoiceSchema>;

export type LemonsqueezySubscription = InferType<typeof lemonsqueezySubscriptionSchema>;

export const baseLemonsqueezyWebhookBodySchema = object({
  meta: lemonsqueezyWebhookMetaSchema,
});

export type BaseLemonsqueezyWebhookBody = InferType<typeof baseLemonsqueezyWebhookBodySchema>;

export const lemonsqueezySubscriptionWebhookBodySchema = object({
  meta: lemonsqueezyWebhookMetaSchema,
  data: lemonsqueezySubscriptionSchema,
});

export const lemonsqueezySubscriptionInvoiceWebhookBodySchema = object({
  meta: lemonsqueezyWebhookMetaSchema,
  data: lemonsqueezySubscriptionInvoiceSchema,
});

export type LemonsqueezySubscriptionWebhookBody = InferType<
  typeof lemonsqueezySubscriptionWebhookBodySchema
>;

export type LemonsqueezySubscriptionInvoiceWebhookBody = InferType<
  typeof lemonsqueezySubscriptionInvoiceWebhookBodySchema
>;

export type SubscriptionInvoiceDTO = {
  uid: UserId;
  invoice: LemonsqueezyInvoice;
};

// Order schema for one-time purchases
const lemonsqueezyOrderSchema = object({
  id: string().required(),
  type: string().oneOf(['orders']).required(),
  attributes: object({
    order_number: number().required(),
    user_name: string().required(),
    user_email: string().required(),
    currency: string().required(),
    subtotal: number().required(), // integer in cents
    subtotal_usd: number().required(), // integer in cents
    total: number().required(), // integer in cents
    total_usd: number().required(), // integer in cents
    tax: number().nullable(),
    status: string().oneOf(['pending', 'paid', 'refunded']).required(),
    created_at: string().required(), // ISOString
    updated_at: string().required(), // ISOString
    urls: object({
      receipt: string().nullable(),
    }),
    first_order_item: object({
      id: number().required(),
      order_id: number().required(),
      product_id: number().required(),
      variant_id: number().required(),
      product_name: string().required(),
      variant_name: string().required(),
      price: number().required(), // integer in cents
    }).required(),
  }),
});

export type LemonsqueezyOrder = InferType<typeof lemonsqueezyOrderSchema>;

export const lemonsqueezyOrderWebhookBodySchema = object({
  meta: lemonsqueezyOrderWebhookMetaSchema,
  data: lemonsqueezyOrderSchema,
});

export type LemonsqueezyOrderWebhookBody = InferType<typeof lemonsqueezyOrderWebhookBodySchema>;
