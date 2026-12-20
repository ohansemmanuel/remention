import { NextApiRequest } from 'next';

/**
 * Best-effort client IP for rate limiting. On Vercel `x-real-ip` and the first
 * `x-forwarded-for` entry are set by the platform.
 */
export const getClientIp = (req: NextApiRequest) => {
  const realIp = req.headers['x-real-ip'];

  if (typeof realIp === 'string' && realIp) {
    return realIp;
  }

  const forwardedFor = req.headers['x-forwarded-for'];
  const forwarded = Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor;
  const firstForwarded = forwarded?.split(',')[0]?.trim();

  return firstForwarded || req.socket.remoteAddress || 'unknown';
};
