// A game controller (Xbox, PlayStation or any other with the usual layout) works the whole editor. The left stick moves a pointer of its own,
// which sends the same pointer events as a mouse, so everything that can be clicked or dragged with a mouse works here too. The camera is moved
// by main.js, which reads `look`. While a car or a drone with a receiver is simulated, the sticks are its remote control.
import { modal, h } from './platform/ui.js';

const PAD = 7001;                                          // the id of the controller's pointer: no mouse or finger has it
const DEAD = 0.16, FAST = 1150;                            // how far a stick moves before it counts; pixels a second at full tilt
const A = 0, B = 1, X = 2, Y = 3, LB = 4, RB = 5, LT = 6, RT = 7, VIEW = 8, MENU = 9, R3 = 11, UP = 12, DOWN = 13, LEFT = 14, RIGHT = 15;
const NAMES = {
  xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu'],
  playstation: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Create / Share', 'Options'],
};

export const brandOf = id => (/054c|sony|playstation|dualshock|dualsense|^wireless controller/i.test(id) ? 'playstation' : 'xbox');
/** a stick without its dead middle, from 0 at the edge of it to 1 */
export function stick(x = 0, y = 0) {
  const far = Math.hypot(x, y);
  if (far < DEAD) return [0, 0];
  const k = Math.min(1, (far - DEAD) / (1 - DEAD)) / far;
  return [x * k, y * k];
}
/** buttons as numbers from 0 to 1, and the two sticks, in the standard order. Some browsers hand a PlayStation controller over in an order of its own */
export function readPad(p) {
  const v = p.buttons.map(b => (typeof b === 'object' ? b.value || +b.pressed : b)), a = p.axes;
  if (p.mapping === 'standard' || brandOf(p.id) !== 'playstation' || a.length < 6) return { b: v, l: stick(a[0], a[1]), r: stick(a[2], a[3]) };
  const b = [v[1], v[2], v[0], v[3], v[4], v[5], v[6], v[7], v[8], v[9], v[10], v[11]], hat = a[9];
  // the direction pad is one axis there: eight steps round from up at -1, and something above 1 when it is let go
  const at = hat >= -1 && hat <= 1 ? Math.round((hat + 1) * 3.5) : -1;
  b[UP] = +[7, 0, 1].includes(at); b[RIGHT] = +[1, 2, 3].includes(at); b[DOWN] = +[3, 4, 5].includes(at); b[LEFT] = +[5, 6, 7].includes(at);
  return { b, l: stick(a[0], a[1]), r: stick(a[2], a[5]) };
}

