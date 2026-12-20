import { WorkspaceSubscription } from '@app/domains/Workspace/Workspace.types/WorkspaceSubscription';
import { LemonsqueezySubscription } from '../Payment.schema/lemonsqueezy';

export const mapLemonsqueezySubscription = (
  v: LemonsqueezySubscription
): Omit<Extract<WorkspaceSubscription, { type: 'PAID_TIER' }>, 'tier'> => ({
  type: 'PAID_TIER',
  status: v.attributes.status,
  renewsAt: v.attributes.renews_at,
  endsAt: v.attributes.ends_at ?? null,
  customerId: v.attributes.customer_id,
  cardBrand: v.attributes.card_brand ?? null,
  itemId: v.attributes.first_subscription_item.id,
  cardLastFour: v.attributes.card_last_four ?? null,
  itemQuantity: v.attributes.first_subscription_item.quantity,
});
