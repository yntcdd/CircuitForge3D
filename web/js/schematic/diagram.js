// Draws a finished circuit the way a textbook does: the main board or chip in the middle with only the pins that are
// used, the parts in rows beside it, a ground symbol or a supply name where a wire goes to the power, and a name on
// both ends where a wire would otherwise have to cross the page. Everything that is joined in the circuit is joined
// here, by a line or by the same name. Used for the pictures of the gallery and the library.
import { pinPos, holeNear, holeInfo, isBreadboard } from './geom.js';
import { SYMBOLS, terminalsOf, text, LIGHT } from './symbols.js';
import { CHIPS } from '../sim.js';
import { MORE, MORE_SOURCES } from '../more-parts.js';

const f = n => +n.toFixed(2);
const TH = LIGHT;
const SOURCES = new Set(['battery', 'supply', 'aabattery', 'usbpower', 'isource', 'bbps', 'barreljack', ...MORE_SOURCES]);
const BOARDS = { arduino: 'ARDUINO UNO', m2560: 'ARDUINO MEGA', nano: 'ARDUINO NANO', leonardo: 'LEONARDO', esp32: 'ESP32', esp8266: 'ESP8266', pico: 'RASPBERRY PI PICO' };
const TITLES = { limit: 'LIMIT SWITCH', optocoupler: 'PC817', uln2003: 'ULN2003', shift595: '74HC595', counter4017: 'CD4017', bargraph: 'LED BAR GRAPH', buck: 'BUCK CONVERTER', sevenseg: '7-SEGMENT', rgbled: 'RGB LED', regulator: '7805', servo: 'SERVO', timer555: '555 TIMER', l293d: 'L293D', dff7474: '7474', adder7483: '7483 ADDER', atmega328p: 'ATMEGA328P', transformer: 'TRANSFORMER', barreljack: 'DC JACK' };
const PIN_NAMES = { buck: { inp: 'IN+', inn: 'IN−', outp: 'OUT+', outn: 'OUT−' }, bridge: { ac1: '~', ac2: '~', pos: '+', neg: '−' },
  timer555: { 1: 'GND', 2: 'TRIG', 3: 'OUT', 4: 'RESET', 5: 'CTRL', 6: 'THRES', 7: 'DISCH', 8: 'VCC' },
  l293d: { 1: '1,2EN', 2: '1A', 3: '1Y', 4: 'GND', 5: 'GND', 6: '2Y', 7: '2A', 8: 'VCC2', 9: '3,4EN', 10: '3A', 11: '3Y', 12: 'GND', 13: 'GND', 14: '4Y', 15: '4A', 16: 'VCC1' },
  lm358: { 1: 'OUT1', 2: 'IN1−', 3: 'IN1+', 4: 'V−', 5: 'IN2+', 6: 'IN2−', 7: 'OUT2', 8: 'V+' },
  dff7474: { 1: '1CLR', 2: '1D', 3: '1CLK', 4: '1PRE', 5: '1Q', 6: '1Q̄', 7: 'GND', 8: '2Q̄', 9: '2Q', 10: '2PRE', 11: '2CLK', 12: '2D', 13: '2CLR', 14: 'VCC' },
  adder7483: { 1: 'S2', 2: 'B2', 3: 'A2', 4: 'S1', 5: 'A1', 6: 'B1', 7: 'C0', 8: 'GND', 9: 'C4', 10: 'S4', 11: 'B4', 12: 'A4', 13: 'S3', 14: 'A3', 15: 'B3', 16: 'VCC' },
};
/** three-legged symbols, turned so one pin points left (side), one up and one down: [side, up, down, quarter turns, x of side, x of the others] */
const THREE = {
  pot: ['wiper', 'end2', 'end1', 3, -3, 0], npn: ['b', 'c', 'e', 0, -3, 1.2], pnp: ['b', 'c', 'e', 0, -3, 1.2], mosfet: ['g', 'd', 's', 0, -3, 1.2],
  trimpot: ['wiper', 'end2', 'end1', 3, -3, 0], slidepot: ['wiper', 'end2', 'end1', 3, -3, 0], ...Object.fromEntries(['tip120', 'tip31', 'tip32', 'tip122', 'tip127', 'bd139', 'tip41', 'tip42', 'bd140'].map(t => [t, ['b', 'c', 'e', 0, -3, 1.2]])), igbt: ['g', 'c', 'e', 0, -3, 1.2], jfet: ['g', 'd', 's', 0, -3, 1.2],
  irf4905: ['g', 's', 'd', 0, -3, 1.2], triac: ['g', 'mt2', 'mt1', 0, -3, 1.2], scr: ['g', 'a', 'k', 0, -3, 1.2],
  switch: ['common', 'left', 'right', 1, -2, 1], toggle: ['common', 'left', 'right', 1, -2, 1],
};
const DIP = { dipswitch: 4, dipswitch8: 8 };
const wide = (s, size = 1) => String(s).length * 0.58 * size;

