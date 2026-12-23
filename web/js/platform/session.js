// One open circuit: where it is stored (nowhere yet, locally, or in the cloud),
// who may change it, autosave, and the live updates that come from other people.
import { newLocalId, getLocal, putLocal, listLocal, deleteLocal } from './local.js';
import * as cloud from './cloud.js';
import * as collab from './collab.js';
import { normalizeState, stableStringify } from './circuit.js';
import { thumbSvg } from '../schematic/layout.js';

const AUTOSAVE_MS = 700;
const PRESENCE_MS = 1200;
const STALE_MS = 60000;
const OPEN_KEY = 'circuitforge3d.open';

export function createSession(app) {
  const listeners = new Set();
  let user = null, profile = null;
  let kind = 'none', id = null, title = 'Untitled circuit', role = 'owner', meta = null;
  let synced = null, dirty = false, saving = false, error = null;
  let stopCircuit = null, stopPresence = null, token = 0;
  let saveTimer = 0, retryTimer = 0, presenceTimer = 0, muted = false, applying = false;
  let pendingRemote = null;
  let others = [];
  let cursor = null, selection = null, view = '3d';

  const info = () => ({ kind, id, title, role, meta, dirty, saving, error, readOnly: role === 'viewer', others, user, profile });
  const notify = () => { for (const fn of listeners) fn(info()); };
  const same = (a, b) => stableStringify(a) === stableStringify(b);
  const myName = () => profile?.displayName || user?.displayName || 'Someone';

  /** remember which circuit was open, so a refresh or a reopened tab continues where it left off */
  function remember() {
    try { localStorage.setItem(OPEN_KEY, JSON.stringify({ kind, id, title })); } catch { /* storage unavailable */ }
  }

  /** every state that comes from outside the app is checked before it is loaded */
  function checked(raw) {
    const res = normalizeState(raw, app.validationCtx());
    if (!res.ok) throw new Error(res.error);
    return res.state;
  }

  function adopt(state) {                      // load a circuit without it counting as an edit
    muted = true;
    try { app.loadState(state); } finally { muted = false; }
    synced = app.serialize();
    dirty = false;
  }

  // ---------------------------------------------------------------- saving
  function touch() {
    if (muted) return;
    dirty = true;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flush, AUTOSAVE_MS);
    notify();
  }

  async function flush() {
    clearTimeout(saveTimer);
    clearTimeout(retryTimer);
    if (!dirty || saving) return;
    if (kind === 'none' || role === 'viewer') { dirty = false; notify(); return; }   // the draft stays in this browser
    const state = app.serialize();
    if (synced && same(state, synced)) { dirty = false; notify(); return; }
    saving = true; error = null; notify();
    try {
      const thumb = thumbSvg(state);
      if (kind === 'local') {
        const rec = await getLocal(id);
        await putLocal({ ...rec, id, title, state, thumb, updatedAt: Date.now(), createdAt: rec?.createdAt ?? Date.now() });
      } else {
        await cloud.saveCircuitDiff(id, synced, state, { thumb });
      }
      synced = state;
      dirty = false;
    } catch (err) {
      error = err?.message ?? String(err);
      retryTimer = setTimeout(flush, 8000);     // offline or a dropped connection: try again shortly
    }
    saving = false;
    notify();
  }

  // ---------------------------------------------------------------- live updates from other people
  function onRemote(remote) {
    if (synced && same(remote, synced)) return;         // our own writes coming back
    pendingRemote = remote;
    applyPending();
  }

  async function applyPending() {
    if (!pendingRemote || applying || app.isBusy()) return;
    const remote = pendingRemote;
    pendingRemote = null;
    applying = true;
    try {
      if (dirty) await flush();
      if (error) { pendingRemote = remote; return; }     // could not send our edits: keep them and wait
      if (app.isBusy()) { pendingRemote = remote; return; }
      let state;
      try { state = checked(remote); } catch { return; }  // a collaborator sent something impossible: ignore it
      if (!same(app.serialize(), state)) adopt(state);
      else synced = state;
    } finally {
      applying = false;
      notify();
      if (pendingRemote) setTimeout(applyPending, 300);
    }
  }

  // ---------------------------------------------------------------- presence
  function schedulePresence() {
    if (kind !== 'cloud' || !user) return;
    clearTimeout(presenceTimer);
    presenceTimer = setTimeout(() => {
      collab.writePresence(id, user.uid, {
        name: myName(), color: collab.presenceColor(user.uid), photoURL: profile?.photoURL || user.photoURL || '',
        cursor, selection, view,
      }).catch(() => {});
    }, PRESENCE_MS);
  }

  function setPresence(list) {
    const now = Date.now();
    others = list.filter(p => p.uid !== user?.uid && now - (p.lastSeen || 0) < STALE_MS);
    notify();
  }

  // ---------------------------------------------------------------- opening and closing
  async function leave() {
    token++;
    clearTimeout(saveTimer); clearTimeout(retryTimer); clearTimeout(presenceTimer);
    if (kind === 'cloud' && user && id) collab.clearPresence(id, user.uid).catch(() => {});
    stopCircuit?.(); stopPresence?.();
    stopCircuit = stopPresence = null;
    kind = 'none'; id = null; meta = null; role = 'owner'; synced = null; dirty = false; error = null;
    others = []; pendingRemote = null;
    app.setReadOnly(false);
    remember();
    notify();
  }

  async function openLocal(localId) {
    const rec = await getLocal(localId);
    if (!rec) throw new Error('That circuit is no longer saved in this browser.');
    await leave();
    adopt(checked(rec.state));
    kind = 'local'; id = rec.id; title = rec.title || 'Untitled circuit'; role = 'owner';
    remember();
    notify();
  }

  /** open a built-in gallery example as an editable draft in this browser */
  async function openExample(example) {
    await leave();
    adopt(checked(example.state));
    kind = 'none'; id = null; meta = null; role = 'owner';
    title = example.title || 'Untitled circuit';
    error = null;
    app.setReadOnly(false);
    remember();
    muted = true;
    try { app.saveNow?.(); } finally { muted = false; }
    dirty = false;
    notify();
  }

  async function saveAsLocal(name) {
    if (kind === 'local' && id) { title = name || title; await flush(); return id; }
    const state = app.serialize();
    const rec = { id: newLocalId(), title: name || title, state, thumb: thumbSvg(state), createdAt: Date.now(), updatedAt: Date.now() };
    await putLocal(rec);
    kind = 'local'; id = rec.id; title = rec.title; synced = state; dirty = false; error = null;
    remember();
    notify();
    return id;
  }

  async function openCloud(cid, { key, role: linkRole } = {}) {
    let circuit;
    try {
      circuit = await cloud.getCircuit(cid);
    } catch (err) {
      if (!user) throw new Error('SIGN_IN_REQUIRED');
      if (!key) throw new Error('You do not have access to that circuit.');
      await collab.joinCircuit(cid, { key, role: linkRole === 'viewer' ? 'viewer' : 'editor', uid: user.uid, name: myName() });
      circuit = await cloud.getCircuit(cid);
    }
    const isOwner = !!user && circuit.meta.ownerId === user.uid;
    let myRole = isOwner ? 'owner' : null;
    if (!isOwner && user) {
      const members = await collab.listMembers(cid);
      myRole = members.find(m => m.uid === user.uid)?.role ?? null;
    }
    if (!myRole) {
      // a published circuit can be looked at by anyone, signed in or not
      if (!circuit.meta.published) throw new Error(user ? 'You no longer have access to that circuit.' : 'SIGN_IN_REQUIRED');
      myRole = 'viewer';
    }
    await leave();
    const start = token;
    adopt(checked(circuit.state));
    kind = 'cloud'; id = cid; meta = circuit.meta; title = circuit.meta.title; role = myRole;
    app.setReadOnly(myRole === 'viewer');
    stopCircuit = await cloud.subscribeCircuit(cid, {
      onMeta: m => { if (token === start) { meta = m; if (m.title !== title && !dirty) title = m.title; notify(); } },
      onState: remote => { if (token === start) onRemote(remote); },
      onError: err => { if (token !== start) return; error = err?.code === 'permission-denied' ? 'Your access to this circuit was removed.' : (err?.message ?? String(err)); notify(); },
    });
    if (token !== start) { stopCircuit(); return; }
    stopPresence = await collab.subscribePresence(cid, list => { if (token === start) setPresence(list); });
    if (token !== start) { stopPresence(); return; }
    schedulePresence();
    remember();
    notify();
  }

  async function saveToCloud(name) {
    if (!user) throw new Error('SIGN_IN_REQUIRED');
    if (kind === 'cloud' && id) { title = name || title; await flush(); return id; }
    const state = app.serialize();
    const cid = await cloud.createCircuit({ uid: user.uid, name: myName(), title: name || title, state, thumb: thumbSvg(state) });
    await openCloud(cid);
    return cid;
  }

  async function rename(name) {
    const next = String(name ?? '').trim().slice(0, 80) || 'Untitled circuit';
    if (kind === 'cloud' && id && role !== 'owner') throw new Error('Only the owner can rename this circuit.');
    title = next;
    if (kind === 'cloud' && id) await cloud.updateCircuitMeta(id, { title });
    else if (kind === 'local' && id) {
      const rec = await getLocal(id);
      if (rec) await putLocal({ ...rec, title, updatedAt: Date.now() });
    }
    remember();
    notify();
  }

  /** reopen the circuit that was open when the page was last closed */
  async function restore() {
    let last = null;
    try { last = JSON.parse(localStorage.getItem(OPEN_KEY)); } catch { /* nothing saved */ }
    if (!last?.id) return false;
    try {
      if (last.kind === 'local') await openLocal(last.id);
      else if (last.kind === 'cloud') await openCloud(last.id);
      else return false;
      return true;
    } catch { return false; }               // it was deleted or the access is gone: keep the draft
  }

  /** a re-opened draft keeps the name it was given last time */
  function adoptDraftTitle() {
    let last = null;
    try { last = JSON.parse(localStorage.getItem(OPEN_KEY)); } catch { /* nothing saved */ }
    if (last?.kind !== 'none' || !last.title || last.title === title) return false;
    title = last.title;
    remember();
    notify();
    return true;
  }

  /** copy every circuit saved in this browser into the signed-in account */
  async function copyLocalToCloud() {
    if (!user) throw new Error('SIGN_IN_REQUIRED');
    const list = await listLocal();
    let copied = 0;
    for (const item of list) {
      const rec = await getLocal(item.id);
      if (!rec) continue;
      await cloud.createCircuit({ uid: user.uid, name: myName(), title: rec.title, state: rec.state, thumb: rec.thumb ?? '' });
      copied++;
    }
    return copied;
  }

  async function removeLocal(localId) {
    await deleteLocal(localId);
    if (kind === 'local' && id === localId) { await leave(); notify(); }
  }

  return {
    info, touch, flush, leave, openLocal, openExample, saveAsLocal, openCloud, saveToCloud, rename, copyLocalToCloud, removeLocal,
    adopt, restore, adoptDraftTitle,
    on(fn) { listeners.add(fn); fn(info()); return () => listeners.delete(fn); },
    setUser(u, p) { user = u; profile = p ?? profile; notify(); },
    setCursor(c) { cursor = c; schedulePresence(); },
    setSelection(s) { selection = s; schedulePresence(); },
    setView(v) { view = v; schedulePresence(); },
    retryNow: flush,
    get others() { return others; },
  };
}
