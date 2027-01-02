// The robot that walks down the home page with the reader: from the top of the page, through the empty space between the sections and
// along the edge, to the board where it then builds a circuit (see "robot" in main.js). The reader can pick it up, carry it
// about and drop it: see "toss".
import * as THREE from 'three';
import { createFigure, KINDS, S, TALL } from '../../js/robot-figure.js';

const KIND_KEY = 'circuitdynamix.robot';                                // robot or drone, the same choice as in the editor
export const savedKind = () => { try { const k = localStorage.getItem(KIND_KEY); return KINDS[k] ? k : 'robot'; } catch { return 'robot'; } };

const { clamp, lerp } = THREE.MathUtils, EL = 0.42;                     // how far the camera looks down on it

/**
 * sections: the sections it passes, in order, the last one being where it works; spot(): { x, y, h } its place there, in pixels from the
 * top left of the page's <main>, once that is known; onArrive(az), onLeave(): it hands over to the robot of that section and back, with the way it looks; busy(): that robot is at work;
 * turner: { grip(atRest): { x, y, az } the corner of the first circuit that it pushes (now, or when the circuit does not turn), or null, turn(angle): turns that circuit, whirl(): lets it spin on by itself,
 *   table(x): how far down the page the table is there, in front of the circuit: it lands on that when it is dropped,
 *   settle(): parts that are still falling are in place at once, start: once its parts are in place: { waiting: it has not been switched on yet, lever(): where its switch is, on(): switches it on, around(): [{ x, y, near }] the way from the switch round the back and the left of the board to the corner it pushes } }
 * onKind(kind): a click changed it into a drone or back
 * title: the heading it sits on until the reader scrolls, or until the circuit has been ready for 2 seconds
 */
