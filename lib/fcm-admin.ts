import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getMessaging, type Messaging } from "firebase-admin/messaging";

/**
 * Firebase Admin for FCM (server-side only).
 * Set FIREBASE_SERVICE_ACCOUNT_JSON to the full JSON of a Firebase service account key.
 */
export function getFirebaseMessaging(): Messaging | null {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw?.trim()) {
    return null;
  }
  try {
    if (!getApps().length) {
      initializeApp({
        credential: cert(JSON.parse(raw) as Parameters<typeof cert>[0]),
      });
    }
    return getMessaging();
  } catch {
    return null;
  }
}
