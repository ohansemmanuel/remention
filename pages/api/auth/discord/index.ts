import { Logger } from 'tslog';
import axios, { AxiosError } from 'axios';
import { NextApiRequest, NextApiResponse } from 'next';

import { validateEnv } from '@app/utils/validateEnv';
import { isFeatureEnabled, getFeatureDisabledResponse } from '@app/utils/features';
import { sendServerProductAnalytics } from '@app/utils/sendServerProductAnalytics';
import { DiscordToken } from '@app/domains/Integration/Integration.types/discord/DiscordToken';
import { consumeOAuthCallbackState } from '@app/domains/Social/Social.utils/consumeOAuthCallbackState';
import { IntegrationTokenService } from '@app/domains/Integration/Integration.service/IntegrationToken.service';

const logger = new Logger({
  name: 'discord-auth',
});

/**
 * Read on request, not at import: these keys are optional (discordIntegration)
 */
const getDiscordOAuthConfigs = () => ({
  clientSecret: validateEnv('DISCORD_CLIENT_SECRET'),
  clientId: validateEnv('NEXT_PUBLIC_DISCORD_CLIENT_ID'),
  redirectUri: validateEnv('NEXT_PUBLIC_DISCORD_REDIRECT_URI'),
  tokenUrl: 'https://discord.com/api/oauth2/token',
  botToken: validateEnv('DISCORD_BOT_TOKEN'),
});

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!isFeatureEnabled('discordIntegration')) {
    return res.status(503).json(getFeatureDisabledResponse('discordIntegration'));
  }

  logger.info('Discord auth request received', {
    endpoint: '/api/auth/discord',
    method: req.method,
    hasCode: Boolean(req.query.code),
    error: req.query.error,
  });

  try {
    const { code, state } = req.query;

    if (!code || !state) {
      return res.status(400).json({ error: 'Missing authorization code or state' });
    }

    const oauthState = await consumeOAuthCallbackState(req, res, 'discord');

    if (!oauthState) {
      logger.warn('Invalid, expired or already used OAuth state');
      return res.status(401).json({ message: 'Unauthorized user' });
    }

    const { workspaceId, userId, projectId } = oauthState;

    try {
      // Exchange code for token
      const tokenResponse = await axios.post(
        getDiscordOAuthConfigs().tokenUrl,
        new URLSearchParams({
          code: Array.isArray(code) ? code[0] : code,
          client_id: getDiscordOAuthConfigs().clientId,
          client_secret: getDiscordOAuthConfigs().clientSecret,
          redirect_uri: getDiscordOAuthConfigs().redirectUri,
          grant_type: 'authorization_code',
        }).toString(),
        {
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
          },
        }
      );

      const tokenData = tokenResponse.data;

      const { guild } = tokenData;

      if (!guild) {
        return res.status(400).json({ error: 'No Discord guilds found for this user' });
      }

      const { channel_id: channelId, id: webhookId, token: webhookToken } = tokenData.webhook;

      let channelName = 'unknown';
      let hasFullAccess = false;

      try {
        /**
         * Fetch channel details from Discord API
         * This can fail if channel is private and bot is not a member of the channel
         */
        const channelResponse = await axios.get(
          `https://discord.com/api/v10/channels/${channelId}`,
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

      const token: Omit<DiscordToken, 'createdAt' | 'updatedAt'> = {
        userId,
        projectId,
        workspaceId,
        webhookId,
        webhookToken,
        hasFullAccess,
        guildId: guild.id,
        platform: 'discord',
        guildName: guild.name,
        platformUserId: guild.id,
        accessToken: tokenData.access_token,
        refreshToken: tokenData.refresh_token,
        platformUserName: `${guild.name} - #${channelName}`,
        channelInfo: {
          channelId,
          channelName,
        },
        expiresAt: tokenData.expires_in ? Date.now() + tokenData.expires_in * 1000 : null,
        tokenType: tokenData.token_type,
      };

      // Save token to database
      await IntegrationTokenService.saveToken(token);

      await sendServerProductAnalytics.trackSocialAccountConnection({
        userId,
        projectId,
        workspaceId,
        properties: {
          platform: 'discord',
          platformUserId: guild.id,
          platformUsername: `${guild.name} - #${channelName}`,
        },
      });

      await sendServerProductAnalytics.flush();

      return res.send(`<script>
          window.opener.postMessage('discord-auth-success', '*');
          window.close();
        </script>
      `);
    } catch (error: any) {
      logger.error('Discord OAuth error', {
        error: error.response?.data || error.message,
      });
      return res.status(400).json({ error: error.response?.data?.error || 'OAuth error' });
    }
  } catch (error: any) {
    logger.error('Discord auth error', {
      error: error.message,
    });
    return res.status(500).json({ error: 'Internal server error' });
  }
}
