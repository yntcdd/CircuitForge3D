// Sharing, collaborators and presence.
// The share key travels in the link; the Firestore rules check it, so a link
// cannot be used to get more access than the owner chose.
import { fb, randomKey, toMillis } from './firebase.js';
import { updateCircuitMeta } from './cloud.js';

/** what each role may do; 'removed' keeps someone out even though they still have the link */
export const ROLES = { editor: 'can edit', commenter: 'can comment, chat and talk', viewer: 'can only look' };
export const linkRole = role => (role in ROLES ? role : 'editor');
/** may this person write in the chat and be heard */
export const mayTalk = (ownerId, members, uid) => {
  if (uid === ownerId) return true;
  const m = members.find(x => x.uid === uid);
  return !!m && !m.muted && (m.role === 'editor' || m.role === 'commenter');
};

const memberRef = (m, cid, uid) => m.doc(m.db, 'circuits', cid, 'members', uid);
const presenceRef = (m, cid, uid) => m.doc(m.db, 'circuits', cid, 'presence', uid);

async function need() {
  const m = await fb();
  if (!m) throw new Error('The cloud is not available right now.');
  return m;
}

export const shareLink = (cid, key, role) => {
  const u = new URL(location.href);
  u.search = '';
  u.hash = '';
  u.searchParams.set('c', cid);
  u.searchParams.set('k', key);
  u.searchParams.set('r', role);
  return u.toString();
};

export async function enableSharing(cid, role = 'editor') {
  const key = randomKey();
  await updateCircuitMeta(cid, { share: { enabled: true, key, role } });
  return { key, role };
}

/** stop sharing and remove everyone who joined through the link */
export async function stopSharing(cid) {
  const m = await need();
  const snap = await m.getDocs(m.collection(m.db, 'circuits', cid, 'members'));
  const batch = m.writeBatch(m.db);
  for (const d of snap.docs) batch.delete(d.ref);
  batch.update(m.doc(m.db, 'circuits', cid), { share: { enabled: false, key: '', role: 'editor' } });
  await batch.commit();
}

/** a new key makes every link handed out so far stop working */
export async function resetShareLink(cid, role) {
  return enableSharing(cid, role);
}

export async function setLinkRole(cid, key, role) {
  await updateCircuitMeta(cid, { share: { enabled: true, key, role } });
}

/** join a shared circuit with the key from its link; the rules reject a wrong key or role */
export async function joinCircuit(cid, { key, role, uid, name, guest = false }) {
  const m = await need();
  await m.setDoc(memberRef(m, cid, uid), { uid, role, key, name: name || 'Someone', guest, joinedAt: m.serverTimestamp() });
  return role;
}

/** this person's own role in a circuit, or null; unlike the full list, anyone may ask this */
export async function myRole(cid, uid) {
  const m = await need();
  const snap = await m.getDoc(memberRef(m, cid, uid));
  return snap.exists() ? snap.data().role : null;
}

export async function listMembers(cid) {
  const m = await need();
  const snap = await m.getDocs(m.collection(m.db, 'circuits', cid, 'members'));
  return snap.docs.map(d => ({ ...d.data(), joinedAt: toMillis(d.data().joinedAt) }));
}

export async function setMemberRole(cid, uid, role) {
  const m = await need();
  await m.updateDoc(memberRef(m, cid, uid), { role, held: true });       // held: leaving and joining again does not undo it
}

export async function setMemberMuted(cid, uid, muted) {
  const m = await need();
  await m.updateDoc(memberRef(m, cid, uid), { muted, held: true });
}

/** put someone out; the link does not let them back in until letBack() */
export async function kickMember(cid, uid) {
  const m = await need();
  await setMemberRole(cid, uid, 'removed');
  await m.deleteDoc(presenceRef(m, cid, uid)).catch(() => {});
}
export const letBack = (cid, uid) => removeMember(cid, uid);

/** everyone who may open the circuit, and this person's own entry; resolves to a stop() function */
export async function subscribeMembers(cid, uid, { onList, onMine }) {
  const m = await need();
  const read = d => ({ ...d.data(), joinedAt: toMillis(d.data().joinedAt) });
  const stops = [m.onSnapshot(m.collection(m.db, 'circuits', cid, 'members'), snap => onList(snap.docs.map(read)), () => {})];
  // asked for on its own because the rules always allow it, also right after being removed
  if (onMine) stops.push(m.onSnapshot(memberRef(m, cid, uid), { includeMetadataChanges: true }, snap => { if (!snap.metadata.fromCache) onMine(snap.exists() ? read(snap) : null); }, () => {}));
  return () => stops.forEach(s => s());
}

