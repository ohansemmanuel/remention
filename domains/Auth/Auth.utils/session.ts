import posthog from 'posthog-js';
import { Crisp } from 'crisp-sdk-web';
import { User, getAuth, signOut } from 'firebase/auth';

import { SESSION_STORAGE_KEYS } from '@app/constants/ui';
import { CRISP_WEBSITE_ID } from '@app/constants/publicTokens';
import { AUTH_API_ROUTES, ROUTES } from '@app/constants/routes';

import { clearPendingGoogleCredential } from './googleAuth';

/**
 * Sets the server session cookie for a user who just signed in on the client.
 *
 * next-firebase-auth makes the same call when the Firebase user changes, but
 * asynchronously: navigating to a server-rendered page before it finishes sends
 * the request without a cookie, and the page redirects back to the login page.
 * Await this before navigating after a sign-up or sign-in.
 */
export const createServerSession = async (user: User) => {
  const idToken = await user.getIdToken();

  const response = await fetch(AUTH_API_ROUTES.login, {
    method: 'POST',
    headers: { Authorization: idToken },
    credentials: 'include',
  });

  if (!response.ok) {
    throw new Error(`Could not create the session (status ${response.status})`);
  }
};

/**
 * Per-user state the browser keeps outside the page: third-party chat and
 * analytics identities, and session-scoped app data
 */
const clearClientUserState = () => {
  clearPendingGoogleCredential();

  try {
    Object.values(SESSION_STORAGE_KEYS).forEach((key) => window.sessionStorage.removeItem(key));
  } catch {
    // Storage can be unavailable (e.g. blocked by the browser): nothing to clear
  }

  try {
    if (CRISP_WEBSITE_ID) {
      Crisp.session.reset(false);
    }

    if (process.env.NEXT_PUBLIC_POSTHOG_KEY) {
      posthog.reset();
    }
  } catch {
    // A third-party widget failing to reset must not block signing out
  }
};

/**
 * Signs the user out everywhere: the Firebase client, the server session cookie
 * and per-user browser state. Ends with a full page load of the login page, so no
 * in-memory data (React Query cache, page props) survives for the next user of
 * this browser.
 */
export const signOutAndClearSession = async () => {
  try {
    await signOut(getAuth());
  } finally {
    // Don't rely on a mounted `withUser` page to clear the cookie
    await fetch(AUTH_API_ROUTES.logout, { method: 'POST', credentials: 'include' }).catch(
      () => undefined
    );

    clearClientUserState();
    window.location.assign(ROUTES.login);
  }
};
