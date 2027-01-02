// The admin page: who has an account, every circuit saved online, and the gallery comments.
// It is in English only: nobody but the people who run the site opens it. Who that is, the database decides (firestore.rules);
// for anyone else this page stays empty, because the database does not answer.
import { h, avatar, timeAgo, spinner, confirmDialog, modal } from './platform/ui.js';
import { watchAuth, ensureProfile, signOutNow } from './platform/account.js';
import { pictureOf } from './platform/pictures.js';
import { nameFor } from './platform/names.js';
import { authDialog } from './platform/panels.js';
import { isAdmin, listHeld, holdPerson, releasePerson, listPeople, listCircuits, listComments, unpublishCircuit, deleteCircuit, deleteTalk } from './platform/admin.js';

const $ = id => document.getElementById(id);
const main = $('adm-main'), sub = $('adm-sub'), stats = $('adm-stats'), accountBtn = $('btn-account');
const WEEK = 7 * 864e5;
let user = null, run = 0, people = null, circuits = null, comments = null, held = new Map(), tab = 'people', find = '';

function toast(msg, kind = '', ms = 4000) {
  const el = h('div', { class: `toast ${kind}` }, msg);
  $('toasts').append(el);
  setTimeout(() => el.classList.add('fade'), ms);
  setTimeout(() => el.remove(), ms + 500);
}
const app = { toast };
const btn = (text, onclick, cls = '') => h('button', { type: 'button', class: cls, onclick }, text);
const day = ms => (ms ? new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '');
const person = uid => people.list.find(p => p.uid === uid);
const nameOf = (uid, fallback) => person(uid)?.displayName || fallback || nameFor(uid);
const profileLink = (uid, name) => h('a', { href: `profile.html?u=${encodeURIComponent(uid)}` }, name);

/** nothing to manage: a line of text and maybe a button */
function plain(title, text, ...more) {
  sub.textContent = title;
  stats.replaceChildren();
  main.replaceChildren(h('p', { class: 'adm-note' }, text), ...more);
}

function drawStats() {
  const fresh = people.list.filter(p => p.createdAt > Date.now() - WEEK).length;
  const facts = [['Accounts', people.total], ['New this week', fresh], ['Circuits saved online', circuits.total], ['In the gallery', circuits.published]];
  sub.textContent = '';
  stats.replaceChildren(...facts.map(([name, n]) => h('div', {}, h('dt', {}, name), h('dd', {}, String(n)))));
}

/** run one change, with the button off while it is busy */
async function change(button, work, done) {
  button.disabled = true;
  try { await work(); toast(done, 'good'); } catch (e) {
    console.warn('[admin]', e);
    toast('That did not work. Check your connection and try again.', 'warn');
    button.disabled = false;
    return;
  }
  drawStats();
  drawList();
}

// ---- muting, timing out and banning. firestore.rules is what really stops people
const HOLDS = {
  mute: { button: 'Mute', title: 'Mute', ok: 'Mute', end: 'Unmute', text: 'They cannot write comments, chat or talk until you unmute them. They can still build, save and share.' },
  timeout: { button: 'Time out', title: 'Time out', ok: 'Time out', end: 'End time-out', text: 'They cannot comment, chat, like, publish or save online for this long. It ends by itself.' },
  ban: { button: 'Ban', title: 'Ban', ok: 'Ban', end: 'Unban', text: 'They cannot comment, chat, like, publish or save online until you unban them. Their circuits stay where they are: take them out of the gallery or delete them under Circuits.' },
};
const LENGTHS = [[10, '10 minutes'], [60, '1 hour'], [1440, '1 day'], [10080, '1 week'], [43200, '30 days']];
const holdOf = uid => { const x = held.get(uid); return x && (!x.until || x.until > Date.now()) ? x : null; };
function status(uid) {
  const x = holdOf(uid);
  if (!x) return 'Active';
  const end = x.until ? new Date(x.until).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '';
  return h('div', { class: 'adm-held' }, h('b', {}, { mute: 'Muted', timeout: `Timed out until ${end}`, ban: 'Banned' }[x.kind]), x.reason ? h('small', {}, x.reason) : null);
}
function askHold(kind, name) {
  return new Promise(resolve => {
    const k = HOLDS[kind], reason = h('input', { type: 'text', class: 'field', maxLength: 200 });
    const long = kind === 'timeout' ? h('select', { class: 'field' }, LENGTHS.map(([n, text]) => h('option', { value: n }, text))) : null;
    let answer = null;
    const go = () => { answer = { kind, minutes: Number(long?.value), reason: reason.value }; m.close(); };
    reason.onkeydown = e => { if (e.key === 'Enter') go(); };
    const m = modal({
      title: `${k.title} ${name}?`, sub: k.text, onClose: () => resolve(answer),
      body: h('div', {}, long ? h('label', { class: 'field-label' }, 'For how long', long) : null, h('label', { class: 'field-label' }, 'Reason (they will see it)', reason)),
      actions: [h('span', { style: { flex: '1' } }), btn('Cancel', () => m.close()), btn(k.ok, go, kind === 'mute' ? 'primary' : 'primary danger')],
    });
    (long ?? reason).focus();
  });
}
function holdButtons(p, name) {
  if (p.uid === user.uid) return h('small', {}, 'This is you');
  const now = holdOf(p.uid);
  if (now) return h('div', { class: 'adm-acts' }, btn(HOLDS[now.kind].end, e => change(e.currentTarget, async () => { await releasePerson(p.uid); held.delete(p.uid); }, `${name} can take part again.`)));
  return h('div', { class: 'adm-acts' }, Object.entries(HOLDS).map(([kind, k]) => btn(k.button, async e => {
    const b = e.currentTarget, want = await askHold(kind, name);
    if (want) change(b, async () => { held.set(p.uid, await holdPerson(p.uid, want)); }, { mute: `${name} is muted.`, timeout: `${name} is timed out.`, ban: `${name} is banned.` }[kind]);
  }, kind === 'ban' ? 'danger' : '')));
}