/** which pins are joined: through the strips of the breadboards and the wires */
export function findNets(state) {
  const up = new Map();
  const find = k => { if (!up.has(k)) up.set(k, k); while (up.get(k) !== k) { up.set(k, up.get(up.get(k))); k = up.get(k); } return k; };
  const join = (a, b) => up.set(find(a), find(b));
  const boards = state.parts.filter(p => isBreadboard(p.type));
  const strip = (b, key) => `B${b}:${holeInfo(key)?.group ?? key}`;
  for (const p of state.parts) {
    const pins = Object.keys(SYMBOLS[p.type]?.pins ?? {}), spot = terminalsOf(p.type);
    for (const pin of pins) {
      for (const o of pins) if (o !== pin && spot[o] === spot[pin]) join(`P${p.id}:${pin}`, `P${p.id}:${o}`);
      const at = pinPos(p, pin); if (!at) continue;
      for (const b of boards) { const key = holeNear(b, at); if (key != null) { join(`P${p.id}:${pin}`, strip(b.id, key)); break; } }
    }
  }
  const node = e => (e?.kind === 'hole' ? strip(e.board, e.hole) : e?.kind === 'pin' ? `P${e.part}:${e.pin}` : null);
  for (const w of state.wires ?? []) { const a = node(w.a), b = node(w.b); if (a && b) join(a, b); }
  return (id, pin) => find(`P${id}:${pin}`);
}

/** the pins of a gate chip as a data sheet names them: 1A and 1B go into gate 1, 1Y comes out */
const gatePin = s => s.replace(/^([A-F])(\d) \(input\).*/, (_, g, n) => `${g.charCodeAt(0) - 64}${'AB'[n - 1]}`).replace(/^([A-F]) out .*/, (_, g) => `${g.charCodeAt(0) - 64}Y`);
const pinName = (p, pin) => {
  const chip = p.type.startsWith('ic') && CHIPS[p.props?.chip]?.pinNames?.[pin], named = PIN_NAMES[p.type]?.[pin] ?? MORE[p.type]?.names?.[pin]?.split(' ')[0] ?? (chip ? gatePin(chip).split(' ')[0] : null);
  return named ? `${pin} ${named}` : pin === 'com2' ? 'COM' : pin.toUpperCase();
};

/** the text at a row that stands for several pins: "4,5 GND", or "4 RESET, 8 VCC" */
const together = (p, ts) => { const by = new Map(); for (const t of ts) { const [a, b] = pinName(p, t.pin).split(' '); const k = b ?? a; by.set(k, [...(by.get(k) ?? []), ...(b ? [a] : [])]); } return [...by].map(([k, ns]) => (ns.length ? `${ns.join(',')} ${k}` : k)).join(', '); };

// ------------------------------------------------- pieces of drawing: they start at (0,0) and grow to the right
const piece = (up = 0.7, down = 0.7, w = 0) => ({ p: [], up, down, w });
const shifted = (q, dx, dy) => (q.k === 'line' ? { ...q, pts: q.pts.map(([x, y]) => [x + dx, y + dy]) } : { ...q, x: q.x + dx, y: q.y + dy });
function put(g, s, dx = 0, dy = 0) {
  for (const q of s.p) g.p.push(shifted(q, dx, dy));
  g.up = Math.max(g.up, s.up - dy); g.down = Math.max(g.down, s.down + dy); g.w = Math.max(g.w, s.w + dx);
  return g;
}
const line = (g, net, ...pts) => { g.p.push({ k: 'line', net, pts }); for (const [x] of pts) g.w = Math.max(g.w, x); };
const words = (g, x, y, s, size = 1, anchor = 'start', color = TH.ink) => { g.p.push({ k: 'text', x, y, s, size, anchor, color }); if (anchor === 'start') g.w = Math.max(g.w, x + wide(s, size)); };
const mirrored = g => ({
  ...g, p: g.p.map(q => {
    if (q.k === 'line') return { ...q, pts: q.pts.map(([x, y]) => [-x, y]) };
    const m = { ...q, x: -q.x };
    if (q.k === 'text') m.anchor = { start: 'end', end: 'start', middle: 'middle' }[q.anchor];
    if (q.k === 'box' || q.k === 'flag') m.x = -q.x - q.w;
    if (q.k === 'sym') { m.fx = -q.fx; m.at = q.at.map(a => ({ ...a, x: -a.x })); }
    if (q.k === 'gnd') m.dx = -q.dx;
    if (q.k === 'pin') m.x = -q.x;
    return m;
  }),
});

