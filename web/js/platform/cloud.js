// Cloud storage for circuits. Parts and wires are stored one Firestore document
// each under a circuit, so two people editing different components never
// overwrite each other's work.
import { fb, toMillis } from './firebase.js';
import { diffStates, withTutorial } from './circuit.js';

export const NO_CLOUD = 'The cloud is not available right now.';
// The tutorial of a circuit is one text on the circuit itself. Only its owner may write there, which is what we want for it.
const tutorialText = t => (t ? JSON.stringify(t) : '');
/** not checked yet: normalizeState does that */
export function readTutorial(text) {
  if (typeof text !== 'string' || !text) return null;
  try { return JSON.parse(text); } catch { return null; }
}
const MAX_OPS = 400;                       // Firestore accepts 500 writes per batch

async function need() {
  const m = await fb();
  if (!m) throw new Error(NO_CLOUD);
  return m;
}
const metaRef = (m, cid) => m.doc(m.db, 'circuits', cid);
const partRef = (m, cid, id) => m.doc(m.db, 'circuits', cid, 'parts', String(id));
const wireRef = (m, cid, id) => m.doc(m.db, 'circuits', cid, 'wires', String(id));
const subCol = (m, cid, name) => m.collection(m.db, 'circuits', cid, name);

async function commit(m, ops) {
  for (let i = 0; i < ops.length; i += MAX_OPS) {
    const batch = m.writeBatch(m.db);
    for (const op of ops.slice(i, i + MAX_OPS)) op(batch);
    await batch.commit();
  }
}

function metaOf(snap) {
  const d = snap.data() ?? {};
  return { ...d, id: snap.id, createdAt: toMillis(d.createdAt), updatedAt: toMillis(d.updatedAt), publishedAt: toMillis(d.publishedAt), lastLikedAt: toMillis(d.lastLikedAt) };
}

function stateOf(partsSnap, wiresSnap) {
  return {
    version: 3,
    parts: partsSnap.docs.map(d => d.data()).sort((a, b) => a.id - b.id),
    wires: wiresSnap.docs.map(d => d.data()).sort((a, b) => a.id - b.id),
  };
}

/** store a whole circuit as a new cloud circuit and return its id */
export async function createCircuit({ uid, name, title, state, thumb = '' }) {
  const m = await need();
  const ref = m.doc(m.collection(m.db, 'circuits'));
  const now = m.serverTimestamp();
  await m.setDoc(ref, {
    title: title || 'Untitled circuit', ownerId: uid, ownerName: name || 'Anonymous',
    createdAt: now, updatedAt: now,
    share: { enabled: false, key: '', role: 'editor' },
    published: false, publishedAt: null, category: '', description: '', likeCount: 0,
    thumb, partCount: state.parts.length, wireCount: state.wires.length,
    ...(state.tutorial ? { tutorial: tutorialText(state.tutorial) } : {}),
  });
  const ops = [];
  for (const p of state.parts) ops.push(b => b.set(partRef(m, ref.id, p.id), p));
  for (const w of state.wires) ops.push(b => b.set(wireRef(m, ref.id, w.id), w));
  await commit(m, ops);
  return ref.id;
}

export async function listMyCircuits(uid) {
  const m = await need();
  const q = m.query(m.collection(m.db, 'circuits'), m.where('ownerId', '==', uid), m.orderBy('updatedAt', 'desc'), m.limit(200));
  return (await m.getDocs(q)).docs.map(metaOf);
}

