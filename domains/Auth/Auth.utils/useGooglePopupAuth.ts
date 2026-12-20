import {
  User,
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  getAdditionalUserInfo,
} from 'firebase/auth';
import { FirebaseError } from 'firebase/app';
import { useEffect, useRef, useState } from 'react';

import type { PendingGoogleCredential } from './googleAuth';

type GoogleAuthHandlers = {
  onSuccess: (params: { user: User; idToken: string; isNewUser: boolean }) => Promise<void> | void;
  onAccountExists?: (params: {
    email: string;
    credential: PendingGoogleCredential;
  }) => Promise<void> | void;
  onError?: (error: unknown) => void;
};

export const useGooglePopupAuth = () => {
  const auth = getAuth();
  const [isLoading, setIsLoading] = useState(false);

  const googleAttemptRef = useRef(0);
  const focusTimeoutRef = useRef<number | null>(null);

  const stopGoogleLoading = (attemptId: number) => {
    if (attemptId !== googleAttemptRef.current) {
      return;
    }

    setIsLoading(false);
  };

  useEffect(() => {
    if (!isLoading) {
      return;
    }

    const handleFocus = () => {
      const attemptId = googleAttemptRef.current;

      if (focusTimeoutRef.current) {
        window.clearTimeout(focusTimeoutRef.current);
      }

      focusTimeoutRef.current = window.setTimeout(() => {
        if (attemptId !== googleAttemptRef.current) {
          return;
        }

        if (!auth.currentUser) {
          setIsLoading(false);
        }
      }, 500);
    };

    window.addEventListener('focus', handleFocus);

    return () => {
      window.removeEventListener('focus', handleFocus);

      if (focusTimeoutRef.current) {
        window.clearTimeout(focusTimeoutRef.current);
        focusTimeoutRef.current = null;
      }
    };
  }, [auth, isLoading]);

  const startGoogleAuth = async ({ onSuccess, onAccountExists, onError }: GoogleAuthHandlers) => {
    googleAttemptRef.current += 1;
    const attemptId = googleAttemptRef.current;

    if (focusTimeoutRef.current) {
      window.clearTimeout(focusTimeoutRef.current);
      focusTimeoutRef.current = null;
    }

    try {
      setIsLoading(true);

      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });

      const result = await signInWithPopup(auth, provider);
      const idToken = await result.user.getIdToken();
      const additionalInfo = getAdditionalUserInfo(result);
      const isNewUser = additionalInfo?.isNewUser ?? false;

      await onSuccess({ user: result.user, idToken, isNewUser });
    } catch (error) {
      const firebaseError = error as FirebaseError & { customData?: { email?: string } };
      const errorCode = firebaseError.code;

      if (errorCode === 'auth/account-exists-with-different-credential') {
        const pendingCredential = GoogleAuthProvider.credentialFromError(firebaseError);
        const email = firebaseError.customData?.email;

        if (pendingCredential && email) {
          if (onAccountExists) {
            try {
              await onAccountExists({
                email,
                credential: {
                  providerId: pendingCredential.providerId,
                  idToken: pendingCredential.idToken || undefined,
                  accessToken: pendingCredential.accessToken || undefined,
                },
              });
            } catch (handlerError) {
              onError?.(handlerError);
            }
            return;
          }
        }

        onError?.(error);
        return;
      }

      if (
        errorCode === 'auth/popup-closed-by-user' ||
        errorCode === 'auth/cancelled-popup-request' ||
        errorCode === 'auth/popup-blocked'
      ) {
        return;
      }

      onError?.(error);
    } finally {
      stopGoogleLoading(attemptId);
    }
  };

  return {
    isLoading,
    startGoogleAuth,
  };
};
