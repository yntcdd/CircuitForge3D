// The public circuit gallery: published circuits anyone can look at, and the
// likes and copies that need an account.
import { fb, toMillis } from './firebase.js';
import { getCircuit, updateCircuitMeta } from './cloud.js';
import { GALLERY_CATEGORIES } from './config.js';

export { GALLERY_CATEGORIES };

async function need() {
  const m = await fb();
  if (!m) throw new Error('The cloud is not available right now.');
  return m;
}

const metaOf = snap => {
  const d = snap.data() ?? {};
  return {
    ...d, id: snap.id,
    createdAt: toMillis(d.createdAt), updatedAt: toMillis(d.updatedAt),
    publishedAt: toMillis(d.publishedAt), lastLikedAt: toMillis(d.lastLikedAt),
  };
};

/** every published circuit, newest first; searching, filtering and sorting happen in the page */
export async function listPublished(max = 200) {
  const m = await need();
  const q = m.query(m.collection(m.db, 'circuits'), m.where('published', '==', true), m.orderBy('publishedAt', 'desc'), m.limit(max));
  return (await m.getDocs(q)).docs.map(metaOf);
}

/** what one person has published, newest first */
export async function listPublishedBy(uid) {
  const m = await need();
  const q = m.query(m.collection(m.db, 'circuits'), m.where('published', '==', true), m.where('ownerId', '==', uid), m.limit(200));
  return (await m.getDocs(q)).docs.map(metaOf).sort((a, b) => b.publishedAt - a.publishedAt);
}

export async function publishCircuit(cid, { category, description }) {
  const m = await need();
  await updateCircuitMeta(cid, {
    published: true, publishedAt: m.serverTimestamp(),
    category: GALLERY_CATEGORIES.includes(category) ? category : GALLERY_CATEGORIES[0],
    description: String(description ?? '').slice(0, 600),
  });
}

export async function unpublishCircuit(cid) {
  await updateCircuitMeta(cid, { published: false });
}

/** read a published circuit (or one the signed-in user may see) */
export async function openPublished(cid) {
  return getCircuit(cid);
}

export async function likedBy(cid, uid) {
  const m = await need();
  return (await m.getDoc(m.doc(m.db, 'circuits', cid, 'likes', uid))).exists();
}

/** the ids of every circuit this user has liked, in one query */
export async function myLikes(uid) {
  const m = await need();
  const q = m.query(m.collectionGroup(m.db, 'likes'), m.where('uid', '==', uid), m.limit(500));
  return new Set((await m.getDocs(q)).docs.map(d => d.ref.parent.parent?.id).filter(Boolean));
}

export async function likeCircuit(cid, uid) {
  const m = await need();
  const ref = m.doc(m.db, 'circuits', cid);
  await m.runTransaction(m.db, async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('That circuit is gone.');
    tx.set(m.doc(m.db, 'circuits', cid, 'likes', uid), { uid, at: m.serverTimestamp() });
    tx.update(ref, { likeCount: (snap.data().likeCount ?? 0) + 1, lastLikedAt: m.serverTimestamp() });
  });
}

export async function unlikeCircuit(cid, uid) {
  const m = await need();
  const ref = m.doc(m.db, 'circuits', cid);
  await m.runTransaction(m.db, async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('That circuit is gone.');
    tx.delete(m.doc(m.db, 'circuits', cid, 'likes', uid));
    tx.update(ref, { likeCount: Math.max(0, (snap.data().likeCount ?? 0) - 1) });
  });
}