function build(state, named) {
  const netOf = findNets(state);
  // ---- parts, their names (R1, R2, ...) and their pins
  const units = [], count = {}, names = new Map();
  for (const p of [...state.parts].sort((a, b) => a.id - b.id)) {
    const def = SYMBOLS[p.type]; if (!def || isBreadboard(p.type)) continue;
    const n = count[def.prefix] = (count[def.prefix] ?? 0) + 1, name = def.prefix + n; names.set(p.id, name);
    const term = pin => ({ pin, net: netOf(p.id, pin) });
    if (DIP[p.type]) {
      const k = DIP[p.type];
      for (let i = 1; i <= k; i++) units.push({ p, name: `${name}.${i}`, value: '', kind: 'two', spst: !!p.props?.on?.[i - 1], pins: [term(String(i)), term(String(2 * k + 1 - i))] });
      continue;
    }
    const spots = terminalsOf(p.type), seen = new Set(), pins = [];
    for (const pin of Object.keys(def.pins)) if (!seen.has(spots[pin])) { seen.add(spots[pin]); pins.push(term(pin)); }
    const kind = SOURCES.has(p.type) && pins.length === 2 ? 'source' : THREE[p.type] ? 'three' : pins.length === 2 && Object.values(def.pins).every(q => q.y === 0) ? 'two' : 'block';
    units.push({ p, def, name, value: def.value?.(p) ?? '', kind, pins });
  }
  const size = new Map(); for (const u of units) for (const t of u.pins) size.set(t.net, (size.get(t.net) ?? 0) + 1);

  // ---- power nets have a name or a ground symbol instead of a line
  const power = new Map(), grounds = new Map(), called = new Set();
  const call = (net, s, by) => { if (power.has(net)) return; if (called.has(s)) s += ` ${by}`; called.add(s); power.set(net, s); };
  const each = (test, fn) => { for (const u of units) for (const t of u.pins) if (test(u, t)) fn(u, t); };
  each((u, t) => u.kind === 'source' && t.pin === 'pos', (u, t) => call(t.net, { battery: '+9 V', aabattery: '+3 V', usbpower: '+5 V' }[u.p.type] ?? (MORE[u.p.type]?.source ? `+${MORE[u.p.type].source.volts} V` : u.p.type === 'supply' ? `+${u.p.props?.volts ?? 5} V` : 'I+'), u.name));
  each((u, t) => BOARDS[u.p.type] && size.get(t.net) > 1 && ['5v', '3v3'].includes(t.pin), (u, t) => call(t.net, t.pin === '5v' ? '+5 V' : '+3.3 V', u.name));
  each((u, t) => ['regulator', 'lm317'].includes(u.p.type) && t.pin === 'out' && size.get(t.net) > 2, (u, t) => call(t.net, `+${u.p.type === 'lm317' ? u.p.props?.volts ?? 5 : 5} V`, u.name));
  each((u, t) => (u.kind === 'source' && t.pin === 'neg') || t.pin === 'gnd' || t.pin === 'sleeve', (u, t) => { if (!power.has(t.net) && size.get(t.net) > 1) grounds.set(t.net, ''); });
  [...grounds.keys()].sort((a, b) => size.get(b) - size.get(a)).forEach((net, i) => { if (i) grounds.set(net, `GND ${i + 1}`); });
  const isPower = net => power.has(net) || grounds.has(net), live = t => size.get(t.net) > 1;

  // ---- names for the other nets: the pin of the board it goes to, or else a pin of a chip
  const labels = new Map(), taken = new Set();
  const labelOf = net => {
    if (labels.has(net)) return labels.get(net);
    let s = null, all = units.flatMap(u => u.pins.filter(t => t.net === net).map(t => ({ u, t })));
    const b = all.find(x => BOARDS[x.u.p.type]), c = all.find(x => x.u.kind === 'block');
    s = b ? b.t.pin.toUpperCase() : c ? `${c.u.name} ${pinName(c.u.p, c.t.pin).split(' ').pop()}` : `${all[0].u.name}-${all[1]?.u.name ?? ''}`;
    if (taken.has(s)) s += ` ${(b ?? c ?? all[0]).u.name}`;
    while (taken.has(s)) s += "'";
    taken.add(s); labels.set(net, s); return s;
  };

  const placed = new Set(), drawn = new Map();                // drawn: net -> in how many separate places it shows up
  const again = net => drawn.set(net, (drawn.get(net) ?? 0) + 1);
  const free = net => units.filter(u => !placed.has(u) && u.kind !== 'source' && u.pins.some(t => t.net === net));

  function flag(g, net, x, y) { const s = labelOf(net), w = wide(s, 0.95) + 0.9; g.p.push({ k: 'flag', net, x, y, w }); g.p.push({ k: 'text', x: x + w / 2, y: y + 0.05, s, size: 0.95, anchor: 'middle', color: TH.accent }); g.w = Math.max(g.w, x + w); }
  function leaf(net) {
    const g = piece(0.95, 0.95);
    if (power.has(net)) { line(g, net, [0, 0], [1, 0]); g.p.push({ k: 'power', net, x: 1, y: 0 }); words(g, 1.5, 0.05, power.get(net), 1); }
    else if (grounds.has(net)) { line(g, net, [0, 0], [0.8, 0]); g.p.push({ k: 'gnd', net, x: 0.8, y: 0, dx: 1, dy: 0 }); g.w = 1.8; if (grounds.get(net)) words(g, 2.1, 0.05, grounds.get(net), 0.8); }
    else { again(net); line(g, net, [0, 0], [1, 0]); flag(g, net, 1, 0); }
    return g;
  }
  /** the same for a pin that points up (dir -1) or down (dir 1) */
  function stub(g, net, x, y, dir) {
    if (power.has(net)) { line(g, net, [x, y], [x, y + dir * 0.6]); g.p.push({ k: 'power', net, x, y: y + dir * 0.6 }); words(g, x, y + dir * 1.6, power.get(net), 1, 'middle'); }
    else { line(g, net, [x, y], [x, y + dir * 0.4]); g.p.push({ k: 'gnd', net, x, y: y + dir * 0.4, dx: 0, dy: dir }); if (grounds.get(net)) words(g, x + 1.1, y + dir * 0.9, grounds.get(net), 0.8); }
    const far = y + dir * 2.3; g.up = Math.max(g.up, -far); g.down = Math.max(g.down, far);
  }

  /** everything that hangs on a net, from the point where its wire arrives */
  function tree(net, start = false) {
    if (isPower(net)) return leaf(net);
    const kids = free(net);
    if (!kids.length) return size.get(net) > 1 ? leaf(net) : piece(0.5, 0.5);
    kids.forEach(u => placed.add(u)); again(net);
    const g = piece(), tell = named.has(net), lead = tell ? wide(labelOf(net), 0.95) + 1.6 : kids.length > 1 ? 1.2 : 0.6;
    if (tell && start) { const m = piece(); flag(m, net, 0, 0); put(g, mirrored(m)); g.left = wide(labelOf(net), 0.95) + 0.9; }
    else if (tell) { words(g, 0.4, -0.75, labelOf(net), 0.95, 'start', TH.accent); g.up = 1.4; }
    let y = 0, below = 0;
    kids.forEach((u, i) => {
      const s = place(u, net);
      if (i) y += below + s.up + 0.4;
      below = s.down;
      line(g, net, [i ? lead - 0.4 : 0, y], [lead, y]); put(g, s, lead, y);
    });
    if (kids.length > 1) line(g, net, [lead - 0.4, 0], [lead - 0.4, y]);
    return g;
  }

  const symbol = (g, u, x, y, r, fx, fy, at) => g.p.push({ k: 'sym', u, x, y, r, fx, fy, at });
  /** a part with two legs lying in a row; it is 6 wide */
  function lying(u, first) {
    const box = u.spst != null ? [-3, -1.2, 3, 0.6] : u.def.box, xOf = pin => (u.spst != null ? (pin === u.pins[0].pin ? -3 : 3) : u.def.pins[pin].x), flip = xOf(first.pin) > 0 ? -1 : 1;
    const g = piece(-box[1] + 0.3, box[3] + 1.6, 6), s = `${u.name}${u.value ? ` ${u.value}` : ''}`;
    symbol(g, u, 3, 0, 0, flip, 1, u.pins.map(t => ({ ...t, x: xOf(t.pin) * flip, y: 0 })));
    words(g, 3, box[3] + 0.8, s, 0.95, 'middle', TH.dim); const extra = Math.max(0, wide(s, 0.95) - 6.4) / 2;
    g.extra = extra; return g;
  }
  function place(u, net) {
    placed.add(u);
    const via = u.pins.find(t => t.net === net);
    if (u.kind === 'two') {
      const o = u.pins.find(t => t !== via), body = lying(u, via), g = piece(), e = body.extra;
      if (e) { line(g, net, [0, 0], [e, 0]); line(g, o.net, [e + 6, 0], [2 * e + 6, 0]); }
      put(g, body, e, 0); return put(g, tree(o.net), 2 * e + 6, 0);
    }
    if (u.kind === 'three') return three(u, via);
    return block(u, [{ ts: u.pins.filter(t => t.net === net), y: 0 }]);
  }
  function three(u, via) {
    let [side, up, down, r, sx, cx] = THREE[u.p.type]; const g = piece(), pin = n => u.pins.find(t => t.pin === n), s = `${u.name} ${u.value}`.trim();
    const at = (ox, oy, fx, fy) => symbol(g, u, ox, oy, r, fx, fy, [{ ...pin(side), x: sx * fx, y: 0 }, { ...pin(up), x: cx * fx, y: -3 * fy }, { ...pin(down), x: cx * fx, y: 3 * fy }]);
    if (via.pin === side) {
      const flip = grounds.has(pin(up).net) || (power.has(pin(down).net) && !power.has(pin(up).net)), ox = -sx, x = ox + cx;
      at(ox, 0, 1, flip ? -1 : 1); g.up = g.down = 3.2; g.w = ox + 3; words(g, ox + 3.2, 0.05, s, 0.95, 'start', TH.dim);
      for (const [t, dir] of [[pin(flip ? down : up), -1], [pin(flip ? up : down), 1]]) {
        if (!live(t)) continue;
        if (isPower(t.net)) { stub(g, t.net, x, 3 * dir, dir); continue; }
        const sub = tree(t.net), y = dir * Math.max(3.6, (dir < 0 ? sub.down : sub.up) + 1.4);
        line(g, t.net, [x, 3 * dir], [x, y]); put(g, sub, x, y);
      }
      return g;
    }
    // it is reached from above: the side pin points right, the third one down
    const fy = via.pin === up ? 1 : -1, last = pin(via.pin === up ? down : up), a = wide(s, 0.95) + 2.4, ox = a + cx, sideX = ox - sx;
    line(g, via.net, [0, 0], [a, 0]); at(ox, 3, -1, fy); g.down = 6.2; g.w = sideX; words(g, a - 1.7, 3.05, s, 0.95, 'end', TH.dim);
    let below = 3;
    if (live(pin(side))) { const sub = tree(pin(side).net); put(g, sub, sideX, 3); below = Math.max(below, sub.down); }
    if (live(last)) {
      if (isPower(last.net) && below <= 3) stub(g, last.net, a, 6, 1);
      else { const sub = tree(last.net), y = 3 + Math.max(3.6, below + sub.up + 0.3); line(g, last.net, [a, 6], [a, y]); put(g, sub, a, y); }
    }
    return g;
  }

  /** a part drawn as a box. left: the pins where wires arrive, already at their height */
  function block(u, left) {
    placed.add(u);
    const rest = u.pins.filter(t => !left?.some(l => l.ts.includes(t)) && live(t)), items = sides(u, rest), g = piece();
    const title = BOARDS[u.p.type] ?? TITLES[u.p.type] ?? (u.p.type.startsWith('ic') ? u.p.props?.chip : null) ?? (u.value || u.name), LEAD = 1.2;
    const stack = list => { let y = 0; const rows = []; for (const it of list) { y += Math.max(it.g.up, 0.7); rows.push({ it, y }); y += Math.max(it.g.down, 0.7) + 0.35; } return { rows, h: y }; };
    let L = null, R;
    if (left) R = stack(items);
    else {
      // the main board: what hangs on it is shared between its two sides
      const a = [], b = []; let ha = 0, hb = 0;
      for (const it of items) { const h = Math.max(it.g.up, 0.7) + Math.max(it.g.down, 0.7) + 0.35; if (hb <= ha) { b.push(it); hb += h; } else { a.push(it); ha += h; } }
      R = stack(b); L = stack(a);
    }
    const leftRows = left ? left.map(l => ({ label: together(u.p, l.ts), y: l.y, pins: l.ts })) : [];
    const shift = left ? (left.at(-1).y / 2 - R.h / 2) : 0, rightRows = [];
    const lay = (S, rows, dy) => { for (const { it, y } of S.rows) it.pins.forEach((ts, i) => rows.push({ label: together(u.p, ts), y: y + it.ys[i] + dy, pins: ts })); };
    const mid = left ? 0 : Math.max(R.h, L.h) / 2, dR = left ? shift : mid - R.h / 2, dL = left ? 0 : mid - L.h / 2;
    lay(R, rightRows, dR); if (L) lay(L, leftRows, dL);
    const ys = [...leftRows, ...rightRows].map(r => r.y), S = 0.85, lw = Math.max(0, ...leftRows.map(r => wide(r.label, S))), rw = Math.max(0, ...rightRows.map(r => wide(r.label, S)));
    const w = Math.max(5, wide(title, 1.05) + 1.2, lw + rw + (lw && rw ? 2.2 : 1.4)), top = Math.min(0, ...ys) - 2.5, bottom = Math.max(0, ...ys) + 1.1, x0 = left ? LEAD : 0;
    g.p.push({ k: 'box', x: x0, y: top, w, h: bottom - top, u }); g.up = -top + 1.5; g.down = bottom + 0.3; g.w = x0 + w;
    words(g, x0 + w / 2, top + 1.1, title, 1.05, 'middle'); words(g, x0 + w / 2, top - 0.75, u.name, 0.95, 'middle', TH.dim);
    for (const r of leftRows) { words(g, x0 + 0.45, r.y + 0.05, r.label, S); line(g, r.pins[0].net, [x0, r.y], [x0 - LEAD, r.y]); for (const t of r.pins) g.p.push({ k: 'pin', x: x0, y: r.y, u, t }); }
    for (const r of rightRows) { words(g, x0 + w - 0.45, r.y + 0.05, r.label, S, 'end'); line(g, r.pins[0].net, [x0 + w, r.y], [x0 + w + LEAD, r.y]); for (const t of r.pins) g.p.push({ k: 'pin', x: x0 + w, y: r.y, u, t }); }
    for (const { it, y } of R.rows) put(g, it.g, x0 + w + LEAD, y + dR);
    if (L) { let lx = 0; for (const { it, y } of L.rows) { const m = mirrored(it.g); lx = Math.max(lx, it.g.w); put(g, { ...m, w: 0 }, x0 - LEAD, y + dL); } g.left = lx + LEAD; }
    return g;
  }

  /** what hangs on the pins of a box, as pieces with one or more pins each */
  function sides(u, pins) {
    const items = [], groups = new Map(), signal = [];
    for (const t of pins) if (isPower(t.net)) groups.set(t.net, [...(groups.get(t.net) ?? []), t]); else signal.push(t);
    // pins of this box that are joined to each other share one row
    const mates = t => signal.filter(q => q.net === t.net);
    let open = signal.filter(t => mates(t)[0] === t);
    const drop = list => { open = open.filter(t => !list.includes(t)); };
    // another box that shares several wires with this one stands right beside it, its pins in the same order
    for (;;) {
      let best = null;
      for (const b of units) {
        if (placed.has(b) || b.kind !== 'block') continue;
        const links = [], used = new Set();
        for (const t of open) {
          let bt = b.pins.find(q => q.net === t.net && !used.has(q)), mid = null;
          if (!bt && size.get(t.net) === 2) {
            mid = free(t.net).find(m => m.kind === 'two' && !links.some(l => l.mid === m)); const far = mid?.pins.find(q => q.net !== t.net);
            bt = far && !isPower(far.net) ? b.pins.find(q => q.net === far.net && !used.has(q)) : null;
          }
          if (bt) { used.add(bt); links.push({ t, bt, mid: bt.net === t.net ? null : mid }); }
        }
        if (links.length > (best?.links.length ?? 0)) best = { b, links };
      }
      if (!best) break;
      const { b, links } = best, g = piece(), series = links.some(l => l.mid), tells = Math.max(0, ...links.map(l => (named.has(l.bt.net) ? wide(labelOf(l.bt.net), 0.95) + 0.8 : 0))), len = Math.max(series ? 6 : 2.5, tells) + (series && tells ? tells : 0);
      placed.add(b); links.forEach(l => l.mid && placed.add(l.mid));
      let y = 0; const ys = links.map((l, i) => { if (i) y += l.mid || links[i - 1].mid ? 3.4 : tells ? 2.1 : 1.6; return y; });
      links.forEach((l, i) => {
        const Y = ys[i]; again(l.t.net); if (l.mid) again(l.bt.net);
        if (l.mid) { put(g, lying(l.mid, l.mid.pins.find(q => q.net === l.t.net)), 0, Y); line(g, l.bt.net, [6, Y], [len, Y]); } else line(g, l.t.net, [0, Y], [len, Y]);
        if (named.has(l.bt.net)) words(g, l.mid ? 6.3 : 0.3, Y - 0.75, labelOf(l.bt.net), 0.95, 'start', TH.accent);
      });
      put(g, block(b, links.map((l, i) => ({ ts: b.pins.filter(q => q.net === l.bt.net), y: ys[i] }))), len, 0);
      items.push({ g, pins: links.map(l => mates(l.t)), ys, order: pins.indexOf(links[0].t) }); drop(links.map(l => l.t));
    }
    // a motor or a speaker between two pins stands upright between them
    for (const t of open.slice()) {
      if (!open.includes(t) || mates(t).length > 1 || size.get(t.net) !== 2) continue;
      const m = free(t.net).find(x => x.kind === 'two' && x.spst == null), far = m?.pins.find(q => q.net !== t.net), o = far && size.get(far.net) === 2 ? open.find(q => q.net === far.net) : null;
      if (!o) continue;
      placed.add(m); again(t.net); again(o.net);
      const g = piece(0.7, 6.7, 6), near = m.pins.find(q => q.net === t.net), flip = m.def.pins[near.pin].x > 0 ? -1 : 1;
      line(g, t.net, [0, 0], [2.5, 0]); line(g, o.net, [0, 6], [2.5, 6]);
      symbol(g, m, 2.5, 3, 1, 1, flip, m.pins.map(q => ({ ...q, x: 0, y: m.def.pins[q.pin].x * flip })));
      words(g, 4.6, 3.05, `${m.name}${m.value ? ` ${m.value}` : ''}`, 0.95, 'start', TH.dim);
      items.push({ g, pins: [[t], [o]], ys: [0, 6], order: pins.indexOf(t) }); drop([t, o]);
    }
    for (const t of open) items.push({ g: mates(t).length === size.get(t.net) ? piece(0.5, 0.5) : tree(t.net), pins: [mates(t)], ys: [0], order: pins.indexOf(t) });
    items.sort((a, b) => a.order - b.order);
    const rail = net => ({ g: leaf(net), pins: [groups.get(net)], ys: [0] }), nets = [...groups.keys()];
    return [...nets.filter(n => power.has(n)).map(rail), ...items, ...nets.filter(n => grounds.has(n)).map(rail)];
  }

  // ---- the drawing starts at the main board; what is left over starts from the power
  const out = [], links = u => u.pins.filter(live).length;
  const rank = u => (BOARDS[u.p.type] ? 1000 : u.kind === 'block' ? 500 : 0) + links(u);
  for (;;) {
    const u = units.filter(x => !placed.has(x) && x.kind === 'block' && links(x)).sort((a, b) => rank(b) - rank(a))[0]; if (!u) break;
    out.push(block(u, null));
  }
  for (const kind of ['plus', 'name', 'any']) for (const u of units) {
    if (placed.has(u) || u.kind === 'source' || !links(u)) continue;
    const t = u.pins.find(q => power.has(q.net)) ?? (kind === 'plus' ? null : u.pins.find(q => live(q) && !isPower(q.net) && (kind === 'any' || drawn.has(q.net)))) ?? (kind === 'any' ? u.pins.find(live) : null);
    if (!t) continue;
    if (isPower(t.net)) { const g = piece(), s = leaf(t.net); put(g, { ...mirrored(s), w: 0 }); g.left = s.w; put(g, place(u, t.net)); out.push(g); } else out.push(tree(t.net, true));
  }
  for (const u of units) if (!placed.has(u) && u.kind !== 'source' && (u.spst == null)) {      // not connected to anything
    placed.add(u); if (u.kind === 'block') { out.push(block(u, null)); continue; }
    const g = piece(3, 3, 6); if (u.kind === 'two') out.push(lying(u, u.pins[0])); else { const [, , , r, sx, cx] = THREE[u.p.type]; symbol(g, u, 3, 0, r, 1, 1, u.pins.map(t => ({ ...t, x: t.pin === THREE[u.p.type][0] ? sx : cx, y: 0 }))); words(g, 6.4, 0, u.name, 0.95, 'start', TH.dim); out.push(g); }
  }
  for (const u of units) if (u.kind === 'source') {
    const turn = u.def.pins[u.pins[0].pin].y === 0 && u.def.pins[u.pins[0].pin].x !== 0 && !u.def.pins.center ? 1 : 0, g = piece(3, 3, 2);
    if (u.def.pins.center) { out.push(block(u, null)); continue; }
    symbol(g, u, 0, 0, turn, 1, 1, u.pins.map(t => ({ ...t, x: 0, y: t.pin === 'pos' ? -3 : 3 }))); g.left = 2;
    words(g, 2.5, 0.05, `${u.name} ${u.value}`, 0.95, 'start', TH.dim);
    for (const t of u.pins) if (live(t)) stub(g, t.net, 0, t.pin === 'pos' ? -3 : 3, t.pin === 'pos' ? -1 : 1);
    out.push(g);
  }
  return { out, drawn, units, power, grounds, labelOf };
}

