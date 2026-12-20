// error codes here: https://firebase.google.com/docs/auth/admin/errors
const errorAuthMessage: Record<string, { title: string; message: string }> = {
  'auth/email-already-exists': {
    title: 'Email Already Exists',
    message: 'A user with the same email already exists. Log in instead if this is you.',
  },
  'auth/invalid-email': {
    title: 'Invalid Email',
    message: 'Invalid email. Please check and try again',
  },
  'auth/phone-number-already-exists': {
    title: 'Phone Number Already Exists',
    message: 'A user with the same phone number already exists. Log in instead if this is you.',
  },
  'auth/user-not-found': {
    title: 'User Not Found',
    message: 'This user does not exist. Try signing up instead',
  },
  'auth/wrong-password': {
    title: 'Wrong Password',
    message: 'Please check your password and try again',
  },
  'auth/invalid-password': {
    title: 'Invalid Password',
    message: 'Invalid password. Please check and try again',
  },
};

export const getAuthErrorMessage = (error: unknown) => {
  if (error instanceof Error && 'code' in error && typeof error.code === 'string') {
    return errorAuthMessage[error.code];
  }

  return null;
};
