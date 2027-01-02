// A tutorial that people write about their own circuit: steps with a title and a text, which can point at parts and wires
// and remember how the bench was looked at. This file has the panel to write one and the card to follow one.
// The steps are saved with the circuit (cleanTutorial in platform/circuit.js checks them). They come from other people,
// so their words are only ever put on the page as text, never as HTML, and are never translated.
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { h, confirmDialog } from './platform/ui.js';
import { cleanTutorial, stableStringify, TUTORIAL_MAX } from './platform/circuit.js';

const YELLOW = new THREE.Color(0xffc928), SEEN_KEY = 'circuitdynamix.tutorialsSeen';
const svg = (d, n = 16) => { const s = document.createElement('template'); s.innerHTML = `<svg width="${n}" height="${n}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`; return s.content.firstChild; };
const CROSS = '<path d="M3 3l10 10M13 3L3 13"/>', UP = '<path d="M8 13V3M4 7l4-4 4 4"/>', DOWN = '<path d="M8 3v10M4 9l4 4 4-4"/>';
const sameRef = (a, b) => (a.part != null ? a.part === b.part : a.wire === b.wire && b.wire != null);

/**
 * @param d {
 *   scene, parts, wires, toast,
 *   frameOf({ kind, id }), topOf(part), middleOf(wire), nameOf(ref) → [name, value],
 *   deselect(), bench() shows the bench when the schematic is in front, view() → the camera as it is now or null, look(step, card) aims the camera,
 *   mayEdit(), simulating(), guided() a built-in guide is running, pushUndo(), save(), makeRoom() closes the other panels }
 */
