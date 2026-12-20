import { UserId } from '@app/domains/User/User.types/UserId';
import { WorkspaceMemberRole } from '@app/domains/Workspace/Workspace.types/WorkspaceMemberDTO';

import { BaseToken } from '../Integration.types/BaseToken';

type CanManageIntegrationTokenParams = {
  userId: UserId;
  role: WorkspaceMemberRole;
  token: Pick<BaseToken, 'userId'>;
};

/**
 * Who may disconnect (revoke) a connected account or integration: workspace admins,
 * or the member who connected it.
 */
export const canManageIntegrationToken = ({
  userId,
  role,
  token,
}: CanManageIntegrationTokenParams) => role === 'admin' || token.userId === userId;
