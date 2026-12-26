// Small DOM helpers shared by the dialogs: building elements safely (text is
// always set as text, never as HTML), modals, and the confirm and rename boxes.

export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k in el) el[k] = v;
    else el.setAttribute(k, v);
  }
  for (const kid of kids.flat(3)) {
    if (kid == null || kid === false) continue;
    el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

let modalCount = 0;
window.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || !modalCount) return;
  const last = document.querySelector('.modal:last-of-type');
  last?.querySelector('.dclose')?.click();
  e.stopPropagation();
}, true);

/** a dialog over the page; Escape, the ✕ and clicking outside all close it */
export function modal({ title, sub, body, actions = [], onClose, wide = false }) {
  const content = h('div', { class: 'mbody' }, body);
  const foot = h('div', { class: 'dbtns' }, actions);
  const closeBtn = h('button', { class: 'dclose', title: 'Close', type: 'button', onclick: () => api.close() });
  closeBtn.innerHTML = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 3l10 10M13 3L3 13"/></svg>';
  const box = h('div', { class: `dbox${wide ? ' wide' : ''}` },
    closeBtn,
    h('h2', {}, title),
    sub ? h('p', { class: 'sub' }, sub) : null,
    content,
    foot);
  const back = h('div', { class: 'modal' }, box);
  back.addEventListener('pointerdown', e => { if (e.target === back && !back.classList.contains('busy')) api.close(); });
  document.body.append(back);
  modalCount++;
  const api = {
    el: back, body: content, foot,
    close() { back.remove(); modalCount--; onClose?.(); },
    setTitle(text) { box.querySelector('h2').textContent = text; },
    setBusy(on) { back.classList.toggle('busy', on); },
    setBody(...kids) { content.replaceChildren(...kids.flat(3).filter(Boolean)); },
  };
  return api;
}

export function confirmDialog(message, { title = 'Are you sure?', ok = 'Delete', danger = true } = {}) {
  return new Promise(resolve => {
    let done = false;
    const finish = value => { if (done) return; done = true; m.close(); resolve(value); };
    const m = modal({
      title, onClose: () => finish(false),
      body: h('p', { class: 'sub' }, message),
      actions: [
        h('span', { style: { flex: '1' } }),
        h('button', { type: 'button', onclick: () => finish(false) }, 'Cancel'),
        h('button', { type: 'button', class: danger ? 'primary danger' : 'primary', onclick: () => finish(true) }, ok),
      ],
    });
  });
}

export function promptDialog(label, value = '', { title = 'Rename', ok = 'Save' } = {}) {
  return new Promise(resolve => {
    let done = false;
    const input = h('input', { type: 'text', value, maxLength: 80, class: 'field' });
    const finish = v => { if (done) return; done = true; m.close(); resolve(v); };
    input.addEventListener('keydown', e => { if (e.key === 'Enter') finish(input.value.trim() || null); });
    const m = modal({
      title, onClose: () => finish(null),
      body: h('label', { class: 'field-label' }, label, input),
      actions: [
        h('span', { style: { flex: '1' } }),
        h('button', { type: 'button', onclick: () => finish(null) }, 'Cancel'),
        h('button', { type: 'button', class: 'primary', onclick: () => finish(input.value.trim() || null) }, ok),
      ],
    });
    input.focus();
    input.select();
  });
}

export function spinner() { return h('span', { class: 'spinner small' }); }

export function timeAgo(ms) {
  if (!ms) return '';
  const s = Math.max(0, (Date.now() - ms) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)} day${Math.floor(s / 86400) === 1 ? '' : 's'} ago`;
  return new Date(ms).toLocaleDateString();
}

/** a stored thumbnail is an SVG string; show it as a picture */
export const thumbSrc = svg => (svg ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` : '');

export function thumbEl(svg) {
  if (!svg) return h('div', { class: 'thumb empty' }, 'No preview');
  return h('img', { class: 'thumb', src: thumbSrc(svg), alt: '', loading: 'lazy' });
}

export function initials(name) {
  const parts = String(name ?? '').trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '?') + (parts[1]?.[0] ?? '')).toUpperCase();
}

export function avatar(name, photoURL, color) {
  return photoURL
    ? h('img', { class: 'avatar', src: photoURL, alt: name ?? '', title: name ?? '' })
    : h('span', { class: 'avatar', style: { background: color ?? '#1e78d6' }, title: name ?? '' }, initials(name));
}

export function field(label, control, hint) {
  return h('label', { class: 'field-label' }, h('span', {}, label), control, hint ? h('small', {}, hint) : null);
}

export function errorBox() {
  const el = h('p', { class: 'form-error' });
  el.hidden = true;
  el.show = msg => { el.textContent = msg ?? ''; el.hidden = !msg; };
  return el;
}
