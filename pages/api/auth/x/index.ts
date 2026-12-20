import axios from 'axios';
import { Logger } from 'tslog';
import { NextApiRequest, NextApiResponse } from 'next';

import { validateEnv } from '@app/utils/validateEnv';
import { XToken } from '@app/domains/Social/Social.types/SocialToken';
import { SocialTokenService } from '@app/domains/Social/Social.service';
import { sendServerProductAnalytics } from '@app/utils/sendServerProductAnalytics';
import { isFeatureEnabled, getFeatureDisabledResponse } from '@app/utils/features';
import { getOAuthErrorLog } from '@app/domains/Social/Social.utils/getOAuthErrorLog';
import { consumeOAuthCallbackState } from '@app/domains/Social/Social.utils/consumeOAuthCallbackState';

const logger = new Logger({
  name: 'x-auth',
});

/**
 * Read on request, not at import: these keys are optional (xIntegration)
 */
const getXOAuthConfigs = () => ({
  clientId: validateEnv('NEXT_PUBLIC_X_CLIENT_ID'),
  clientSecret: validateEnv('X_CLIENT_SECRET'),
  redirectUri: validateEnv('NEXT_PUBLIC_X_REDIRECT_URI'),
  tokenUrl: 'https://api.x.com/2/oauth2/token',
});

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!isFeatureEnabled('xIntegration')) {
    return res.status(503).json(getFeatureDisabledResponse('xIntegration'));
  }

  logger.info('X auth request received', {
    endpoint: '/api/auth/x',
    method: req.method,
    hasCode: Boolean(req.query.code),
    error: req.query.error,
  });

  try {
    const { code, state } = req.query;

    if (!code || !state) {
      return res.status(400).json({ error: 'Missing required parameters' });
    }

    const oauthState = await consumeOAuthCallbackState(req, res, 'x');

    if (!oauthState) {
      logger.warn('Invalid, expired or already used OAuth state');
      return res.status(401).json({ message: 'Unauthorized user' });
    }

    const { workspaceId, userId, projectId, codeVerifier } = oauthState;

    if (!codeVerifier) {
      logger.warn('OAuth state has no PKCE code verifier');
      return res.status(401).json({ message: 'Unauthorized user' });
    }

    const body = new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: getXOAuthConfigs().clientId,
      client_secret: getXOAuthConfigs().clientSecret,
      code: Array.isArray(code) ? code[0] : code,
      redirect_uri: getXOAuthConfigs().redirectUri,
      code_verifier: codeVerifier,
    }).toString();

    try {
      const response = await axios.post(getXOAuthConfigs().tokenUrl, body, {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Authorization: `Basic ${Buffer.from(
            `${getXOAuthConfigs().clientId}:${getXOAuthConfigs().clientSecret}`
          ).toString('base64')}`,
        },
      });

      const { data } = response;

      if (data.error) {
        return res.status(400).json({ error: data.error });
      }

      // Get X user info with required scopes
      const userResponse = await axios.get('https://api.twitter.com/2/users/me', {
        headers: {
          Authorization: `Bearer ${data.access_token}`,
        },
        params: {
          'user.fields': 'id,username,name',
        },
      });

      // Save token to database
      await SocialTokenService.saveToken<XToken>({
        userId,
        projectId,
        workspaceId,
        platform: 'x',
        accessToken: data.access_token,
        refreshToken: data.refresh_token,
        platformUserId: userResponse.data.data.id,
        platformUserName: userResponse.data.data.username,
        expiresAt: Date.now() + data.expires_in * 1000,
      });

      await sendServerProductAnalytics.trackSocialAccountConnection({
        userId,
        projectId,
        workspaceId,
        properties: {
          platform: 'x',
          platformUserId: userResponse.data.data.id,
          platformUsername: userResponse.data.data.username,
        },
      });

      await sendServerProductAnalytics.flush();

      return res.send(`
        <script>
          window.opener.postMessage('x-auth-success', '*');
          window.close();
        </script>
      `);
    } catch (error) {
      logger.error('Token or user info fetch error:', getOAuthErrorLog(error));
      return res.status(500).json({ error: 'Failed to fetch access token or user info' });
    }
  } catch (error) {
    logger.error('General error:', getOAuthErrorLog(error));
    return res.status(500).json({ message: 'Internal server error' });
  }
}
