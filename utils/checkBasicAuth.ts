import { Logger } from 'tslog';
import { NextApiRequest } from 'next';
import { createHash, timingSafeEqual } from 'crypto';

const log = new Logger({ name: 'checkBasicAuth' });

/**
 * Compares two strings in constant time. Both values are hashed first so
 * inputs of different lengths can be compared without leaking their length.
 */
const safeEqual = (a: string, b: string) =>
  timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());

/**
 * Validates basic authentication for admin endpoints.
 * Requires ADMIN_USERNAME and ADMIN_PASSWORD environment variables to be set.
 *
 * @param req - Next.js API request object
 * @returns boolean indicating if authentication is valid
 */
export const checkBasicAuth = (req: NextApiRequest): boolean => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Basic ')) {
    return false;
  }

  const credentials = Buffer.from(authHeader.slice(6), 'base64').toString('utf-8');
  const separatorIndex = credentials.indexOf(':');

  if (separatorIndex === -1) {
    return false;
  }

  // Basic auth splits on the first colon only: passwords may contain colons
  const username = credentials.slice(0, separatorIndex);
  const password = credentials.slice(separatorIndex + 1);

  const adminUsername = process.env.ADMIN_USERNAME;
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (!adminUsername || !adminPassword) {
    log.error('ADMIN_USERNAME or ADMIN_PASSWORD environment variables not set');
    return false;
  }

  const isUsernameValid = safeEqual(username, adminUsername);
  const isPasswordValid = safeEqual(password, adminPassword);

  return isUsernameValid && isPasswordValid;
};
