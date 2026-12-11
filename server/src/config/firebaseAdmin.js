import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

let warned = false;

function hasValidEnv(value) {
  return typeof value === 'string' && value.trim().length > 0 && value.trim() !== '...';
}

/** Lazily initializes Firebase Admin Auth so dotenv loads before env vars are read. */
export function getFirebaseAuth() {
  if (getApps().length > 0) {
    return getAuth(getApps()[0]);
  }

  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKeyRaw = process.env.FIREBASE_PRIVATE_KEY;

  if (!hasValidEnv(projectId) || !hasValidEnv(clientEmail) || !hasValidEnv(privateKeyRaw)) {
    if (!warned) {
      warned = true;
      console.warn(
        '[ShelfSync Firebase] Admin SDK env vars missing (FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY). Firebase features disabled.'
      );
    }
    return null;
  }

  try {
    const app = initializeApp({
      credential: cert({
        projectId: projectId.trim(),
        clientEmail: clientEmail.trim(),
        privateKey: privateKeyRaw.replace(/\\n/g, '\n'),
      }),
    });
    return getAuth(app);
  } catch (err) {
    if (!warned) {
      warned = true;
      console.warn(`[ShelfSync Firebase] Failed to initialize Admin SDK: ${err.message}`);
    }
    return null;
  }
}
