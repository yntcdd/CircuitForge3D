// The public gallery page: browse, search, filter and sort the circuits other
// people published, like them, look inside them, and copy them to your own
// circuits. Reading needs no account; liking and copying to an account do.
import { h, modal, confirmDialog, spinner, timeAgo, thumbEl, avatar } from './platform/ui.js';
import * as gallery from './platform/gallery.js';
import * as cloud from './platform/cloud.js';
import { watchAuth, ensureProfile, getProfile, signOutNow } from './platform/account.js';
import { authDialog } from './platform/panels.js';
import { cloudEnabled } from './platform/firebase.js';
import { putLocal, newLocalId } from './platform/local.js';
import { GALLERY_CATEGORIES } from './platform/config.js';
import { startI18n } from './i18n.js';

startI18n();

const $ = id => document.getElementById(id);
const grid = $('gal-grid'), searchEl = $('gal-search'), sortEl = $('gal-sort'), catsEl = $('gal-cats'), accountBtn = $('btn-account');

document.body.classList.toggle('dark', localStorage.getItem('circuitforge3d.dark') === '1');

function toast(msg, kind = '', ms = 4000) {
  const el = h('div', { class: `toast ${kind}` }, msg);
  $('toasts').append(el);
  setTimeout(() => el.classList.add('fade'), ms);
  setTimeout(() => el.remove(), ms + 500);
}
const app = { toast };

let all = [], likes = new Set(), user = null, profile = null, category = 'All';
const authors = new Map();

/** likes count for more when they are recent */
const trend = c => (c.likeCount ?? 0) / (1 + Math.max(0, (Date.now() - (c.lastLikedAt || c.publishedAt || Date.now())) / 86400000));
const authorOf = c => {
  const p = authors.get(c.ownerId);
  // the name the circuit was published under reads better than an auto-made username
  return c.ownerName || (p?.username ? `@${p.username}` : 'someone');
};

function visible() {
  const q = searchEl.value.trim().toLowerCase();
  const list = all.filter(c => (category === 'All' || c.category === category)
    && (!q || `${c.title} ${c.description ?? ''} ${c.ownerName ?? ''} ${authorOf(c)}`.toLowerCase().includes(q)));
  if (sortEl.value === 'popular') list.sort((a, b) => (b.likeCount ?? 0) - (a.likeCount ?? 0) || b.publishedAt - a.publishedAt);
  else if (sortEl.value === 'trending') list.sort((a, b) => trend(b) - trend(a));
  else list.sort((a, b) => b.publishedAt - a.publishedAt);
  return list;
}

function drawAccount() {
  const name = profile?.displayName || user?.displayName;
  accountBtn.replaceChildren(...(user
    ? [avatar(name, profile?.photoURL || user.photoURL), h('span', { class: 'acc-name' }, name || 'Account')]
    : [h('span', {}, 'Sign in')]));
  accountBtn.classList.toggle('primary', !user);
}

function drawCategories() {
  catsEl.replaceChildren(...['All', ...GALLERY_CATEGORIES].map(c => h('button', {
    type: 'button', class: `tab${c === category ? ' sel' : ''}`,
    onclick: () => { category = c; drawCategories(); draw(); },
  }, c)));
}

function needAccount(message, then) {
  authDialog(app, { message, onDone: then });
}

async function toggleLike(c) {
  if (!user) { needAccount('Sign in to like circuits in the gallery.', () => toggleLike(c)); return; }
  try {
    if (likes.has(c.id)) {
      await gallery.unlikeCircuit(c.id, user.uid);
      likes.delete(c.id);
      c.likeCount = Math.max(0, (c.likeCount ?? 0) - 1);
    } else {
      await gallery.likeCircuit(c.id, user.uid);
      likes.add(c.id);
      c.likeCount = (c.likeCount ?? 0) + 1;
      c.lastLikedAt = Date.now();
    }
    draw();
  } catch (e) { toast(e.message ?? String(e), 'warn'); }
}

async function copyToAccount(c) {
  if (!user) { needAccount('Sign in to copy this circuit to your account.', () => copyToAccount(c)); return; }
  try {
    await cloud.duplicateCircuit(c.id, { uid: user.uid, name: profile?.displayName || user.displayName, title: `${c.title} (copy)` });
    toast('Copied to the circuits in your account.', 'good');
  } catch (e) { toast(e.message ?? String(e), 'warn'); }
}

async function copyToBrowser(c) {
  try {
    const { meta, state } = await gallery.openPublished(c.id);
    await putLocal({ id: newLocalId(), title: `${meta.title} (copy)`, state, thumb: meta.thumb ?? '', createdAt: Date.now(), updatedAt: Date.now() });
    toast('Copied to the circuits saved in this browser.', 'good');
  } catch (e) { toast(e.message ?? String(e), 'warn'); }
}

