import { Logger } from 'tslog';
import { NextApiRequest, NextApiResponse } from 'next';
import { User, verifyIdToken, getUserFromCookies } from 'next-firebase-auth';

import { initializeAuth } from '@app/utils/initializeAuth';
import { isSignupRestricted } from '@app/utils/signupAllowlist';
import { UserId } from '@app/domains/User/User.types/UserId';
import { WorkspaceMemberService } from '@app/domains/Workspace/Workspace.service/WorkspaceMemberService';

initializeAuth();

const log = new Logger({ name: 'validateSecretRequest' });

type Callback = (user: User | undefined) => void;

const isProductionDatabaseCallInDevelopment = () => {
  if (process.env.NODE_ENV === 'development' && !process.env.FIRESTORE_EMULATOR_HOST) {
    log.error('Please do not call the production database. Set up your local emulator.');
    return true;
  }

  return false;
};

const verifyBearerToken = async (authorization: string): Promise<User | undefined> => {
  const token = authorization.replace(/^Bearer /, '');

  try {
    const user = await verifyIdToken(token);

    return user.id ? user : undefined;
  } catch (error) {
    log.warn('Invalid auth token', error);
    return undefined;
  }
};

/**
 * The user named by an `Authorization: Bearer <Firebase ID token>` header, ignoring
 * the auth cookie. Undefined when there is no header or the token is invalid.
 * For routes that must act on the account the client just signed in to, even if a
 * session cookie for another account is still around.
 */
export const getBearerTokenUser = async (req: NextApiRequest): Promise<User | undefined> => {
  if (isProductionDatabaseCallInDevelopment() || !req.headers.authorization) {
    return undefined;
  }

  return verifyBearerToken(req.headers.authorization);
};

/**
 * The signed-in user from the auth cookie, falling back to an
 * `Authorization: Bearer <Firebase ID token>` header. Undefined when unauthenticated.
 */
const getRequestUser = async (req: NextApiRequest): Promise<User | undefined> => {
  if (isProductionDatabaseCallInDevelopment()) {
    return undefined;
  }

  try {
    const userFromCookies = await getUserFromCookies({ req, includeToken: true });

    if (userFromCookies?.id) {
      return userFromCookies;
    }
  } catch (cookieError) {
    log.debug('Cookie auth failed, trying token auth', cookieError);
  }

  if (!req.headers.authorization) {
    return undefined;
  }

  return verifyBearerToken(req.headers.authorization);
};

/**
 * Anyone can create a Firebase Auth account straight from the client SDK, bypassing
 * the app's sign-up flow. Unless sign-up is open (OPEN_SIGNUP=true without
 * ALLOWED_SIGNUP_EMAILS), only accounts that went through it, and so belong to a
 * workspace, may use the API. The membership lookup is cached in Redis.
 */
const hasWorkspaceMembership = async (userId: UserId) => {
  const memberships = await WorkspaceMemberService.getWorkspaceMemberships(userId);
  return memberships.length > 0;
};

/**
 * Resolves the signed-in user for an API route.
 *
 * It never sends a response: it calls `cb` with the user, or with `undefined`
 * when the request isn't authenticated (or, unless sign-up is open, the account
 * has no workspace), and the route handler responds with a 401.
 */
export const validateSecretRequest = async (
  req: NextApiRequest,
  _res: NextApiResponse,
  cb: Callback
) => {
  const user = await getRequestUser(req);

  if (!user?.id) {
    return cb(undefined);
  }

  if (isSignupRestricted() && !(await hasWorkspaceMembership(user.id as UserId))) {
    log.warn('Rejected request from an account without a workspace (sign-up is not open)', {
      userId: user.id,
    });
    return cb(undefined);
  }

  return cb(user);
};

/**
 * Like `validateSecretRequest`, but doesn't require workspace membership.
 * Only for routes that grant membership themselves, e.g. accepting a workspace invite.
 */
export const validateSecretRequestWithoutWorkspace = async (
  req: NextApiRequest,
  _res: NextApiResponse,
  cb: Callback
) => cb(await getRequestUser(req));
