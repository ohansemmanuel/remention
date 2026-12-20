import { getAnalytics } from 'firebase/analytics';
import { initializeApp, getApps } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { getStorage, connectStorageEmulator } from 'firebase/storage';
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore';
import { initializeAppCheck, ReCaptchaV3Provider } from 'firebase/app-check';

import { isBrowserLocalEnv } from './isBrowserLocalEnv';
import { isClientSide } from './isClientSide';
import { isBrowser } from './isBrowser';
import { isLocalEnv } from './isLocalEnv';

const firebaseConfig = {
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
};

export const initializeFirebase = () => {
  const apps = getApps();

  if (apps.length === 0) {
    const app = initializeApp(firebaseConfig);
    const database = getFirestore(app);
    const storage = getStorage(app);
    const auth = getAuth(app);

    if (isBrowserLocalEnv()) {
      connectAuthEmulator(auth, `http://${process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST}`);
      connectFirestoreEmulator(database, 'localhost', 8081);
      connectStorageEmulator(storage, 'localhost', 9198);
    }

    if (!isClientSide()) {
      return;
    }

    // Optional: Google Analytics for Firebase
    if (firebaseConfig.measurementId) {
      getAnalytics(app);
    }

    // Optional (`appCheck` feature). Ignored during local development
    const appCheckSiteKey = process.env.NEXT_PUBLIC_FIREBASE_CAPTCHA_PUBLIC_KEY;

    if (appCheckSiteKey && isBrowser() && !isLocalEnv()) {
      initializeAppCheck(app, {
        provider: new ReCaptchaV3Provider(appCheckSiteKey),
        isTokenAutoRefreshEnabled: true,
      });
    }
  }
};
