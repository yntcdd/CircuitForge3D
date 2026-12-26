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
import { GALLERY_EXAMPLES } from './gallery_examples.js';
import { thumbSvg } from './schematic/layout.js';
import { startI18n } from './i18n.js';
import * as preview3d from './gallery-3d.js';
import { PREBUILT_3D } from './gallery-3d-map.js';

startI18n();

const heartTpl = document.createElement('template');
heartTpl.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20S3.500 15 3.500 8.800A4.700 4.700 0 0 1 12 6.200a4.700 4.700 0 0 1 8.500 2.600C20.500 15 12 20 12 20z"/></svg>';
const heart = () => heartTpl.content.firstElementChild.cloneNode(true);

const $ = id => document.getElementById(id);
const grid = $('gal-grid'), searchEl = $('gal-search'), sortEl = $('gal-sort'), catsEl = $('gal-cats'), accountBtn = $('btn-account');

document.body.classList.toggle('dark', localStorage.getItem('circuitforge3d.dark') === '1');

// the built-in examples, each with its schematic thumbnail generated from the real circuit
const BUILTINS = GALLERY_EXAMPLES.map(e => ({ ...e, thumb: thumbSvg(e.state) }));
const LIKE_KEY = 'circuitforge3d.galleryLikes';
let localLikes = { ids: [], counts: {} };
try {
  const saved = JSON.parse(localStorage.getItem(LIKE_KEY) ?? '{}');
  if (Array.isArray(saved.ids)) localLikes.ids = saved.ids;
  if (saved.counts && typeof saved.counts === 'object') localLikes.counts = saved.counts;
} catch { /* ignore a corrupt local like store */ }
const localLikeIds = new Set(localLikes.ids);
const saveLocalLikes = () => { try { localStorage.setItem(LIKE_KEY, JSON.stringify({ ids: [...localLikeIds], counts: localLikes.counts })); } catch { /* storage full */ } };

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
const isLiked = c => (c.builtin ? localLikeIds.has(c.id) : likes.has(c.id));
const likeCountOf = c => (c.builtin ? (localLikes.counts[c.id] ?? c.likeCount ?? 0) : (c.likeCount ?? 0));
const openHref = c => (c.builtin ? `app.html?example=${encodeURIComponent(c.id)}` : `app.html?c=${encodeURIComponent(c.id)}`);
// each piece is its own text node, so it translates on its own; empty pieces are left out
const dotted = (...bits) => bits.filter(Boolean).flatMap((b, i) => i ? [' · ', b] : [b]);
const byline = c => dotted(c.builtin ? (c.arduino ? 'Arduino example' : 'Built-in example') : `by ${authorOf(c)}`, c.category || 'Uncategorised', timeAgo(c.publishedAt));

const isArduino = c => c.builtin ? c.arduino : /arduino/i.test(`${c.title} ${c.description ?? ''}`);

function visible() {
  const q = searchEl.value.trim().toLowerCase();
  const list = all.filter(c => (category === 'All' || c.category === category || (category === 'Arduino' && isArduino(c)))
    && (!q || `${c.title} ${c.description ?? ''} ${c.ownerName ?? ''} ${authorOf(c)} ${c.arduino ? 'arduino example sketch' : ''}`.toLowerCase().includes(q)));
  if (sortEl.value === 'popular') list.sort((a, b) => likeCountOf(b) - likeCountOf(a) || b.publishedAt - a.publishedAt);
  else if (sortEl.value === 'trending') list.sort((a, b) => (b.builtin ? 0 : trend(b)) - (a.builtin ? 0 : trend(a)) || b.publishedAt - a.publishedAt);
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
  catsEl.replaceChildren(...['All', 'Arduino', ...GALLERY_CATEGORIES].map(c => h('button', {
    type: 'button', class: `tab${c === category ? ' sel' : ''}`,
    onclick: () => { category = c; drawCategories(); draw(); },
  }, c)));
}

function needAccount(message, then) {
  authDialog(app, { message, onDone: then });
}

async function toggleLike(c) {
  if (c.builtin) {
    const on = !localLikeIds.has(c.id);
    if (on) localLikeIds.add(c.id); else localLikeIds.delete(c.id);
    const base = localLikes.counts[c.id] ?? c.likeCount ?? 0;
    localLikes.counts[c.id] = Math.max(0, base + (on ? 1 : -1));
    saveLocalLikes();
    draw();
    return;
  }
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
    if (c.builtin) {
      await cloud.createCircuit({ uid: user.uid, name: profile?.displayName || user.displayName, title: `${c.title} (copy)`, state: c.state, thumb: c.thumb ?? '' });
    } else {
      await cloud.duplicateCircuit(c.id, { uid: user.uid, name: profile?.displayName || user.displayName, title: `${c.title} (copy)` });
    }
    toast('Copied to the circuits in your account.', 'good');
  } catch (e) { toast(e.message ?? String(e), 'warn'); }
}

