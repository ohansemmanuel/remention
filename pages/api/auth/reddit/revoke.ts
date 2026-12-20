import axios from 'axios';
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
import { RedditToken } from '@app/domains/Social/Social.types/SocialToken';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { isFeatureEnabled, getFeatureDisabledResponse } from '@app/utils/features';
import { WorkspaceAccessService } from '@app/domains/Workspace/Workspace.service/WorkspaceAccessService';
import { canManageIntegrationToken } from '@app/domains/Integration/Integration.utils/canManageIntegrationToken';

const logger = new Logger({
  name: 'reddit-revoke',
});

const revokeSchema = object().shape({
  projectId: string().required('Project ID is required'),
  workspaceId: string().required('Workspace ID is required'),
  platformUserId: string().required('Platform user ID is required'),
});

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!isFeatureEnabled('redditIntegration')) {
    return res.status(503).json(getFeatureDisabledResponse('redditIntegration'));
  }

  logger.info('Revoking Reddit access token');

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

    // Get tokens from SocialTokenService
    const socialToken = await SocialTokenService.getToken({
      platformUserId,
      platform: 'reddit',
      projectId: projectId as ProjectId,
      workspaceId: workspaceId as WorkspaceId,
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

    const { refreshToken, accessToken } = socialToken as RedditToken;

    if (!refreshToken && !accessToken) {
      return res.status(400).json({ error: 'Missing tokens' });
    }

    const tokenUrl = 'https://www.reddit.com/api/v1/revoke_token';
    const authHeader = `Basic ${Buffer.from(
      `${process.env.NEXT_PUBLIC_REDDIT_CLIENT_ID}:${process.env.REDDIT_CLIENT_SECRET}`
    ).toString('base64')}`;

    // Revoke the access token
    if (accessToken) {
      await axios.post(
        tokenUrl,
        new URLSearchParams({
          token: accessToken,
          token_type_hint: 'access_token',
        }).toString(),
        {
          headers: {
            Authorization: authHeader,
            'User-Agent': 'Remention/1.0',
            'Content-Type': 'application/x-www-form-urlencoded',
          },
        }
      );
    }

    // Revoke the refresh token (fully disconnects user)
    if (refreshToken) {
      await axios.post(
        tokenUrl,
        new URLSearchParams({
          token: refreshToken,
          token_type_hint: 'refresh_token',
        }).toString(),
        {
          headers: {
            Authorization: authHeader,
            'User-Agent': 'Remention/1.0',
            'Content-Type': 'application/x-www-form-urlencoded',
          },
        }
      );
    }

    // Delete tokens from SocialTokenService after revoking
    await SocialTokenService.deleteToken({
      platformUserId,
      platform: 'reddit',
      projectId: projectId as ProjectId,
      workspaceId: workspaceId as WorkspaceId,
    });

    return res.status(200).json({ success: true, message: 'Reddit account disconnected' });
  } catch (error) {
    if (axios.isAxiosError(error)) {
      logger.error('Error revoking Reddit account', {
        status: error.response?.status,
        statusText: error.response?.statusText,
        data: error.response?.data,
        message: error.message,
      });
    } else {
      logger.error('Error revoking Reddit account', { error });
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
