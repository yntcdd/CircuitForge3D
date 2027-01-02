// Sign-in and the public profile. Nothing here is needed to use the simulator:
// circuits can be built and saved locally without an account.
import { fb } from './firebase.js';
import { SIGNED_IN_KEY, FIREBASE_CONFIG } from './config.js';
import { nameFor } from './names.js';


async function need() {
  const m = await fb();
  if (!m) throw new Error('Accounts are not available right now.');
  return m;
}

export const cleanUsername = name => String(name ?? '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 20);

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
    import('./standing.js').then(s => s.watchStanding(u && !u.isAnonymous ? u : null)).catch(() => {});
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

/** the services people can sign in with; GitHub and Microsoft are switched on in the Firebase console */
export const SIGN_IN_SERVICES = [['google.com', 'Google'], ['github.com', 'GitHub'], ['microsoft.com', 'Microsoft']];

const ready = new Map([['google.com', Promise.resolve(true)]]);
/** whether the project has this service switched on, so nobody is offered a button that cannot work */
export function serviceReady(id) {
  if (!ready.has(id)) {
    ready.set(id, fetch(`https://identitytoolkit.googleapis.com/v1/accounts:createAuthUri?key=${FIREBASE_CONFIG.apiKey}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ providerId: id, continueUri: `https://${FIREBASE_CONFIG.authDomain}/__/auth/handler` }),
    }).then(r => r.ok).catch(() => { ready.delete(id); return false; }));      // offline: ask again next time
  }
  return ready.get(id);
}

// Someone whose email already has an account signed in with another service. Once they sign in the
// way they used to, the new service is added to that same account and works from then on.
let waiting = null;
async function addWaiting(m, result) {
  const w = waiting;
  waiting = null;
  if (w && result?.user?.email?.toLowerCase() === w.email) await m.linkWithCredential(result.user, w.cred).catch(e => console.warn('[account] could not add the service:', e));
  return result;
}

export async function signInWith(id) {
  const m = await need();
  const Provider = { 'google.com': m.GoogleAuthProvider, 'github.com': m.GithubAuthProvider }[id] ?? m.OAuthProvider;
  const provider = new Provider(id);
  if (id !== 'github.com') provider.setCustomParameters({ prompt: 'select_account' });
  const guest = m.auth.currentUser?.isAnonymous ? m.auth.currentUser : null;
  try {
    // a guest keeps the circuits they shared: the guest becomes the account
    return await addWaiting(m, guest ? await m.linkWithPopup(guest, provider) : await m.signInWithPopup(m.auth, provider));
  } catch (err) {
    const code = err?.code ?? '', cred = Provider.credentialFromError(err);
    if (guest && cred && code.includes('credential-already-in-use')) return addWaiting(m, await m.signInWithCredential(m.auth, cred));
    if (code.includes('account-exists-with-different-credential') || code.includes('email-already-in-use')) {
      const email = err.customData?.email?.toLowerCase();
      if (cred && email) waiting = { cred, email };
      throw new Error('You already have an account with that email. Sign in the way you did before, and both ways will work from then on.');
    }
    if (code.includes('popup-blocked') || code.includes('operation-not-supported')) {
      await m.signInWithRedirect(m.auth, provider);
      return null;
    }
    throw err;
  }
}

export async function signInWithEmail(email, password) {
  const m = await need();
  return addWaiting(m, await m.signInWithEmailAndPassword(m.auth, email, password));
}

/** names are always made up here, never typed: the same account always gets the same one, and a guest keeps theirs */
export async function createAccount(email, password) {
  const m = await need();
  const guest = m.auth.currentUser?.isAnonymous ? m.auth.currentUser : null;
  if (guest) return m.linkWithCredential(guest, m.EmailAuthProvider.credential(email, password));      // keeps the circuits they shared as a guest
  return m.createUserWithEmailAndPassword(m.auth, email, password);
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
  if (!user?.email) throw new Error('This account has no password to change.');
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
  // only Google's picture is used unasked: the address of a GitHub picture points back to the person's GitHub account
  const photoURL = user.providerData?.find(p => p.providerId === 'google.com')?.photoURL ?? '';
  const shown = nameFor(user.uid);                    // made up: never the real name from Google or a piece of the email address
  const base = cleanUsername(shown);
  const username = `${base.slice(0, 14)}${Math.floor(1000 + Math.random() * 9000)}`;
  const profile = { uid: user.uid, displayName: shown, username, photoURL };
  await m.setDoc(userRef(m, user.uid), { ...profile, createdAt: m.serverTimestamp() });
  try { await m.setDoc(m.doc(m.db, 'usernames', username), { uid: user.uid }); } catch { /* someone else took it in the meantime */ }
  return { ...profile, createdAt: Date.now() };
}

/** the picture others see: a ready-made one, their Google photo, or '' for initials */
export async function savePicture(user, photoURL) {
  const m = await need();
  await m.setDoc(userRef(m, user.uid), { uid: user.uid, photoURL }, { merge: true });
}
