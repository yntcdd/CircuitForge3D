// Someone's profile: who they are and the circuits they made.
// profile.html is your own, with everything you have; profile.html?u=<id> is what others see.
import { h, avatar, thumbEl, timeAgo, spinner, confirmDialog, showMyLinks } from './platform/ui.js';
import { pictureOf, picturePicker } from './platform/pictures.js';
import { watchAuth, ensureProfile, getProfile, savePicture, signOutNow } from './platform/account.js';
import { nameFor } from './platform/names.js';
import { authDialog, profileDialog } from './platform/panels.js';
import { listMyCircuits } from './platform/cloud.js';
import { listPublishedBy } from './platform/gallery.js';
import { presenceColor } from './platform/collab.js';
import { SIGNED_IN_KEY } from './platform/config.js';
import { cloudEnabled, fb, toMillis } from './platform/firebase.js';
import { listLocal } from './platform/local.js';
import { PREBUILT_3D } from './gallery-3d-map.js';
import { startI18n } from './i18n.js';

startI18n();

const $ = id => document.getElementById(id);
const head = $('prof-head'), main = $('prof-main'), accountBtn = $('btn-account');
const wanted = new URLSearchParams(location.search).get('u');
let user = null, profile = null, guest = null, run = 0, picking = false;

function toast(msg, kind = '', ms = 4000) {
  const el = h('div', { class: `toast ${kind}` }, msg);
  $('toasts').append(el);
  setTimeout(() => el.classList.add('fade'), ms);
  setTimeout(() => el.remove(), ms + 500);
}
const app = { toast, signOut: () => signOutNow().catch(e => toast(e.message ?? String(e), 'warn')) };
const session = { info: () => ({ user, profile }), setUser(u, p) { user = u; profile = p; show(); } };
const count = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;

function drawAccount() {
  accountBtn.replaceChildren(...(user
    ? [avatar(profile?.displayName, pictureOf(profile, user)), h('span', { class: 'acc-name' }, profile?.displayName || 'Account')]
    : [h('span', {}, 'Sign in')]));
}

/** the pictures to choose from, on the page itself; a click saves at once */
function pictureSection() {
  let saves = 0;
  const note = h('p', { class: 'pic-note', role: 'status' }, 'Click a picture to use it.');
  const pick = async photoURL => {
    const before = profile, turn = ++saves;
    profile = { ...profile, photoURL };
    drawAccount();
    drawMyPicture();
    note.textContent = 'Saving…';
    try { await savePicture(user, photoURL); if (turn === saves) note.textContent = 'Saved. Everyone sees this picture now.'; }
    catch (e) {
      if (turn !== saves) return;
      profile = before;
      drawAccount();
      drawMyPicture();
      note.textContent = 'That did not save. Check your connection and try again.';
      console.warn('[profile] picture:', e);
    }
  };
  return h('section', { id: 'pictures', class: 'prof-pictures' },
    h('div', { class: 'pic-top' }, h('h2', {}, 'Choose a picture'), h('button', { type: 'button', onclick: () => togglePictures(false) }, 'Done')), note,
    picturePicker({ name: profile?.displayName || nameFor(user.uid), color: presenceColor(user.uid), current: pictureOf(profile, user), google: user.photoURL ?? '' }, pick));
}
function togglePictures(on = !picking) {
  picking = on;
  $('pictures')?.remove();
  if (on) main.prepend(pictureSection());
  const btn = $('pic-button');
  btn?.setAttribute('aria-expanded', String(on));
  if (!on) btn?.focus();
}
function face(name, photo, uid) {
  const pic = avatar(name, photo, uid ? presenceColor(uid) : '#17191b');
  pic.classList.add('prof-pic');
  pic.removeAttribute('title');
  if (pic.tagName === 'IMG') pic.alt = '';
  return pic;
}
const drawMyPicture = () => head.querySelector('.prof-pic')?.replaceWith(face(profile?.displayName || nameFor(user.uid), pictureOf(profile, user), user.uid));

