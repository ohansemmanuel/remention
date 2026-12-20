import axios from 'axios';
import { Logger } from 'tslog';
import { object, string } from 'yup';
import { User } from 'next-firebase-auth';
import { NextApiRequest, NextApiResponse } from 'next';

import { validateEnv } from '@app/utils/validateEnv';
import { responseTypes } from '@app/constants/server';
import { runMiddleware } from '@app/utils/runMiddleware';
import { sendAccessError } from '@app/utils/sendAccessError';
import { UserId } from '@app/domains/User/User.types/UserId';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { isFeatureEnabled, getFeatureDisabledResponse } from '@app/utils/features';
import { DiscordToken } from '@app/domains/Integration/Integration.types/discord/DiscordToken';
import { WorkspaceAccessService } from '@app/domains/Workspace/Workspace.service/WorkspaceAccessService';
import { IntegrationTokenService } from '@app/domains/Integration/Integration.service/IntegrationToken.service';
import { canManageIntegrationToken } from '@app/domains/Integration/Integration.utils/canManageIntegrationToken';

const logger = new Logger({ name: 'discord-revoke' });

const revokeSchema = object({
  projectId: string().required(),
  workspaceId: string().required(),
  platformUserId: string().required(),
});

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!isFeatureEnabled('discordIntegration')) {
    return res.status(503).json(getFeatureDisabledResponse('discordIntegration'));
  }

  logger.info('Revoking Discord access token');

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
      platform: 'discord',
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

    const { accessToken, webhookId, webhookToken } = socialToken as DiscordToken;

    if (!accessToken) {
      return res.status(400).json({ error: 'Missing access token' });
    }

    // Delete Discord webhook if it exists
    if (webhookId && webhookToken) {
      try {
        await axios.delete(`https://discord.com/api/webhooks/${webhookId}/${webhookToken}`);
      } catch (error) {
        logger.warn('Failed to delete Discord webhook:', error);
        // Continue with token revocation even if webhook deletion fails
      }
    }

    // Revoke the access token
    await axios.post(
      'https://discord.com/api/oauth2/token/revoke',
      new URLSearchParams({
        token: accessToken,
        client_id: validateEnv('NEXT_PUBLIC_DISCORD_CLIENT_ID'),
        client_secret: validateEnv('DISCORD_CLIENT_SECRET'),
      }).toString(),
      {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      }
    );

    // Delete tokens from SocialTokenService after revoking
    await IntegrationTokenService.deleteToken({
      platformUserId,
      platform: 'discord',
      workspaceId: workspaceId as WorkspaceId,
      projectId: projectId as ProjectId,
    });

    return res.status(200).json({ success: true, message: 'Discord account disconnected' });
  } catch (error: any) {
    logger.error('Discord Revoke Error:', error);
    return res.status(500).json({
      error: 'Failed to revoke Discord access',
      details: error.response?.data || error.message,
    });
  }
}