const TABS = {
  people: {
    label: 'People', heads: ['Name', 'Joined', 'Circuits', 'In the gallery', 'Status', ''], empty: 'Nobody has an account yet.',
    rows: () => people.list, text: p => `${p.displayName} ${p.username}`,
    cells: p => {
      const own = circuits.list.filter(c => c.ownerId === p.uid), name = p.displayName || nameFor(p.uid);
      return [h('div', { class: 'adm-who' }, avatar(name, p.photoURL), h('div', {}, profileLink(p.uid, name), h('small', {}, `@${p.username ?? ''}`))),
        day(p.createdAt), String(own.length), String(own.filter(c => c.published).length), status(p.uid), holdButtons(p, name)];
    },
  },
  circuits: {
    label: 'Circuits', heads: ['Circuit', 'Made by', 'Changed', 'Parts', 'Seen by', ''], empty: 'No circuits are saved online yet.',
    rows: () => circuits.list, text: c => `${c.title} ${nameOf(c.ownerId, c.ownerName)}`,
    cells: c => {
      const title = c.title || 'Untitled circuit';
      return [
        // a private circuit is only listed: what is on the board stays between its owner and the people they invited
        c.published ? h('a', { href: `app.html?c=${encodeURIComponent(c.id)}` }, title) : title,
        profileLink(c.ownerId, nameOf(c.ownerId, c.ownerName)), timeAgo(c.updatedAt), String(c.partCount ?? 0),
        c.published ? 'Everyone' : c.share?.enabled ? 'People with the link' : 'Only the owner',
        h('div', { class: 'adm-acts' },
          c.published ? btn('Take out of gallery', async e => {
            const b = e.currentTarget;
            if (!await confirmDialog(`Take “${title}” out of the gallery? The owner keeps the circuit and can publish it again.`, { ok: 'Take out', danger: false })) return;
            change(b, async () => { await unpublishCircuit(c.id); c.published = false; circuits.published--; comments = null; }, 'Taken out of the gallery.');
          }) : null,
          btn('Delete', async e => {
            const b = e.currentTarget;
            if (!await confirmDialog(`Delete “${title}” by ${nameOf(c.ownerId, c.ownerName)}, with its comments and likes? It cannot be brought back.`, { ok: 'Delete circuit' })) return;
            change(b, async () => {
              await deleteCircuit(c.id);
              circuits.list = circuits.list.filter(x => x !== c);
              circuits.total--;
              if (c.published) circuits.published--;
              comments = null;
            }, 'Circuit deleted.');
          }, 'danger'))];
    },
  },
  comments: {
    label: 'Comments', heads: ['Comment', 'Written by', 'On', 'When', ''], empty: 'Nobody has commented in the gallery yet.',
    rows: () => comments, text: c => `${c.text} ${c.name} ${c.project}`,
    cells: c => [h('p', { class: 'adm-text' }, c.text), profileLink(c.uid, c.name || nameOf(c.uid)),
      h('a', { href: `app.html?${c.builtin ? 'example' : 'c'}=${encodeURIComponent(c.pid)}` }, c.project), timeAgo(c.at),
      h('div', { class: 'adm-acts' }, btn('Delete', async e => {
        const b = e.currentTarget;
        if (!await confirmDialog(`Delete this comment by ${c.name}? It cannot be brought back.`, { ok: 'Delete comment' })) return;
        change(b, async () => { await deleteTalk(c.pid, c.id); comments = comments.filter(x => x !== c); }, 'Comment deleted.');
      }, 'danger'))],
  },
};

