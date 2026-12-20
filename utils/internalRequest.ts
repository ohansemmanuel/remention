import { NextApiRequest } from 'next';
import { createHmac, timingSafeEqual } from 'crypto';

const INTERNAL_TOKEN_HEADER = 'x-remention-internal-token';
const INTERNAL_TOKEN_LABEL = 'remention-internal-api-request';

/**
 * A token derived from the cookie signing secrets, so server-to-server calls
 * (workflows calling API routes) need no extra env var. Accepts tokens from the
 * previous secret too, so in-flight requests survive a secret rotation.
 */
const getInternalTokens = () =>
  [process.env.COOKIE_SECRET_CURRENT, process.env.COOKIE_SECRET_PREVIOUS]
    .filter((secret): secret is string => Boolean(secret))
    .map((secret) => createHmac('sha256', secret).update(INTERNAL_TOKEN_LABEL).digest('hex'));

/**
 * Headers that mark a request as coming from this server (e.g. a workflow step
 * calling `/api/social/x/post`). Check them with `isInternalRequest`.
 */
export const getInternalRequestHeaders = (): Record<string, string> => {
  const [token] = getInternalTokens();

  if (!token) {
    throw new Error('COOKIE_SECRET_CURRENT is required to sign internal API requests');
  }

  return { [INTERNAL_TOKEN_HEADER]: token };
};

/**
 * True when the request carries a valid internal token (see `getInternalRequestHeaders`)
 */
export const isInternalRequest = (req: NextApiRequest) => {
  const received = req.headers[INTERNAL_TOKEN_HEADER];

  if (typeof received !== 'string') {
    return false;
  }

  const receivedBuffer = Buffer.from(received);

  return getInternalTokens().some((token) => {
    const tokenBuffer = Buffer.from(token);

    return (
      tokenBuffer.length === receivedBuffer.length && timingSafeEqual(tokenBuffer, receivedBuffer)
    );
  });
};