/** the pieces side by side, so that the whole fills a picture of this shape as well as it can */
function arrange(list, aspect) {
  const GAP = 2.2, items = list.map(g => ({ g, w: g.w + (g.left ?? 0) + GAP, h: g.up + g.down + GAP })).sort((a, b) => b.h - a.h || b.w - a.w);
  const widest = Math.max(...items.map(i => i.w)), total = items.reduce((s, i) => s + i.w, 0);
  let best = null;
  for (let k = 0; k <= 40; k++) {
    const W = widest + (total - widest) * k / 40 + 0.01, at = []; let x = 0, y = 0, shelf = 0, cols = [];
    for (const it of items) {
      const c = cols.find(q => q.w >= it.w && q.used + it.h <= shelf + 0.01);
      if (c) { at.push({ it, x: c.x, y: y + c.used }); c.used += it.h; continue; }
      if (x + it.w > W) { y += shelf; x = 0; shelf = 0; cols = []; }
      shelf = Math.max(shelf, it.h); at.push({ it, x, y }); cols.push({ x, w: it.w, used: it.h }); x += it.w;
    }
    const w = Math.max(...at.map(a => a.x + a.it.w)) - GAP, h = Math.max(...at.map(a => a.y + a.it.h)) - GAP, fit = Math.min(aspect / w, 1 / h);
    if (!best || fit > best.fit + 1e-9) best = { at, w, h, fit };
  }
  return best;
}

