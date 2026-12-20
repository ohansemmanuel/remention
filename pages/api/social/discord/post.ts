import axios from 'axios';
import { Logger } from 'tslog';
import { object, string, boolean, number } from 'yup';
import { NextApiRequest, NextApiResponse } from 'next';

import { validateEnv } from '@app/utils/validateEnv';
import { responseTypes } from '@app/constants/server';
import { sendAccessError } from '@app/utils/sendAccessError';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { isFeatureEnabled, getFeatureDisabledResponse } from '@app/utils/features';
import { sendServerProductAnalytics } from '@app/utils/sendServerProductAnalytics';
import { NotificationsService } from '@app/domains/Notifications/Notifications.service';
import { DiscordToken } from '@app/domains/Integration/Integration.types/discord/DiscordToken';
import { MentionRelevance, MentionPlatform } from '@app/domains/Mention/Mention.types/Mention';
import { authorizeSocialPostRequest } from '@app/domains/Social/Social.utils/authorizeSocialPostRequest';
import { IntegrationTokenService } from '@app/domains/Integration/Integration.service/IntegrationToken.service';

const logger = new Logger({ name: 'discord-notify' });

const notifySchema = object({
  message: string().required('Message is required'),
  projectId: string().required('Project ID is required'),
  platformUserId: string().required('Platform User ID is required'),
  workspaceId: string().required('Workspace ID is required'),
  postUrl: string().required('Post URL is required'),
  author: string().optional(),
  sourcePlatform: string().required('Source Platform is required'),
  title: string().required('Title is required'),
  timestamp: number().optional(),
  rating: string().optional(),
  keyword: string().optional(),
  __triggered__from__workflow__: boolean().optional(),
});

/**
 * Read on request, not at import: these keys are optional (discordIntegration)
 */
const getDiscordEnvConfigs = () => ({
  client_id: validateEnv('NEXT_PUBLIC_DISCORD_CLIENT_ID'),
  client_secret: validateEnv('DISCORD_CLIENT_SECRET'),
  bot_token: validateEnv('DISCORD_BOT_TOKEN'),
});

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!isFeatureEnabled('discordIntegration')) {
    return res.status(503).json(getFeatureDisabledResponse('discordIntegration'));
  }

  if (req.method !== 'POST') {
    return res.status(405).json({
      type: responseTypes.UNSUPPORTED_METHOD,
      message: 'Method not allowed',
    });
  }

  try {
    const {
      message,
      postUrl,
      projectId,
      workspaceId,
      platformUserId,
      author,
      sourcePlatform,
      title,
      timestamp,
      rating,
      keyword,
      __triggered__from__workflow__,
    } = await notifySchema.validate(req.body, {
      abortEarly: true,
      stripUnknown: true,
    });

    const auth = await authorizeSocialPostRequest({
      req,
      res,
      projectId: projectId as ProjectId,
      workspaceId: workspaceId as WorkspaceId,
      triggeredFromWorkflow: __triggered__from__workflow__,
    });

    if (auth.type === 'unauthorized') {
      return res.status(401).json({
        type: responseTypes.UNAUTHORIZED,
        message: 'Unauthorized',
      });
    }

    if (auth.type === 'not_found' || auth.type === 'forbidden') {
      return sendAccessError(res, auth);
    }

    const userId = auth.type === 'user' ? auth.userId : undefined;

    const tokenData = await IntegrationTokenService.getToken<DiscordToken>({
      platformUserId,
      platform: 'discord',
      projectId: projectId as ProjectId,
      workspaceId: workspaceId as WorkspaceId,
    });

    if (!tokenData) {
      return res.status(401).json({ error: 'No Discord integration found. Please reconnect.' });
    }

    if (!__triggered__from__workflow__ && userId) {
      await sendServerProductAnalytics.trackSentNotification({
        userId,
        projectId: projectId as ProjectId,
        workspaceId: workspaceId as WorkspaceId,
        properties: {
          platformUserId,
          platform: 'discord',
        },
      });
    }

    const { accessToken, refreshToken, expiresAt, tokenType } = tokenData;
    let validAccessToken = accessToken;
    let currentTokenType = tokenType;

    if (!refreshToken) {
      return res.status(401).json({ error: 'No refresh token found. Please reconnect.' });
    }

    // If the token is expired, refresh it
    if (expiresAt && Date.now() >= expiresAt) {
      logger.info('Discord access token expired. Refreshing...');

      const refreshResponse = await axios.post(
        'https://discord.com/api/oauth2/token',
        new URLSearchParams({
          grant_type: 'refresh_token',
          refresh_token: refreshToken,
          client_id: getDiscordEnvConfigs().client_id,
          client_secret: getDiscordEnvConfigs().client_secret,
        }).toString(),
        {
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
          },
        }
      );

      if (refreshResponse.status !== 200) {
        return res.status(401).json({ error: 'Failed to refresh token. Please reauthenticate.' });
      }

      validAccessToken = refreshResponse.data.access_token;
      currentTokenType = refreshResponse.data.token_type;
      const updatedExpiresAt = Date.now() + refreshResponse.data.expires_in * 1000;

      // Update DB with the new token
      await IntegrationTokenService.saveToken({
        ...tokenData,
        accessToken: validAccessToken,
        tokenType: currentTokenType,
        expiresAt: updatedExpiresAt,
      } as DiscordToken);
    }

    const botToken = getDiscordEnvConfigs().bot_token;
    if (!botToken) {
      return res.status(500).json({ error: 'Discord bot token not configured' });
    }

    const formattedNotification = await NotificationsService.format({
      title: title || 'New Post',
      rating: rating as MentionRelevance['rating'],
      message,
      linkUrl: postUrl,
      sourcePlatform: sourcePlatform as MentionPlatform,
      author,
      destinationPlatform: 'discord',
      timestamp,
      keyword,
    });

    // Create a webhook
    const webhookResponse = await axios.post(
      `https://discord.com/api/webhooks/${tokenData.webhookId}/${tokenData.webhookToken}`,
      formattedNotification,
      {
        headers: {
          Authorization: `Bot ${botToken}`,
          'Content-Type': 'application/json',
        },
      }
    );

    return res.status(200).json({ success: true, data: webhookResponse.data });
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
