// Sign-in and the public profile. Nothing here is needed to use the simulator:
// circuits can be built and saved locally without an account.
import { fb } from './firebase.js';
import { SIGNED_IN_KEY } from './config.js';
import { nameFor, randomName } from './names.js';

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

/** a note for the pages that show who is signed in (js/account-link.js adds the name and picture) */
function remember(uid) {
  try {
    if (!uid) localStorage.removeItem(SIGNED_IN_KEY);
    else if (JSON.parse(localStorage.getItem(SIGNED_IN_KEY))?.uid !== uid) localStorage.setItem(SIGNED_IN_KEY, JSON.stringify({ uid }));
  } catch { /* storage is off */ }
}

/**
 * calls onUser(user | null) now and whenever the sign-in state changes; resolves to an unsubscribe.
 * Guests are not signed in as far as the pages are concerned: they arrive through onGuest instead.
 */
export async function watchAuth(onUser, onGuest) {
  const m = await need();
  m.getRedirectResult(m.auth).catch(() => {});       // finishes a sign-in that had to leave the page
  let last = null;
  // the token event also fires when a guest turns into an account; hourly refreshes are skipped
  return m.onIdTokenChanged(m.auth, u => {
    const key = u ? `${u.uid}:${u.isAnonymous}` : '';
    if (key === last) return;
    last = key;
    remember(u && !u.isAnonymous ? u.uid : '');
    onGuest?.(u?.isAnonymous ? u : null);
    return onUser(u && !u.isAnonymous ? u : null);
  });
}

/**
 * An invisible identity for people without an account, made the first time they share a circuit
 * or open a share link. The security rules treat it like any other user.
 */
export async function ensureGuest() {
  const m = await need();
  await m.auth.authStateReady();
  if (m.auth.currentUser) return m.auth.currentUser;
  try { return (await m.signInAnonymously(m.auth)).user; }
  catch (err) {
    // guests are switched off for the project: fall back to asking for an account
    if (/operation-not-allowed|admin-restricted-operation/.test(err?.code ?? '')) throw new Error('SIGN_IN_REQUIRED');
    throw new Error(authMessage(err));
  }
}

export async function signInWithGoogle() {
  const m = await need();
  const provider = new m.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const guest = m.auth.currentUser?.isAnonymous ? m.auth.currentUser : null;
  try {
    // a guest keeps the circuits they shared: the guest becomes the account
    return guest ? await m.linkWithPopup(guest, provider) : await m.signInWithPopup(m.auth, provider);
  } catch (err) {
    if (guest && err?.code?.includes('credential-already-in-use')) {
      const cred = m.GoogleAuthProvider.credentialFromError(err);
      if (cred) return m.signInWithCredential(m.auth, cred);
    }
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

let chosenName = '';        // typed while signing up; the profile is made before Firebase has stored it
/** a name to offer someone who is signing up: a guest keeps the one others already know them by */
export async function suggestName() {
  const u = (await fb())?.auth.currentUser;
  return u?.isAnonymous ? nameFor(u.uid) : randomName();
}

export async function createAccount(name, email, password) {
  chosenName = name;
  try { return await makeAccount(name, email, password); }
  catch (err) { chosenName = ''; throw err; }
}
async function makeAccount(name, email, password) {
  const m = await need();
  const guest = m.auth.currentUser?.isAnonymous ? m.auth.currentUser : null;
  if (guest) {                                        // keep the circuits they shared as a guest
    if (name) await m.updateProfile(guest, { displayName: name });
    return m.linkWithCredential(guest, m.EmailAuthProvider.credential(email, password));
  }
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
  const from = user.providerData?.[0];                // a guest that became an account has its picture only here
  // a made-up name unless they typed one: never the real name from Google or a piece of the email address
  const typed = chosenName || (from?.providerId === 'password' ? user.displayName : '');
  chosenName = '';
  const shown = String(typed || nameFor(user.uid)).slice(0, 40);
  const base = cleanUsername(shown) || cleanUsername(nameFor(user.uid));
  const username = `${base.slice(0, 14)}${Math.floor(1000 + Math.random() * 9000)}`;
  const profile = { uid: user.uid, displayName: shown, username, photoURL: user.photoURL ?? from?.photoURL ?? '' };
  await m.setDoc(userRef(m, user.uid), { ...profile, createdAt: m.serverTimestamp() });
  try { await m.setDoc(m.doc(m.db, 'usernames', username), { uid: user.uid }); } catch { /* someone else took it in the meantime */ }
  return { ...profile, createdAt: Date.now() };
}

export async function isUsernameFree(name, uid) {
  const m = await need();
  const snap = await m.getDoc(m.doc(m.db, 'usernames', name));
  return !snap.exists() || snap.data().uid === uid;
}

/** the picture others see: a ready-made one, their Google photo, or '' for initials */
export async function savePicture(user, photoURL) {
  const m = await need();
  await m.setDoc(userRef(m, user.uid), { uid: user.uid, photoURL }, { merge: true });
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
  await m.setDoc(userRef(m, user.uid), { uid: user.uid, displayName: name, username: next, photoURL: old?.photoURL ?? user.photoURL ?? '' }, { merge: true });
  if (user.displayName !== name) await m.updateProfile(user, { displayName: name });
  return { displayName: name, username: next };
}
