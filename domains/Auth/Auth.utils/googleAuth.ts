import axios, { AxiosError } from 'axios';
import { getAuth, signOut } from 'firebase/auth';

import { isRecord } from '@app/utils/isRecord';
import { responseTypes } from '@app/constants/server';

export type PendingGoogleCredential = {
  providerId: string;
  idToken?: string;
  accessToken?: string;
};

const pendingCredentialStorageKey = 'auth:pending-google-credential';

type PendingCredentialStorage = {
  email: string;
  credential: PendingGoogleCredential;
};

const normalizeEmail = (email: string) => email.trim().toLowerCase();

const readPendingCredential = (): PendingCredentialStorage | null => {
  if (typeof window === 'undefined') {
    return null;
  }

  try {
    const stored = window.sessionStorage.getItem(pendingCredentialStorageKey);
    if (!stored) {
      return null;
    }

    const parsed = JSON.parse(stored) as PendingCredentialStorage;
    if (!parsed?.email || !parsed?.credential) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
};

export const storePendingGoogleCredential = async ({
  email,
  credential,
}: {
  email: string;
  credential: PendingGoogleCredential;
}) => {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    const payload: PendingCredentialStorage = {
      email: normalizeEmail(email),
      credential,
    };

    window.sessionStorage.setItem(pendingCredentialStorageKey, JSON.stringify(payload));
  } catch {}
};

/**
 * Drops a Google credential stored for account linking (e.g. on sign-out)
 */
export const clearPendingGoogleCredential = () => {
  try {
    window.sessionStorage.removeItem(pendingCredentialStorageKey);
  } catch {
    // Storage unavailable: nothing was stored
  }
};

export const consumePendingGoogleCredential = async (
  email?: string
): Promise<PendingGoogleCredential | null> => {
  if (typeof window === 'undefined') {
    return null;
  }

  const pending = readPendingCredential();
  if (!pending) {
    return null;
  }

  if (email && pending.email !== normalizeEmail(email)) {
    return null;
  }

  window.sessionStorage.removeItem(pendingCredentialStorageKey);
  return pending.credential;
};

const getApiErrorBody = (error: unknown) => {
  const data = error instanceof AxiosError ? error.response?.data : undefined;

  return {
    type: isRecord(data) && typeof data.type === 'string' ? data.type : undefined,
    message: isRecord(data) && typeof data.message === 'string' ? data.message : undefined,
  };
};

/**
 * The API refused to create the account: sign-up is closed or the email isn't allowlisted
 */
export const isSignupNotAllowedError = (error: unknown) =>
  getApiErrorBody(error).type === responseTypes.SIGNUP_NOT_ALLOWED;

/**
 * Notification content for a failed sign-up / account setup API call
 */
export const getAccountSetupErrorNotification = (error: AxiosError, fallbackTitle: string) => ({
  title: isSignupNotAllowedError(error) ? 'Sign-up is restricted' : fallbackTitle,
  message: getApiErrorBody(error).message || 'Please try again later',
});

export const completeGoogleSignup = async ({
  idToken,
  inviteCode,
  redemptionCode,
}: {
  idToken: string;
  inviteCode?: string;
  redemptionCode?: string;
}) => {
  try {
    await axios.post(
      '/api/auth/google/complete',
      {
        inviteCode,
        redemptionCode,
      },
      {
        headers: {
          Authorization: `Bearer ${idToken}`,
        },
      }
    );
  } catch (error) {
    // The server deleted the account the Google popup just created: sign out locally too
    if (isSignupNotAllowedError(error)) {
      await signOut(getAuth());
    }

    throw error;
  }
};
