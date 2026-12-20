import { Logger } from 'tslog';
import { User } from 'next-firebase-auth';
import { NextApiRequest, NextApiResponse } from 'next';

import { responseTypes } from '@app/constants/server';
import { runMiddleware } from '@app/utils/runMiddleware';
import { sendAccessError } from '@app/utils/sendAccessError';
import { UserId } from '@app/domains/User/User.types/UserId';
import { ProjectService } from '@app/domains/Project/Project.service';
import { initializeFirebaseAdmin } from '@app/utils/initializeFirebaseAdmin';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { WorkspaceAccessService } from '@app/domains/Workspace/Workspace.service/WorkspaceAccessService';

const allowedMethods = ['GET'];
const log = new Logger({ name: 'slug-availability' });

initializeFirebaseAdmin();

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!allowedMethods.includes(req.method || '')) {
    return res.status(405).json({
      type: responseTypes.UNSUPPORTED_METHOD,
      message: 'Method not allowed',
    });
  }

  const user = await runMiddleware<User>(req, res, validateSecretRequest);

  if (!user?.id) {
    return res.status(401).json({ type: responseTypes.UNAUTHORIZED, message: 'Unauthorized' });
  }

  const { slug, workspaceId } = req.query;

  if (!slug || typeof slug !== 'string') {
    return res.status(400).json({
      type: responseTypes.BAD_REQUEST,
      message: 'Slug is required',
    });
  }

  if (!workspaceId || typeof workspaceId !== 'string') {
    return res.status(400).json({
      type: responseTypes.BAD_REQUEST,
      message: 'Workspace ID is required',
    });
  }

  try {
    const workspaceAccess = await WorkspaceAccessService.checkWorkspaceAccess({
      userId: user.id as UserId,
      workspaceId: workspaceId as WorkspaceId,
    });

    if (workspaceAccess.type !== 'success') {
      return sendAccessError(res, workspaceAccess);
    }

    const result = await ProjectService.isSlugAvailable(slug, workspaceId as WorkspaceId);

    if (result.type === 'slug_already_exists') {
      return res.status(400).json({
        type: responseTypes.SLUG_ALREADY_EXISTS,
        message: 'This slug is already in use',
      });
    }

    return res.status(200).json({
      type: responseTypes.SUCCESS,
      message: 'Slug is available',
    });
  } catch (error) {
    log.error(error);
    return res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: 'Something went wrong checking slug availability',
    });
  }
}
