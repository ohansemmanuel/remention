import { Logger } from 'tslog';

import {
  getSignupMode,
  isEmailAllowedToSignUp,
  getSignupNotAllowedMessage,
} from './signupAllowlist';

const log = new Logger({ name: 'signup-gate' });

export type SignupAccess =
  | { type: 'allowed'; isFirstAccount: boolean }
  | { type: 'blocked'; message: string };

type ResolveSignupAccessParams = {
  email: string;
  /**
   * Allowlisted sign-ups need a verified email, so an unverified account can't
   * claim an allowlisted address (Google sign-in passes the real value)
   */
  isEmailVerified?: boolean;
  /**
   * Claims the owner slot on a brand-new instance (`utils/firstAccountClaim.ts`).
   * Injected so the decision can be tested without Firestore.
   */
  claimFirstAccount: (email: string) => Promise<boolean>;
};

/**
 * Decides whether a new account (one not joining through an invite) may be created.
 *
 * - `open`: everyone.
 * - `allowlist`: matching, verified emails.
 * - `closed` (default): nobody, except the first account on a fresh install,
 *   which becomes the owner. The claim is atomic and can't happen twice.
 */
export const resolveSignupAccess = async ({
  email,
  isEmailVerified = true,
  claimFirstAccount,
}: ResolveSignupAccessParams): Promise<SignupAccess> => {
  const mode = getSignupMode();

  if (mode === 'open') {
    return { type: 'allowed', isFirstAccount: false };
  }

  if (mode === 'allowlist') {
    if (isEmailVerified && isEmailAllowedToSignUp(email)) {
      return { type: 'allowed', isFirstAccount: false };
    }

    log.warn('Sign-up blocked by ALLOWED_SIGNUP_EMAILS');
    return { type: 'blocked', message: getSignupNotAllowedMessage() };
  }

  if (await claimFirstAccount(email)) {
    log.info(
      'Sign-up is closed, but this is the first account on the instance: it becomes the owner'
    );
    return { type: 'allowed', isFirstAccount: true };
  }

  log.warn('Sign-up blocked: sign-up is closed (set ALLOWED_SIGNUP_EMAILS or OPEN_SIGNUP=true)');
  return { type: 'blocked', message: getSignupNotAllowedMessage() };
};
