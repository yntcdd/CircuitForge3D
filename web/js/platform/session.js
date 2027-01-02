// One open circuit: where it is stored (nowhere yet, locally, or in the cloud),
// who may change it, autosave, and the live updates that come from other people.
import { newLocalId, getLocal, putLocal, listLocal, deleteLocal } from './local.js';
import * as cloud from './cloud.js';
import * as collab from './collab.js';
import { ensureGuest } from './account.js';
import { nameFor } from './names.js';
import { pictureOf } from './pictures.js';
import { normalizeState, stableStringify, withoutComments, withTutorial } from './circuit.js';
import { thumbSvg } from '../schematic/layout.js';

const AUTOSAVE_MS = 700;
const AUTOSAVE_MAX_MS = 2000;                // never wait longer than this, however busy the circuit is
const PRESENCE_MS = 1200;                    // alone in the circuit
const PRESENCE_LIVE_MS = 400;                // someone is here to see the pointer move
const PRESENCE_BEAT_MS = 25000;              // sitting still is not the same as having left
const STALE_MS = 60000;
const OPEN_KEY = 'circuitdynamix.open';

export function createSession(app) {
  const listeners = new Set();
  let user = null, profile = null;
  let guest = null, openedAs = null;          // guest: the invisible identity of someone without an account
  let kind = 'none', id = null, title = 'Untitled circuit', role = 'owner', meta = null;
  let synced = null, dirty = false, saving = false, error = null;
  let stopCircuit = null, stopPresence = null, token = 0;
  let saveTimer = 0, retryTimer = 0, presenceTimer = 0, muted = false, applying = false;
  let pendingRemote = null, dirtySince = 0;
  let tutorialSeen = '';                      // the tutorial in the cloud, as it was last told to us
  let others = [], here = [];                 // here: everyone the cloud says is present; others: those who count
  let members = [], mine = null, voice = null, stopMembers = null;
  let cursor = null, selection = null, picked = [], doing = '', view = '3d';
  const peerListeners = new Set();

  const who = () => user ?? guest;
  const info = () => ({ kind, id, title, role, meta, dirty, saving, error, readOnly: role === 'viewer' || role === 'commenter', others, members, muted: !!mine?.muted, user, profile, me: who() });
  const notify = () => { for (const fn of listeners) fn(info()); };
  const same = (a, b) => stableStringify(a) === stableStringify(b);
  const myName = () => (user ? profile?.displayName || nameFor(user.uid) : guest ? nameFor(guest.uid) : 'Someone');
  /** sharing and joining need an identity, not an account; throws SIGN_IN_REQUIRED if guests are switched off */
  async function identify() {
    if (!who()) guest = await ensureGuest();
    return who();
  }

  /** remember which circuit was open, so a refresh or a reopened tab continues where it left off */
  function remember() {
    try { localStorage.setItem(OPEN_KEY, JSON.stringify({ kind, id, title })); } catch { /* storage unavailable */ }
  }

  /**
   * The circuit as it should be saved: a copy that later edits cannot change behind our back,
   * without the pin levels a running sketch is driving at this moment.
   */
  function snapshot() {
    const state = JSON.parse(JSON.stringify(app.serialize()));
    for (const running of app.runningBoards?.() ?? []) {
      const board = state.parts.find(p => p.id === running);
      if (!board) continue;
      const before = synced?.parts.find(p => p.id === running)?.props ?? {};
      for (const k of ['modes', 'pwm']) { if (before[k] === undefined) delete board.props[k]; else board.props[k] = before[k]; }
    }
    return kind === 'cloud' ? withoutComments(state) : state;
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
    synced = snapshot();
    dirty = false;
  }

  // ---------------------------------------------------------------- saving
  function touch() {
    if (muted) return;
    // a running sketch reports a change on every blink: that alone is nothing to save,
    // and it must not keep pushing back the save of a real edit
    if (!dirty && kind !== 'none' && synced && same(snapshot(), synced)) return;
    if (!dirty) dirtySince = Date.now();
    dirty = true;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flush, Math.max(0, Math.min(AUTOSAVE_MS, dirtySince + AUTOSAVE_MAX_MS - Date.now())));
    notify();
  }

  async function flush() {
    clearTimeout(saveTimer);
    clearTimeout(retryTimer);
    if (!dirty || saving) return;
    if (kind === 'none' || info().readOnly) { dirty = false; notify(); return; }   // the draft stays in this browser
    const state = snapshot();
    if (synced && same(state, synced)) { dirty = false; notify(); return; }
    saving = true; error = null; notify();
    try {
      const thumb = thumbSvg(state);
      if (kind === 'local') {
        const rec = await getLocal(id);
        await putLocal({ ...rec, id, title, state, thumb, updatedAt: Date.now(), createdAt: rec?.createdAt ?? Date.now() });
      } else {
        await cloud.saveCircuitDiff(id, synced, state, { thumb, tutorial: role === 'owner' && !same(state.tutorial, synced?.tutorial) });
      }
      synced = state;
      dirty = !same(snapshot(), state);       // something was changed while this was being sent
      if (dirty) { dirtySince = Date.now(); saveTimer = setTimeout(flush, AUTOSAVE_MS); }
    } catch (err) {
      error = err?.message ?? String(err);
      retryTimer = setTimeout(flush, 8000);     // offline or a dropped connection: try again shortly
    }
    saving = false;
    notify();
  }

  // ---------------------------------------------------------------- live updates from other people
  function onRemote(remote) {
    if (synced && same(withTutorial(remote, synced.tutorial), synced)) return;         // our own writes coming back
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
      // parts and wires arrive one after the other, and a part that was deleted may come back:
      // keep everything the tutorial points at, not only what is on the bench at this moment
      const tutorial = app.wholeTutorial();
      let state;
      try { state = checked(withTutorial(remote, tutorial)); } catch { return; }  // a collaborator sent something impossible: ignore it
      if (!same(snapshot(), state)) { adopt(state); app.setTutorial(tutorial); }
      else synced = state;
    } finally {
      applying = false;
      notify();
      if (pendingRemote) setTimeout(applyPending, 300);
    }
  }

  /** the tutorial travels with the circuit itself, apart from its parts and wires: the owner changed it on another device, or while somebody reads it */
  function onRemoteTutorial(text = '') {
    if (text === tutorialSeen) return;
    tutorialSeen = text;
    const now = snapshot().tutorial, theirs = cloud.readTutorial(text);
    if (role === 'owner' && !same(now, synced?.tutorial)) return;        // it is being written here: what is written last stays
    app.setTutorial(theirs);
    synced = withTutorial(synced, snapshot().tutorial);
  }

  // ---------------------------------------------------------------- presence
  function schedulePresence() {
    if (kind !== 'cloud' || !who() || presenceTimer) return;     // one is on its way already and will take the latest along
    presenceTimer = setTimeout(() => {
      presenceTimer = 0;
      const me = who();
      if (!me || kind !== 'cloud') return;
      collab.writePresence(id, me.uid, {
        name: myName(), color: collab.presenceColor(me.uid), photoURL: user ? pictureOf(profile, user) : '',
        cursor, selection, picked, doing, view, voice, guest: !user,
      }).catch(() => {});
    }, others.length ? PRESENCE_LIVE_MS : PRESENCE_MS);
  }
  setInterval(() => {
    if (!others.length) return;
    if (!document.hidden || voice) schedulePresence();
    setPresence(here);                       // someone who closed the lid without saying goodbye drops out
  }, PRESENCE_BEAT_MS);

  /** the member list and this person's own place in it; the owner can change both while the circuit is open */
  function setMembers(list) {
    members = list;
    setPresence(here);
    notify();
  }
  function setMine(m) {
    if (role === 'owner') return;
    if (!m || m.role === 'removed') {
      const name = String(title).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));      // the organizer chose it, and a message may hold tags
      leave().then(() => app.toast(`The organizer removed you from “${name}”. What is on your bench is now your own copy.`, 'warn', 9000));
      return;
    }
    const was = mine;
    mine = m;
    if (m.role !== role) {
      role = m.role;
      const locked = info().readOnly;
      if (locked && dirty && synced) adopt(synced);         // a change that was not sent yet can no longer be sent
      app.setReadOnly(locked);
      app.toast(`The organizer changed what you can do: you ${collab.ROLES[role] ?? 'can look'} now.`, '', 7000);
    }
    if (was && !!was.muted !== !!m.muted) app.toast(m.muted ? 'The organizer muted you.' : 'The organizer unmuted you.', '', 6000);
    notify();
  }

  function setPresence(list) {
    here = list;
    const now = Date.now();
    const before = new Set(others.map(p => p.uid)), roster = l => JSON.stringify(l.map(p => [p.uid, p.name, p.photoURL, p.color, p.voice, p.guest]));
    const gone = new Set(members.filter(m => m.role === 'removed').map(m => m.uid));
    const was = roster(others);
    others = list.filter(p => p.uid !== who()?.uid && !gone.has(p.uid) && now - (p.lastSeen || 0) < STALE_MS)
      .map(p => ({ ...p, color: /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : collab.presenceColor(p.uid) }));
    if (others.some(p => !before.has(p.uid))) schedulePresence();        // let someone who has just arrived see us
    for (const fn of peerListeners) fn(others);
    if (roster(others) !== was) notify();      // a pointer that moved is no news to the rest of the page
  }

  // ---------------------------------------------------------------- opening and closing
  async function leave() {
    token++;
    if (kind === 'gallery') history.replaceState(null, '', location.pathname);      // a refresh no longer brings it back
    clearTimeout(saveTimer); clearTimeout(retryTimer); clearTimeout(presenceTimer); presenceTimer = 0;
    if (kind === 'cloud' && id && who()?.uid === openedAs && openedAs) collab.clearPresence(id, openedAs).catch(() => {});
    openedAs = null;
    stopCircuit?.(); stopPresence?.(); stopMembers?.();
    stopCircuit = stopPresence = stopMembers = null;
    kind = 'none'; id = null; meta = null; role = 'owner'; synced = null; dirty = false; error = null;
    others = []; here = []; members = []; mine = null; voice = null; pendingRemote = null;
    for (const fn of peerListeners) fn(others);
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

  /** look at a circuit from the gallery: it can be tried out, but to change it you make a copy. Nothing is stored, so your own draft stays where it is */
  async function openGallery({ id: gid = null, title: name, state, meta: about = null }) {
    if (kind !== 'none') await leave();
    kind = 'gallery'; id = gid; meta = about; role = 'viewer'; title = name || 'Untitled circuit'; error = null;
    adopt(checked(state));
    app.setReadOnly(true);
    notify();
  }
  /** a copy of the circuit on the bench that is your own: in your account when you are signed in, or else in this browser */
  async function makeCopy() {
    await openExample({ title: `${title} (copy)`.slice(0, 80), state: snapshot() });
    if (user) await saveToCloud(); else await saveAsLocal();
  }

  /** open a circuit as an editable draft in this browser */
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
    if (kind === 'gallery') { await makeCopy(); return id; }
    if (kind === 'local' && id) { title = name || title; await flush(); return id; }
    const state = snapshot();
    const rec = { id: newLocalId(), title: name || title, state, thumb: thumbSvg(state), createdAt: Date.now(), updatedAt: Date.now() };
    await putLocal(rec);
    kind = 'local'; id = rec.id; title = rec.title; synced = state; dirty = false; error = null;
    remember();
    notify();
    return id;
  }

  async function openCloud(cid, { key, role: linkRole } = {}) {
    const wanted = collab.linkRole(linkRole);
    if (key) await identify().catch(e => { if (e.message !== 'SIGN_IN_REQUIRED') throw e; });
    const me = who();
    const join = async () => {
      try { return await collab.joinCircuit(cid, { key, role: wanted, uid: me.uid, name: myName(), guest: !user }); }
      catch (err) { throw err?.code === 'permission-denied' ? new Error('This share link does not work for you: it was replaced, or the organizer removed you. Ask them to let you in.') : err; }
    };
    let circuit, myRole = null;
    try {
      circuit = await cloud.getCircuit(cid);
    } catch (err) {
      if (!me || (!key && !user)) throw new Error('SIGN_IN_REQUIRED');
      if (!key) throw new Error('You do not have access to that circuit.');
      myRole = await join();
      circuit = await cloud.getCircuit(cid);
    }
    if (me && circuit.meta.ownerId === me.uid) myRole = 'owner';
    else if (me && !myRole) myRole = await collab.myRole(cid, me.uid);
    if (!myRole && me && key) myRole = await join().catch(() => null);
    if (myRole === 'removed') { if (!circuit.meta.published) throw new Error('The organizer removed you from this circuit.'); myRole = null; }
    if (!myRole) {
      if (!circuit.meta.published) throw new Error(user ? 'You no longer have access to that circuit.' : 'SIGN_IN_REQUIRED');
      // published circuits are public: everyone may look, and change a copy of their own
      await openGallery({ id: cid, title: circuit.meta.title, state: circuit.state, meta: circuit.meta });
      return 'gallery';
    }
    await leave();
    const start = token;
    adopt(checked(circuit.state));
    openedAs = me.uid;
    tutorialSeen = circuit.meta.tutorial ?? '';
    kind = 'cloud'; id = cid; meta = circuit.meta; title = circuit.meta.title; role = myRole;
    app.setReadOnly(info().readOnly);
    stopCircuit = await cloud.subscribeCircuit(cid, {
      onMeta: m => { if (token === start) { meta = m; if (m.title !== title && !dirty) title = m.title; onRemoteTutorial(m.tutorial); notify(); } },
      onState: remote => { if (token === start) onRemote(remote); },
      onError: err => { if (token !== start) return; error = err?.code === 'permission-denied' ? 'Your access to this circuit was removed.' : (err?.message ?? String(err)); notify(); },
    });
    if (token !== start) { stopCircuit(); return; }
    stopPresence = await collab.subscribePresence(cid, list => { if (token === start) setPresence(list); });
    if (token !== start) { stopPresence(); return; }
    stopMembers = await collab.subscribeMembers(cid, me.uid, {
      onList: list => { if (token === start) setMembers(list); },
      onMine: myRole === 'owner' ? null : m => { if (token === start) setMine(m); },
    });
    if (token !== start) { stopMembers?.(); return; }
    schedulePresence();
    remember();
    notify();
    return myRole;
  }

  /** put the open circuit online and switch its link on; works with or without an account */
  async function share() {
    await saveToCloud();
    if (role === 'owner' && !meta?.share?.enabled) {
      const link = await collab.enableSharing(id, 'editor');
      meta = { ...meta, share: { enabled: true, ...link } };
      notify();
    }
  }

  /** leave a circuit that belongs to someone else and carry on with a copy of it in this browser */
  const editCopy = () => openExample({ title: `${title} (copy)`, state: snapshot() });

  /** a guest who signs in to an account they already had is a different person to the rules: join again through the link */
  async function identityChanged() {
    if (kind === 'gallery' && user && meta?.ownerId === user.uid) { await openCloud(id); return; }      // it turns out to be your own
    if (kind !== 'cloud' || !openedAs || !who() || who().uid === openedAs) return;
    const cid = id, link = meta?.share;
    try {
      if (!link?.enabled) throw new Error('not shared');
      await openCloud(cid, { key: link.key, role: link.role });
    } catch { await leave(); }                 // the circuit stays on the bench as a draft
  }

  /** a circuit that goes online takes the comments on its parts along */
  async function createOnline(state, name, thumb) {
    const cid = await cloud.createCircuit({ uid: who().uid, name: myName(), title: name, state: withoutComments(state), thumb });
    const said = state.parts.flatMap(p => (p.comments ?? []).map(c => ({ part: p.id, type: p.type, text: c.text, at: c.at }))).sort((a, b) => a.at - b.at);
    let lost = 0;
    for (const { part, type, text } of said) {
      try { await collab.sendComment(cid, { uid: who().uid, name: myName(), guest: !user, text, part, type }); } catch { lost++; }
    }
    if (lost) app.toast(`${lost} comment${lost === 1 ? '' : 's'} could not be put online.`, 'warn', 9000);
    return cid;
  }

  async function saveToCloud(name) {
    await identify();
    if (kind === 'gallery') await openExample({ title: `${title} (copy)`.slice(0, 80), state: snapshot() });
    if (kind === 'cloud' && id) { title = name || title; await flush(); return id; }
    const state = snapshot();
    const cid = await createOnline(state, name || title, thumbSvg(state));
    await openCloud(cid);
    return cid;
  }

  async function rename(name) {
    if (kind === 'gallery') throw new Error('Make a copy first. Then you can give it your own name.');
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
      await createOnline(rec.state, rec.title, rec.thumb ?? '');
      copied++;
    }
    return copied;
  }

  async function removeLocal(localId) {
    await deleteLocal(localId);
    if (kind === 'local' && id === localId) { await leave(); notify(); }
  }

  return {
    info, touch, flush, leave, openLocal, openExample, openGallery, makeCopy, saveAsLocal, openCloud, saveToCloud, share, editCopy, rename, copyLocalToCloud, removeLocal,
    adopt, restore, adoptDraftTitle,
    on(fn) { listeners.add(fn); fn(info()); return () => listeners.delete(fn); },
    setGuest(g) { guest = g; },
    setUser(u, p) { user = u; profile = u ? p ?? profile : null; notify(); schedulePresence(); return identityChanged(); },
    onPeers(fn) { peerListeners.add(fn); fn(others); return () => peerListeners.delete(fn); },
    /** where the pointer is and what it is busy with; nobody is told while nobody else is here */
    setCursor(c, what = '') {
      if (!c && !cursor && what === doing) return;
      cursor = c; doing = what;
      if (others.length) schedulePresence();
    },
    setSelection(s, all = s ? [s] : []) { selection = s; picked = all.slice(0, 40); schedulePresence(); },
    /** { id, mic } while talking, null when not */
    setVoice(v) { voice = v; schedulePresence(); },
    myName,
    setView(v) { view = v; schedulePresence(); },
    retryNow: flush,
    get others() { return others; },
  };
}