/** canvas: the 3D view; state(): { sim, stage, flat, sheet }; remote: the one in drive.js; home(), deselect(), zoomSheet(x, y, amount) */
export function createGamepad({ canvas, state, remote, home, deselect, zoomSheet, toast, t }) {
  const look = { x: 0, z: 0, turn: 0, tilt: 0, zoom: 0 };
  const dot = document.createElement('div');
  dot.id = 'pad-cursor'; dot.hidden = true; dot.setAttribute('aria-hidden', 'true');
  dot.innerHTML = '<svg width="30" height="30" viewBox="0 0 24 24"><path d="M4 2.500v17l4.600-4.100 2.900 6.300 3.300-1.500-2.900-6.200 6.100-.5z" fill="#ffc928" stroke="#17191b" stroke-width="1.700" stroke-linejoin="round"/></svg>';
  document.documentElement.append(dot);

  let x = innerWidth / 2, y = innerHeight / 2, using = false, held = null, over = null, near = null, was = [], brand = null, last = null, help = null, steering = false, calm = 0;

  // ---------------------------------------------------------------- a pointer that the browser does not know about can still be captured
  let caught = null;
  const P = Element.prototype, real = { set: P.setPointerCapture, off: P.releasePointerCapture, has: P.hasPointerCapture };
  P.setPointerCapture = function (id) { if (id === PAD) caught = this; else real.set.call(this, id); };
  P.releasePointerCapture = function (id) { if (id === PAD) caught = null; else real.off.call(this, id); };
  P.hasPointerCapture = function (id) { return id === PAD ? caught === this : real.has.call(this, id); };

  const under = () => document.elementFromPoint(x, y) ?? document.body;
  function send(type, el, button = -1) {
    const common = { bubbles: true, cancelable: true, composed: true, view: window, clientX: x, clientY: y, screenX: x, screenY: y, button, buttons: held ? 1 : 0, detail: type === 'click' ? 1 : 0 };
    return el.dispatchEvent(/^mouse/.test(type) ? new MouseEvent(type, { ...common, button: Math.max(0, button) })
      : new PointerEvent(type, { ...common, button: type === 'click' ? 0 : button, pointerId: PAD, pointerType: 'mouse', isPrimary: true }));
  }
  const key = (name, el = document.body) => el.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
  const press = id => { const b = document.getElementById(id); if (b && !b.disabled) b.click(); };

  function show(on) {
    if (using === on) return;
    using = on; dot.hidden = !on;
    document.documentElement.classList.toggle('pad', on);
    if (!on) { over?.classList?.remove('pad-over'); over = null; }
  }
  function moved() {
    dot.style.transform = `translate(${x - 5}px, ${y - 3}px)`;
    const el = caught ?? under(), what = el.closest?.('button, a, .part-card, input, select, textarea, label') ?? null;
    if (what !== over) { over?.classList.remove('pad-over'); over = what; over?.classList.add('pad-over'); send('pointerover', el); }
    if (el !== near) { near = el; send('pointerenter', el); }
    if (held?.slide) slide(held.slide);
    send('pointermove', el);
  }

  // ---------------------------------------------------------------- pressing and letting go
  /** a slider only follows a real mouse, so its value is set from where the pointer is */
  function slide(el) {
    const r = el.getBoundingClientRect(), lo = +(el.min || 0), hi = +(el.max || 100), step = +el.step || (hi - lo) / 1000;
    const v = lo + Math.round(Math.max(0, Math.min(1, (x - r.x) / r.width)) * (hi - lo) / step) * step, was = el.value;
    el.value = v;
    if (el.value !== was) el.dispatchEvent(new Event('input', { bubbles: true }));
  }
  /** the list of a select only opens for a real mouse: the next choice is taken instead */
  function choose(el, by) {
    if (!el.options.length) return;
    el.selectedIndex = (el.selectedIndex + by + el.options.length) % el.options.length;
    for (const type of ['input', 'change']) el.dispatchEvent(new Event(type, { bubbles: true }));
  }
  function down() {
    const el = under();
    held = { el }; calm = 0.12;                            // a thumb that presses also nudges the stick
    dot.classList.add('down');
    const free = send('pointerdown', el, 0) & send('mousedown', el, 0);
    if (free) { const f = el.closest('button, a, input, select, textarea, [tabindex]'); if (f) f.focus({ preventScroll: true }); else if (el === canvas) document.activeElement?.blur(); }
    if (el.matches('input[type=range]') && !el.disabled) { held.slide = el; slide(el); }
  }
  function up(cancel = false) {
    if (!held) return;
    const { el, slide: slid } = held, to = caught ?? under();
    held = null;
    dot.classList.remove('down');
    send(cancel ? 'pointercancel' : 'pointerup', to.isConnected ? to : document.body, 0);
    caught = null;
    if (cancel) return;
    send('mouseup', to, 0);
    if (slid) { slid.dispatchEvent(new Event('change', { bubbles: true })); return; }
    if (!el.isConnected || !(el === to || el.contains(to) || to.contains(el))) return;
    if (el.matches('select')) { if (!el.disabled) choose(el, 1); return; }
    send('click', el);
  }

  // ---------------------------------------------------------------- the buttons
  const dialog = () => [...document.querySelectorAll('.modal, #robot-dialog:not(.hidden), #diagram-dialog:not(.hidden)')].pop();
  function back() {
    const box = dialog(), s = state();
    if (box) { box.querySelector('.dclose')?.click(); return; }
    const el = under(), panel = el.closest('aside, [role=dialog], #settings-menu');
    if (s.sim && !panel) { deselect(); return; }      // only Menu switches the power off
    key('Escape', panel ?? document.body);
  }
  function showHelp(kind = brand) {
    if (help) { help.close(); return; }
    const say = i => h('kbd', { translate: 'no' }, kind ? NAMES[kind][i] : `${NAMES.xbox[i]} / ${NAMES.playstation[i]}`), plus = (...list) => list.flatMap((n, i) => (i ? [' ', n] : [n]));
    const table = rows => h('table', { class: 'pad-help' }, h('tbody', {}, rows.map(([what, ...how]) => h('tr', {}, h('th', { scope: 'row' }, t(what)), h('td', {}, how.map(n => (typeof n === 'string' ? t(n) : n)))))));
    document.getElementById('toasts')?.replaceChildren();          // they would cover the list
    help = modal({
      title: t('Game controller'),
      sub: t(kind ? 'Your controller is connected.' : 'Connect an Xbox or PlayStation controller by cable or Bluetooth, then press any button on it.'),
      body: [
        table([
          ['Move the pointer', 'Left stick'], ['Click, or hold to drag', say(A)], ['Cancel or close', say(B)], ['Delete', say(X)], ['Turn a part', say(Y)],
          ['Turn the camera, or scroll a list', 'Right stick'], ['Move the camera', 'Direction pad'], ['Zoom', ...plus(say(LT), say(RT))],
          ['Undo and redo', ...plus(say(LB), say(RB))], ['Simulate or stop', say(MENU)], ['Home view', 'Press the right stick'], ['Show this list', say(VIEW)],
        ]),
        h('h3', {}, t('Driving and flying in Simulate')),
        table([
          ['Steer the car', 'Left stick'], ['Car forwards and backwards', ...plus(say(RT), say(LT))],
          ['Drone up, down and turn', 'Left stick'], ['Fly the drone forwards, back and sideways', 'Right stick'], ['Move the pointer', 'Direction pad'],
        ]),
      ],
      onClose: () => { help = null; },
    });
  }
  function button(i) {
    const s = state(), box = dialog();
    if (i === A) { down(); return; }
    if (i === B) { back(); return; }
    if (i === VIEW) { if (!s.stage && (!box || help)) showHelp(); return; }
    if (box || s.stage) return;
    if (i === MENU) { press('btn-sim'); return; }
    if (i === R3) { home(); return; }
    if (s.sim) return;
    if (i === X) key('Delete'); else if (i === Y) key('r'); else if (i === LB) press('btn-undo'); else if (i === RB) press('btn-redo');
  }

  // ---------------------------------------------------------------- every frame
  const soft = v => v * Math.sqrt(Math.abs(v));            // gentle near the middle, all the way at the edge
  const calmDown = () => { for (const k in look) look[k] = 0; };
  function rest() { up(true); calmDown(); was = []; if (steering) { steering = false; remote.steer({ ch1: 0, ch2: 0, ch3: 0, ch4: 0 }); } }

  /** the controller somebody is holding: of several, the one that was touched last */
  function current() {
    let list = [];
    try { list = [...navigator.getGamepads()].filter(p => p?.connected && p.buttons.length >= 8); } catch { /* not allowed on this page */ }
    if (!list.length) return null;
    const busy = list.find(p => p.index !== last && (p.buttons.some(b => b.pressed) || stick(p.axes[0], p.axes[1]).some(Boolean)));
    const mine = list.find(p => p.index === last);
    return mine && !(busy && !mine.buttons.some(b => b.pressed)) ? mine : busy ?? mine ?? list[0];
  }

  function tick(dt) {
    const p = current();
    if (!p || !document.hasFocus()) { if (held || was.length || steering) rest(); if (!p) { show(false); brand = last = null; } return; }
    if (p.index !== last) {
      if (last !== null) rest();
      last = p.index; brand = brandOf(p.id);
      toast(t('Controller connected. Press {0} to see what the buttons do.').replace('{0}', NAMES[brand][VIEW]), 'good', 7000);
    }
    const { b, l, r } = readPad(p), on = b.map(v => v > 0.5), hit = i => on[i] && !was[i];
    const first = !was.length;
    if (on.some(Boolean) || l.some(Boolean) || r.some(Boolean) || b[LT] > 0.1 || b[RT] > 0.1) show(true);
    const s = state(), cross = [(on[RIGHT] ? 1 : 0) - (on[LEFT] ? 1 : 0), (on[DOWN] ? 1 : 0) - (on[UP] ? 1 : 0)], pull = (b[RT] ?? 0) - (b[LT] ?? 0);
    const sticks = s.sim && !dialog() ? remote.sticks : 0;

    // the sticks of a car or a drone
    if (sticks) {
      const ch = sticks === 2 ? { ch4: soft(l[0]), ch3: -soft(l[1]), ch1: soft(r[0]), ch2: -soft(r[1]) } : { ch1: soft(l[0]) * 0.7, ch2: Math.abs(pull) > 0.05 ? pull : -l[1] };
      const busy = Object.values(ch).some(Boolean);
      if (busy || steering) remote.steer(ch);
      steering = busy;
    } else steering = false;

    // the pointer
    calm = Math.max(0, calm - dt);
    const [mx, my] = sticks ? [cross[0] * 0.45, cross[1] * 0.45] : l, far = Math.hypot(mx, my);
    const turning = Object.values(look).some(Boolean);
    if (far && !calm) {
      const pace = FAST * far * far * dt / far;            // slow when the stick is hardly moved: holes are small
      x = Math.max(0, Math.min(innerWidth - 1, x + mx * pace)); y = Math.max(0, Math.min(innerHeight - 1, y + my * pace));
    }
    if (using && ((far && !calm) || turning)) moved();

    // the camera, or the list under the pointer
    calmDown();
    const el = caught ?? under(), bench = el === canvas || !!el.closest?.('svg.schematic');
    let list = null;
    if (!bench) for (let n = el; n && n !== document.body; n = n.parentElement) if (n.scrollHeight > n.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(n).overflowY)) { list = n; break; }
    if (sticks !== 2) {
      if (list && !sticks) { list.scrollTop += r[1] * 1000 * dt; }
      else if (!dialog()) {
        if (s.flat || s.sheet) { look.x = r[0]; look.z = r[1]; } else { look.turn = -r[0]; look.tilt = -r[1]; }
      }
    }
    if (!dialog()) {
      if (!sticks && !el.matches?.('select')) { look.x += cross[0]; look.z += cross[1]; }
      if (sticks !== 1 && Math.abs(pull) > 0.05) { if (s.sheet) zoomSheet(x, y, pull * dt * 1100); else look.zoom = pull; }
    }
    if (el.matches?.('select') && !el.disabled) { if (hit(DOWN)) choose(el, 1); if (hit(UP)) choose(el, -1); }

    if (!first) {                                          // what was already down when it was connected is not a press
      if (held && !on[A]) up();
      for (let i = 0; i < on.length; i++) if (hit(i)) button(i);
    }
    was = on;
  }

  // the mouse takes over as soon as it is moved
  addEventListener('pointermove', e => {
    if (!e.isTrusted || (!e.movementX && !e.movementY)) return;
    if (held) up(true);
    x = e.clientX; y = e.clientY;
    dot.style.transform = `translate(${x - 5}px, ${y - 3}px)`;
    show(false);
  }, true);
  addEventListener('blur', () => { if (last !== null) rest(); });
  addEventListener('resize', () => { x = Math.min(x, innerWidth - 1); y = Math.min(y, innerHeight - 1); });
  dot.style.transform = `translate(${x - 5}px, ${y - 3}px)`;
  return { tick, look, help: () => showHelp(), get on() { return last !== null; }, get at() { return { x, y }; } };
}
