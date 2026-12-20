import { Logger } from 'tslog';
import { buffer } from 'node:stream/consumers';
import { NextApiRequest, NextApiResponse } from 'next';

import { assertNever } from '@app/utils/assertNever';
import { responseTypes } from '@app/constants/server';
import { isBillingEnabled } from '@app/utils/isBillingEnabled';
import {
  BaseLemonsqueezyWebhookBody,
  lemonsqueezySubscriptionWebhookBodySchema,
  lemonsqueezySubscriptionInvoiceWebhookBodySchema,
  lemonsqueezyOrderWebhookBodySchema,
} from '@app/domains/Payment/Payment.schema/lemonsqueezy';
import { WORKSPACE_LIMITS } from '@app/constants/limits';
import { UserId } from '@app/domains/User/User.types/UserId';
import { PaymentService } from '@app/domains/Payment/Payment.service';
import { WorkspaceService } from '@app/domains/Workspace/Workspace.service';
import { WorkspaceSharedService } from '@app/domains/Workspace/Workspace.service/WorkspaceSharedService';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { UserUsageService } from '@app/domains/User/User.service/UserUsageService';
import { queueMentionFetchAndProcessing } from '@app/utils/queueMentionFetchAndProcessing';
import {
  CUSTOM_LEMONSQUEEZY_CHECKOUT_TIER_KEY,
  CUSTOM_LEMONSQUEEZY_CHECKOUT_USER_ID_KEY,
  CUSTOM_LEMONSQUEEZY_CHECKOUT_WORKSPACE_ID_KEY,
  CUSTOM_LEMONSQUEEZY_CHECKOUT_PURCHASE_ID_KEY,
} from '@app/domains/Payment/Payment.constants';
import { WorkspaceSubscriptionTier } from '@app/domains/Workspace/Workspace.types/WorkspaceSubscription';
import { mapLemonsqueezySubscription } from '@app/domains/Payment/Payment.utils/mapLemonsqueezySubscription';
import { CreditPurchaseService } from '@app/domains/Credits/Credits.service/CreditPurchaseService';
import { CreditService } from '@app/domains/Credits/Credits.service/CreditService';
import { CreditNotificationService } from '@app/domains/Credits/Credits.service/CreditNotificationService';