// ------------------------------------------------------------------ group chat
export const MAX_MESSAGE = 1000;
export async function sendMessage(cid, { uid, name, guest, text }) {
  const m = await need();
  await m.addDoc(m.collection(m.db, 'circuits', cid, 'chat'), { uid, name: String(name).slice(0, 60), guest: !!guest, text: text.slice(0, MAX_MESSAGE), at: m.serverTimestamp() });
}
export async function deleteMessage(cid, mid) {
  const m = await need();
  await m.deleteDoc(m.doc(m.db, 'circuits', cid, 'chat', mid));
}
/** the last 100 messages, oldest first */
export async function subscribeChat(cid, onList) {
  const m = await need();
  const q = m.query(m.collection(m.db, 'circuits', cid, 'chat'), m.orderBy('at', 'desc'), m.limit(100));
  return m.onSnapshot(q, snap => onList(snap.docs.map(d => {
    const v = d.data({ serverTimestamps: 'estimate' });
    return { ...v, id: d.id, at: toMillis(v.at) };
  }).reverse()), () => {});
}

// ------------------------------------------------------------------ comments on single parts
export async function sendComment(cid, { uid, name, guest, text, part, type }) {
  const m = await need();
  await m.addDoc(m.collection(m.db, 'circuits', cid, 'comments'), { uid, name: String(name).slice(0, 60), guest: !!guest, text: text.slice(0, MAX_MESSAGE), part, type, at: m.serverTimestamp() });
}
export async function deleteComment(cid, id) {
  const m = await need();
  await m.deleteDoc(m.doc(m.db, 'circuits', cid, 'comments', id));
}
/** the last 300 comments, oldest first */
export async function subscribeComments(cid, onList) {
  const m = await need();
  const q = m.query(m.collection(m.db, 'circuits', cid, 'comments'), m.orderBy('at', 'desc'), m.limit(300));
  return m.onSnapshot(q, snap => onList(snap.docs.map(d => {
    const v = d.data({ serverTimestamps: 'estimate' });
    return { ...v, id: d.id, at: toMillis(v.at) };
  }).reverse()), () => {});
}

// ------------------------------------------------------------------ voice: how two browsers find each other
const signalRef = (m, cid, from, to) => m.doc(m.db, 'circuits', cid, 'signals', `${from}_${to}`);
export async function sendSignal(cid, from, to, data) {
  const m = await need();
  await m.setDoc(signalRef(m, cid, from, to), { ...data, from, to });
}
export async function subscribeSignals(cid, uid, onList) {
  const m = await need();
  const q = m.query(m.collection(m.db, 'circuits', cid, 'signals'), m.where('to', '==', uid));
  return m.onSnapshot(q, snap => onList(snap.docChanges().filter(c => c.type !== 'removed').map(c => c.doc.data())), () => {});
}

export async function removeMember(cid, uid) {
  const m = await need();
  await m.deleteDoc(memberRef(m, cid, uid));
}

// ------------------------------------------------------------------ presence
const PRESENCE_COLORS = ['#e53935', '#1e88e5', '#43a047', '#f4511e', '#8e24aa', '#00897b', '#d81b60', '#5e35b1'];
export const presenceColor = uid => PRESENCE_COLORS[[...String(uid)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % PRESENCE_COLORS.length];

/** resolves to a stop() function */
export async function subscribePresence(cid, onList) {
  const m = await need();
  return m.onSnapshot(m.collection(m.db, 'circuits', cid, 'presence'), snap => {
    onList(snap.docs.map(d => ({ ...d.data(), lastSeen: toMillis(d.data().lastSeen) })));
  }, () => onList([]));
}

export async function writePresence(cid, uid, data) {
  const m = await need();
  await m.setDoc(presenceRef(m, cid, uid), { uid, lastSeen: m.serverTimestamp(), ...data }, { merge: true });
}

export async function clearPresence(cid, uid) {
  const m = await need();
  try { await m.deleteDoc(presenceRef(m, cid, uid)); } catch { /* already gone */ }
}