function drawHead({ uid, name, handle, photo, facts = [], actions = [] }) {
  head.replaceChildren(face(name, photo, uid), h('div', { class: 'prof-who' },
    h('h1', { class: 'notranslate' }, name),
    handle ? h('p', { class: 'prof-handle' }, handle) : null,
    facts.length ? h('p', { class: 'prof-facts' }, facts.join(' · ')) : null,
    actions.length ? h('div', { class: 'prof-acts' }, actions) : null));
  document.title = `${name} · Circuit Dynamix`;
}

/** a circuit saved in this browser has no address of its own: the editor opens the one named here */
function openLocal(c) {
  localStorage.setItem('circuitdynamix.open', JSON.stringify({ kind: 'local', id: c.id, title: c.title }));
  location.href = 'app.html';
}
function card(c, { local = false, own = false } = {}) {
  const open = local ? h('button', { type: 'button', class: 'prof-open', onclick: () => openLocal(c) }, c.title || 'Untitled circuit')
    : h('a', { class: 'prof-open', href: `app.html?c=${encodeURIComponent(c.id)}` }, c.title || 'Untitled circuit');
  const when = timeAgo(c.updatedAt || c.publishedAt);
  const facts = [local ? null : own ? (c.published ? 'In the gallery' : 'Only you and people you share with') : c.category,
    c.published ? count(c.likeCount ?? 0, 'like') : null, when && `changed ${when}`];
  return h('article', { class: 'prof-card' },
    PREBUILT_3D[c.id] ? h('img', { class: 'thumb board', src: PREBUILT_3D[c.id], alt: '', loading: 'lazy' }) : thumbEl(c.thumb), h('h3', {}, open), h('p', {}, facts.filter(Boolean).join(' · ')));
}
const group = (title, list, opts, empty) => h('section', {}, h('h2', {}, title),
  list.length ? h('div', { class: 'prof-grid' }, list.map(c => card(c, opts))) : h('div', { class: 'prof-empty' }, empty));

const joined = p => {
  const ms = toMillis(p?.createdAt);
  return ms ? `Joined ${new Date(ms).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}` : null;
};
const copyLink = uid => h('button', { type: 'button', onclick: async () => {
  const link = new URL(`profile.html?u=${encodeURIComponent(uid)}`, location.href).href;
  try { await navigator.clipboard.writeText(link); toast('Link to your profile copied.', 'good'); } catch { window.prompt('Copy this link', link); }
} }, 'Copy profile link');

async function showOther(uid, mine) {
  main.replaceChildren(h('p', { class: 'prof-wait' }, spinner(), 'Loading profile…'));
  const [p, list] = await Promise.all([getProfile(uid), listPublishedBy(uid)]);
  if (mine !== run) return;
  if (!p && !list.length) {
    drawHead({ name: 'No profile here' });
    main.replaceChildren(h('p', { class: 'prof-wait' }, 'This person has no account, or the link is wrong.'), h('p', {}, h('a', { href: 'gallery.html' }, 'Look through the gallery')));
    return;
  }
  const likes = list.reduce((n, c) => n + (c.likeCount ?? 0), 0);
  drawHead({ uid, name: p?.displayName || nameFor(uid), handle: p?.username ? `@${p.username}` : 'Guest, no account', photo: p?.photoURL,
    facts: [count(list.length, 'published circuit'), count(likes, 'like'), joined(p)].filter(Boolean) });
  main.replaceChildren(group('Published circuits', list, {}, h('p', {}, 'Nothing in the gallery yet.')));
}

/** people who run the site get a way to admin.html; the database says who they are */
async function addAdminLink(mine) {
  try {
    const m = await fb();
    if (!(await m.getDoc(m.doc(m.db, 'admins', user.uid))).exists() || mine !== run) return;
    head.querySelector('.prof-acts')?.append(h('button', { type: 'button', onclick: () => { location.href = 'admin.html'; } }, 'Admin page'));
  } catch { /* not an admin, or no connection */ }
}