/** circuits other people shared with this user */
export async function listSharedWithMe(uid) {
  const m = await need();
  const q = m.query(m.collectionGroup(m.db, 'members'), m.where('uid', '==', uid), m.limit(100));
  const out = [];
  for (const docSnap of (await m.getDocs(q)).docs) {
    const cid = docSnap.ref.parent.parent?.id;
    if (!cid || docSnap.data().role === 'removed') continue;
    try {
      const meta = await m.getDoc(metaRef(m, cid));
      if (meta.exists()) out.push({ ...metaOf(meta), myRole: docSnap.data().role });
    } catch { /* the owner removed us or the circuit is gone */ }
  }
  return out.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getCircuit(cid) {
  const m = await need();
  const [meta, parts, wires] = await Promise.all([
    m.getDoc(metaRef(m, cid)), m.getDocs(subCol(m, cid, 'parts')), m.getDocs(subCol(m, cid, 'wires')),
  ]);
  if (!meta.exists()) throw new Error('That circuit could not be found.');
  const about = metaOf(meta);
  return { meta: about, state: withTutorial(stateOf(parts, wires), readTutorial(about.tutorial)) };
}

/** write only the parts and wires that changed since the last saved state. tutorial: write that too, which only the owner may */
export async function saveCircuitDiff(cid, prev, next, { tutorial = false, ...extra } = {}) {
  const m = await need();
  const d = diffStates(prev, next);
  const ops = [];
  for (const p of d.parts) ops.push(b => b.set(partRef(m, cid, p.id), p));
  for (const w of d.wires) ops.push(b => b.set(wireRef(m, cid, w.id), w));
  for (const id of d.removedParts) ops.push(b => b.delete(partRef(m, cid, id)));
  for (const id of d.removedWires) ops.push(b => b.delete(wireRef(m, cid, id)));
  ops.push(b => b.update(metaRef(m, cid), {
    updatedAt: m.serverTimestamp(), partCount: next.parts.length, wireCount: next.wires.length, ...(tutorial ? { tutorial: tutorialText(next.tutorial) } : {}), ...extra,
  }));
  await commit(m, ops);
}

export async function updateCircuitMeta(cid, patch) {
  const m = await need();
  await m.updateDoc(metaRef(m, cid), patch);
}

export async function deleteCircuit(cid) {
  const m = await need();
  const ops = [];
  for (const name of ['parts', 'wires', 'members', 'presence', 'chat', 'comments', 'signals']) {
    for (const d of (await m.getDocs(subCol(m, cid, name))).docs) ops.push(b => b.delete(d.ref));
  }
  const talk = await m.getDocs(m.collection(m.db, 'gallery', cid, 'comments')).catch(() => null);      // what people wrote about it in the gallery
  for (const d of talk?.docs ?? []) ops.push(b => b.delete(d.ref));
  // likes belong to the people who gave them: the rules let them go only together with the circuit, or once it is gone
  const likes = (await m.getDocs(subCol(m, cid, 'likes'))).docs;
  ops.push(b => b.delete(metaRef(m, cid)));
  for (const d of likes) ops.push(b => b.delete(d.ref));
  await commit(m, ops);
}

/** copy a circuit the user can read into their own account */
export async function duplicateCircuit(cid, { uid, name, title }) {
  const { meta, state } = await getCircuit(cid);
  return createCircuit({ uid, name, title: title || `${meta.title} (copy)`, state, thumb: meta.thumb ?? '' });
}

/**
 * live updates for one circuit.
 * onState receives the whole circuit every time a part or wire changes.
 * resolves to a stop() function.
 */
export async function subscribeCircuit(cid, { onMeta, onState, onError }) {
  const m = await need();
  let stopped = false;
  const parts = new Map(), wires = new Map();
  const emit = () => { if (!stopped) onState({ version: 3, parts: [...parts.values()], wires: [...wires.values()] }); };
  const watch = (name, into) => m.onSnapshot(subCol(m, cid, name), snap => {
    for (const ch of snap.docChanges()) {
      if (ch.type === 'removed') into.delete(ch.doc.id); else into.set(ch.doc.id, ch.doc.data());
    }
    emit();
  }, err => onError?.(err));
  const unsubs = [
    watch('parts', parts),
    watch('wires', wires),
    m.onSnapshot(metaRef(m, cid), snap => { if (snap.exists()) onMeta?.(metaOf(snap)); }, err => onError?.(err)),
  ];
  const stop = () => { stopped = true; for (const u of unsubs) u(); };
  return stop;
}
