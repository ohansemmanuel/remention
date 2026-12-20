import axios from 'axios';
import { Logger } from 'tslog';
import { NextApiRequest, NextApiResponse } from 'next';

import { validateEnv } from '@app/utils/validateEnv';
import { isFeatureEnabled, getFeatureDisabledResponse } from '@app/utils/features';
import { sendServerProductAnalytics } from '@app/utils/sendServerProductAnalytics';
import { getOAuthErrorLog } from '@app/domains/Social/Social.utils/getOAuthErrorLog';
import { SlackToken } from '@app/domains/Integration/Integration.types/slack/SlackToken';
import { consumeOAuthCallbackState } from '@app/domains/Social/Social.utils/consumeOAuthCallbackState';
import { IntegrationTokenService } from '@app/domains/Integration/Integration.service/IntegrationToken.service';

const logger = new Logger({
  name: 'slack-auth',
});

/**
 * Read on request, not at import: these keys are optional (slackIntegration)
 */
const getSlackOAuthConfigs = () => ({
  clientSecret: validateEnv('SLACK_CLIENT_SECRET'),
  clientId: validateEnv('NEXT_PUBLIC_SLACK_CLIENT_ID'),
  redirectUri: validateEnv('NEXT_PUBLIC_SLACK_REDIRECT_URI'),
  tokenUrl: 'https://slack.com/api/oauth.v2.access',
});

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!isFeatureEnabled('slackIntegration')) {
    return res.status(503).json(getFeatureDisabledResponse('slackIntegration'));
  }

  logger.info('Slack auth request received', {
    endpoint: '/api/auth/slack',
    method: req.method,
    hasCode: Boolean(req.query.code),
    error: req.query.error,
  });

  try {
    const { code, state } = req.query;

    if (!code || !state) {
      return res.status(400).json({ error: 'Missing authorization code or state' });
    }

    const oauthState = await consumeOAuthCallbackState(req, res, 'slack');

    if (!oauthState) {
      logger.warn('Invalid, expired or already used OAuth state');
      return res.status(401).json({ message: 'Unauthorized user' });
    }

    const { workspaceId, userId, projectId } = oauthState;

    try {
      const response = await axios.post(
        getSlackOAuthConfigs().tokenUrl,
        new URLSearchParams({
          code: Array.isArray(code) ? code[0] : code,
          client_id: getSlackOAuthConfigs().clientId,
          client_secret: getSlackOAuthConfigs().clientSecret,
          redirect_uri: getSlackOAuthConfigs().redirectUri,
        }).toString(),
        {
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
          },
        }
      );

      const { data } = response;

      if (!data.ok) {
        logger.error('Slack OAuth error', {
          error: data.error,
          details: data,
        });
        return res.status(400).json({ error: data.error });
      }

      const token: Omit<SlackToken, 'createdAt' | 'updatedAt'> = {
        userId,
        projectId,
        workspaceId,
        expiresAt: null,
        platform: 'slack',
        teamId: data.team.id,
        teamName: data.team.name,
        accessToken: data.access_token,
        platformUserId: data.authed_user.id,
        platformUserName: `${data.team.name} - ${data.incoming_webhook.channel}`,
        incomingWebhook: {
          channel: data.incoming_webhook.channel,
          channelId: data.incoming_webhook.channel_id,
          url: data.incoming_webhook.url,
        },
      };

      // Save token to database
      await IntegrationTokenService.saveToken(token);

      await sendServerProductAnalytics.trackSocialAccountConnection({
        userId,
        workspaceId,
        projectId,
        properties: {
          platform: 'slack',
          platformUserId: data.authed_user.id,
          platformUsername: `${data.team.name} - ${data.incoming_webhook.channel}`,
        },
      });

      await sendServerProductAnalytics.flush();

      return res.send(`<script>
          window.opener.postMessage('slack-auth-success', '*');
          window.close();
        </script>
      `);
    } catch (error) {
      logger.error('Slack OAuth error', getOAuthErrorLog(error));
      return res.status(500).json({ error: 'Failed to fetch access token' });
    }
  } catch (error) {
    logger.error('Slack OAuth error', getOAuthErrorLog(error));
    return res.status(500).json({ message: 'Internal server error' });
  }
}