/** every piece in its place, as plain shapes; the test reads these too */
export function planDiagram(state, aspect = 1.6) {
  let named = new Set(), r = build(state, named);
  named = new Set([...r.drawn].filter(([, n]) => n > 1).map(([net]) => net)); r = build(state, named);
  if (!r.out.length) return null;
  const a = arrange(r.out, aspect), shapes = [];
  for (const { it, x, y } of a.at) for (const q of it.g.p) shapes.push(shifted(q, x + (it.g.left ?? 0), y + it.g.up));
  return { shapes, w: a.w, h: a.h, ...r };
}

const pen = (color = TH.ink, width = 1.5) => `fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"`;
const seg = (x1, y1, x2, y2, p = pen()) => `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" ${p}/>`;

export function drawDiagram(state, aspect) {
  const d = planDiagram({ ...state, parts: state?.parts ?? [] }, aspect); if (!d) return null;
  let under = '', over = '';
  for (const q of d.shapes) {
    if (q.k === 'line') under += `<polyline points="${q.pts.map(([x, y]) => `${f(x)},${f(y)}`).join(' ')}" ${pen()}/>`;
    else if (q.k === 'box') under += `<rect x="${f(q.x)}" y="${f(q.y)}" width="${f(q.w)}" height="${f(q.h)}" rx="0.4" fill="#fff" stroke="${TH.ink}" stroke-width="1.5" vector-effect="non-scaling-stroke"/>`;
    else if (q.k === 'flag') under += `<rect x="${f(q.x)}" y="${f(q.y - 0.8)}" width="${f(q.w)}" height="1.6" rx="0.8" fill="#e8f1fc"/>`;
    else if (q.k === 'power') over += `<circle cx="${f(q.x)}" cy="${f(q.y)}" r="0.22" fill="${TH.ink}"/>`;
    else if (q.k === 'gnd') [[0, 0.85], [0.4, 0.55], [0.8, 0.25]].forEach(([k, half]) => { const x = q.x + q.dx * k, y = q.y + q.dy * k; over += seg(x - q.dy * half, y - q.dx * half, x + q.dy * half, y + q.dx * half); });
    else if (q.k === 'text') over += text(q.x, q.y, q.s, q.size, q.color, q.anchor);
    else if (q.k === 'sym') {
      const u = q.u, c = { th: TH, part: u.p, live: null };
      over += `<g transform="translate(${f(q.x)},${f(q.y)}) scale(${q.fx},${q.fy}) rotate(${q.r * 90})">`;
      if (u.spst != null) over += seg(-3, 0, -1.3, 0) + seg(1.3, 0, 3, 0) + `<circle cx="-1.3" cy="0" r="0.28" ${pen()}/><circle cx="1.3" cy="0" r="0.28" ${pen()}/>` + (u.spst ? seg(-1.02, 0, 1.02, 0) : seg(-1.05, -0.1, 1, -0.95));
      else over += u.def.body(c);
      over += '</g>';
      const a = q.r * Math.PI / 2;
      if (u.spst == null && !u.def.hideValue) for (const l of u.def.labels?.(c) ?? []) over += text(q.x + (l.x * Math.cos(a) - l.y * Math.sin(a)) * q.fx, q.y + (l.x * Math.sin(a) + l.y * Math.cos(a)) * q.fy, l.text, l.size, TH.ink);
    }
  }
  for (const [x, y] of joints(d.shapes)) over += `<circle cx="${f(x)}" cy="${f(y)}" r="0.3" fill="${TH.ink}"/>`;
  return { x: 0, y: 0, w: d.w, h: d.h, markup: under + over };
}

/** a dot where three or more wire ends meet */
function joints(shapes) {
  const segs = [], pts = new Map();
  for (const q of shapes) if (q.k === 'line') for (let i = 1; i < q.pts.length; i++) segs.push([q.pts[i - 1], q.pts[i]]);
  for (const [a, b] of segs) for (const p of [a, b]) pts.set(`${f(p[0])},${f(p[1])}`, p);
  const same = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.01;
  return [...pts.values()].filter(p => {
    const ways = new Set();
    for (const [a, b] of segs) {
      if (Math.abs(a[0] - b[0]) < 0.01 ? Math.abs(p[0] - a[0]) > 0.01 || p[1] < Math.min(a[1], b[1]) - 0.01 || p[1] > Math.max(a[1], b[1]) + 0.01 : Math.abs(p[1] - a[1]) > 0.01 || p[0] < Math.min(a[0], b[0]) - 0.01 || p[0] > Math.max(a[0], b[0]) + 0.01) continue;
      for (const e of [a, b]) if (!same(e, p)) ways.add(`${Math.sign(f(e[0] - p[0]))},${Math.sign(f(e[1] - p[1]))}`);
    }
    return ways.size > 2;
  });
}
