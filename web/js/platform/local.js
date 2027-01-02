// "Local Circuits": circuits saved in this browser with IndexedDB, so no
// account is needed and they survive a refresh or a closed tab.
// If IndexedDB is unavailable (private browsing, very old browsers) the same
// records are kept in localStorage instead.

const DB_NAME = 'circuitdynamix-local';
const STORE = 'circuits';
const FALLBACK_KEY = 'circuitdynamix.localCircuits';

let dbPromise = null;

function openDb() {
  if (!('indexedDB' in globalThis)) return Promise.reject(new Error('no indexedDB'));
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('blocked'));
  });
  return dbPromise;
}

// ---- fallback storage
function readFallback() {
  try { return JSON.parse(localStorage.getItem(FALLBACK_KEY)) ?? []; } catch { return []; }
}
function writeFallback(list) {
  try { localStorage.setItem(FALLBACK_KEY, JSON.stringify(list)); } catch { /* storage full */ }
}
function fallbackOp(mode, fn) {
  const list = readFallback();
  const out = fn(list);
  if (mode === 'readwrite') writeFallback(list);
  return out;
}

async function withStore(mode, fn) {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = fn(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req?.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } catch (err) {
    if (err?.name === 'QuotaExceededError') throw new Error('This browser has no room left to store circuits.');
    return fallbackOp(mode, fn);                     // the object store API is close enough for the fallback
  }
}

export const newLocalId = () => `local-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

/** every saved circuit, newest first, without the circuit data itself */
export async function listLocal() {
  const all = (await withStore('readonly', s => s.getAll())) ?? [];
  return all
    .map(({ state, ...meta }) => ({ ...meta, partCount: state?.parts?.length ?? 0, wireCount: state?.wires?.length ?? 0 }))
    .sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
}

export async function getLocal(id) {
  return (await withStore('readonly', s => s.get(id))) ?? null;
}

export async function putLocal(record) {
  await withStore('readwrite', s => s.put(record));
  return record;
}

export async function deleteLocal(id) {
  await withStore('readwrite', s => s.delete(id));
}

export async function renameLocal(id, title) {
  const rec = await getLocal(id);
  if (!rec) return null;
  rec.title = title;
  rec.updatedAt = Date.now();
  return putLocal(rec);
}

export async function duplicateLocal(id) {
  const rec = await getLocal(id);
  if (!rec) return null;
  const now = Date.now();
  return putLocal({ ...rec, id: newLocalId(), title: `${rec.title} (copy)`, createdAt: now, updatedAt: now });
}
