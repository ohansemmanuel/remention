import { isBillingEnabled } from '@app/utils/isBillingEnabled';

import { Workspace } from '../Workspace.types/Workspace';
import { WorkspaceSubscription } from '../Workspace.types/WorkspaceSubscription';
import { LTD_WORKSPACE_SUBSCRIPTION_DETAILS } from '../Workspace.constants/LTDWorkspaceSubscriptionDetails';

/**
 * Subscription every workspace reports when billing is disabled (self-hosted mode):
 * an active subscription on the highest purchasable tier, with no Lemon Squeezy data.
 * 'max' rather than 'business' because plan checks and checkout only support up to 'max'.
 */
export const SELF_HOSTED_WORKSPACE_SUBSCRIPTION: WorkspaceSubscription = {
  ...LTD_WORKSPACE_SUBSCRIPTION_DETAILS,
  tier: 'max',
};

/**
 * Returns the subscription the app should act on. The stored subscription is
 * left untouched in Firestore so billing can be switched back on.
 */
export const resolveWorkspaceSubscription = (
  subscription: WorkspaceSubscription
): WorkspaceSubscription =>
  isBillingEnabled() ? subscription : SELF_HOSTED_WORKSPACE_SUBSCRIPTION;

/**
 * Applies `resolveWorkspaceSubscription` to an already-mapped workspace.
 * Use on values read from Redis: the `workspace:<id>` cache holds the stored (unresolved)
 * subscription, and may have been written before BILLING_ENABLED changed.
 */
export const withResolvedSubscription = (workspace: Workspace): Workspace => ({
  ...workspace,
  subscription: resolveWorkspaceSubscription(workspace.subscription),
});
