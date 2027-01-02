// Lays a list of parts and nets (logic.mjs) out on as many breadboards as it takes, and wires it up.
//
// Transistors, LEDs and switches stand in the front half of a board, resistors and diodes reach across the middle gap, chips sit on the gap.
// Two transistors that share a net share a strip: that saves a wire. Every strip that carries + or - gets a short wire to the rail beside it,
// and the strips of every other net are joined by the shortest wires that leave a free hole for each end.
import { HOLES as RAW, PINS } from '../../web/js/schematic/geom-data.js';
import { HALF_RAILS, RAILS_NOW, reordered } from '../../web/js/schematic/geom.js';

const HOLES = RAW.map(([key, x, z, group]) => ({ key, x, z, group })).concat(HALF_RAILS);
const Z = { a: 5.5, b: 4.5, c: 3.5, d: 2.5, e: 1.5, f: -1.5, g: -2.5, h: -3.5, i: -4.5, j: -5.5 };
const COLORS = ['#1e6fd9', '#2e9e44', '#ff7f00', '#f0b400', '#8e44ad', '#00acc1', '#e91e63', '#7cb342'], RED = '#e53935', DARK = '#222222';
const STANDING = new Set(['npn', 'pnp', 'led', 'switch', 'capacitor', 'ceramic']), ACROSS = new Set(['resistor', 'diode']);
const DEEP = 21, WIDE = 67;

/**
 * panel  names of the parts that stand in front: an array per board; null leaves a gap, a number goes to that column
 * off    parts beside the boards: { name: [x, z, rot] }, counted from the front left board
 * tall   how many boards stand behind each other before a second stack starts
 */
