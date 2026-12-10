// Loads the Firebase SDK on demand, so a visitor who never signs in never
// downloads it, and the app still starts when the network is down.
import { FIREBASE_CONFIG, CLOUD_ENABLED } from './config.js';

let loading = null;

export const cloudEnabled = () => CLOUD_ENABLED && !!FIREBASE_CONFIG.apiKey && !!FIREBASE_CONFIG.projectId;

/** resolves to the Firebase functions plus { app, auth, db }, or null when the cloud is unavailable */
export function fb() {
  if (!cloudEnabled()) return Promise.resolve(null);
  loading ??= (async () => {
    const m = await import('../../vendor/firebase/firebase-bundle.js');
    const app = m.getApps().length ? m.getApp() : m.initializeApp(FIREBASE_CONFIG);
    const auth = m.getAuth(app);
    let db;
    try {
      // keep circuits readable and writable while offline; they sync when the connection returns
      db = m.initializeFirestore(app, { localCache: m.persistentLocalCache({ tabManager: m.persistentMultipleTabManager() }) });
    } catch {
      db = m.getFirestore(app);
    }
    return { ...m, app, auth, db };
  })().catch(err => {
    console.warn('[cloud] Firebase could not be loaded:', err);
    loading = null;                                   // allow another try later
    return null;
  });
  return loading;
}

/** a random, unguessable key for share links */
export function randomKey(len = 32) {
  const abc = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  return [...bytes].map(b => abc[b % abc.length]).join('');
}

/** Firestore timestamps, plain numbers and Dates all become milliseconds */
export function toMillis(v) {
  if (!v) return 0;
  if (typeof v === 'number') return v;
  if (typeof v.toMillis === 'function') return v.toMillis();
  if (v instanceof Date) return v.getTime();
  return 0;
}
