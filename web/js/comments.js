// Comments on single parts of a shared circuit: a numbered bubble above the part, and a small
// card with what people wrote about it. The comments live in the cloud next to the group chat.
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { h, avatar } from './platform/ui.js';
import * as collabApi from './platform/collab.js';

const ico = d => { const s = document.createElement('span'); s.className = 'g-ico'; s.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`; return s; };

/** @param world { scene, camera, parts, topOf(part) → Vector3, titleOf(part), refresh() redraws the part's info panel } */
export function createComments(app, session, world, collab = collabApi) {
  const { scene, camera, parts } = world;
  let info = session.info(), cid = null, stop = null, all = [], openId = null, seenTo = Date.now(), drawn = '';
  const bubbles = new Map(), at = new THREE.Vector3();

  /** what people wrote about one part. An id can be used again by another kind of part, so the kind has to match too */
  const about = p => (p ? all.filter(c => c.part === p.id && c.type === p.type) : []);
  const meId = () => info.me?.uid;
  const mayWrite = () => !!cid && collabApi.mayTalk(info.meta?.ownerId, info.members ?? [], meId());

  // ---------------------------------------------------------------- the card
  const title = h('h2', {});
  const list = h('div', { class: 'c-list', role: 'log', 'aria-label': 'Comments', tabindex: '0' });
  const input = h('input', { type: 'text', class: 'field', maxlength: collabApi.MAX_MESSAGE, placeholder: 'Write a comment', 'aria-label': 'Write a comment', autocomplete: 'off', enterkeyhint: 'send' });
  const form = h('form', { class: 'g-form' }, input, h('button', { type: 'submit', class: 'primary' }, 'Send'));
  const note = h('p', { class: 'g-note' });
  const shareBtn = h('button', { type: 'button', class: 'primary', onclick: () => { close(); document.getElementById('btn-share')?.click(); } }, 'Share this circuit');
  const card = h('section', { id: 'comment-card', 'aria-label': 'Comments on this part', hidden: true },
    h('header', {}, title, h('button', { type: 'button', class: 'g-close', 'aria-label': 'Close the comments', onclick: () => close() }, ico('<path d="M5 5l14 14M19 5L5 19"/>'))),
    list, note, shareBtn, form);
  document.body.append(card);
  for (const type of ['keydown', 'keyup']) card.addEventListener(type, e => { if (type === 'keydown' && e.key === 'Escape') close(); e.stopPropagation(); });      // letters typed here are not shortcuts

  function drawCard() {
    const p = parts.get(openId);
    if (openId == null) return;
    if (!p) { close(); return; }
    const items = about(p), owner = info.role === 'owner';
    const key = JSON.stringify([openId, items, owner, meId(), cid, mayWrite(), info.muted, (info.others ?? []).map(o => [o.uid, o.photoURL])]);
    if (key === drawn) return;
    drawn = key;
    title.textContent = world.titleOf(p);
    const faces = new Map((info.others ?? []).map(o => [o.uid, o.photoURL]));
    if (meId()) faces.set(meId(), info.me.photoURL);
    list.hidden = !cid;
    list.replaceChildren(...(items.length ? items.map(c => {
      const pic = avatar(c.name, faces.get(c.uid) ?? '', collabApi.presenceColor(c.uid));
      pic.removeAttribute('title');
      if (pic.tagName === 'IMG') pic.alt = ''; else pic.setAttribute('aria-hidden', 'true');
      return h('div', { class: 'g-msg' }, pic,
        h('div', {}, h('div', { class: 'g-by' }, h('b', { class: 'notranslate' }, c.name), c.guest ? h('em', {}, 'Guest') : null,
          h('time', {}, new Date(c.at).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }))),
        h('p', { class: 'notranslate' }, c.text)),
        c.uid === meId() || owner ? h('button', { type: 'button', class: 'g-del', 'aria-label': `Delete this comment from ${c.name}`, title: 'Delete', onclick: () => collab.deleteComment(cid, c.id).catch(() => app.toast('That comment was not deleted. Try again.', 'warn')) }, ico('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>')) : null);
    }) : [h('p', { class: 'g-empty' }, 'No comments on this part yet.')]));
    list.scrollTop = list.scrollHeight;
    form.hidden = !mayWrite();
    shareBtn.hidden = !!cid;
    note.hidden = mayWrite();
    note.textContent = !cid ? 'Comments are for circuits you share. Share this one, and everybody with the link can comment on its parts.'
      : info.muted ? 'The organizer muted you, so you can read comments but not write them.' : 'You can read comments here but not write them.';
  }
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const text = input.value.trim(), p = parts.get(openId);
    if (!text || !p) return;
    input.value = '';
    try { await collab.sendComment(cid, { uid: meId(), name: session.myName(), guest: !info.user, text, part: p.id, type: p.type }); }
    catch (err) {
      input.value ||= text;
      app.toast(err?.code === 'permission-denied' ? 'You cannot comment on this circuit right now.' : 'That comment was not sent. Try again.', 'warn');
    }
  });

  function open(id) {
    if (!parts.has(id)) return;
    openId = id;
    drawn = '';
    input.value = '';
    card.hidden = false;
    drawCard();
    drawBubbles();
    place();
    if (!form.hidden && matchMedia('(hover: hover)').matches) input.focus({ preventScroll: true });
  }
  function close() {
    if (openId == null) return;
    openId = null;
    seenTo = Date.now();
    card.hidden = true;
    drawBubbles();
  }

  // ---------------------------------------------------------------- the bubbles
  function drawBubbles() {
    const want = new Set();
    for (const p of parts.values()) {
      const items = about(p);
      if (!items.length) continue;
      want.add(p.id);
      let b = bubbles.get(p.id);
      if (!b) {
        const el = h('button', { type: 'button', class: 'c-bubble', onclick: () => { app.select({ kind: 'part', id: p.id }); open(p.id); } }), root = h('div', { class: 'c-tag' }, el);
        el.addEventListener('pointerdown', e => e.stopPropagation());
        b = { el, obj: new CSS2DObject(root) };
        b.obj.center.set(0.5, 1);
        scene.add(b.obj);
        bubbles.set(p.id, b);
      }
      b.el.textContent = items.length > 99 ? '99+' : items.length;
      b.el.classList.toggle('new', p.id !== openId && items.some(c => c.at > seenTo && c.uid !== meId()));
      b.el.classList.toggle('on', p.id === openId);
      b.el.setAttribute('aria-label', `${items.length} comment${items.length === 1 ? '' : 's'} on ${world.titleOf(p)}`);
    }
    for (const [id, b] of bubbles) if (!want.has(id)) { scene.remove(b.obj); b.obj.element.remove(); bubbles.delete(id); }
  }
  /** beside the part, but always whole on the screen; on a phone the style sheet docks it at the bottom */
  function place() {
    const p = parts.get(openId);
    if (!p) return;
    const w = card.offsetWidth, tall = card.offsetHeight, css = getComputedStyle(document.documentElement), top = (parseFloat(css.getPropertyValue('--topbar-h')) || 60) + 12;
    const panel = document.getElementById('inspector')?.getBoundingClientRect(), right = panel?.width ? panel.left : innerWidth;
    let x = right - w - 12, y = top;
    if (app.getView() !== '2d') {
      at.copy(world.topOf(p)).project(camera);
      if (at.z < 1) {
        x = (at.x + 1) / 2 * innerWidth + 22; y = (1 - at.y) / 2 * innerHeight - tall / 2;
        if (x + w > right - 12) x -= w + 44;
      }
    }
    card.style.left = `${Math.round(Math.max(12, Math.min(right - w - 12, x)))}px`;
    card.style.top = `${Math.round(Math.max(top, Math.min(innerHeight - tall - 12, y)))}px`;
  }

  app.onChange(() => { drawBubbles(); if (openId != null) { drawn = ''; drawCard(); } });
  app.onSelection(sel => { if (openId != null && !(sel?.kind === 'part' && sel.id === openId)) close(); });
  session.on(next => {
    info = next;
    const now = next.kind === 'cloud' ? next.id : null;
    if (now !== cid) {
      stop?.(); stop = null;
      cid = now; all = []; seenTo = Date.now();
      close();
      if (cid) {
        const mine = cid;
        collab.subscribeComments(cid, got => { if (cid === mine) { all = got; drawBubbles(); drawCard(); world.refresh(); } })
          .then(end => { if (cid === mine) stop = end; else end(); }, () => {});
      }
      drawBubbles();
    }
    drawCard();
  });

  return {
    open, close,
    count: id => about(parts.get(id)).length,
    tick() {
      const sel = app.getSelection();                  // a selected part has its turn button right above it
      for (const [id, b] of bubbles) { const p = parts.get(id); if (!p) continue; b.obj.position.copy(world.topOf(p)); b.el.classList.toggle('lift', sel?.kind === 'part' && sel.id === id); }
      if (openId != null) place();
    },
  };
}
