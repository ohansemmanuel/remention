import { WorkspaceSubscription } from '../Workspace.types/WorkspaceSubscription';

type PaidTierWorkspaceSubscription = Extract<WorkspaceSubscription, { type: 'PAID_TIER' }>;

export const LTD_WORKSPACE_SUBSCRIPTION_DETAILS: Omit<PaidTierWorkspaceSubscription, 'tier'> = {
  type: 'PAID_TIER',
  // lemonsqueezy subscription values - unavailable
  itemId: 0,
  renewsAt: '',
  endsAt: null,
  customerId: 0,
  itemQuantity: 1,
  cardBrand: null,
  status: 'active',
  cardLastFour: null,
};
