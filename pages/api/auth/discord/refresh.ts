import { Logger } from 'tslog';
import { object, string } from 'yup';
import { User } from 'next-firebase-auth';
import axios, { AxiosError } from 'axios';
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

const logger = new Logger({
  name: 'discord-auth-refresh',
});

const discordRefreshSchema = object({
  projectId: string().required('Project ID is required'),
  platformUserId: string().required('Platform User ID is required'),
  workspaceId: string().required('Workspace ID is required'),
});

/**
 * Read on request, not at import: these keys are optional (discordIntegration)
 */
const getDiscordOAuthConfigs = () => ({
  botToken: validateEnv('DISCORD_BOT_TOKEN'),
});

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!isFeatureEnabled('discordIntegration')) {
    return res.status(503).json(getFeatureDisabledResponse('discordIntegration'));
  }

  logger.info('Discord refresh request received', {
    endpoint: '/api/auth/discord/refresh',
    method: req.method,
    query: req.query,
  });

  try {
    const { projectId, workspaceId, platformUserId } = await discordRefreshSchema.validate(
      req.body,
      {
        abortEarly: true,
        stripUnknown: true,
      }
    );

    const user = await runMiddleware<User>(req, res, validateSecretRequest);
    if (!user || !user.id) {
      return res.status(401).json({
        type: responseTypes.UNAUTHORIZED,
        message: 'Unauthorized',
      });
    }

    const access = await WorkspaceAccessService.checkProjectAccess({
      userId: user.id as UserId,
      projectId: projectId as ProjectId,
      workspaceId: workspaceId as WorkspaceId,
    });

    if (access.type !== 'success') {
      return sendAccessError(res, access);
    }

    const tokenData = await IntegrationTokenService.getToken<DiscordToken>({
      platformUserId,
      platform: 'discord',
      projectId: projectId as ProjectId,
      workspaceId: workspaceId as WorkspaceId,
    });

    if (!tokenData) {
      return res.status(401).json({ error: 'No Discord integration found. Please reconnect.' });
    }

    try {
      let channelName = 'unknown';
      let hasFullAccess = false;

      try {
        // Fetch channel details from Discord API
        const channelResponse = await axios.get(
          `https://discord.com/api/v10/channels/${tokenData.channelInfo.channelId}`,
          {
            headers: {
              Authorization: `Bot ${getDiscordOAuthConfigs().botToken}`,
            },
          }
        );
        channelName = channelResponse.data.name;
        hasFullAccess = true;
      } catch (e) {
        logger.warn('Failed to fetch channel details', {
          error: e instanceof AxiosError ? e.response?.data || e.message : e,
        });
      }

      const updatedToken = {
        ...tokenData,
        hasFullAccess,
        platformUserName: `${tokenData.guildName} - #${channelName}`,
        channelInfo: {
          channelId: tokenData.channelInfo.channelId,
          channelName,
        },
      } as DiscordToken;

      logger.info('Updated Discord channel info', {
        hasFullAccess,
        channelInfo: updatedToken.channelInfo,
      });

      // Save token to database
      await IntegrationTokenService.updateToken({
        platformUserId,
        platform: 'discord',
        newToken: updatedToken,
        projectId: projectId as ProjectId,
        workspaceId: workspaceId as WorkspaceId,
      });

      return res.status(200).json({ success: true, channelInfo: updatedToken.channelInfo });
    } catch (error: any) {
      logger.error('Discord OAuth error', {
        error: error.response?.data || error.message,
      });
      return res.status(400).json({ error: error.response?.data?.error || 'OAuth error' });
    }
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';

    logger.error('Discord Notification Error:', {
      error: errorMessage,
    });

    return res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: 'Failed to send notification',
      details: errorMessage,
    });
  }
}
