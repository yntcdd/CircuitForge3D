// The chat with the robot: a panel beside the bench. With the AI (robot-brain.js) it understands almost any sentence; without it, or while it
// loads, the rules of robot-builder.js answer. The page is told what was built by this file, never by the AI, so that it is always true.
import { h, confirmDialog } from './platform/ui.js';
import { cannot, isHere, isOn, start, stop, forget, think, interrupt, SIZE_GB } from './robot-brain.js';
import { createAgent, WARM_UP } from './robot-agent.js';

const WANTED = 'circuitdynamix.ai', TRY = ['Christmas lights', 'Something that scares my brother when he comes into my room', 'Tell me when my fish tank is hotter than 28 degrees'];
const LINES = {
  build: 'I built it, and the power is on.', change: 'I changed it, and the power is on.', code: 'I wrote the code, and it is running.', simulate: 'The power is on.', stop: 'The power is off.', undo: 'I took the last change back.',
  wall: 'I cannot help with power from the wall: it can kill. Everything here runs on a battery or a USB cable.', fine: 'I found no mistakes in the wiring.', broken: 'Something went wrong with the AI. I will use my own rules for now.',
  ask: 'I can only answer questions like that with the AI. Without it I build circuits, change them and explain parts.',
  same: 'That changes nothing here. Say it in another way.', help: 'Hi! Tell me what you want, then tell me what to change: faster, another color, a buzzer too. You can also ask why something does not work.',
  lost: 'I did not understand that. Say it in a short sentence and name the parts it should use, like a button, a flame sensor, LEDs, a buzzer or a pump.',
};

