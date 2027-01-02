// What people say about a project in the gallery, and the panel that tells about the project that is open:
// what it is, who made it, how many people like it, and the comments.
import { h, avatar, timeAgo } from './ui.js';
import { pictureOf } from './pictures.js';
import { authDialog } from './panels.js';
import { getProfile } from './account.js';
import { cloudEnabled } from './firebase.js';
import * as gallery from './gallery.js';
import { galleryExampleById } from '../gallery_examples.js';

const svg = (d, more = '') => { const t = document.createElement('template'); t.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${more}>${d}</svg>`; return t.content.firstElementChild; };
export const heart = () => svg('<path d="M12 20S3.500 15 3.500 8.800A4.700 4.700 0 0 1 12 6.200a4.700 4.700 0 0 1 8.500 2.600C20.500 15 12 20 12 20z"/>');
const cross = () => svg('<path d="M5 5l14 14M19 5L5 19"/>');
const COLORS = ['#1e78d6', '#2e7d32', '#b3541e', '#7b3fa0', '#00798c', '#a8324e'];
const colorOf = uid => COLORS[[...String(uid)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % COLORS.length];
const faces = new Map();
const faceOf = uid => { if (!faces.has(uid)) faces.set(uid, getProfile(uid).catch(() => null)); return faces.get(uid); };

/** the comments on one project, with the box to write one. who() gives { user, name } of whoever is signed in */
export function createTalk(app, { pid, ownerId, who, onCount }) {
  const list = h('div', { class: 'pj-list', role: 'log', 'aria-label': 'Comments' }), count = h('span', { class: 'n' });
  const input = h('textarea', { class: 'field', rows: '2', maxlength: '1000', placeholder: 'Write a comment', 'aria-label': 'Write a comment' });
  const send = h('button', { type: 'submit', class: 'primary' }, 'Send'), form = h('form', { class: 'pj-form' }, input, send);
  const ask = h('p', { class: 'pj-ask' }, h('button', { type: 'button', onclick: () => authDialog(app, { message: 'Sign in to write a comment.', onDone: () => {} }) }, 'Sign in to write a comment'));
  const el = h('section', { class: 'pj-talk', 'aria-label': 'Comments' }, h('h3', {}, h('span', {}, 'Comments'), count), form, ask, list);
  let items = null, failed = false, stop = null, gone = false;

  function draw() {
    const { user } = who();
    form.hidden = !user;
    ask.hidden = !!user || !cloudEnabled();
    count.textContent = items?.length ? items.length : '';
    onCount?.(items?.length ?? 0);
    if (failed) { list.replaceChildren(h('p', { class: 'pj-empty' }, 'The comments could not be loaded.')); return; }
    if (!items) { list.replaceChildren(h('p', { class: 'pj-empty' }, 'Loading comments…')); return; }
    list.replaceChildren(...(items.length ? items.map(c => {
      const face = h('span', { class: 'pj-face', 'aria-hidden': 'true' }, avatar(c.name, '', colorOf(c.uid)));
      faceOf(c.uid).then(p => { const url = p && pictureOf(p, null); if (url) face.replaceChildren(avatar(c.name, url)); });
      return h('article', { class: 'pj-msg' }, face,
        h('div', {}, h('div', { class: 'pj-by' }, h('a', { class: 'notranslate', href: `profile.html?u=${encodeURIComponent(c.uid)}` }, c.name), h('time', {}, timeAgo(c.at))), h('p', { class: 'notranslate' }, c.text)),
        user && (c.uid === user.uid || ownerId === user.uid) ? h('button', { type: 'button', class: 'pj-del', title: 'Delete this comment', 'aria-label': 'Delete this comment',
          onclick: () => gallery.deleteTalk(pid, c.id).catch(() => app.toast('That comment could not be deleted. Try again.', 'warn')) }, cross()) : null);
    }) : [h('p', { class: 'pj-empty' }, 'No comments yet. Be the first to write one.')]));
  }
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const text = input.value.trim(), { user, name } = who();
    if (!text || !user || send.disabled) return;
    send.disabled = true;
    try { await gallery.sendTalk(pid, { uid: user.uid, name, text }); input.value = ''; }
    catch { app.toast('That comment was not sent. Try again.', 'warn'); }
    send.disabled = false;
  });
  input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } });
  if (cloudEnabled()) gallery.subscribeTalk(pid, l => { items = l; failed = false; draw(); }, () => { failed = true; draw(); }).then(s => { if (gone) s(); else stop = s; }).catch(() => { failed = true; draw(); });
  else failed = true;
  draw();
  return { el, draw, stop() { gone = true; stop?.(); } };
}

/** the panel on the left of the editor while a gallery project is open */
export function createProjectPanel(app, session) {
  const body = h('div', { class: 'pj-body' }), words = h('span', {}, 'About this project'), badge = h('span', { class: 'pj-n' });
  const panel = h('aside', { id: 'project-panel', 'aria-label': 'About this project', hidden: true }, body);
  const show = h('button', { id: 'project-show', type: 'button', hidden: true, onclick: () => { open = true; place(); panel.querySelector('.pj-close')?.focus({ preventScroll: true }); } }, words, badge);
  document.body.append(panel, show);
  for (const type of ['keydown', 'keyup']) panel.addEventListener(type, e => e.stopPropagation());        // letters typed here are not shortcuts
  let info = session.info(), id = null, open = false, talk = null, like = null, likes = 0, mine = false, busy = false, likedFor = null;

  const who = () => ({ user: info.user, name: session.myName() });
  const place = () => {
    panel.hidden = !id || !open; show.hidden = !id || open;
    document.body.classList.toggle('project-open', !panel.hidden);
  };
  const drawLike = () => {
    if (!like) return;
    like.classList.toggle('on', mine); like.setAttribute('aria-pressed', String(mine));
    like.replaceChildren(heart(), h('span', {}, mine ? 'Liked' : 'Like'), h('span', { class: 'n' }, likes));
  };
  async function toggle() {
    if (!info.user) { authDialog(app, { message: 'Sign in to like circuits in the gallery.', onDone: () => {} }); return; }
    if (busy) return;
    busy = true;
    const was = mine, at = id, builtin = !!galleryExampleById(id);
    mine = !was; likes = Math.max(0, likes + (was ? -1 : 1)); drawLike();
    try { await (was ? gallery.unlikeCircuit : gallery.likeCircuit)(at, info.user.uid, builtin); }
    catch (e) { if (id === at) { mine = was; likes += was ? 1 : -1; drawLike(); } app.toast(e.message ?? String(e), 'warn'); }
    busy = false;
  }
  /** whether this person likes it already */
  async function askLiked() {
    const uid = info.user?.uid ?? null, key = `${id} ${uid}`;
    if (likedFor === key) return;
    likedFor = key;
    const yes = uid ? await gallery.likedBy(id, uid, !!galleryExampleById(id)).catch(() => false) : false;
    if (likedFor === key && !busy) { mine = yes; drawLike(); }
  }
  function build() {
    const ex = galleryExampleById(id), about = ex ?? info.meta ?? {};
    likes = about.likeCount ?? 0; mine = false; likedFor = null;
    if (ex && cloudEnabled()) { const at = id; gallery.builtinLikes(at).then(n => { if (id === at && !busy) { likes = n; drawLike(); } }).catch(() => {}); }
    like = h('button', { type: 'button', class: 'pj-like', onclick: toggle });
    talk = createTalk(app, { pid: id, ownerId: about.ownerId, who, onCount: n => { badge.textContent = n || ''; } });
    const bits = [ex ? h('span', {}, `by ${about.ownerName || 'Circuit Dynamix team'}`) : h('a', { href: `profile.html?u=${encodeURIComponent(about.ownerId ?? '')}` }, `by ${about.ownerName || 'someone'}`), about.category ? h('span', {}, about.category) : null].filter(Boolean);
    body.replaceChildren(
      h('header', {}, h('h2', {}, info.title), h('button', { type: 'button', class: 'pj-close', title: 'Hide this panel', 'aria-label': 'Hide this panel', onclick: () => { open = false; place(); show.focus({ preventScroll: true }); } }, cross())),
      h('p', { class: 'pj-meta' }, bits.flatMap((b, i) => (i ? [' · ', b] : [b]))),
      h('p', { class: 'pj-text' }, about.description || 'The creator did not write a description.'),
      like, talk.el);
    body.scrollTop = 0;
    drawLike();
  }
  session.on(next => {
    const uid = info.user?.uid;
    info = next;
    const now = info.kind === 'gallery' ? info.id : null;
    if (now !== id) {
      talk?.stop(); talk = like = null; id = now;
      open = !!id && window.innerWidth > 760;                  // on a phone it would cover the circuit: there it waits behind its button
      if (id) build();
      place();
    } else if (id && uid !== info.user?.uid) talk?.draw();
    if (id && cloudEnabled()) askLiked();
  });
}
