import { init } from 'next-firebase-auth';

import { AUTH_API_ROUTES, ROUTES } from '@app/constants/routes';

/**
 * @see https://github.com/gladly-team/next-firebase-auth#config
 *  This also initializes the firebase client i.e https://firebase.google.com/docs/reference/node/firebase#initializeapp
 * @see https://github.com/gladly-team/next-firebase-auth#firebaseadmininitconfig
 *
 */
export const initializeAuth = () => {
  init({
    appPageURL: ROUTES.onboarding,
    authPageURL: ROUTES.login,
    loginAPIEndpoint: AUTH_API_ROUTES.login,
    logoutAPIEndpoint: AUTH_API_ROUTES.logout,
    firebaseAuthEmulatorHost: process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST,
    firebaseAdminInitConfig: {
      credential: {
        projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID as string,
        clientEmail: process.env.FIREBASE_SERVICE_ACCOUNT_CLIENT_EMAIL as string,
        privateKey: process.env.FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY
          ? JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY)
          : undefined,
      },
      databaseURL: process.env.NEXT_PUBLIC_DATABASE_URL as string,
    },
    firebaseClientInitConfig: {
      apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY as string,
      authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
      databaseURL: process.env.NEXT_PUBLIC_DATABASE_URL,
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
      appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
      storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
      measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
      messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    },
    cookies: {
      name: 'Remention',
      keys: [process.env.COOKIE_SECRET_CURRENT, process.env.COOKIE_SECRET_PREVIOUS],
      httpOnly: true,
      maxAge: 12 * 60 * 60 * 24 * 1000, // twelve days
      overwrite: true,
      path: '/',
      sameSite: 'strict',
      /**
       * Always Secure (the cookie is set server-side, by `/api/login`).
       * Browsers accept Secure cookies from http://localhost, so local development
       * works; on any other plain-HTTP host the browser drops the cookie, so serve
       * the app over HTTPS
       */
      secure: true,
      signed: true,
    },
  });
};
