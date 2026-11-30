import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const metaEnv = (typeof import.meta !== 'undefined' && (import.meta as any).env) || {};

// Determine target project ID
const isProductionHost = typeof window !== 'undefined' && (
  window.location.hostname.includes('qr-order-c7e95') ||
  window.location.hostname === 'batchelorscafe.com'
);

const isQrOrderProject = Boolean(
  metaEnv.VITE_FIREBASE_PROJECT_ID === 'qr-order-c7e95' ||
  isProductionHost ||
  metaEnv.VITE_PUBLIC_APP_URL?.includes('qr-order-c7e95')
);

export const projectId = (
  metaEnv.VITE_FIREBASE_PROJECT_ID ||
  (isQrOrderProject ? 'qr-order-c7e95' : firebaseConfig.projectId) ||
  'qr-order-c7e95'
).trim();

const apiKey = (metaEnv.VITE_FIREBASE_API_KEY || firebaseConfig.apiKey || '').trim();
const authDomain = (
  metaEnv.VITE_FIREBASE_AUTH_DOMAIN ||
  (projectId ? `${projectId}.firebaseapp.com` : firebaseConfig.authDomain) ||
  ''
).trim();
const storageBucket = (
  metaEnv.VITE_FIREBASE_STORAGE_BUCKET ||
  (projectId ? `${projectId}.firebasestorage.app` : firebaseConfig.storageBucket) ||
  ''
).trim();
const messagingSenderId = (metaEnv.VITE_FIREBASE_MESSAGING_SENDER_ID || firebaseConfig.messagingSenderId || '').trim();
const appId = (metaEnv.VITE_FIREBASE_APP_ID || firebaseConfig.appId || '').trim();

const config = {
  apiKey,
  authDomain,
  projectId,
  storageBucket,
  messagingSenderId,
  appId,
};

const app = getApps().length > 0 ? getApp() : initializeApp(config);

// Database Resolution:
// On qr-order-c7e95 or production hosts, Firestore uses the standard (default) database.
// Only use custom database ID if explicitly specified via VITE_FIRESTORE_DATABASE_ID,
// or in development environment when projectId !== 'qr-order-c7e95'.
const customDbId = metaEnv.VITE_FIRESTORE_DATABASE_ID;
export const resolvedDbId = customDbId 
  ? customDbId 
  : (projectId === 'qr-order-c7e95' ? undefined : firebaseConfig.firestoreDatabaseId);

export const db = resolvedDbId ? getFirestore(app, resolvedDbId) : getFirestore(app);

if (typeof window !== 'undefined') {
  console.log("FIREBASE_RUNTIME_CONFIG", {
    projectId: app.options.projectId,
    appId: app.options.appId,
    databaseId: resolvedDbId || '(default)'
  });
}

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: 'select_account',
});

export const ALLOWED_ADMIN_EMAIL = 'batchelorscafe.bharuch@gmail.com';

export async function signInWithGoogle() {
  return await signInWithPopup(auth, googleProvider);
}

export async function logout() {
  return await signOut(auth);
}


