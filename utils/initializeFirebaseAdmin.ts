import { cert, getApps, initializeApp } from 'firebase-admin/app';

export const initializeFirebaseAdmin = () => {
  const apps = getApps();

  if (!apps.length) {
    initializeApp({
      databaseURL: process.env.NEXT_PUBLIC_DATABASE_URL as string,
      credential: cert({
        projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID as string,
        clientEmail: process.env.FIREBASE_SERVICE_ACCOUNT_CLIENT_EMAIL as string,
        privateKey: process.env.FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY
          ? JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY)
          : undefined,
      }),
    });
  }
};