/** bench: see robot-agent.js; told(result) -> lines about what was built; t translates; onOpen and onClose make room */
export function createChat({ bench, rules, told, t, mayEdit, onOpen, onClose }) {
  const log = h('div', { id: 'chat-log', role: 'log', 'aria-live': 'polite', tabIndex: 0 }), box = h('textarea', { id: 'chat-in', rows: 2, maxLength: 400, 'aria-label': 'What should the robot do?', placeholder: 'What should I build?' });
  const send = h('button', { type: 'submit', class: 'primary' }, 'Send'), ai = h('div', { id: 'chat-ai' }), close = h('button', { type: 'button', id: 'chat-close', title: 'Close', 'aria-label': 'Close', onclick: () => shut() });
  close.innerHTML = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg>';
  const about = h('p', { id: 'chat-about' }, 'It follows written rules. Its optional AI is Qwen3.5-2B, a small open model that runs on this computer, so what you type is not sent away.'), fine = h('div', { id: 'chat-fine' }, h('p', {}, h('b', {}, 'This robot only understands some things. If you ask for something complicated, it will make mistakes. Check a circuit before you build it for real.')), about);
  const form = h('form', { id: 'chat-form' }, box, send), panel = h('aside', { id: 'chat-panel', 'aria-labelledby': 'chat-title', hidden: true }, h('header', {}, h('h2', { id: 'chat-title' }, 'Robot'), close), ai, log, form,
    fine);
  document.body.append(panel);
  const agent = createAgent({ think: () => (isOn() ? think : null), rules, bench });
  let busy = false, state = '', run = 0;

  const size = () => SIZE_GB.toLocaleString(document.documentElement.lang || 'en');
  const scroll = () => { log.scrollTop = log.scrollHeight; };
  const said = (who, ...kids) => { const m = h('div', { class: `msg ${who}` }, kids); log.append(m); scroll(); return m; };
  const own = text => h('p', { class: 'notranslate' }, text);                          // words of a person or of the AI are left in their own language

  // ---- the AI: asked for once, then it starts by itself
  async function show(now, share = 0) {
    state = now;
    const bar = h('div', { class: 'bar', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(share * 100) }, h('i', { style: { width: `${share * 100}%` } }));
    const parts = {
      offer: () => [h('b', {}, 'Make me smarter with AI'), h('p', {}, t('The AI runs on this computer, so nothing you type is sent away. It is downloaded once: {0} GB. It is free.', size())), h('div', { class: 'row' }, h('button', { type: 'button', class: 'primary', onclick: turnOn }, 'Download the AI'))],
      fetch: () => [h('p', {}, t('Downloading the AI: {0} %. You can go on building.', Math.round(share * 100))), bar, h('div', { class: 'row' }, h('button', { type: 'button', onclick: turnOff }, 'Cancel'))],
      wake: () => [h('p', {}, 'The AI is starting…'), bar],
      on: () => [h('div', { class: 'row' }, h('span', { class: 'lit' }, 'AI is on'), h('button', { type: 'button', class: 'quiet', onclick: remove }, 'Remove the AI'))],
      browser: () => [h('p', {}, 'This browser cannot run the AI. I still know many ideas by heart.')],
      chip: () => [h('p', {}, 'The graphics chip of this device cannot run the AI. I still know many ideas by heart.')],
      failed: () => [h('p', {}, 'The AI could not start. It needs a connection the first time, free space and about 2 GB of graphics memory.'), h('div', { class: 'row' }, h('button', { type: 'button', onclick: turnOn }, 'Try again'))],
    };
    ai.replaceChildren(...(parts[now]?.() ?? [])); ai.hidden = !parts[now];
    // a phone has little room: what can wait scrolls away with the talk
    if (matchMedia('(max-width: 760px)').matches && !['fetch', 'wake', 'on'].includes(now)) { if (ai.parentElement !== log) log.prepend(ai); } else if (ai.nextElementSibling !== log) log.before(ai);
  }
  async function turnOn() {
    const mine = ++run;
    try {
      const here = await isHere();
      show(here ? 'wake' : 'fetch', 0);
      let last = 0;
      await start((share, fetching) => { if (mine === run && (performance.now() - last > 300 || share === 1)) { last = performance.now(); show(fetching && share < 1 ? 'fetch' : 'wake', share); } }, WARM_UP());
      if (mine !== run) return;
      localStorage.setItem(WANTED, '1');
      show('on');
    } catch (err) { if (mine !== run) return; console.warn('[robot AI]', err); show('failed'); }
  }
  async function turnOff() { run++; localStorage.removeItem(WANTED); show('offer'); await forget().catch(err => console.warn('[robot AI]', err)); }        // half a download goes too: nobody would know it is there
  async function remove() {
    if (!await confirmDialog(t('This frees {0} GB. The robot goes back to its own rules.', size()), { title: 'Remove the AI from this computer?', ok: 'Remove' })) return;
    await turnOff();
  }
  async function prepare() {
    if (state) return;
    show('none');
    const why = await cannot();
    if (why) { show(why); return; }
    if (localStorage.getItem(WANTED) === '1' && await isHere().catch(() => false)) turnOn(); else show('offer');
  }

  // ---- talking
  async function ask(text) {
    if (busy || !text.trim()) return;
    log.querySelector('.try')?.remove();
    said('you', own(text.trim()));
    if (!mayEdit()) { said('robot', h('p', {}, 'You can only look at this circuit.')); return; }
    busy = true; send.textContent = isOn() ? 'Stop' : 'Send'; panel.classList.add('thinking');
    const wait = said('robot', h('p', { class: 'dots', 'aria-label': 'Thinking' }, h('i'), h('i'), h('i')));
    let r = null;
    try { r = await agent.ask(text); } catch (err) {                                             // the AI stumbled: the rules answer, and it starts afresh
      console.warn('[robot]', err);
      const was = isOn(); stop();
      r = await agent.ask(text).catch(() => null);
      if (!r || r.do === 'lost') r = { do: 'broken', ok: true };
      if (was) turnOn();
    }
    busy = false; send.textContent = 'Send'; panel.classList.remove('thinking');
    if (!r) { wait.replaceChildren(h('p', {}, 'Stopped.')); return; }
    const good = r.ok !== false, lines = [];
    if (r.reply) lines.push(own(r.reply));
    else if (r.do === 'check' && good) lines.push(h('p', {}, LINES.fine));
    else if (!good && r.lines) lines.push(...r.lines.map(x => h('p', {}, x)));
    else if (!good && LINES[r.do] && !['lost', 'ask', 'wall', 'broken'].includes(r.do)) lines.push(h('p', {}, LINES.lost));
    else if (r.do === 'build' && r.placed) lines.push(h('p', {}, 'I put it on the table.'));
    else if (LINES[r.do]) lines.push(h('p', {}, LINES[r.do]));
    if (good) lines.push(...told(r).map(x => h('p', { class: 'small' }, x)));
    if (r.reply) lines.push(h('p', { class: 'small' }, 'AI can be wrong. Check important things.'));
    wait.replaceChildren(...lines); scroll();
  }
  form.onsubmit = e => { e.preventDefault(); if (busy) { interrupt(); return; } const text = box.value; box.value = ''; ask(text); };
  box.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!busy) form.requestSubmit(); } else if (e.key === 'Escape') shut(); };

  function open(text = '') {
    if (panel.hidden) { onOpen(); panel.hidden = false; document.body.classList.add('chat-open'); }
    if (!log.childElementCount) {
      said('robot', h('p', {}, LINES.help));
      log.append(h('div', { class: 'try' }, TRY.map(x => h('button', { type: 'button', class: 'chip', onclick: e => ask(e.currentTarget.textContent) }, x))));
    }
    if (matchMedia('(max-width: 760px)').matches) log.prepend(about); else fine.append(about);      // on a phone it scrolls with the talk
    prepare().catch(err => { console.warn('[robot AI]', err); show('none'); });
    if (matchMedia('(pointer: fine)').matches) box.focus();
    if (text.trim()) ask(text);
  }
  function shut() { if (panel.hidden) return; panel.hidden = true; document.body.classList.remove('chat-open'); onClose(); }
  // the code, the list of mistakes and the chat share one place
  new MutationObserver(() => { if (!panel.hidden && document.body.matches('.debug-open, .code-open')) shut(); }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  return { open, close: shut, ask, get isOpen() { return !panel.hidden; }, get ai() { return state; } };
}
