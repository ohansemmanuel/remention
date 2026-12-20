import { TLSSocket } from 'tls';
import { NextApiRequest, NextApiResponse } from 'next';
import { createHash, randomBytes, timingSafeEqual } from 'crypto';

import type { OAuthStatePlatform } from '../Social.service/OAuthStateService';

/**
 * Binds an OAuth `state` to the browser that started the flow (login/account-linking
 * CSRF protection): issuing a state sets a short-lived HttpOnly cookie holding a random
 * nonce, the state record keeps only its SHA-256 hash, and the callback must present
 * the matching cookie. A state lured into someone else's browser is then useless.
 *
 * The cookie is SameSite=Lax so it is sent on the provider's top-level redirect back
 * to /api/auth/<platform>.
 */

const COOKIE_PATH = '/api/auth';
const COOKIE_MAX_AGE_SECONDS = 60 * 15;

const getCookieName = (platform: OAuthStatePlatform) => `remention_oauth_${platform}`;

export const hashBrowserNonce = (nonce: string) => createHash('sha256').update(nonce).digest('hex');

export const createBrowserNonce = () => {
  const nonce = randomBytes(32).toString('base64url');

  return { nonce, nonceHash: hashBrowserNonce(nonce) };
};

/**
 * Constant-time check that the cookie nonce matches the hash stored with the state
 */
export const browserNonceMatches = (nonce: string | undefined, expectedHash: string) => {
  if (!nonce) {
    return false;
  }

  const actual = Buffer.from(hashBrowserNonce(nonce), 'hex');
  const expected = Buffer.from(expectedHash, 'hex');

  return actual.length === expected.length && timingSafeEqual(actual, expected);
};

const isSecureRequest = (req: NextApiRequest) => {
  const forwardedProto = req.headers['x-forwarded-proto'];
  const proto = Array.isArray(forwardedProto) ? forwardedProto[0] : forwardedProto;

  if (proto) {
    return proto.split(',')[0].trim() === 'https';
  }

  return req.socket instanceof TLSSocket && req.socket.encrypted;
};

const appendSetCookie = (res: NextApiResponse, cookie: string) => {
  const existing = res.getHeader('Set-Cookie');
  const cookies = Array.isArray(existing)
    ? existing
    : typeof existing === 'string'
    ? [existing]
    : [];

  res.setHeader('Set-Cookie', [...cookies, cookie]);
};

const serializeCookie = (req: NextApiRequest, name: string, value: string, maxAge: number) =>
  [
    `${name}=${value}`,
    `Path=${COOKIE_PATH}`,
    `Max-Age=${maxAge}`,
    'HttpOnly',
    'SameSite=Lax',
    ...(isSecureRequest(req) ? ['Secure'] : []),
  ].join('; ');

export const setBrowserNonceCookie = (
  req: NextApiRequest,
  res: NextApiResponse,
  platform: OAuthStatePlatform,
  nonce: string
) => {
  appendSetCookie(
    res,
    serializeCookie(req, getCookieName(platform), nonce, COOKIE_MAX_AGE_SECONDS)
  );
};

export const readBrowserNonceCookie = (req: NextApiRequest, platform: OAuthStatePlatform) =>
  req.cookies[getCookieName(platform)];

export const clearBrowserNonceCookie = (
  req: NextApiRequest,
  res: NextApiResponse,
  platform: OAuthStatePlatform
) => {
  appendSetCookie(res, serializeCookie(req, getCookieName(platform), '', 0));
};
