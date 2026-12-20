import * as yup from 'yup';
import { Logger } from 'tslog';
import { User } from 'next-firebase-auth';
import { NextApiRequest, NextApiResponse } from 'next';

import { responseTypes } from '@app/constants/server';
import { runMiddleware } from '@app/utils/runMiddleware';
import { sendAccessError } from '@app/utils/sendAccessError';
import { UserId } from '@app/domains/User/User.types/UserId';
import { WorkspaceService } from '@app/domains/Workspace/Workspace.service';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { WorkspaceAccessService } from '@app/domains/Workspace/Workspace.service/WorkspaceAccessService';

const log = new Logger({ name: 'workspace-invite-code-api' });

const regenerateInviteCodeSchema = yup.object({
  id: yup.string().required('Workspace ID is required'),
});

/**
 * POST /api/workspace/[id]/invite-code
 * Admin only: replaces the workspace invite code. Previously shared invite links stop
 * working. Responds with the new code.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({
      type: responseTypes.UNSUPPORTED_METHOD,
      message: 'Method not allowed',
    });
  }

  try {
    const user = await runMiddleware<User>(req, res, validateSecretRequest);

    if (!user?.id) {
      return res.status(401).json({ type: responseTypes.UNAUTHORIZED, message: 'Unauthorized' });
    }

    const { id: workspaceId } = await regenerateInviteCodeSchema.validate(req.query, {
      abortEarly: true,
      stripUnknown: true,
    });

    const access = await WorkspaceAccessService.checkWorkspaceAccess({
      userId: user.id as UserId,
      workspaceId: workspaceId as WorkspaceId,
      requireAdmin: true,
    });

    if (access.type !== 'success') {
      return sendAccessError(res, access);
    }

    const { inviteCode } = await WorkspaceService.regenerateInviteCode(workspaceId as WorkspaceId);

    log.info('Workspace invite code regenerated', { workspaceId, userId: user.id });

    return res.status(200).json({ type: responseTypes.SUCCESS, data: { inviteCode } });
  } catch (error) {
    if (error instanceof yup.ValidationError) {
      return res.status(400).json({ type: responseTypes.BAD_REQUEST, message: error.message });
    }

    log.error('Error regenerating workspace invite code:', error);

    return res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: 'Internal server error',
    });
  }
}
