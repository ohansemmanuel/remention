import axios from 'axios';
import { Logger } from 'tslog';
import { User } from 'next-firebase-auth';
import { ValidationError, object, string } from 'yup';
import { NextApiResponse, NextApiRequest } from 'next';

import { responseTypes } from '@app/constants/server';
import { runMiddleware } from '@app/utils/runMiddleware';
import { sendAccessError } from '@app/utils/sendAccessError';
import { UserId } from '@app/domains/User/User.types/UserId';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { WorkspaceAccessService } from '@app/domains/Workspace/Workspace.service/WorkspaceAccessService';
import { IntegrationTokenService } from '@app/domains/Integration/Integration.service/IntegrationToken.service';
import { canManageIntegrationToken } from '@app/domains/Integration/Integration.utils/canManageIntegrationToken';

const logger = new Logger({
  name: 'slack-revoke',
});

const revokeSchema = object().shape({
  projectId: string().required('Project ID is required'),
  workspaceId: string().required('Workspace ID is required'),
  platformUserId: string().required('Platform user ID is required'),
});

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  logger.info('Revoking Slack access token');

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

    const socialToken = await IntegrationTokenService.getToken({
      platformUserId,
      platform: 'slack',
      workspaceId: workspaceId as WorkspaceId,
      projectId: projectId as ProjectId,
    });

    if (!socialToken) {
      return res.status(404).json({ error: 'Social token not found' });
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

    const { accessToken } = socialToken;

    if (!accessToken) {
      return res.status(400).json({ error: 'Missing access token' });
    }

    // Revoke the access token
    await axios.post(
      'https://slack.com/api/auth.revoke',
      {},
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      }
    );

    // Delete tokens from SocialTokenService after revoking
    await IntegrationTokenService.deleteToken({
      platformUserId,
      platform: 'slack',
      workspaceId: workspaceId as WorkspaceId,
      projectId: projectId as ProjectId,
    });

    return res.status(200).json({ success: true, message: 'Slack account disconnected' });
  } catch (error) {
    if (axios.isAxiosError(error)) {
      logger.error('Error revoking Slack account', {
        status: error.response?.status,
        statusText: error.response?.statusText,
        data: error.response?.data,
        message: error.message,
      });
    } else {
      logger.error('Error revoking Slack account', { error });
    }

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