export function createProjectTutorial(d) {
  const $ = id => document.getElementById(id), btn = $('btn-tutorial'), inMenu = $('menu-tutorial');
  let steps = [], at = 0, reading = false, preview = false, opened = null, drawn = '', typing = '', saveTimer = 0;

  const has = ref => (ref.part != null ? d.parts.has(ref.part) : d.wires.has(ref.wire));
  const pointsAt = step => (step?.at ?? []).filter(has);
  /** the tutorial as it is saved: without what it pointed at and is gone, or null when there is none */
  const get = () => (steps.length ? { steps: steps.map(({ at: refs, ...s }) => { const left = (refs ?? []).filter(has); return { ...s, ...(left.length ? { at: left } : {}) }; }) } : null);

  /** the same, with everything the steps ever pointed at: a part may be back in a moment */
  const getAll = () => (steps.length ? { steps } : null);

  /** take over the tutorial of a circuit that was just loaded */
  function set(raw) {
    const next = cleanTutorial(raw)?.steps ?? [];
    if (stableStringify(next) !== stableStringify(steps)) steps = next;
    at = Math.max(0, Math.min(at, steps.length - 1));
    refresh();
  }

  // ---------------------------------------------------------------- the marks on the bench
  let marks = [], marked = '';
  const place = m => (m.ref.part != null ? d.topOf(d.parts.get(m.ref.part)) : d.middleOf(d.wires.get(m.ref.wire)));
  function mark() {
    const refs = reading || !panel.hidden ? pointsAt(steps[at]) : [];
    const key = JSON.stringify(refs);
    if (key === marked && marks.every(m => (m.ref.part != null ? d.parts.get(m.ref.part) : d.wires.get(m.ref.wire)) === m.thing)) return;
    marked = key;
    for (const m of marks) { m.tag.element.remove(); m.tag.removeFromParent(); m.frame.removeFromParent(); m.frame.dispose(); }
    marks = refs.map((ref, i) => {
      const tag = new CSS2DObject(h('div', { class: 'guide-mark notranslate' }, h('i'), h('b', {}, i + 1)));
      const frame = d.frameOf(ref.part != null ? { kind: 'part', id: ref.part } : { kind: 'wire', id: ref.wire });
      frame.material.uniforms.color.value = YELLOW;
      frame.material.uniforms.wide.value = 2.5;
      d.scene.add(tag, frame);
      return { ref, tag, frame, thing: ref.part != null ? d.parts.get(ref.part) : d.wires.get(ref.wire) };
    });
  }
  /** runs every frame: the marks follow parts that are moved */
  function tick(show = true) {
    for (const m of marks) {
      m.frame.visible = m.tag.visible = show && has(m.ref);
      if (m.tag.visible) m.tag.position.copy(place(m));
    }
  }

  const names = ref => { const [name, value] = d.nameOf(ref); return [h('span', {}, name), value ? h('span', { class: 'notranslate val' }, value) : null]; };

  // ---------------------------------------------------------------- following a tutorial
  const count = h('span', { class: 'guide-count' }), bar = h('i'), text = h('div', { class: 'guide-text', 'aria-live': 'polite', tabindex: '-1' });
  const back = h('button', { type: 'button', class: 'guide-back', onclick: () => go(at - 1) }, 'Back');
  const next = h('button', { type: 'button', class: 'guide-next primary', onclick: () => (at === steps.length - 1 ? stop() : go(at + 1)) }, 'Next');
  const card = h('section', { id: 'walk', class: 'hidden', 'aria-label': 'Tutorial' },
    h('div', { class: 'guide-head' }, count, h('button', { type: 'button', class: 'guide-x', title: 'Close the tutorial', 'aria-label': 'Close the tutorial', onclick: () => stop() }, svg(CROSS, 12))),
    h('div', { class: 'guide-bar' }, bar), text,
    h('div', { class: 'guide-btns' }, h('button', { type: 'button', class: 'guide-look', title: 'Bring the camera back to what this step is about', onclick: () => d.look(steps[at], card) }, 'Show me'), h('span', { class: 'guide-sp' }), back, next));

  function drawCard() {
    const step = steps[at], refs = pointsAt(step), last = at === steps.length - 1;
    count.textContent = `Step ${at + 1} of ${steps.length}`;
    bar.style.width = `${(at + 1) / steps.length * 100}%`;
    text.replaceChildren(
      step.title ? h('h2', { class: 'notranslate' }, step.title) : h('h2', {}, `Step ${at + 1}`),
      ...(step.text ? [h('p', { class: 'walk-words notranslate' }, step.text)] : []),
      ...(refs.length ? [h('ol', { class: 'guide-ends' }, refs.map(r => h('li', {}, h('div', {}, names(r)))))] : []));
    next.textContent = last ? 'Finish' : 'Next';
    back.hidden = at === 0;
  }
  function go(i) {
    at = Math.max(0, Math.min(i, steps.length - 1));
    card.classList.remove('hidden');
    drawCard();
    text.scrollTop = 0;
    if (at === 0 && document.activeElement === document.body) next.focus({ preventScroll: true });
    mark();
    d.look(steps[at], card);
  }
  function start(i = 0, asPreview = false) {
    if (!steps.length) return;
    show(false);
    d.deselect();                                        // its panel would cover the marks
    reading = true; preview = asPreview;
    document.body.classList.add('walking');
    drawn = '';
    go(i);
    drawn = stableStringify(steps);
    paintButtons();
  }
  function stop() {
    if (!reading) return;
    const wasPreview = preview;
    reading = preview = false;
    card.classList.add('hidden');
    document.body.classList.remove('walking');
    if (opened?.startsWith('cloud|')) remember(opened);
    mark();
    paintButtons();
    if (wasPreview && d.mayEdit() && !d.simulating()) show(true);
  }

  // somebody who works along in a shared circuit gets its tutorial once, not on every visit
  const seen = () => { try { const l = JSON.parse(localStorage.getItem(SEEN_KEY)); return Array.isArray(l) ? l : []; } catch { return []; } };
  const remember = key => { try { localStorage.setItem(SEEN_KEY, JSON.stringify([key, ...seen().filter(k => k !== key)].slice(0, 100))); } catch { /* storage blocked */ } };

  /** the session tells which circuit is open. One made by somebody else starts with its tutorial */
  function circuit({ kind, id, role }) {
    const key = `${kind}|${id ?? ''}`;
    if (key !== opened) {
      opened = key;
      if (reading && !preview) stop();
      const theirs = kind === 'gallery' || (kind === 'cloud' && role !== 'owner');
      if (theirs && steps.length && !(kind === 'cloud' && seen().includes(key))) start(0);
    }
    if (!d.mayEdit()) show(false);
    refresh();
  }

  // ---------------------------------------------------------------- writing a tutorial
  const list = h('ol', { class: 'tw-steps' });
  const addBtn = h('button', { type: 'button', onclick: add });
  const previewBtn = h('button', { type: 'button', class: 'primary', onclick: () => start(at, true) }, 'Preview');
  const dropBtn = h('button', { type: 'button', class: 'danger', onclick: async () => {
    if (!await confirmDialog('Delete this tutorial and all its steps? Undo brings it back.', { title: 'Delete the tutorial?' })) return;
    change(() => { steps = []; at = 0; });
  } }, 'Delete tutorial');
  const intro = h('p', { class: 'tw-intro' });
  const heading = h('h2', { tabindex: '-1' }, 'Tutorial');
  const panel = h('aside', { id: 'tutor-panel', 'aria-label': 'Write a tutorial', hidden: true },
    h('header', {}, heading, h('button', { type: 'button', class: 'tw-close', title: 'Close', 'aria-label': 'Close', onclick: () => { show(false); btn.focus(); } }, svg(CROSS, 14))),
    intro, list, h('div', { class: 'tw-foot' }, addBtn, previewBtn, dropBtn));
  document.body.append(panel, card);
  let chooseBtn = null, chooseHint = null, choosing = false;

  /** one change to the steps, as one step of undo */
  function change(fn) {
    if (!d.mayEdit()) return;
    d.pushUndo();
    fn();
    typing = '';
    drawPanel();
    mark();
    paintButtons();
    d.save();
  }
  function add() {
    choose(false);
    if (steps.length >= TUTORIAL_MAX.steps) return;
    const i = steps.length ? at + 1 : 0;
    change(() => { steps = steps.toSpliced ? steps.toSpliced(i, 0, { title: '', text: '' }) : [...steps.slice(0, i), { title: '', text: '' }, ...steps.slice(i)]; at = i; });
    list.querySelector('[data-key="title"]')?.focus();
  }
  function move(by) {
    const to = at + by;
    if (to < 0 || to >= steps.length) return;
    change(() => { steps = [...steps]; [steps[at], steps[to]] = [steps[to], steps[at]]; at = to; });
  }
  const edit = patch => change(() => {
    steps = steps.map((s, i) => { if (i !== at) return s; const out = { ...s, ...patch }; for (const k in out) if (out[k] == null) delete out[k]; return out; });
  });
  function typed(key, value) {
    if (!d.mayEdit()) return;
    if (typing !== key) { d.pushUndo(); typing = key; }            // everything typed in one go is one step of undo
    steps = steps.map((s, i) => (i === at ? { ...s, [key]: value } : s));
    drawn = signature();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(d.save, 250);
  }
  const settle = () => { if (saveTimer) { clearTimeout(saveTimer); saveTimer = 0; d.save(); } typing = ''; };
  window.addEventListener('pagehide', () => { if (saveTimer) settle(); });

  // ---- choosing what a step points at: until it is done, a click on the bench only adds something or takes it away again
  function choose(on) {
    on = on && !panel.hidden && steps.length > 0;
    if (on === choosing) return;
    if (on) { d.deselect(); d.bench(); }
    choosing = on;
    document.body.classList.toggle('choosing', on);
    paintChoose();
  }
  function chose(ref) {
    if (!ref || !has(ref)) return;
    const now = pointsAt(steps[at]), left = now.filter(o => !sameRef(o, ref));
    if (left.length === now.length && now.length >= TUTORIAL_MAX.points) { d.toast(`One step can point at ${TUTORIAL_MAX.points} things at most.`, 'warn'); return; }
    edit({ at: left.length < now.length ? left : [...now, ref] });
  }
  function paintChoose() {
    if (!chooseBtn) return;
    chooseBtn.textContent = choosing ? 'Done choosing' : 'Choose parts and wires';
    chooseBtn.classList.toggle('primary', choosing);
    chooseHint.hidden = !choosing && pointsAt(steps[at]).length > 0;
    chooseHint.textContent = choosing ? 'Click parts and wires on the bench. Click one again to take it away.' : 'A step can mark parts and wires with a number.';
  }

  function editor(step) {
    const refs = pointsAt(step);
    chooseBtn = h('button', { type: 'button', dataset: { key: 'choose' }, onclick: () => choose(!choosing) });
    chooseHint = h('p', { class: 'tw-hint', role: 'status' });
    const box = h('div', { class: 'tw-edit' },
      h('label', {}, h('span', {}, 'Step title'), h('input', { type: 'text', class: 'field', maxLength: TUTORIAL_MAX.title, value: step.title, autocomplete: 'off', placeholder: 'For example: Power the board', dataset: { key: 'title' },
        oninput: e => { typed('title', e.target.value); nameRow(list.children[at], steps[at]); }, onblur: settle,
        onkeydown: e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); list.querySelector('textarea')?.focus(); } } })),
      h('label', {}, h('span', {}, 'What to say'), h('textarea', { class: 'field', rows: 4, maxLength: TUTORIAL_MAX.text, value: step.text, placeholder: 'Explain this step in your own words', dataset: { key: 'text' },
        oninput: e => typed('text', e.target.value), onblur: settle })),
      h('div', { class: 'tw-part' }, h('span', { class: 'tw-label' }, 'Points at'),
        refs.length ? h('ul', { class: 'tw-refs' }, refs.map((r, i) => h('li', {}, h('b', { class: 'notranslate' }, i + 1), h('div', {}, names(r)),
          h('button', { type: 'button', title: 'Stop pointing at this', 'aria-label': 'Stop pointing at this', dataset: { key: `ref${i}` }, onclick: () => edit({ at: refs.filter(o => o !== r) }) }, svg(CROSS, 11))))) : null,
        chooseHint, chooseBtn),
      h('div', { class: 'tw-part' }, h('span', { class: 'tw-label' }, 'Camera'),
        h('p', { class: 'tw-hint' }, step.cam ? 'This step opens with the view you saved.' : 'Turn and zoom the bench the way readers should see it, then save the view.'),
        h('div', { class: 'tw-row' },
          h('button', { type: 'button', dataset: { key: 'cam' }, onclick: () => { const cam = d.view(); if (!cam) d.toast('Switch to the 3D view first.', 'warn'); else { edit({ cam }); d.toast('View saved for this step.', 'good'); } } }, step.cam ? 'Save the view again' : 'Save this view'),
          step.cam ? h('button', { type: 'button', dataset: { key: 'camsee' }, onclick: () => d.look(steps[at], null) }, 'Show me') : null,
          step.cam ? h('button', { type: 'button', dataset: { key: 'camoff' }, onclick: () => edit({ cam: null }) }, 'Remove') : null)),
      h('div', { class: 'tw-row tw-move' },
        h('button', { type: 'button', title: 'Move this step up', 'aria-label': 'Move this step up', disabled: at === 0, dataset: { key: 'up' }, onclick: () => move(-1) }, svg(UP)),
        h('button', { type: 'button', title: 'Move this step down', 'aria-label': 'Move this step down', disabled: at === steps.length - 1, dataset: { key: 'down' }, onclick: () => move(1) }, svg(DOWN)),
        h('button', { type: 'button', class: 'danger', dataset: { key: 'del' }, onclick: () => { change(() => { steps = steps.filter((_, i) => i !== at); at = Math.max(0, Math.min(at, steps.length - 1)); }); (list.children[at]?.firstChild ?? addBtn).focus(); } }, 'Delete step')));
    paintChoose();
    return box;
  }
  function nameRow(li, step) {
    const el = li?.querySelector('.tw-name');
    if (el) el.replaceWith(step.title.trim() ? h('span', { class: 'tw-name notranslate' }, step.title) : h('span', { class: 'tw-name none' }, 'Step without a title'));
  }
  const signature = () => stableStringify([steps, at, steps.map(s => pointsAt(s).map(r => d.nameOf(r)))]);
  function drawPanel() {
    if (panel.hidden) return;
    const sig = signature();
    if (sig === drawn) return;
    drawn = sig;
    const held = panel.contains(document.activeElement) ? document.activeElement : null, key = held?.dataset.key, caret = held?.selectionStart, top = panel.scrollTop;
    intro.textContent = steps.length ? 'People who open this circuit can follow these steps. They are saved with it.' : 'Explain your circuit one step at a time. A step can point at parts and wires and choose the camera view. People who open the circuit follow it with Next and Back.';
    chooseBtn = chooseHint = null;
    list.replaceChildren(...steps.map((s, i) => {
      const row = h('button', { type: 'button', class: 'tw-step', 'aria-expanded': String(i === at), dataset: { key: `step${i}` }, onclick: () => { settle(); choose(false); at = i; drawPanel(); mark(); if (steps[i].cam || pointsAt(steps[i]).length) d.look(steps[i], null); } },
        h('b', { class: 'notranslate' }, i + 1), h('span', { class: 'tw-name' }));
      const li = h('li', { class: i === at ? 'open' : '' }, row, i === at ? editor(s) : null);
      nameRow(li, s);
      return li;
    }));
    addBtn.textContent = steps.length ? 'Add a step' : 'Write the first step';
    addBtn.classList.toggle('primary', !steps.length);
    addBtn.disabled = steps.length >= TUTORIAL_MAX.steps;
    previewBtn.hidden = dropBtn.hidden = !steps.length;
    panel.scrollTop = top;
    if (key) { const again = list.querySelector(`[data-key="${key}"]:not(:disabled)`); again?.focus({ preventScroll: true }); if (caret != null && again?.setSelectionRange) again.setSelectionRange(caret, caret); }
  }
  function show(on) {
    if (panel.hidden === !on) return;
    if (on) { d.makeRoom(); if (reading) { preview = false; stop(); } } else { settle(); choose(false); }
    panel.hidden = !on;
    drawn = '';
    document.body.classList.toggle('tutor-open', on);
    drawPanel();
    mark();
    paintButtons();
    if (on && innerWidth <= 760) d.look(steps[at] ?? {}, null);                // on a phone the panel covers half of the bench
    if (on) (list.querySelector('.open > button') ?? heading).focus({ preventScroll: true });
  }

  // ---------------------------------------------------------------- the button in the top bar
  const writable = () => d.mayEdit() && !d.simulating();
  function paintButtons() {
    const on = reading || !panel.hidden;
    btn.hidden = inMenu.hidden = d.guided() || !(writable() || steps.length);
    btn.classList.toggle('on', on);
    btn.setAttribute('aria-expanded', String(on));
    btn.title = writable() ? 'Write a tutorial about this circuit' : 'Follow the tutorial of this circuit';
  }
  btn.addEventListener('click', () => { if (reading) stop(); else if (writable()) show(panel.hidden); else start(0); });
  for (const id of ['btn-code', 'btn-group', 'btn-debug']) $(id)?.addEventListener('click', e => { if (e.isTrusted) show(false); }, true);
  for (const [el, close] of [[panel, () => show(false)], [card, stop]]) el.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); close(); btn.focus(); } });

  /** something on the bench or in the steps changed */
  function refresh() {
    if (reading && !steps.length) stop();
    if (reading) { const sig = stableStringify(steps); if (sig !== drawn) { drawn = sig; drawCard(); } }
    drawPanel();
    mark();
    paintButtons();
  }
  return { get, getAll, set, circuit, refresh, tick, start, stop, choose, chose, close: () => show(false), look: () => d.look(steps[at], card), get reading() { return reading; }, get choosing() { return choosing; }, get steps() { return steps; } };
}