async function showMine(mine) {
  const me = user ?? guest;
  main.replaceChildren(h('p', { class: 'prof-wait' }, spinner(), 'Loading your circuits…'));
  let offline = false;
  const [online, local] = await Promise.all([
    me ? listMyCircuits(me.uid).catch(() => { offline = true; return []; }) : [],
    listLocal().catch(() => []),
  ]);
  if (mine !== run) return;
  const published = online.filter(c => c.published), likes = published.reduce((n, c) => n + (c.likeCount ?? 0), 0);
  const total = count(online.length + local.length, 'circuit');
  if (user) {
    const name = profile?.displayName || nameFor(user.uid);
    drawHead({ uid: user.uid, name, handle: profile?.username ? `@${profile.username}` : null, photo: pictureOf(profile, user),
      facts: [total, `${published.length} in the gallery`, count(likes, 'like'), joined(profile)].filter(Boolean),
      actions: [
        h('button', { type: 'button', class: 'main', onclick: () => profileDialog(app, session) }, 'Edit profile'),
        h('button', { type: 'button', id: 'pic-button', 'aria-expanded': String(picking), 'aria-controls': 'pictures', onclick: () => togglePictures() }, 'Change picture'),
        copyLink(user.uid),
        h('button', { type: 'button', onclick: async () => {
          if (await confirmDialog('Sign out of Circuit Dynamix? Circuits saved in this browser stay here.', { ok: 'Sign out', danger: false })) await app.signOut();
        } }, 'Sign out')] });
  } else {
    drawHead({ uid: guest?.uid, name: guest ? nameFor(guest.uid) : 'Your profile', handle: guest ? 'Guest, no account' : null, facts: [total],
      actions: cloudEnabled() ? [
        h('button', { type: 'button', class: 'main', onclick: () => authDialog(app, { mode: 'signup' }) }, 'Create an account'),
        h('button', { type: 'button', onclick: () => authDialog(app) }, 'Sign in')] : [] });
  }
  if (user) addAdminLink(mine);
  const start = h('a', { class: 'prof-start', href: 'app.html?new=1' }, 'Start an empty board');
  main.replaceChildren(...[
    user && picking ? pictureSection() : null,
    me ? group(user ? 'In your account' : 'Shared online', online, { own: true },
      offline ? h('p', {}, 'Your online circuits could not be loaded. Check your connection and reload the page.') : [h('p', {}, 'Nothing here yet. Build a circuit and save it to your account.'), start]) : null,
    local.length || !me ? group('Saved in this browser', local, { local: true }, [h('p', {}, 'Nothing here yet. Circuits you save in this browser show up here.'), start]) : null,
  ].filter(Boolean));
}

async function show() {
  const mine = ++run;
  drawAccount();
  try {
    if (wanted && wanted !== user?.uid) await showOther(wanted, mine);
    else await showMine(mine);
  } catch (e) {
    if (mine !== run) return;
    console.warn('[profile]', e);
    drawHead({ name: 'Profile' });
    main.replaceChildren(h('p', { class: 'prof-wait' }, 'The profile could not be loaded. Check your connection and reload the page.'));
  }
}

if (new URLSearchParams(location.search).has('signin')) { history.replaceState(null, '', location.pathname); if (!localStorage.getItem(SIGNED_IN_KEY)) authDialog(app); }
accountBtn.addEventListener('click', () => { if (!user) authDialog(app); else if (wanted && wanted !== user.uid) location.href = 'profile.html'; });
if (cloudEnabled()) {
  watchAuth(async u => {
    const p = u ? await ensureProfile(u).catch(() => null) : null;
    user = u; profile = p;
    showMyLinks(!!u);
    show();
  }, g => { guest = g; }).catch(show);
} else show();
