import axios from 'axios';
import { Logger } from 'tslog';
import { NextApiRequest, NextApiResponse } from 'next';

import { validateEnv } from '@app/utils/validateEnv';
import { SocialTokenService } from '@app/domains/Social/Social.service';
import { RedditService } from '@app/domains/Social/Social.service/Reddit';
import { RedditToken } from '@app/domains/Social/Social.types/SocialToken';
import { isFeatureEnabled, getFeatureDisabledResponse } from '@app/utils/features';
import { sendServerProductAnalytics } from '@app/utils/sendServerProductAnalytics';
import { getOAuthErrorLog } from '@app/domains/Social/Social.utils/getOAuthErrorLog';
import { WarmupScheduleService } from '@app/domains/WarmupSchedule/WarmupSchedule.services';
import { consumeOAuthCallbackState } from '@app/domains/Social/Social.utils/consumeOAuthCallbackState';

const logger = new Logger({
  name: 'reddit-auth',
});

const redditService = new RedditService();

/**
 * Read on request, not at import: these keys are optional (redditIntegration)
 */
const getRedditOAuthConfigs = () => ({
  clientSecret: validateEnv('REDDIT_CLIENT_SECRET'),
  clientId: validateEnv('NEXT_PUBLIC_REDDIT_CLIENT_ID'),
  redirectUri: validateEnv('NEXT_PUBLIC_REDDIT_REDIRECT_URI'),
  tokenUrl: 'https://www.reddit.com/api/v1/access_token',
});

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!isFeatureEnabled('redditIntegration')) {
    return res.status(503).json(getFeatureDisabledResponse('redditIntegration'));
  }

  logger.info('Reddit auth request received', {
    endpoint: '/api/auth/reddit',
    method: req.method,
    hasCode: Boolean(req.query.code),
    error: req.query.error,
  });

  try {
    const { code, state } = req.query;

    if (!code || !state) {
      return res.status(400).json({ error: 'Missing authorization code or state' });
    }

    const oauthState = await consumeOAuthCallbackState(req, res, 'reddit');

    if (!oauthState) {
      logger.warn('Invalid, expired or already used OAuth state');
      return res.status(401).json({ message: 'Unauthorized user' });
    }

    const { workspaceId, userId, projectId } = oauthState;

    const authHeader = `Basic ${Buffer.from(
      `${getRedditOAuthConfigs().clientId}:${getRedditOAuthConfigs().clientSecret}`
    ).toString('base64')}`;

    const body = new URLSearchParams({
      grant_type: 'authorization_code',
      code: Array.isArray(code) ? code[0] : code,
      redirect_uri: getRedditOAuthConfigs().redirectUri,
    }).toString();

    try {
      const response = await axios.post(getRedditOAuthConfigs().tokenUrl, body, {
        headers: {
          Authorization: authHeader,
          'User-Agent': 'Remention/1.0',
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      });

      const { data } = response;

      if (data.error) {
        return res.status(400).json({ error: data.error });
      }

      const userAccountInfo = await redditService.getUserInfo({
        accessToken: data.access_token,
      });

      await WarmupScheduleService.createRedditWarmupSchedule({
        platformUserId: userAccountInfo.id,
        startingKarma: userAccountInfo.totalKarma,
        warmupType: 'default',
      });

      await SocialTokenService.saveToken<RedditToken>({
        userId,
        projectId,
        workspaceId,
        platform: 'reddit',
        accessToken: data.access_token,
        refreshToken: data.refresh_token,
        platformUserId: userAccountInfo.id,
        platformUserName: userAccountInfo.username,
        expiresAt: Date.now() + data.expires_in * 1000,
      });

      await sendServerProductAnalytics.trackSocialAccountConnection({
        userId,
        workspaceId,
        projectId,
        properties: {
          platform: 'reddit',
          platformUserId: userAccountInfo.id,
          platformUsername: userAccountInfo.username,
        },
      });

      await sendServerProductAnalytics.flush();

      return res.send(`
        <script>
          window.opener.postMessage('reddit-auth-success', '*');
          window.close();
        </script>
      `);
    } catch (error) {
      logger.error('Reddit OAuth error', getOAuthErrorLog(error));
      return res.status(500).json({ error: 'Failed to fetch access token' });
    }
  } catch (error) {
    logger.error('Reddit OAuth error', getOAuthErrorLog(error));
    return res.status(500).json({ message: 'Internal server error' });
  }
}
