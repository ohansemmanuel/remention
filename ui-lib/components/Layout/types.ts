import { Workspace } from '@app/domains/Workspace/Workspace.types/Workspace';

export type BottomLayoutMessageStatus =
  | {
      type: 'hidden';
    }
  | {
      type: 'show';
      trialEndsAt: string;
      variant: 'active_no_cc_trial' | 'expired_no_cc_trial';
    };

export type LayoutActionMsg =
  | { type: 'logout_clicked' }
  | { type: 'workspace_clicked'; workspace: Workspace };
