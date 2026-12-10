/**
 * Firebase web SDK bootstrap for Expo / React Native.
 * Configure via root `.env` (EXPO_PUBLIC_FIREBASE_*) or `app.json` → `expo.extra.firebase`.
 */

import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import { getAuth, Auth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import Constants from 'expo-constants';

type FirebaseWebConfig = {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
};

function readFirebaseConfig(): FirebaseWebConfig {
  const extra = Constants.expoConfig?.extra as { firebase?: Partial<FirebaseWebConfig> } | undefined;
  const fromExtra = extra?.firebase ?? {};
  return {
    apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY ?? fromExtra.apiKey ?? '',
    authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN ?? fromExtra.authDomain ?? '',
    projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID ?? fromExtra.projectId ?? '',
    storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET ?? fromExtra.storageBucket ?? '',
    messagingSenderId:
      process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? fromExtra.messagingSenderId ?? '',
    appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID ?? fromExtra.appId ?? '',
  };
}

const firebaseConfig = readFirebaseConfig();

const missingFirebaseKeys = Object.entries(firebaseConfig)
  .filter(([, value]) => !value || String(value).trim() === '')
  .map(([key]) => key);

if (missingFirebaseKeys.length > 0) {
  throw new Error(
    `Missing Firebase web config (${missingFirebaseKeys.join(', ')}). ` +
      'Copy .env.example to .env and set EXPO_PUBLIC_FIREBASE_* from Firebase Console → Project settings, ' +
      'or set expo.extra.firebase in app.json. Restart Expo after changes.'
  );
}

let app: FirebaseApp;

if (getApps().length === 0) {
  app = initializeApp(firebaseConfig);
} else {
  app = getApp();
}

export const auth: Auth = getAuth(app);
export const db = getFirestore(app);
export default app;