async function copyToBrowser(c) {
  try {
    let meta, state;
    if (c.builtin) { meta = c; state = JSON.parse(JSON.stringify(c.state)); }
    else { const opened = await gallery.openPublished(c.id); meta = opened.meta; state = opened.state; }
    await putLocal({ id: newLocalId(), title: `${meta.title} (copy)`, state, thumb: meta.thumb ?? '', createdAt: Date.now(), updatedAt: Date.now() });
    toast('Copied to the circuits saved in this browser.', 'good');
  } catch (e) { toast(e.message ?? String(e), 'warn'); }
}

function details(c) {
  const mine = !c.builtin && !!user && c.ownerId === user.uid;
  const like = h('button', { type: 'button', class: `like${isLiked(c) ? ' on' : ''}`, onclick: () => toggleLike(c) }, heart(), likeCountOf(c));
  const preview = thumbEl(c.thumb);
  preview.style.width = '100%';
  preview.style.height = 'auto';
  preview.style.maxHeight = '320px';
  const m = modal({
    title: c.title,
    sub: c.builtin
      ? `by ${authorOf(c)} · ${c.arduino ? 'Arduino example' : 'Built-in example'} · ${c.category || 'Beginner'} · published ${timeAgo(c.publishedAt)}`
      : dotted(`by ${authorOf(c)}`, c.category || 'Uncategorised', timeAgo(c.publishedAt) && `published ${timeAgo(c.publishedAt)}`).join(''),
    wide: true,
    body: [preview, h('p', { class: 'sub' }, c.description || 'The creator did not write a description.'),
      h('p', { class: 'dfoot' }, dotted(`${c.partCount ?? 0} parts`, `${c.wireCount ?? 0} wires`, timeAgo(c.updatedAt) && `last changed ${timeAgo(c.updatedAt)}`))],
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
    h('button', { type: 'button', onclick: async () => {
      const link = new URL(openHref(c), location.href).href;
      try { await navigator.clipboard.writeText(link); toast('Link copied.', 'good'); }
      catch { window.prompt('Copy this link', link); }
    } }, 'Copy link'),
    h('button', { type: 'button', onclick: () => copyToBrowser(c) }, 'Copy to this browser'),
    h('button', { type: 'button', onclick: () => copyToAccount(c) }, 'Copy to my account'),
    h('a', { class: 'btnlink', href: openHref(c) }, 'Open in the simulator'),
  );
  m.foot.replaceChildren(...actions);
}

/* ---------------------------------------------------------------- gallery previews */
// The default card image is a real 3D render of the circuit; its stored schematic
// thumbnail lives underneath and is revealed on hover / focus, or via the corner
// toggle on touch screens. One hidden editor iframe renders all cards sequentially.
const previewState = new Map();
let previewObserver = null;

const previewKey = c => `${c.id}@${c.updatedAt ?? ''}`;

function circuitState(c) {
  if (c.state) return Promise.resolve(c.state);
  if (!previewState.has(c.id)) previewState.set(c.id, gallery.openPublished(c.id).then(r => r.state));
  return previewState.get(c.id);
}

function previewEl(c) {
  const key = previewKey(c);
  const board = h('img', { class: 'gal-board', alt: `3D breadboard view of ${c.title}`, decoding: 'async' });
  const diagram = thumbEl(c.thumb);
  diagram.classList.add('gal-diagram');
  if (diagram.tagName === 'IMG') diagram.alt = '';
  const note = h('span', { class: 'gal-render-note', 'aria-hidden': 'true' }, 'Preparing 3D preview…');
  const toggle = h('button', {
    type: 'button', class: 'gal-view-toggle', 'aria-pressed': 'false',
    title: 'Show circuit diagram', 'aria-label': `Show the circuit diagram for ${c.title}`,
  }, 'Diagram');
  const preview = h('div', { class: 'gal-preview', 'data-preview-key': key, 'data-circuit-id': c.id },
    h('span', { class: 'gal-preview-grid', 'aria-hidden': 'true' }),
    note, board, diagram,
    h('span', { class: 'gal-view-badge', 'aria-hidden': 'true' },
      h('span', { class: 'badge-3d' }, '3D board'),
      h('span', { class: 'badge-diagram' }, 'Circuit diagram')),
    toggle);
  const still = PREBUILT_3D[c.id];
  const cached = still ? still : preview3d.cached(key);
  if (still) {
    board.loading = 'lazy';
    board.decoding = 'async';
    preview.dataset.staticPreview = '1';
  }
  if (cached) {
    board.src = cached;
    preview.classList.add('has-board');
  }
  toggle.addEventListener('click', e => {
    e.preventDefault();
    e.stopPropagation();
    const on = preview.classList.toggle('show-diagram');
    toggle.setAttribute('aria-pressed', String(on));
    toggle.textContent = on ? '3D view' : 'Diagram';
    toggle.title = on ? 'Show 3D breadboard' : 'Show circuit diagram';
    toggle.setAttribute('aria-label', `${on ? 'Show 3D breadboard' : 'Show circuit diagram'} for ${c.title}`);
  });
  return preview;
}

function drawPreviews() {
  if (previewObserver) previewObserver.disconnect();
  const byId = new Map(visible().map(c => [c.id, c]));
  const elements = [...grid.querySelectorAll('.gal-preview[data-preview-key]:not([data-static-preview])')];
  const queue = el => {
    if (el.dataset.previewQueued) return;
    el.dataset.previewQueued = '1';
    const card = byId.get(el.dataset.circuitId);
    if (!card) return;
    const statePromise = preview3d.cached(el.dataset.previewKey) ? null : circuitState(card);
    preview3d.load(el.dataset.previewKey, () => statePromise || circuitState(card)).then(data => {
      if (!el.isConnected) return;
      if (!data) {
        el.classList.add('preview-failed');
        el.querySelector('.gal-render-note').textContent = '3D preview unavailable';
        return;
      }
      const board = el.querySelector('.gal-board');
      board.src = data;
      el.classList.add('has-board');
    }).catch(() => {
      if (!el.isConnected) return;
      el.classList.add('preview-failed');
      el.querySelector('.gal-render-note').textContent = '3D preview unavailable';
    });
  };
  if (!('IntersectionObserver' in window)) { elements.forEach(queue); return; }
  previewObserver = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      previewObserver.unobserve(entry.target);
      queue(entry.target);
    }
  }, { rootMargin: '280px 0px' });
  for (const el of elements) previewObserver.observe(el);
}

