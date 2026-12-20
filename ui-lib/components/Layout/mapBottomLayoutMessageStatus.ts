import { isPast } from 'date-fns';
import { isBillingEnabled } from '@app/utils/isBillingEnabled';
import { Workspace } from '@app/domains/Workspace/Workspace.types/Workspace';
import { BottomLayoutMessageStatus } from './types';

export const mapBottomLayoutMessageStatus = ({
  workspace,
}: {
  workspace: Workspace;
}): BottomLayoutMessageStatus => {
  // Self-hosted mode: no trials, so no trial/upgrade banner
  if (!isBillingEnabled()) {
    return { type: 'hidden' };
  }

  if (workspace.subscription.type === 'NO_CC_TRIAL') {
    return {
      type: 'show',
      trialEndsAt: workspace.subscription.trialEndsAt,
      variant: isPast(new Date(workspace.subscription.trialEndsAt))
        ? 'expired_no_cc_trial'
        : 'active_no_cc_trial',
    };
  }

  return {
    type: 'hidden',
  };
};
