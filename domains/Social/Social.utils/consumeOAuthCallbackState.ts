import { NextApiRequest, NextApiResponse } from 'next';

import { OAuthStatePlatform, OAuthStateService } from '../Social.service/OAuthStateService';
import { clearBrowserNonceCookie, readBrowserNonceCookie } from './oauthBrowserBinding';

/**
 * For OAuth callbacks (`/api/auth/<platform>`): consumes the `state` from the query,
 * requiring the browser-binding cookie set when the state was issued, then clears
 * that cookie. Returns null when the state is invalid or was issued to another browser.
 */
export const consumeOAuthCallbackState = (
  req: NextApiRequest,
  res: NextApiResponse,
  platform: OAuthStatePlatform
) => {
  const browserNonce = readBrowserNonceCookie(req, platform);

  clearBrowserNonceCookie(req, res, platform);

  return OAuthStateService.consumeState({ state: req.query.state, platform, browserNonce });
};