function draw() {
  const list = visible();
  if (!list.length) {
    if (previewObserver) { previewObserver.disconnect(); previewObserver = null; }
    grid.replaceChildren(h('p', { class: 'gal-empty' }, all.length ? 'No circuits match that search.' : 'Nobody has published a circuit yet. Be the first: build one and press Publish.'));
    return;
  }
  grid.replaceChildren(...list.map(c => h('article', { class: `gal-card${c.builtin ? ' gal-builtin' : ''}` },
    previewEl(c),
    h('div', { class: 'gal-body' },
      h('h3', {}, c.title),
      h('div', { class: 'gal-by' }, byline(c)),
      h('p', { class: 'gal-desc' }, c.description || 'No description.'),
      h('div', { class: 'gal-foot' },
        h('button', { type: 'button', class: `like${isLiked(c) ? ' on' : ''}`, title: c.builtin ? 'Like this example' : 'Like this circuit', 'aria-pressed': String(isLiked(c)), onclick: () => toggleLike(c) }, heart(), likeCountOf(c)),
        h('span', { class: 'spacer' }),
        h('button', { type: 'button', onclick: () => details(c) }, 'Details'),
        h('a', { class: 'btnlink', href: openHref(c) }, 'Open'))))));
  drawPreviews();
}

async function load() {
  const base = BUILTINS.map(e => ({ ...e }));
  const showBuiltins = () => { all = base; draw(); };
  if (!cloudEnabled()) { showBuiltins(); return; }
  grid.replaceChildren(h('div', { class: 'gal-loading' }, spinner(), 'Loading circuits…'));
  try {
    const cloudList = await gallery.listPublished();
    if ([...cloudList, ...base].some(c => !PREBUILT_3D[c.id])) void preview3d.warm();
    const ids = [...new Set(cloudList.map(c => c.ownerId).filter(Boolean))];
    await Promise.all(ids.map(uid => getProfile(uid).then(p => authors.set(uid, p)).catch(() => {})));
    all = [...cloudList, ...base];
    draw();
  } catch (e) {
    showBuiltins();
    toast('Showing the built-in examples — the public gallery could not be reached.', 'warn', 5000);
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