function details(c) {
  const mine = !!user && c.ownerId === user.uid;
  const like = h('button', { type: 'button', class: `like${likes.has(c.id) ? ' on' : ''}`, onclick: () => toggleLike(c) }, `♥ ${c.likeCount ?? 0}`);
  const preview = thumbEl(c.thumb);
  preview.style.width = '100%';
  preview.style.height = 'auto';
  preview.style.maxHeight = '320px';
  const m = modal({
    title: c.title,
    sub: `by ${authorOf(c)} · ${c.category || 'Uncategorised'} · published ${timeAgo(c.publishedAt)}`,
    wide: true,
    body: [preview, h('p', { class: 'sub' }, c.description || 'The creator did not write a description.'),
      h('p', { class: 'dfoot' }, `${c.partCount ?? 0} parts · ${c.wireCount ?? 0} wires · last changed ${timeAgo(c.updatedAt)}`)],
  });
  const actions = [];
  if (mine) {
    actions.push(h('button', { type: 'button', class: 'danger', onclick: async () => {
      if (!await confirmDialog('Remove this circuit from the gallery? People who copied it keep their copy.', { ok: 'Unpublish' })) return;
      try {
        await gallery.unpublishCircuit(c.id);
        all = all.filter(x => x.id !== c.id);
        m.close();
        draw();
        toast('Removed from the gallery.');
      } catch (e) { toast(e.message ?? String(e), 'warn'); }
    } }, 'Unpublish'));
    actions.push(h('button', { type: 'button', class: 'danger', onclick: async () => {
      if (!await confirmDialog(`Delete “${c.title}” for good? This removes it from your account and the gallery.`, { ok: 'Delete' })) return;
      try {
        await cloud.deleteCircuit(c.id);
        all = all.filter(x => x.id !== c.id);
        m.close();
        draw();
        toast('Circuit deleted.');
      } catch (e) { toast(e.message ?? String(e), 'warn'); }
    } }, 'Delete'));
  }
  actions.push(
    h('span', { style: { flex: '1' } }),
    like,
    h('button', { type: 'button', onclick: () => copyToBrowser(c) }, 'Copy to this browser'),
    h('button', { type: 'button', onclick: () => copyToAccount(c) }, 'Copy to my account'),
    h('a', { class: 'btnlink', href: `index.html?c=${encodeURIComponent(c.id)}` }, 'Open in the simulator'),
  );
  m.foot.replaceChildren(...actions);
}

function draw() {
  const list = visible();
  if (!list.length) {
    grid.replaceChildren(h('p', { class: 'gal-empty' }, all.length ? 'No circuits match that search.' : 'Nobody has published a circuit yet. Be the first: build one and press Publish.'));
    return;
  }
  grid.replaceChildren(...list.map(c => h('article', { class: 'gal-card' },
    thumbEl(c.thumb),
    h('div', { class: 'gal-body' },
      h('h3', {}, c.title),
      h('div', { class: 'gal-by' }, `by ${authorOf(c)} · ${c.category || 'Uncategorised'} · ${timeAgo(c.publishedAt)}`),
      h('p', { class: 'gal-desc' }, c.description || 'No description.'),
      h('div', { class: 'gal-foot' },
        h('button', { type: 'button', class: `like${likes.has(c.id) ? ' on' : ''}`, title: 'Like this circuit', onclick: () => toggleLike(c) }, `♥ ${c.likeCount ?? 0}`),
        h('span', { class: 'spacer' }),
        h('button', { type: 'button', onclick: () => details(c) }, 'Details'),
        h('a', { class: 'btnlink', href: `index.html?c=${encodeURIComponent(c.id)}` }, 'Open'))))));
}

async function load() {
  if (!cloudEnabled()) {
    grid.replaceChildren(h('p', { class: 'gal-empty' }, 'The gallery is unavailable because the cloud could not be reached.'));
    return;
  }
  grid.replaceChildren(h('div', { class: 'gal-loading' }, spinner(), 'Loading circuits…'));
  try {
    all = await gallery.listPublished();
    const ids = [...new Set(all.map(c => c.ownerId).filter(Boolean))];
    await Promise.all(ids.map(uid => getProfile(uid).then(p => authors.set(uid, p)).catch(() => {})));
    draw();
  } catch (e) {
    grid.replaceChildren(h('p', { class: 'gal-empty' }, e.message ?? String(e)));
  }
}

searchEl.addEventListener('input', draw);
sortEl.addEventListener('change', draw);
accountBtn.addEventListener('click', () => {
  if (!user) { authDialog(app, { onDone: () => {} }); return; }
  const name = profile?.displayName || user.displayName || user.email;
  const m = modal({
    title: 'Your account',
    body: h('p', { class: 'sub' }, `Signed in as ${name}.`),
    actions: [
      h('span', { style: { flex: '1' } }),
      h('button', { type: 'button', onclick: () => m.close() }, 'Close'),
      h('button', { type: 'button', class: 'primary', onclick: async () => { await signOutNow().catch(e => toast(e.message ?? String(e), 'warn')); m.close(); } }, 'Sign out'),
    ],
  });
});

drawCategories();
drawAccount();
load();

if (cloudEnabled()) {
  watchAuth(async u => {
    user = u;
    profile = u ? await ensureProfile(u).catch(() => null) : null;
    likes = u ? await gallery.myLikes(u.uid).catch(() => new Set()) : new Set();
    drawAccount();
    draw();
  }).catch(() => {});
}