function drawList() {
  const t = TABS[tab], box = $('adm-list');
  const all = t.rows();
  if (!all) {
    box.replaceChildren(h('p', { class: 'adm-note' }, spinner(), ' Loading comments…'));
    const mine = run;
    listComments(circuits.list).then(list => { comments = list; }, e => {
      console.warn('[admin]', e);
      if (mine === run && tab === 'comments') box.replaceChildren(h('p', { class: 'adm-note' }, 'The comments could not be loaded. Check your connection and try again.'), btn('Try again', drawList));
    }).then(() => { if (mine === run && tab === 'comments' && comments) drawList(); });
    return;
  }
  const list = all.filter(r => t.text(r).toLowerCase().includes(find));
  const total = { people, circuits }[tab]?.total ?? all.length;
  box.replaceChildren(...[
    list.length ? h('table', {}, h('thead', {}, h('tr', {}, t.heads.map(x => h('th', { scope: 'col' }, x || h('span', { class: 'adm-hide' }, 'Actions'))))),
      h('tbody', {}, list.map(r => h('tr', {}, t.cells(r).map((c, i) => h('td', { 'data-head': t.heads[i] }, c))))))
      : h('p', { class: 'adm-note' }, all.length ? 'Nothing matches that search.' : t.empty),
    total > all.length ? h('p', { class: 'adm-note' }, `Only the latest ${all.length} of ${total} are listed.`) : null].filter(Boolean));
}

function drawTabs() {
  const search = h('input', { type: 'search', placeholder: 'Search', 'aria-label': 'Search this list', oninput: e => { find = e.target.value.trim().toLowerCase(); drawList(); } });
  const pick = Object.entries(TABS).map(([id, t]) => btn(t.label, () => {
    tab = id;
    find = search.value = '';
    pick.forEach(b => b.setAttribute('aria-pressed', String(b === pick[Object.keys(TABS).indexOf(id)])));
    drawList();
  }));
  pick.forEach((b, i) => b.setAttribute('aria-pressed', String(Object.keys(TABS)[i] === tab)));
  main.replaceChildren(h('div', { class: 'adm-bar' }, h('div', { class: 'adm-tabs', role: 'group', 'aria-label': 'What to manage' }, pick), search), h('div', { id: 'adm-list' }));
  drawList();
}

async function show() {
  const mine = ++run;
  people = circuits = comments = null;
  if (!user) {
    plain('Sign in to continue.', 'This page is for the people who run Circuit Dynamix.', btn('Sign in', () => authDialog(app), 'primary'));
    return;
  }
  plain('Loading…', '');
  try {
    const ok = await isAdmin(user.uid);
    if (mine !== run) return;
    if (!ok) {
      plain('This account is not an admin.', 'Sign in with an admin account to manage the site.', btn('Sign out', () => signOutNow().catch(() => toast('You could not be signed out. Try again.', 'warn'))));
      return;
    }
    const got = await Promise.all([listPeople(), listCircuits(), listHeld()]);
    if (mine !== run) return;
    [people, circuits, held] = got;
    drawStats();
    drawTabs();
  } catch (e) {
    if (mine !== run) return;
    console.warn('[admin]', e);
    plain('The page could not be loaded.', 'Check your connection and try again.', btn('Try again', show));
  }
}

accountBtn.addEventListener('click', () => { if (user) location.href = 'profile.html'; else authDialog(app); });
watchAuth(async u => {
  const p = u ? await ensureProfile(u).catch(() => null) : null;
  user = u;
  accountBtn.replaceChildren(...(u ? [avatar(p?.displayName, pictureOf(p, u)), h('span', { class: 'acc-name' }, p?.displayName || 'Account')] : [h('span', {}, 'Sign in')]));
  show();
}).catch(() => plain('The page could not be loaded.', 'Check your connection and reload the page.'));