export function layBoards(c, { panel = [], off = {}, tall = 6, volts = 5 } = {}) {
  const boards = [], placed = new Map(), problems = [];
  const newBoard = () => { const b = { n: boards.length, net: new Map(), used: new Set(), at: 1 }; boards.push(b); return b; };
  let b = newBoard();
  const strip = (col, half) => `c${col}${half}`;
  const spot = (bd, col, row) => bd.used.has(row + col) ? null : row + col;
  const fits = (bd, legs) => legs.every(([col, row, net]) => { const g = strip(col, row < 'f' ? 'bot' : 'top'); return col >= 1 && col <= 60 && !bd.used.has(row + col) && (!bd.net.has(g) || bd.net.get(g) === net); });
  const seat = (bd, p, legs, x, z, rot) => {
    for (const [col, row, net] of legs) { bd.used.add(row + col); bd.net.set(strip(col, row < 'f' ? 'bot' : 'top'), net); bd.at = Math.max(bd.at, col + 1); }
    placed.set(p.name, { p, board: bd, x, z, rot, pins: Object.fromEntries(legs.map(l => [l[3], l[0] && l[1] + l[0]])) });
  };
  let loose = 0;
  const netOf = (p, pin) => p.pins[pin] ?? `nc${++loose}`;
  let last = null;                                                  // the transistor that was placed last
  const put = p => {
    if (ACROSS.has(p.type)) {
      const [f, k] = Object.keys(PINS[p.type]), nets = [netOf(p, f), netOf(p, k)];
      const ways = [[nets[0], nets[1], f, k, 1], [nets[1], nets[0], k, f, 3]];
      const old = [b, ...boards.filter(x => x !== b)];
      // reach over from a strip that has the net already
      for (const bd of old) for (const [front, back, pf, pb, rot] of ways) for (let col = bd.at; col >= 1; col--) {
        if (front === '+' || front === '-' || bd.net.get(strip(col, 'bot')) !== front) continue;
        const legs = [[col, 'e', front, pf], [col, 'g', back, pb]];
        if (fits(bd, legs) && !bd.used.has('f' + col)) { const at = bd.at; seat(bd, p, legs, col - 30.5, -0.5, rot); bd.at = at; return; }
      }
      for (;;) {
        const [front, back, pf, pb, rot] = ways[nets[0] === '+' || nets[0] === '-' ? 1 : 0], col = b.at, legs = [[col, 'e', front, pf], [col, 'g', back, pb]];
        if (fits(b, legs)) return seat(b, p, legs, col - 30.5, -0.5, rot);
        if (col > 60) b = newBoard(); else b.at++;
      }
    }
    if (STANDING.has(p.type)) {
      const pins = Object.entries(PINS[p.type]), w = Math.max(...pins.map(q => q[1][0])) - Math.min(...pins.map(q => q[1][0]));
      for (;;) {
        const tries = [];
        const row = p.type === 'switch' ? 'c' : p.type === 'led' ? 'c' : 'b', both = p.type === 'npn' || p.type === 'pnp';
        if (both && last && last.board === b && last.end === b.at - 1) for (const rot of [0, 2]) tries.push([b.at - 1, last.row === 'b' ? 'd' : 'b', rot]);
        const turns = p.type === 'led' ? [2, 0] : p.type === 'switch' ? [0] : [0, 2];
        for (const rot of turns) tries.push([b.at, row, rot]);
        for (const [left, r, rot] of tries) {
          const s = rot === 2 ? -1 : 1, mid = left + w / 2;
          const legs = pins.map(([pin, o]) => [mid + s * o[0], r, netOf(p, pin), pin]);
          if (!fits(b, legs)) continue;
          seat(b, p, legs, mid - 30.5, Z[r], rot);
          if (both) last = { board: b, end: left + w, row: r };
          return;
        }
        if (b.at + w > 60) b = newBoard(); else b.at++;
      }
    }
    // a chip, a switch box, a button or a display, over the gap
    const pins = Object.entries(PINS[p.type]), left = Math.min(...pins.map(q => q[1][0])), right = Math.max(...pins.map(q => q[1][0]));
    const rows = p.type === 'sevenseg' ? { 3.5: 'c', [-3.5]: 'h' } : { 1.5: 'e', [-1.5]: 'f' };
    for (;;) {
      const legs = pins.map(([pin, o]) => [b.at + o[0] - left, rows[o[1]], netOf(p, pin), pin]);
      let clear = b.at + right - left <= 60;
      for (let k = b.at; clear && k <= b.at + right - left; k++) if (b.net.has(strip(k, 'bot')) || b.net.has(strip(k, 'top'))) clear = false;
      if (clear) { seat(b, p, legs, b.at - left - 30.5, 0, 0); b.at++; return; }
      if (b.at + right - left > 60) b = newBoard(); else b.at++;
    }
  };
  const byName = new Map(c.parts.filter(p => p.name).map(p => [p.name, p]));
  panel.forEach((list, k) => {
    for (const name of list) { if (name === null) { b.at++; continue; } if (typeof name === 'number') { b.at = name; continue; } put(byName.get(name)); last = null; }
    if (k < panel.length - 1) b = newBoard();
  });
  for (const p of c.parts) {
    if (p.label) { if (b.at > 1) b.at++; last = null; continue; }
    if (placed.has(p.name) || off[p.name]) continue;
    put(p);
  }
  // ---- where everything stands
  const parts = [], ids = new Map(), place = bd => ({ x: Math.floor(bd.n / tall) * WIDE, z: -(bd.n % tall) * DEEP });
  for (const bd of boards) { const o = place(bd); parts.push({ id: bd.n + 1, type: 'breadboard', x: o.x, z: o.z, rot: 0, props: { rails: RAILS_NOW } }); }
  let id = boards.length + 1;
  const supply = id++;
  parts.push({ id: supply, type: 'supply', x: -44, z: 0, rot: 0, props: { volts } }); ids.set('psu', supply);
  const nets = new Map(), spots = net => { if (!nets.has(net)) nets.set(net, []); return nets.get(net); };
  for (const p of c.parts) {
    if (!p.name) continue;
    const q = placed.get(p.name), props = { ...p.props, ...(reordered(p.type) && { pinout: 2 }) };
    if (q) { const o = place(q.board); parts.push({ id, type: p.type, x: q.x + o.x, z: q.z + o.z, rot: q.rot, props }); }
    else {
      const [x, z, rot = 0] = off[p.name]; parts.push({ id, type: p.type, x, z, rot, props });
      for (const [pin, net] of Object.entries(p.pins)) { const [dx, dz] = PINS[p.type][pin]; spots(net).push({ x: x + dx, z: z + dz, room: 2, pin: { kind: 'pin', part: id, pin } }); }
    }
    ids.set(p.name, id++);
  }
  // ---- the wires
  const wires = [], wire = (a, z, color) => wires.push({ id: id + wires.length, a, b: z, color });
  const rails = bd => HOLES.filter(h => /^[FN]/.test(h.key) && !bd.used.has(h.key));
  const hole = (bd, h) => { bd.used.add(h.key); return { kind: 'hole', board: bd.n + 1, hole: h.key }; };
  const rail = (bd, group, x) => { const h = rails(bd).filter(r => r.group === group).sort((p, q) => Math.abs(p.x - x) - Math.abs(q.x - x))[0]; return h && hole(bd, h); };
  const openIn = (bd, g) => HOLES.filter(h => h.group === g && !bd.used.has(h.key));
  for (const bd of boards) for (const [g, net] of bd.net) {
    const near = g.endsWith('bot'), list = openIn(bd, g).sort((p, q) => (near ? q.z - p.z : p.z - q.z)), o = place(bd);
    if (net === '+' || net === '-') {
      if (!list.length) { problems.push(`no room in ${g} of board ${bd.n}`); continue; }
      const r = rail(bd, (near ? 'N' : 'F') + (net === '+' ? 'p' : 'n'), list[0].x);
      if (!r) { problems.push('a rail is full'); continue; }
      wire(hole(bd, list[0]), r, net === '+' ? RED : DARK);
    } else spots(net).push({ x: list[0]?.x + o.x, z: (near ? 3.5 : -3.5) + o.z, room: list.length, bd, g });
  }
  let hue = 0;
  for (const [net, list] of nets) {
    if (net === '+' || net === '-') { for (const s of list) wire(s.pin, rail(boards[0], net === '+' ? 'Np' : 'Nn', s.x), net === '+' ? RED : DARK); continue; }
    if (list.length < 2) continue;
    const color = COLORS[hue++ % COLORS.length], inside = [list[0]], rest = list.slice(1);
    const take = s => { s.room--; if (s.pin) return s.pin; return hole(s.bd, openIn(s.bd, s.g).sort((p, q) => Math.abs(q.z) - Math.abs(p.z))[0]); };
    while (rest.length) {
      let best = null;
      for (const s of inside) if (s.room > 0) rest.forEach((t, k) => {
        if (t.room < 1) return;
        const open = inside.reduce((n, q) => n + q.room, 0) - 2 + t.room;      // never use up the last free hole while strips are waiting
        if (rest.length > 1 && open < 1) return;
        const d = Math.hypot(s.x - t.x, s.z - t.z) + (s.bd !== t.bd ? 8 : 0); if (!best || d < best.d) best = { d, s, k };
      });
      if (!best) { problems.push(`net ${net} cannot reach ${rest.length} strips`); break; }
      const t = rest.splice(best.k, 1)[0];
      wire(take(best.s), take(t), color); inside.push(t);
    }
  }
  // ---- power for every rail: along the left edge of each board, and from board to board
  const edge = (bd, g, side = -1) => { const h = rails(bd).filter(r => r.group === g).sort((p, q) => side * (q.x - p.x))[0]; if (!h) { problems.push(`rail ${g} is full`); return null; } return hole(bd, h); };
  for (const s of ['p', 'n']) {
    const color = s === 'p' ? RED : DARK;
    wire({ kind: 'pin', part: supply, pin: s === 'p' ? 'pos' : 'neg' }, edge(boards[0], 'N' + s), color);
    for (const bd of boards) {
      wire(edge(bd, 'N' + s), edge(bd, 'F' + s), color);
      if (bd.n && bd.n % tall) wire(edge(boards[bd.n - 1], 'F' + s), edge(bd, 'N' + s), color);
      else if (bd.n) wire(edge(boards[bd.n - tall], 'N' + s, 1), edge(bd, 'N' + s), color);
    }
  }
  // ---- follow the metal and see whether it is the circuit that was asked for
  const up = new Map(), find = x => { while (up.has(x)) x = up.get(x); return x; }, tie = (x, y) => { const p = find(x), q = find(y); if (p !== q) up.set(p, q); };
  const point = e => e.kind === 'pin' ? `${e.part}.${e.pin}` : `${e.board}:${HOLES.find(h => h.key === e.hole).group}`;
  for (const w of wires) { if (!w.a || !w.b) { problems.push('a wire without an end'); continue; } tie(point(w.a), point(w.b)); }
  const taken = new Set();
  for (const w of wires) for (const e of [w.a, w.b]) if (e?.kind === 'hole') { const k = e.board + e.hole; if (taken.has(k)) problems.push('two things in ' + k); taken.add(k); }
  for (const { board, pins } of placed.values()) for (const k of Object.values(pins)) { const h = board.n + 1 + k; if (taken.has(h)) problems.push('two things in ' + h); taken.add(h); }
  const root = new Map(), seen = new Map();
  for (const p of c.parts) for (const [pin, net] of Object.entries(p.pins ?? {})) {
    const q = placed.get(p.name), r = find(q ? `${q.board.n + 1}:${strip(q.pins[pin].slice(1), q.pins[pin][0] < 'f' ? 'bot' : 'top')}` : `${ids.get(p.name)}.${pin}`);
    if (root.has(net) && root.get(net) !== r) problems.push(`${p.name}.${pin} is cut off from ${net}`);
    if (seen.has(r) && seen.get(r) !== net) problems.push(`${net} touches ${seen.get(r)}`);
    root.set(net, r); seen.set(r, net);
  }
  return { state: { version: 3, parts, wires }, ids, problems: [...new Set(problems)], boards: boards.length };
}
