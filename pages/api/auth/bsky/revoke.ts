import { Logger } from 'tslog';
import { User } from 'next-firebase-auth';
import { ValidationError, object, string } from 'yup';
import { NextApiResponse, NextApiRequest } from 'next';

import { responseTypes } from '@app/constants/server';
import { runMiddleware } from '@app/utils/runMiddleware';
import { sendAccessError } from '@app/utils/sendAccessError';
import { UserId } from '@app/domains/User/User.types/UserId';
import { SocialTokenService } from '@app/domains/Social/Social.service';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { WorkspaceAccessService } from '@app/domains/Workspace/Workspace.service/WorkspaceAccessService';
import { canManageIntegrationToken } from '@app/domains/Integration/Integration.utils/canManageIntegrationToken';

const logger = new Logger({
  name: 'bluesky-revoke',
});

const revokeSchema = object().shape({
  projectId: string().required('Project ID is required'),
  workspaceId: string().required('Workspace ID is required'),
  platformUserId: string().required('Platform user ID is required'),
});

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  logger.info('Revoking Bluesky access');

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const user = await runMiddleware<User>(req, res, validateSecretRequest);

    if (!user?.id) {
      return res.status(401).json({
        type: responseTypes.UNAUTHORIZED,
        message: 'Unauthorized',
      });
    }

    // Validate request body
    const { workspaceId, platformUserId, projectId } = await revokeSchema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
    });

    const access = await WorkspaceAccessService.checkProjectAccess({
      userId: user.id as UserId,
      projectId: projectId as ProjectId,
      workspaceId: workspaceId as WorkspaceId,
    });

    if (access.type !== 'success') {
      return sendAccessError(res, access);
    }

    // Get tokens from SocialTokenService to verify they exist
    logger.info('Looking for Bluesky token', { platformUserId, projectId, workspaceId });

    // First, let's see what tokens exist for this project
    const allTokens = await SocialTokenService.getProjectConnectedProviders(projectId as ProjectId);
    logger.info('All tokens for project:', allTokens);

    const socialToken = await SocialTokenService.getToken({
      platformUserId,
      platform: 'bsky',
      projectId: projectId as ProjectId,
      workspaceId: workspaceId as WorkspaceId,
    });

    if (!socialToken) {
      logger.error('Bluesky account not found', { platformUserId, projectId, workspaceId });
      return res.status(404).json({ error: 'Bluesky account not found' });
    }

    // Only admins, or the member who connected the account, can disconnect it
    if (
      !canManageIntegrationToken({
        userId: user.id as UserId,
        role: access.role,
        token: socialToken,
      })
    ) {
      return sendAccessError(res, { type: 'forbidden' });
    }

    logger.info('Found Bluesky token', { platformUserId: socialToken.platformUserId });

    // Delete tokens from SocialTokenService
    await SocialTokenService.deleteToken({
      platformUserId,
      platform: 'bsky',
      projectId: projectId as ProjectId,
      workspaceId: workspaceId as WorkspaceId,
    });

    logger.info('Successfully revoked Bluesky access', { platformUserId });

    return res.status(200).json({ success: true, message: 'Bluesky account disconnected' });
  } catch (error) {
    logger.error('Error revoking Bluesky account', { error });

    if (error instanceof ValidationError) {
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: error.message,
      });
    }

    return res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: 'Failed to revoke access',
    });
  }
}
