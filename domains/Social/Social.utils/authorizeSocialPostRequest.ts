import { User } from 'next-firebase-auth';
import { NextApiRequest, NextApiResponse } from 'next';

import { runMiddleware } from '@app/utils/runMiddleware';
import { isInternalRequest } from '@app/utils/internalRequest';
import { UserId } from '@app/domains/User/User.types/UserId';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { WorkspaceAccessService } from '@app/domains/Workspace/Workspace.service/WorkspaceAccessService';

type AuthorizeSocialPostRequestParams = {
  req: NextApiRequest;
  res: NextApiResponse;
  projectId: ProjectId;
  workspaceId: WorkspaceId;
  /** The `__triggered__from__workflow__` body flag */
  triggeredFromWorkflow?: boolean;
};

export type SocialPostAuthorization =
  | { type: 'internal' }
  | { type: 'user'; userId: UserId }
  | { type: 'unauthorized' }
  | { type: 'not_found' }
  | { type: 'forbidden' };

/**
 * Who may post or notify with a project's connected accounts:
 * - workflow calls (`__triggered__from__workflow__`) must carry the internal token
 *   from `getInternalRequestHeaders`; the body flag alone proves nothing
 * - everyone else must be signed in with access to the project, which must
 *   belong to the workspace named in the request
 */
export const authorizeSocialPostRequest = async ({
  req,
  res,
  projectId,
  workspaceId,
  triggeredFromWorkflow = false,
}: AuthorizeSocialPostRequestParams): Promise<SocialPostAuthorization> => {
  if (triggeredFromWorkflow) {
    return isInternalRequest(req) ? { type: 'internal' } : { type: 'unauthorized' };
  }

  const user = await runMiddleware<User>(req, res, validateSecretRequest);

  if (!user?.id) {
    return { type: 'unauthorized' };
  }

  const userId = user.id as UserId;
  const access = await WorkspaceAccessService.checkProjectAccess({
    userId,
    projectId,
    workspaceId,
  });

  if (access.type !== 'success') {
    return access;
  }

  return { type: 'user', userId };
};
