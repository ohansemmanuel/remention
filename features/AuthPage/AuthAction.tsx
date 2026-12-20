import { useRouter } from 'next/router';

import { PasswordResetPage } from './PasswordReset';

type firebaseAuthActionMode = 'resetPassword' | 'recoverEmail' | 'verifyEmail';

const isFirebaseAuthActionMode = (mode?: unknown): mode is firebaseAuthActionMode => {
  if (typeof mode !== 'string' || !mode) {
    return false;
  }

  return ['resetPassword', 'recoverEmail', 'verifyEmail'].includes(mode);
};

export function AuthAction() {
  const {
    query: { mode },
  } = useRouter();

  const normalizedMode = mode?.toString();

  const modeValue = isFirebaseAuthActionMode(normalizedMode) ? mode : null;

  switch (modeValue) {
    case 'resetPassword':
      return <PasswordResetPage />;

    default:
      return null;
  }
}