const log = new Logger({ name: 'webhook/lemonsqueezy' });

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  log.info('Lemonsqueezy webhook request received', {
    method: req.method,
    query: req.query,
    url: req.url,
  });

  if (req.method !== 'POST') {
    return res.status(200).json({ result: 'ok' });
  }

  /**
   * Self-hosted mode: acknowledge and ignore. Nothing is read or written, and the
   * 200 stops Lemon Squeezy from retrying.
   */
  if (!isBillingEnabled()) {
    log.warn('Ignoring Lemon Squeezy webhook: billing is disabled on this instance');
    return res.status(200).json({ type: responseTypes.BILLING_DISABLED });
  }

  const signature = req.headers['x-signature'];

  const rawBody = await buffer(req);

  const secretValidationResult = PaymentService.validateLemonsqueezyWebhookSecret({
    signature: signature?.toString(),
    rawBody: new Uint8Array(rawBody),
  });

  switch (secretValidationResult.type) {
    case 'no_secret_set':
    case 'no_signature':
    case 'invalid_signature':
      log.error('Invalid signature', { secretValidationResult, signature });
      return res
        .status(401)
        .json({ type: responseTypes.UNAUTHORIZED, message: 'Invalid signature' });

    case 'valid': {
      // Parsed only after the signature check: unsigned bodies are never read
      const body: BaseLemonsqueezyWebhookBody = JSON.parse(rawBody.toString());

      switch (body.meta.event_name) {
        case 'subscription_created':
        case 'subscription_updated': {
          try {
            const { data, meta } = await lemonsqueezySubscriptionWebhookBodySchema.validate(body);

            const uid = meta.custom_data?.[CUSTOM_LEMONSQUEEZY_CHECKOUT_USER_ID_KEY] as
              | UserId
              | undefined;

            const tier = meta.custom_data?.[CUSTOM_LEMONSQUEEZY_CHECKOUT_TIER_KEY] as
              | WorkspaceSubscriptionTier
              | undefined;

            const workspaceId = meta.custom_data?.[
              CUSTOM_LEMONSQUEEZY_CHECKOUT_WORKSPACE_ID_KEY
            ] as WorkspaceId | undefined;

            if (!tier || !workspaceId || !uid) {
              log.debug({
                uid,
                tier,
                workspaceId,
              });

              return res.status(400).json({
                type: responseTypes.BAD_REQUEST,
                message: 'Missing [uid] or [tier] or [workspace_id] in [custom_data]',
              });
            }

            const limits = WORKSPACE_LIMITS.PAID_TIER[tier];
            const updatedSubscriptionDetails = { ...mapLemonsqueezySubscription(data), tier };

            await Promise.all([
              UserUsageService.updateLimits({
                userId: uid,
                maxWorkspaces: limits.maxWorkspaces,
              }),
              WorkspaceService.updateWorkspaceSubscription({
                workspaceId,
                userId: uid,
                subscription: updatedSubscriptionDetails,
              }),
              queueMentionFetchAndProcessing({
                workspaceId,
                onlyTriggerNoAgentsAtWork: true,
              }),
            ]);

            // Initialize fresh billing period with new credit allocation
            // This handles trial-to-paid conversion and plan upgrades/downgrades
            try {
              const updatedWorkspace = await WorkspaceSharedService.getWorkspaceById(workspaceId);
              if (updatedWorkspace) {
                const { billingPeriod, creditLimit } =
                  await CreditService.initializeFreshBillingPeriod(updatedWorkspace);

                // Reset email throttle so user can receive exhausted notification for new credits
                await CreditNotificationService.resetExhaustedEmailThrottle(workspaceId);

                log.info('Initialized fresh billing period for subscription change', {
                  workspaceId,
                  billingPeriod,
                  creditLimit,
                  tier,
                  eventName: body.meta.event_name,
                });

                // Retrigger keywords that were limited by credits during the previous period
                queueMentionFetchAndProcessing({
                  workspaceId,
                  creditTopUp: true,
                }).catch((triggerError) => {
                  log.error('Failed to retrigger credit-limited workflows after billing reset', {
                    workspaceId,
                    triggerError,
                  });
                });
              }
            } catch (creditError) {
              // Log but don't fail the webhook - credit initialization is non-critical
              log.error('Failed to initialize fresh billing period', {
                workspaceId,
                tier,
                error: creditError instanceof Error ? creditError.message : 'Unknown error',
              });
            }

            log.info('Updated subscription details', { updatedSubscriptionDetails });

            return res.status(200).json({ type: responseTypes.SUCCESS });
          } catch (error) {
            const DEFAULT_ERROR_MESSAGE =
              'Invalid webhook body data or failed to update subscription details';

            log.error(DEFAULT_ERROR_MESSAGE, { error });

            return res.status(500).json({
              type: responseTypes.INTERNAL_ERROR,
              message: error instanceof Error ? error.message : DEFAULT_ERROR_MESSAGE,
            });
          }
        }

        case 'subscription_payment_failed':
        case 'subscription_payment_recovered':
        case 'subscription_payment_success': {
          try {
            const { data, meta } = await lemonsqueezySubscriptionInvoiceWebhookBodySchema.validate(
              body
            );

            const uid = meta.custom_data?.[CUSTOM_LEMONSQUEEZY_CHECKOUT_USER_ID_KEY] as
              | UserId
              | undefined;

            const workspaceId = meta.custom_data?.[
              CUSTOM_LEMONSQUEEZY_CHECKOUT_WORKSPACE_ID_KEY
            ] as WorkspaceId | undefined;

            if (!uid) {
              return res.status(400).json({
                type: responseTypes.BAD_REQUEST,
                message: 'Missing [uid] in [custom_data]',
              });
            }

            if (!workspaceId) {
              return res.status(400).json({
                type: responseTypes.BAD_REQUEST,
                message: 'Missing [workspace_id] in [custom_data]',
              });
            }

            await Promise.all([
              PaymentService.saveSubscriptionInvoice({
                uid,
                invoice: data,
              }),
              ...(body.meta.event_name !== 'subscription_payment_failed'
                ? [
                    queueMentionFetchAndProcessing({
                      workspaceId,
                      onlyTriggerNoAgentsAtWork: true,
                    }),
                    queueMentionFetchAndProcessing({
                      workspaceId,
                      creditTopUp: true,
                    }).catch((triggerError) => {
                      log.error('Failed to retrigger credit-limited workflows after payment', {
                        workspaceId,
                        triggerError,
                      });
                    }),
                  ]
                : []),
            ]);

            return res.status(200).json({ type: responseTypes.SUCCESS });
          } catch (error) {
            const DEFAULT_ERROR_MESSAGE =
              'Invalid webhook body data or failed to update subscription invoice details';

            log.error(DEFAULT_ERROR_MESSAGE, { body, error });
            return res.status(500).json({
              type: responseTypes.INTERNAL_ERROR,
              message: error instanceof Error ? error.message : DEFAULT_ERROR_MESSAGE,
            });
          }
        }

        case 'order_created': {
          try {
            const { data, meta } = await lemonsqueezyOrderWebhookBodySchema.validate(body);

            const purchaseId = meta.custom_data?.[CUSTOM_LEMONSQUEEZY_CHECKOUT_PURCHASE_ID_KEY];
            const workspaceId = meta.custom_data?.[
              CUSTOM_LEMONSQUEEZY_CHECKOUT_WORKSPACE_ID_KEY
            ] as WorkspaceId | undefined;
            const userId = meta.custom_data?.[CUSTOM_LEMONSQUEEZY_CHECKOUT_USER_ID_KEY] as
              | UserId
              | undefined;

            if (!purchaseId || !workspaceId || !userId) {
              log.error('Missing required custom_data in order webhook', {
                purchaseId,
                workspaceId,
                userId,
              });

              return res.status(400).json({
                type: responseTypes.BAD_REQUEST,
                message: 'Missing [purchase_id], [workspace_id], or [user_id] in [custom_data]',
              });
            }

            // Only process paid orders
            if (data.attributes.status !== 'paid') {
              log.info('Order not paid, skipping', {
                orderId: data.id,
                status: data.attributes.status,
              });
              return res.status(200).json({ type: responseTypes.SUCCESS });
            }

            log.info('Processing order_created webhook', {
              orderId: data.id,
              orderNumber: data.attributes.order_number,
              purchaseId,
              workspaceId,
              userId,
              amount: data.attributes.total_usd,
            });

            // Complete the purchase and add credits
            const result = await CreditPurchaseService.completePurchase({
              purchaseId,
              workspaceId,
              paymentId: data.id,
              paymentUrl: data.attributes.urls.receipt || undefined,
            });

            if (!result.success) {
              log.error('Failed to complete purchase', {
                purchaseId,
                workspaceId,
                error: result.error,
              });

              return res.status(500).json({
                type: responseTypes.INTERNAL_ERROR,
                message: result.error || 'Failed to complete purchase',
              });
            }

            log.info('Order processed successfully', {
              orderId: data.id,
              purchaseId,
              workspaceId,
            });

            // Retrigger mention workflows for keywords that were limited by credits
            queueMentionFetchAndProcessing({
              workspaceId,
              creditTopUp: true,
            }).catch((triggerError) => {
              log.error('Failed to retrigger credit-limited workflows after top-up', {
                workspaceId,
                triggerError,
              });
            });

            return res.status(200).json({ type: responseTypes.SUCCESS });
          } catch (error) {
            const DEFAULT_ERROR_MESSAGE = 'Invalid webhook body data or failed to process order';

            log.error(DEFAULT_ERROR_MESSAGE, { body, error });
            return res.status(500).json({
              type: responseTypes.INTERNAL_ERROR,
              message: error instanceof Error ? error.message : DEFAULT_ERROR_MESSAGE,
            });
          }
        }

        default:
          return assertNever(body.meta.event_name);
      }
    }

    default:
      return assertNever(secretValidationResult);
  }
}

export const config = {
  api: {
    bodyParser: false,
  },
};
