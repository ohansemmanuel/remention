/**
 * Who may create an account on this instance.
 *
 * - `ALLOWED_SIGNUP_EMAILS` set: a comma-separated list of exact emails
 *   (`jane@example.com`) and/or whole domains (`@example.com`). Only matching
 *   emails can sign up (mode `allowlist`).
 * - Otherwise `OPEN_SIGNUP=true`: anyone can sign up (mode `open`).
 * - Otherwise sign-up is closed (mode `closed`, the default). The only new
 *   account allowed is the very first one on a fresh install (the owner), see
 *   `utils/signupGate.ts`.
 *
 * People who join through a workspace invite link don't need to match in any
 * mode: the invite code admits them.
 *
 * Matching is case-insensitive. A domain entry matches that exact domain only,
 * not its subdomains.
 */
export type SignupMode = 'open' | 'allowlist' | 'closed';

const parseAllowlist = (value: string | undefined) =>
  (value ?? '')
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter((entry) => entry.length > 0);

export const getSignupAllowlist = () => parseAllowlist(process.env.ALLOWED_SIGNUP_EMAILS);

export const isOpenSignupEnabled = () => process.env.OPEN_SIGNUP?.trim().toLowerCase() === 'true';

/**
 * An allowlist wins over `OPEN_SIGNUP`: listing emails is the narrower, explicit choice.
 */
export const getSignupMode = (): SignupMode => {
  if (getSignupAllowlist().length > 0) {
    return 'allowlist';
  }

  return isOpenSignupEnabled() ? 'open' : 'closed';
};

/**
 * True unless anyone may sign up. Restricted instances also require every API
 * caller to belong to a workspace (see `middleware/validateSecretRequest.ts`).
 */
export const isSignupRestricted = () => getSignupMode() !== 'open';

/**
 * Entries that are neither `name@domain` nor `@domain`, and so never match
 */
export const getInvalidSignupAllowlistEntries = () =>
  getSignupAllowlist().filter((entry) => {
    const atIndex = entry.indexOf('@');
    return atIndex === -1 || atIndex !== entry.lastIndexOf('@') || atIndex === entry.length - 1;
  });

/**
 * Whether the configuration alone lets this email sign up. Always false in
 * `closed` mode; the first-account exception lives in `utils/signupGate.ts`.
 */
export const isEmailAllowedToSignUp = (email: string) => {
  const mode = getSignupMode();

  if (mode === 'open') {
    return true;
  }

  if (mode === 'closed') {
    return false;
  }

  const normalizedEmail = email.trim().toLowerCase();
  const domain = normalizedEmail.slice(normalizedEmail.lastIndexOf('@'));

  return getSignupAllowlist().some((entry) =>
    entry.startsWith('@') ? entry === domain : entry === normalizedEmail
  );
};

const ALLOWLIST_MESSAGE =
  'Sign-up on this instance is limited to approved email addresses. Ask the administrator to add yours, or join through a workspace invite link.';

const CLOSED_MESSAGE =
  'Sign-up on this instance is closed. Ask the administrator for a workspace invite link, or to open sign-up with ALLOWED_SIGNUP_EMAILS or OPEN_SIGNUP=true.';

/**
 * Message shown to someone whose sign-up was refused
 */
export const getSignupNotAllowedMessage = () =>
  getSignupMode() === 'closed' ? CLOSED_MESSAGE : ALLOWLIST_MESSAGE;