export function createWalker({ main, sections, stage, spot, onArrive, onLeave, onKind, busy, turner, title }) {
  const layer = document.createElement('div'), canvas = document.createElement('canvas');
  layer.className = 'walker notranslate'; layer.setAttribute('aria-hidden', 'true'); layer.append(canvas); main.append(layer);
  const hit = document.createElement('div'); hit.className = 'hit'; layer.append(hit);        // where it can be taken hold of
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 200), sun = new THREE.DirectionalLight('#fff', 2.5); let figure = createFigure(savedKind());
  sun.position.set(-10, 30, 22); cam.position.set(0, 60 * Math.sin(EL), 60 * Math.cos(EL)); cam.lookAt(0, 0, 0);
  const shade = new THREE.Mesh(new THREE.CircleGeometry(3.1, 40), new THREE.MeshBasicMaterial({ color: '#17191b', transparent: true, opacity: 0.2 })); shade.rotation.x = -Math.PI / 2; shade.scale.y = 0.8;
  const night = () => { const on = document.documentElement.classList.contains('dark'); figure.night(on); shade.material.color.set(on ? '#000' : '#17191b'); shade.material.opacity = on ? 0.45 : 0.2; };
  night(); new MutationObserver(night).observe(document.documentElement, { attributeFilter: ['class'] });
  scene.add(sun, new THREE.HemisphereLight('#fff', '#d9d5c8', 0.6), shade);
  const MID = TALL * 0.46, roll = new THREE.Group(), side = new THREE.Vector3(); roll.position.y = MID; scene.add(roll); const inner = new THREE.Group(); inner.position.y = -MID; roll.add(inner); inner.add(figure.duck);      // it turns over around its middle

  const held = [-1, 1].map(k => ({ at: new THREE.Vector3(k * 1.5 * S, 0, 0), dir: new THREE.Vector3(0, 0.9, 0.45), back: new THREE.Vector3(0, 0.45, -0.9), flat: 1 }));      // both palms against the board
  const PX = 1 / 16.6 / Math.cos(EL), HANDS = 3.2, NEAR = 5.8;                              // one of its own measures, as a share of its height on the page
  /** where it stands when its hands are at a place on the page */
  const behind = (p, a) => ({ x: p.x - Math.sin(a) * NEAR * PX * size, y: p.y + (HANDS * Math.cos(EL) - Math.cos(a) * NEAR * Math.sin(EL)) * PX * size, h: size, az: a });
  /** the same for the corner of the board */
  function pushing(atRest) {
    const g = turner?.grip(atRest); if (!g) return null;
    return behind(g, g.az);
  }
  /** beside the board, out of its way: here it lands, and here it watches */
  const watching = () => { const p = pushing(true); return p && { x: Math.max(size * 0.42, p.x - size * 1.5), y: p.y, h: size }; };
  /** its seat on the heading: on top of one of the letters of the first line, another one each time the page is opened */
  const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), range = document.createRange(), luck = Math.random(); let seat = null, seatFor = 0, peak = null;
  /** the highest part of a letter, as with the stem of a b: how far it is from the left, and how far above the line */
  function summit(font, em, text) {
    const key = font + text + document.fonts.status; if (peak?.key === key) return peak;
    const c = pen.canvas, W = c.width = Math.ceil(em * 1.6), H = c.height = Math.ceil(em * 1.6), line = Math.round(em * 1.2); pen.font = font; pen.fillText(text, 0, line);
    const px = pen.getImageData(0, 0, W, H).data, solid = (x, y) => px[(y * W + x) * 4 + 3] > 127; let top = 0, a = W, b = 0;
    find: for (; top < H; top++) for (let x = 0; x < W; x++) if (solid(x, top)) break find;
    for (let y = top; y < Math.min(H, top + em * 0.04); y++) for (let x = 0; x < W; x++) if (solid(x, y)) { a = Math.min(a, x); b = Math.max(b, x); }
    return peak = { key, x: a > b ? em * 0.3 : (a + b) / 2, up: a > b ? em * 0.7 : line - top };
  }
  function sitting(now) {
    if (seat && now < seatFor) return seat;
    seatFor = now + 400; seat = null;
    const m = main.getBoundingClientRect(), all = document.createTreeWalker(title, NodeFilter.SHOW_TEXT); let first = null;
    for (let n; (n = all.nextNode());) {
      if (!n.data.trim() || n.parentElement.closest('.vh, svg, script')) continue;
      range.selectNodeContents(n); const r = range.getBoundingClientRect(); if (r.width && (!first || r.top < first.top - r.height * 0.4)) first = { n, top: r.top };
    }
    if (!first) return null;
    const { n } = first, css = getComputedStyle(n.parentElement), letters = [...n.data.matchAll(/\p{L}\p{M}*/gu)], one = letters[Math.floor(luck * letters.length)]; if (!one) return null;
    const from = one.index, text = one[0];
    range.setStart(n, from); range.setEnd(n, from + text.length); const r = range.getBoundingClientRect(), em = parseFloat(css.fontSize);
    const font = `${css.fontWeight} ${em}px ${css.fontFamily}`, high = summit(font, em, text); pen.font = font; const k = pen.measureText(text);
    const y = r.top + (r.height - k.fontBoundingBoxAscent - k.fontBoundingBoxDescent) / 2 + k.fontBoundingBoxAscent - high.up + em * 0.025;      // it sinks in a little: the top of a letter is often round
    return seat = { x: r.left + high.x - m.left, y: y - m.top, h: clamp((y + scrollY - 76) / 0.74, 50, size * 0.66) };
  }
  let errand = null;
  const drop = () => { errand?.ok(); errand = null; };
  /** it goes somewhere by itself for a while. at(h): where, for its height h; tap: it presses something there;
   *  push: it puts its hands on what is there and faces this way (a function), until it is sent on. Resolves with true when that is done, or at once if the reader has moved on */
  const visit = (at, { tap = false, cheer = false, push = null } = {}) => new Promise(ok => { drop(); if (toss) return ok(); errand = { at, tap, cheer, push, ok, t: 0, age: 0 }; });

  let way = [], size = 0, drawn = 0, wide = 0;
  /** the way it goes: places on the page, each with the scroll position at which it should be there */
  function plan() {
    const m = main.getBoundingClientRect(), H = innerHeight, at = e => { const r = e.getBoundingClientRect(); return { top: r.top - m.top, bottom: r.bottom - m.top }; }, off = scrollY + m.top;
    wide = m.width; size = clamp(wide * 0.09, 82, 132);
    const wrap = sections[0].querySelector('.wrap'), gut = wrap.getBoundingClientRect().left - m.left + parseFloat(getComputedStyle(wrap).paddingLeft), slim = clamp(gut * 1.35, 60, size);          // smaller where it walks beside the text, so it covers nothing
    const phone = wide <= 760, edge = gut - Math.min(gut / 2, 130),      // beside the text, however wide the screen is
       side = phone ? [edge, wide - edge] : [Math.max(edge, slim * 0.62 + 12), wide - edge], hero = at(sections[0]);
    const go = (x, y, seen, h) => way.push({ x, y, h, s: y + off - seen * H });
    way = [];
    way.push({ x: phone ? wide - size * 0.5 : gut + size * 0.55, y: hero.bottom - size * 0.16, s: 0 });
    let now = phone ? 1 : 0;
    // through the gap between the text and the buttons of the last section, if there is one
    const text = sections.at(-1).querySelector('.head h2').getBoundingClientRect(), buttons = sections.at(-1).querySelector('.take').getBoundingClientRect(), gap = buttons.left - text.right > slim * 1.1 ? (buttons.left + text.right) / 2 - m.left : null;
    sections.slice(1).forEach((el, i) => {
      if (el === sections.at(-1) && gap) return;
      const { top } = at(el), pad = parseFloat(getComputedStyle(el).paddingTop), y = i ? top + 26 : top + pad - 20;
      go(i || phone ? side[now] : gut + size * 0.55, y, 0.95); now = 1 - now; go(side[now], y, 0.66, slim); go(side[now], y + 90, 0.62, slim);
    });
    const end = spot(), box = at(stage);
    if (gap) go(gap, at(sections.at(-1)).top - 10, 0.95);
    go(gap ?? side[now], box.top - 20, 0.88, slim);
    go(end?.x ?? wide / 2, end?.y ?? box.top + (box.bottom - box.top) * 0.4, 0.76); way.at(-1).h = end?.h;
    way.reduce((a, b) => { b.s = Math.max(b.s, a.s + 20); return b; });
    const most = document.documentElement.scrollHeight - H; if (way.at(-1).s > most) way.at(-1).s = most;
  }
  function wanted() {
    const s = scrollY; let i = 1; while (i < way.length - 1 && way[i].s < s) i++;
    const a = way[i - 1], b = way[i], k = clamp((s - a.s) / (b.s - a.s || 1), 0, 1), h = lerp(a.h ?? size, b.h ?? size, k);
    return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), h, end: i === way.length - 1 && k === 1 };
  }

  let reach = 0, tap = 0, fun = 0, seated = 0;
  // at the top of the page: sit on the heading, flip down right at the switch, land, switch it on, walk around the board, run to its corner, shove it, done (it watches the board spin); way: it goes along with the reader
  // when the page opens it falls onto the heading from above: fall is how long it has been falling, null once it sits
  const FALL = 0.62, BOUNCES = [[0.34, 0.2], [0.2, 0.06]];
  let act = scrollY < innerHeight * 0.03 ? 'sit' : 'way', fall = act === 'sit' ? 0 : null, waited = 0, passed = 0, sat = 0, actT = 0, hop = null, home = act === 'sit';
  const STAY = 15, PAUSE = 2;                                                              // seconds until it comes down by itself: at the latest, and with the circuit lying ready
  const TOUR = 4; let trip = 0;                                                            // seconds for the walk around the board, at most, and how much of it is done, in pixels
  let ready = null;                                                                        // when that was, on the clock of `sat`
  const REST = 0.4;                                                                        // seconds on its feet between two backflips
  const PULL = 0.24, SHOVE = 0.28, turning = t => t < PULL ? -0.16 * Math.sin(t / PULL * Math.PI / 2) : -0.16 + 0.6 * ((t - PULL) / SHOVE) ** 2;      // it swings back first
  /** how high above its seat it is while it falls and bounces, for a seat p */
  function falling(p, dt) {
    if (fall === null) return 0;
    if (!fall && document.fonts.status === 'loading' && (waited += dt) < 1.5) dt = 0;       // the letters may still change their shape
    fall += dt; let t = fall;
    if (t < FALL) return (p.y + main.getBoundingClientRect().top + p.h * 0.4) * (1 - (t / FALL) ** 2);
    t -= FALL; for (const [secs, high] of BOUNCES) { if (t < secs) return 4 * high * p.h * (t / secs) * (1 - t / secs); t -= secs; }
    fall = null; return 0;
  }
  /** one step of that. Returns where it should go, or null; it has moved by itself if `still` is set */
  function top(now, dt) {
    // once it has left the first screen it stays away until that is well in view again, or it would run to and fro
    const H = innerHeight, up = scrollY < H * 0.03 && sat < STAY && !(ready !== null && sat - ready >= PAUSE), near = home = scrollY <= H * (home ? 0.56 : 0.4), become = a => { act = a; actT = 0; };
    actT += dt; if (act === 'sit' && fall === null && turner.start) ready ??= sat;
    const atSwitch = () => behind(turner.start.lever(), 1.2);
    const leap = (to, then) => { hop = { from: { ...me }, to, then, t: 0, way: Math.sign(to().x - me.x) }; };
    if (hop) {
      const b = near && hop.to(); if (!b) { hop = null; become('way'); return null; }
      hop.t = Math.min(1, hop.t + dt / 0.95); const u = hop.t, a = hop.from;
      me.x = lerp(a.x, b.x, u); me.y = lerp(a.y, b.y, u) - Math.sin(u * Math.PI) * size * 1.15; me.h = lerp(a.h, b.h, u);
      if (u === 1) { become(hop.then); hop = null; }
      return { ...me, still: true };
    }
    if (act === 'sit') {
      const p = sitting(now); if (!p) { become('way'); return null; }
      if (up) { Object.assign(me, p, { y: p.y - falling(p, passed) }); return { ...me, still: true }; }
      fall = null;
      if (near && watching()) leap(turner.start?.waiting ? atSwitch : watching, 'land'); else if (!near) become('way');
      return { ...me, still: true };
    }
    if (act === 'land') {                                                          // deep in its knees for a moment, arms up
      if (!near) { become('way'); return null; }
      const first = turner.start?.waiting, p = first && atSwitch(), here = p && Math.hypot(p.x - me.x, p.y - me.y) < size * 0.1;      // it came down right at the switch: its hands are on it at once
      if (actT > (here ? 0.3 : 0.45)) { turner.settle?.(); become(first ? 'switch' : 'run'); }
      return { ...me, still: true, ...(here && { push: true, az: p.az }) };
    }
    if (act === 'shove') {
      const over = actT >= PULL + SHOVE || !near; turner.turn(turning(Math.min(actT, PULL + SHOVE)));
      const p = pushing(); if (p) Object.assign(me, { x: p.x, y: p.y, h: p.h });
      if (over) { turner.whirl(); become('done'); }
      return { ...p, still: true, push: true };
    }
    if (!near) { if (act !== 'way') become('way'); return null; }
    const beside = watching(); if (!beside) return null;
    if ((act === 'way' || act === 'done') && turner.start?.waiting) become('switch');      // it was kept from it before: carried off, the reader was further down, or the parts came late
    if (act === 'switch') {                                                        // hands on the lever, a short push, and the power is on
      const p = atSwitch(), there = Math.hypot(p.x - me.x, p.y - me.y) < size * 0.1;
      if (!there && turner.start.waiting) actT = 0;
      else if (turner.start.waiting) { if (actT > 0.35) { turner.start.on(); actT = 0; } }
      else if (actT > 0.55) { become('around'); trip = 0; }
      return { ...p, push: true };
    }
    if (act === 'around') {                                                        // behind the board and down its left side, never around the battery
      const pts = [{ ...atSwitch(), near: 1 }, ...turner.start.around()].map(p => ({ x: clamp(p.x, size * 0.3, wide - size * 0.3), y: p.y, h: size * p.near })), legs = pts.slice(1).map((p, i) => Math.hypot(p.x - pts[i].x, p.y - pts[i].y)), all = legs.reduce((a, b) => a + b, 0);
      trip += Math.max(size * 2.6, all / TOUR) * dt; if (trip >= all) { become('run'); return { ...pts.at(-1) }; }
      let i = 0, left = trip; while (left > legs[i]) left -= legs[i++];
      const a = pts[i], b = pts[i + 1], k = left / legs[i]; return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), h: lerp(a.h, b.h, k) };
    }
    if (act === 'run') {
      const p = pushing(); if (Math.hypot(p.x - me.x, p.y - me.y) < size * 0.1) become('shove');
      return { ...p, push: true };
    }
    // it does not go up on the heading again: it would only jump up and down there
    return beside;
  }
  // ---- in the hand of the reader. mode: held, fall (let go), save (it sees the ground coming, rolls up and flips onto its feet, so it never gets hurt), down (it has landed, and is proud of it); angle: how far it is turned, clockwise, around its middle;
  // hold: the place it is held at, from its middle, as a share of its height; x, y: where that place is now
  const WEIGHT = 2400, WAIST = 0.46, SLUMP = 0.28, EYE = new THREE.Vector3(0, Math.sin(EL), Math.cos(EL));      // pixels a second, a second; its middle above its soles; how much lower it is when it sits
  let toss = null, press = null, flail = 0, plunge = 0;
  const turnBy = (x, y, a) => ({ x: x * Math.cos(a) - y * Math.sin(a), y: x * Math.sin(a) + y * Math.cos(a) }), upright = a => Math.atan2(Math.sin(a), Math.cos(a));
  /** how long it takes to fall this far, in seconds */
  const landing = (far, speed) => (far <= 0 ? 0 : (Math.sqrt(speed * speed + 2 * WEIGHT * far) - speed) / WEIGHT);
  /** how far it reaches down from its middle when it is turned by a */
  const below = a => (Math.cos(a) > 0 ? WAIST : 0.54) * Math.abs(Math.cos(a)) + 0.24 * Math.abs(Math.sin(a));
  function grab() {
    if (!me || gone) { press = null; return; }
    const m = main.getBoundingClientRect(), x = press.x0 - m.left, y = press.y0 - m.top, angle = toss?.angle ?? 0;
    if (!toss) me.y += SLUMP * me.h * seated;
    drop(); if (act === 'shove') turner.whirl();
    act = 'way'; hop = fall = null; flip = turned = tuck = rest = 0;
    const g = turnBy(x - me.x, y - (me.y - WAIST * me.h), -angle);
    toss = { mode: 'held', hold: { x: clamp(g.x / me.h, -0.35, 0.35), y: clamp(g.y / me.h, -0.55, 0.5) }, x, y, vx: 0, vy: 0, ax: 0, ay: 0, angle, spin: toss?.spin ?? 0, t: 0 };
    hit.classList.add('held');
  }
  /** the robot becomes a drone, or the drone a robot */
  function swapKind() {
    const next = figure.kind === 'robot' ? 'drone' : 'robot', old = figure;
    figure = createFigure(next); inner.remove(old.duck); inner.add(figure.duck); old.dispose(); night();
    try { localStorage.setItem(KIND_KEY, next); } catch { /* private window */ }
    onKind?.(next);
  }
  function letGo() {
    hit.classList.remove('held'); const on = press; press = null; if (toss?.mode !== 'held') return on;
    const v = Math.hypot(toss.vx, toss.vy), most = Math.min(1, 1700 / (v || 1));
    Object.assign(toss, { mode: 'fall', t: 0, vx: toss.vx * most, vy: toss.vy * most, feet: me.y - WAIST * me.h + below(toss.angle) * me.h });
  }
  hit.addEventListener('pointerdown', e => { if (e.button || press) return; e.preventDefault(); hit.setPointerCapture(e.pointerId); press = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t: performance.now() }; });
  hit.addEventListener('pointermove', e => { if (press?.id !== e.pointerId) return; press.x = e.clientX; press.y = e.clientY; if (toss?.mode !== 'held' && Math.hypot(press.x - press.x0, press.y - press.y0) > 4) grab(); });
  hit.addEventListener('pointerup', e => {
    if (press?.id !== e.pointerId || !letGo()) return;
    // only a click: meant for a link or a button behind the robot, or else for the robot itself
    const behindIt = document.elementsFromPoint(e.clientX, e.clientY).find(o => o !== hit)?.closest('a, button, label, summary, input:not([type=range])');
    if (behindIt) behindIt.click(); else swapKind();
  });
  for (const type of ['pointercancel', 'lostpointercapture']) hit.addEventListener(type, e => { if (press?.id === e.pointerId) letGo(); });
  /** one step of being carried, falling, or getting up */
  function tumble(now, dt) {
    const m = main.getBoundingClientRect(), T = toss, h = me.h += (size - me.h) * Math.min(1, dt * 5), near = (v, to, rate) => v + (to - v) * Math.min(1, dt * rate); T.t += dt;
    let crouch = 0, proud = 0, cx = me.x, cy = me.y - WAIST * h;
    if (T.mode === 'held') {
      // it swings from the place it is held at
      const k = 1 - Math.exp(-dt * 26), x = T.x + (press.x - m.left - T.x) * k, y = T.y + (press.y - m.top - T.y) * k, vx = (x - T.x) / dt, vy = (y - T.y) / dt, most = WEIGHT * 3;
      T.ax = near(T.ax, clamp((vx - T.vx) / dt, -most, most), 14); T.ay = near(T.ay, clamp((vy - T.vy) / dt, -most, most), 14);
      T.vx = near(T.vx, vx, 20); T.vy = near(T.vy, vy, 20); T.x = x; T.y = y;
      const r = turnBy(-T.hold.x * h, -T.hold.y * h, T.angle), fy = WEIGHT - T.ay;
      T.spin += (r.x * fy + r.y * T.ax) / (r.x * r.x + r.y * r.y + 0.09 * h * h) * dt; T.spin = clamp(T.spin * Math.exp(-dt * 2.2), -13, 13); T.angle += T.spin * dt;
      const q = turnBy(-T.hold.x * h, -T.hold.y * h, T.angle); cx = x + q.x; cy = y + q.y;
    } else {
      // in the first section it lands on the table: in front of the circuit, or straight below the hand where that is nearer to the reader. Anywhere else, at the bottom of the window
      const last = Math.min(m.height, innerHeight - m.top) - 12, edge = 0.3 * h, ground = T.feet < way[0].y ? Math.min(way[0].y, last, Math.max(T.feet, turner?.table ? turner.table(cx) + h * 0.05 : way[0].y)) : last;
      if (T.mode === 'fall') {
        T.vy = Math.min(1500, T.vy + WEIGHT * dt); cx += T.vx * dt; cy += T.vy * dt; T.angle += T.spin * dt;
        if (cy + below(T.angle) * h >= ground) {
          cy = ground - below(T.angle) * h; T.vy = Math.min(T.vy, 0);
        }
        // time to save itself? If it is too low for a flip, it kicks itself up a little first
        const FLIP = 0.5; let left = landing(ground - WAIST * h - cy, T.vy);
        if (left <= FLIP) {
          if (left < FLIP * 0.9) { T.vy = Math.max(0, ground - WAIST * h - cy) / FLIP - WEIGHT * FLIP / 2; left = FLIP; }
          const way = Math.sign(T.spin) || 1, whole = Math.PI * 2; T.angle = upright(T.angle);
          Object.assign(T, { mode: 'save', t: 0, secs: left, from: T.angle, to: way * whole * Math.ceil(way * T.angle / whole + 0.55), roll: 0 });
        }
      } else if (T.mode === 'save') {
        const { smoothstep } = THREE.MathUtils; T.vy = Math.min(1500, T.vy + WEIGHT * dt); cx += T.vx * dt; cy += T.vy * dt; T.vx *= Math.exp(-dt * 2);
        T.roll = Math.max(T.roll, 1 - landing(ground - WAIST * h - cy, T.vy) / T.secs); T.angle = lerp(T.from, T.to, smoothstep(T.roll, 0, 0.94)); tuck = smoothstep(T.roll, 0.05, 0.3) * (1 - smoothstep(T.roll, 0.68, 0.95));
        if (cy + WAIST * h >= ground) { cy = ground - WAIST * h; T.angle = tuck = 0; Object.assign(T, { mode: 'down', t: 0 }); }
      } else {
        const { smoothstep } = THREE.MathUtils; T.vx *= Math.exp(-dt * 7); cx += T.vx * dt;
        crouch = 1 - smoothstep(T.t, 0.08, 0.42); proud = smoothstep(T.t, 0.25, 0.45) * (1 - smoothstep(T.t, 1.15, 1.4)); cy = ground - WAIST * h;
      }
      if (cx < edge || cx > wide - edge) { cx = clamp(cx, edge, wide - edge); T.vx *= -0.45; T.spin *= -0.6; }
    }
    me.x = cx; me.y = cy + WAIST * h;
    const down = T.mode === 'down', safe = down || T.mode === 'save';
    flail = near(flail, safe ? 0 : 1, 14); if (T.mode !== 'save') tuck = near(tuck, 0, 14); plunge = near(plunge, T.mode === 'fall' ? 1 : 0, 9); seated = near(seated, 0, 9);
    for (const v of ['stride', 'run', 'wave', 'tap', 'reach']) settle[v](near); fun = near(fun, proud, 16);
    az = near(upright(az), down ? 0 : 0.35 * Math.sin(now / 420), 6); vx = vy = 0; idle = 0; moved = 0; canvas.style.opacity = 1;
    shade.visible = down; shade.scale.set(1, 0.8, 1); shade.position.y = 0; shade.material.opacity = 0.2;
    roll.quaternion.setFromAxisAngle(EYE, -T.angle);
    figure.stand({ az, crouch, phase, stride, run, wave, tap, fun, sit: seated, reach, hands: HANDS, flail, plunge, tuck, real: now / 1000 });
    draw(SLUMP * me.h * seated);
    if (down && T.t > 1.4) { toss = null; flail = plunge = 0; idle = 0.6; if (press) press.t = Infinity; }
  }
  /** up: how far above its place it is drawn, in pixels */
  function draw(up) {
    const W = Math.round(me.h * 1.9), H = Math.round(me.h * 1.75);
    if (Math.abs(W - drawn) > 1) { drawn = W; renderer.setSize(W, H); const u = TALL * Math.cos(EL) / me.h; Object.assign(cam, { left: -W / 2 * u, right: W / 2 * u, top: H * 0.76 * u, bottom: -H * 0.24 * u }); cam.updateProjectionMatrix(); }
    canvas.style.transform = `translate(${me.x - W / 2}px,${me.y - up - H * 0.76}px)`;
    const w = me.h * 0.62, tall = me.h * 1.02, mid = me.y - up - me.h * (WAIST + 0.02) + (toss ? 0 : SLUMP * me.h * seated);
    hit.style.width = `${w}px`; hit.style.height = `${tall}px`; hit.style.transform = `translate(${me.x - w / 2}px,${mid - tall / 2}px) rotate(${toss?.angle ?? 0}rad)`;
    renderer.render(scene, cam);
  }
  let me = null, gone = false, az = 0, phase = 0, stride = 0, run = 0, idle = 2, wave = 0, vx = 0, vy = 0, turned = 0, tuck = 0, last = 0, flip = 0, rest = 0, back = false, scrolled = scrollY, raf = 0, moved = 0;
  const settle = { stride: n => { stride = n(stride, 0, 12); }, run: n => { run = n(run, 0, 12); }, wave: n => { wave = n(wave, 0, 12); }, tap: n => { tap = n(tap, 0, 12); }, reach: n => { reach = n(reach, 0, 16); } };
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const since = (now - last) / 1000 || 0.016, dt = Math.min(0.05, since); passed = Math.min(0.12, since); sat += Math.min(1, since);      // it falls in real time, also while the page is still busy loading
    last = now;
    if (!way.length) return;
    if (Math.abs(scrollY - scrolled) > 0.5) { back = scrollY < scrolled; scrolled = scrollY; }
    let to = wanted(); me ??= { ...(act === 'sit' && sitting(now) || to) };
    hit.style.pointerEvents = gone || canvas.style.opacity === '0' ? 'none' : '';
    if (press && toss?.mode !== 'held' && now - press.t > 220) grab();                      // held still: it is lifted all the same
    if (toss) { tumble(now, Math.max(dt, 0.004)); return; }
    // busy further down the page: whatever it did at the top is over, or it would go on with that from here
    if (errand || gone) { if (act === 'shove') turner.whirl(); act = 'way'; hop = null; }
    if (errand && !gone) {
      const spot = errand.at(size), p = errand.push ? behind(spot, errand.push()) : spot, y = p.y + main.getBoundingClientRect().top;
      if (y < 90 || y > innerHeight + 60) drop(); else { errand.age += dt; to = { h: size, ...p, end: false }; }
    }
    const own = !errand && !gone ? top(now, dt) : null; if (own) to = { end: false, ...own };
    if (gone) {
      if (to.end || busy() && stage.getBoundingClientRect().top < innerHeight || scrollY > way.at(-1).s - innerHeight * 0.2) return;
      gone = false; const was = onLeave(); az = Math.atan2(Math.sin(was.az), Math.cos(was.az)); plan(); me = { x: was.x ?? way.at(-1).x, y: was.y ?? way.at(-1).y, h: was.h ?? way.at(-1).h ?? size }; to = wanted(); canvas.style.opacity = 1;       // the reader goes up again, so it goes along
    }
    // it is never left far behind
    const far = innerHeight * 0.7; if (Math.abs(to.y - me.y) > far) me.y = to.y - Math.sign(to.y - me.y) * far;
    const k = 1 - Math.exp(-dt * (errand?.push && errand.t ? 18 : own?.push ? 9 : 6)), dx = own?.still ? 0 : (to.x - me.x) * k, dy = own?.still ? 0 : (to.y - me.y) * k, d = Math.hypot(dx, dy), speed = d / dt / me.h;                 // in its own heights a second
    me.x += dx; me.y += dy; if (!own?.still) me.h += (to.h - me.h) * k;
    const ramp = (v, on, rate) => v + ((on ? 1 : 0) - v) * Math.min(1, dt * rate), there = !!(own?.push || errand?.push) && (own?.still || Math.hypot(to.x - me.x, to.y - me.y) < size * 0.3), sit = act === 'sit' && !hop, cheers = act === 'done' && actT > 0.3 && actT < 4;
    // which way it goes, evened out, so that uneven scrolling does not make it turn to and fro
    const even = 1 - Math.exp(-dt * 10); vx += (dx / dt / me.h - vx) * even; vy += (dy / dt / me.h - vy) * even; const pace = Math.hypot(vx, vy), rising = back && act === 'way' && !errand && !hop;      // the reader scrolls up: it goes back the way it came
    reach = ramp(reach, there, 16); seated = ramp(seated, sit, 14); shade.visible = !hop && fall === null && (!turned || flip > 0); shade.scale.set(sit ? 0.62 : 1, sit ? 0.6 : 0.8, 1);
    let face = sit ? 0.45 : 0, pressing = false, glad = false;
    if (errand) {
      if (Math.hypot(to.x - me.x, to.y - me.y) < 8) errand.t += dt;
      pressing = errand.tap && errand.t < 0.75; if (pressing) face = 0.12;
      if (errand.t > (errand.tap ? 0.5 : errand.push ? 0.3 : 0.05) || errand.age > 3) errand.ok(true);
      glad = errand.cheer && errand.t > 0.2 || errand.tap && errand.t > 0.95;
    }
    tap = ramp(tap, pressing && errand.t > 0.12, 12); fun = ramp(fun, glad || cheers || hop || flip || fall !== null || act === 'land' && !there, hop || flip || fall !== null ? 14 : 8);
    if (there) { idle = 0; az += Math.atan2(Math.sin(to.az - az), Math.cos(to.az - az)) * Math.min(1, dt * 12); }
    else if (hop) { idle = 0; const a = hop.way * 1.15; az += Math.atan2(Math.sin(a - az), Math.cos(a - az)) * Math.min(1, dt * 9); }
    else {
      // it looks where it goes, more so the faster it is, but its face always stays towards the reader: up the page it goes backwards all the way, also where it crosses the page
      const quick = pressing && errand.t > 0 ? 0 : THREE.MathUtils.smoothstep(pace, 0.1, 0.9), a = act === 'around' ? pace > 0.1 ? Math.atan2(vx, vy) : az : lerp(face, clamp(Math.atan2(rising ? -vx : vx, Math.abs(vy)), -1.15, 1.15), quick);      // around the circuit it does look where it goes
      idle = pace > 0.12 ? 0 : idle + dt; az += clamp(Math.atan2(Math.sin(a - az), Math.cos(a - az)) * Math.min(1, dt * (face ? 14 : 8)), -5 * dt, 5 * dt);      // never quicker than a robot can step round
    }
    az = Math.atan2(Math.sin(az), Math.cos(az));
    phase += d / me.h / (0.34 + speed / 4.2) * Math.PI * 2;                                             // longer steps when it is quicker
    const ease = Math.min(1, dt * 10); stride += (clamp(speed / 0.7, 0, 1) - stride) * ease; run += (clamp(speed / 4, 0, 1) - run) * ease;
    const hello = !errand && !cheers && idle > 1.2 && (idle - 1.2) % 7 < 2.2; wave += ((hello ? 1 : 0) - wave) * Math.min(1, dt * 7);
    if (to.end && !flip && Math.hypot(to.x - me.x, to.y - me.y) < 3 && Math.abs(az) < 0.3) { gone = true; canvas.style.opacity = 0; onArrive(az); return; }
    // on a phone there is no empty edge to walk on, so it steps aside once the page stands still
    moved = d > 0.4 ? 0 : moved + dt; canvas.style.opacity = wide <= 760 && !errand && !own && moved > 1.1 && scrollY > 40 ? 0 : 1;
    // the flip; if the reader scrolls on in the middle of it, it quickly turns the rest of the way and is upright again
    if (hop) { const u = hop.t, { smoothstep } = THREE.MathUtils; turned = smoothstep(u, 0.1, 0.9) * Math.PI * 2; tuck = smoothstep(u, 0.12, 0.34) * (1 - smoothstep(u, 0.66, 0.92)); }
    // up the page: one backflip after the other, with a few steps backwards in between. One that has begun is always finished
    else if (flip || rising && !turned && !rest && pace > 0.3) {
      flip = Math.min(1, flip + dt / 0.65); const { smoothstep } = THREE.MathUtils;
      turned = -smoothstep(flip, 0.08, 0.92) * Math.PI * 2; tuck = smoothstep(flip, 0.1, 0.34) * (1 - smoothstep(flip, 0.66, 0.92));
      if (flip === 1) { flip = turned = tuck = 0; rest = REST; }
    }
    else { rest = Math.max(0, rest - dt); turned = turned && turned + dt * 16 < Math.PI * 2 ? turned + dt * 16 : 0; tuck = turned ? Math.min(tuck, (Math.PI * 2 - turned) / 2) : 0; }
    if (me.y - me.h * 1.3 + main.getBoundingClientRect().top > innerHeight || me.y + main.getBoundingClientRect().top < -me.h) return;
    const lift = Math.sin(flip * Math.PI) * 0.55, crouch = act === 'land' ? Math.sin(Math.min(1, actT / 0.4) * Math.PI) : rest ? 0.6 * Math.sin(clamp((REST - rest) / 0.2, 0, 1) * Math.PI) : 0, ahead = Math.atan2(vx, vy) - az, go = pace > 0.05 ? new THREE.Vector3(Math.sin(ahead), 0, Math.cos(ahead)) : undefined;
    shade.position.y = -lift * TALL; shade.material.opacity = 0.2 * (1 - lift / 0.6);                    // its shadow stays on the ground
    roll.quaternion.setFromAxisAngle(side.set(Math.cos(az), 0, -Math.sin(az)), turned);
    figure.stand({ az, tuck, crouch, go, phase, stride: stride * (1 - tuck), run: run * (1 - reach), wave, tap, fun, sit: seated, reach, hands: HANDS, held: reach > 0.01 ? held : undefined, real: now / 1000 });
    draw(lift * me.h);
  }
  plan(); new ResizeObserver(plan).observe(main); addEventListener('resize', plan);
  raf = requestAnimationFrame(frame);
  return { plan, visit, free: drop,
    /** it has nothing to do at the top of the page */
    ready: () => !gone && !toss && !press && !errand && !hop && !flip && (act === 'way' || act === 'done' && actT > 4) };
}
export { TALL };
