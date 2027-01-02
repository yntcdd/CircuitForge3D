// What the admin page (admin.html) reads from and changes in the database. This is the only file to rewrite for it if the
// site ever moves to another database. Nothing here decides who is allowed: firestore.rules does, from the 'admins' list.
import { fb, toMillis } from './firebase.js';
import { GALLERY_EXAMPLES } from '../gallery_examples.js';
export { deleteCircuit } from './cloud.js';
export { unpublishCircuit, deleteTalk } from './gallery.js';

const PAGE = 500, TALK = 50;

async function need() {
  const m = await fb();
  if (!m) throw new Error('The cloud is not available right now.');
  return m;
}
const total = async (m, q) => (await m.getCountFromServer(q)).data().count;

export async function isAdmin(uid) {
  const m = await need();
  return (await m.getDoc(m.doc(m.db, 'admins', uid))).exists();
}

/** everyone with an account, newest first: { total, list }. Guests have no profile, so they are not in here */
export async function listPeople() {
  const m = await need(), all = m.collection(m.db, 'users');
  const [n, snap] = await Promise.all([total(m, all), m.getDocs(m.query(all, m.orderBy('createdAt', 'desc'), m.limit(PAGE)))]);
  return { total: n, list: snap.docs.map(d => ({ ...d.data(), uid: d.id, createdAt: toMillis(d.data().createdAt) })) };
}

/** who is muted, timed out or banned right now: Map of user ID -> { kind, until (0: no end), reason } */
export async function listHeld() {
  const m = await need(), snap = await m.getDocs(m.collection(m.db, 'restrictions'));
  return new Map(snap.docs.map(d => [d.id, { ...d.data(), until: toMillis(d.data().until) }]).filter(([, x]) => !x.until || x.until > Date.now()));
}
/** kind: 'mute', 'timeout' or 'ban'; minutes only for a timeout */
export async function holdPerson(uid, { kind, minutes, reason }) {
  const m = await need(), until = kind === 'timeout' ? Date.now() + minutes * 60000 : 0, why = String(reason ?? '').trim().slice(0, 200);
  await m.setDoc(m.doc(m.db, 'restrictions', uid), { kind, until: until ? m.Timestamp.fromMillis(until) : null, reason: why, by: m.auth.currentUser.uid, at: m.serverTimestamp() });
  return { kind, until, reason: why };
}
export async function releasePerson(uid) {
  const m = await need();
  await m.deleteDoc(m.doc(m.db, 'restrictions', uid));
}

/** every circuit saved online, last changed first: { total, published, list } */
export async function listCircuits() {
  const m = await need(), all = m.collection(m.db, 'circuits');
  const [n, published, snap] = await Promise.all([
    total(m, all), total(m, m.query(all, m.where('published', '==', true))),
    m.getDocs(m.query(all, m.orderBy('updatedAt', 'desc'), m.limit(PAGE)))]);
  return { total: n, published, list: snap.docs.map(d => ({ ...d.data(), id: d.id, updatedAt: toMillis(d.data().updatedAt) })) };
}

/** the latest comments on each gallery project, newest first. `circuits` is the list from above */
export async function listComments(circuits) {
  const m = await need();
  const places = [...GALLERY_EXAMPLES.map(p => ({ id: p.id, title: p.title, builtin: true })), ...circuits.filter(c => c.published)];
  const found = await Promise.all(places.map(async p => {
    const snap = await m.getDocs(m.query(m.collection(m.db, 'gallery', p.id, 'comments'), m.orderBy('at', 'desc'), m.limit(TALK)));
    return snap.docs.map(d => ({ ...d.data(), id: d.id, at: toMillis(d.data().at), pid: p.id, project: p.title || 'Untitled circuit', builtin: !!p.builtin }));
  }));
  return found.flat().sort((a, b) => b.at - a.at);
}
