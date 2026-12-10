// Sign-in and the public profile. Nothing here is needed to use the simulator:
// circuits can be built and saved locally without an account.
import { fb } from './firebase.js';

const USERNAME_RE = /^[a-z0-9_]{3,20}$/;

async function need() {
  const m = await fb();
  if (!m) throw new Error('Accounts are not available right now.');
  return m;
}

export const cleanUsername = name => String(name ?? '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 20);
export const usernameOk = name => USERNAME_RE.test(name);

/** a readable message for the errors Firebase throws */
export function authMessage(err) {
  const code = err?.code ?? '';
  if (code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found')) return 'That email and password do not match an account.';
  if (code.includes('email-already-in-use')) return 'An account already uses that email. Try signing in instead.';
  if (code.includes('weak-password')) return 'Pick a password with at least 6 characters.';
  if (code.includes('invalid-email')) return 'That does not look like an email address.';
  if (code.includes('too-many-requests')) return 'Too many tries. Wait a minute and try again.';
  if (code.includes('popup-closed-by-user') || code.includes('cancelled-popup-request')) return 'The sign-in window was closed.';
  if (code.includes('popup-blocked')) return 'Your browser blocked the sign-in window. Allow pop-ups for this site and try again.';
  if (code.includes('network-request-failed')) return 'No connection to the sign-in service. Check your internet and try again.';
  if (code.includes('requires-recent-login')) return 'Please sign in again to confirm that change.';
  return err?.message ?? 'Something went wrong.';
}

/** calls onUser(user | null) now and whenever the sign-in state changes; resolves to an unsubscribe */
export async function watchAuth(onUser) {
  const m = await need();
  m.getRedirectResult(m.auth).catch(() => {});       // finishes a sign-in that had to leave the page
  return m.onAuthStateChanged(m.auth, onUser);
}

export async function signInWithGoogle() {
  const m = await need();
  const provider = new m.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    return await m.signInWithPopup(m.auth, provider);
  } catch (err) {
    if (err?.code?.includes('popup-blocked') || err?.code?.includes('operation-not-supported')) {
      await m.signInWithRedirect(m.auth, provider);
      return null;
    }
    throw err;
  }
}

export async function signInWithEmail(email, password) {
  const m = await need();
  return m.signInWithEmailAndPassword(m.auth, email, password);
}

export async function createAccount(name, email, password) {
  const m = await need();
  const cred = await m.createUserWithEmailAndPassword(m.auth, email, password);
  if (name) await m.updateProfile(cred.user, { displayName: name });
  return cred;
}

export async function sendPasswordReset(email) {
  const m = await need();
  await m.sendPasswordResetEmail(m.auth, email);
}

export async function signOutNow() {
  const m = await need();
  await m.signOut(m.auth);
}

export async function changePassword(currentPassword, newPassword) {
  const m = await need();
  const user = m.auth.currentUser;
  if (!user?.email) throw new Error('This account signs in with Google, so it has no password to change.');
  await m.reauthenticateWithCredential(user, m.EmailAuthProvider.credential(user.email, currentPassword));
  await m.updatePassword(user, newPassword);
}

// ------------------------------------------------------------------ profile
const userRef = (m, uid) => m.doc(m.db, 'users', uid);

export async function getProfile(uid) {
  const m = await need();
  const snap = await m.getDoc(userRef(m, uid));
  return snap.exists() ? snap.data() : null;
}

/** the profile every signed-in user has; created on first sign-in */
export async function ensureProfile(user) {
  const m = await need();
  const existing = await getProfile(user.uid);
  if (existing) return existing;
  const base = cleanUsername(user.displayName || user.email?.split('@')[0] || 'maker') || 'maker';
  const username = `${base.slice(0, 14)}${Math.floor(1000 + Math.random() * 9000)}`;
  const profile = { uid: user.uid, displayName: user.displayName || base, username, photoURL: user.photoURL ?? '' };
  await m.setDoc(userRef(m, user.uid), { ...profile, createdAt: m.serverTimestamp() });
  try { await m.setDoc(m.doc(m.db, 'usernames', username), { uid: user.uid }); } catch { /* someone else took it in the meantime */ }
  return profile;
}

export async function isUsernameFree(name, uid) {
  const m = await need();
  const snap = await m.getDoc(m.doc(m.db, 'usernames', name));
  return !snap.exists() || snap.data().uid === uid;
}

/** change the display name and, if it changed, claim the new username */
export async function saveProfile(user, { displayName, username }) {
  const m = await need();
  const name = String(displayName ?? '').trim().slice(0, 40) || 'Maker';
  const next = cleanUsername(username);
  if (!usernameOk(next)) throw new Error('Usernames are 3–20 characters: letters, numbers and underscores.');
  const old = await getProfile(user.uid);
  if (old?.username !== next) {
    await m.runTransaction(m.db, async tx => {
      const ref = m.doc(m.db, 'usernames', next);
      const snap = await tx.get(ref);
      if (snap.exists() && snap.data().uid !== user.uid) throw new Error('That username is taken.');
      tx.set(ref, { uid: user.uid });
      if (old?.username) tx.delete(m.doc(m.db, 'usernames', old.username));
    });
  }
  await m.setDoc(userRef(m, user.uid), { uid: user.uid, displayName: name, username: next, photoURL: user.photoURL ?? old?.photoURL ?? '' }, { merge: true });
  if (user.displayName !== name) await m.updateProfile(user, { displayName: name });
  return { displayName: name, username: next };
}
