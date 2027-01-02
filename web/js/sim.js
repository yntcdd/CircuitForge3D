// Circuit solver: nodal analysis (the same core method SPICE uses).
//
// Every element is "a voltage E in series with a conductance G" between nodes
// a -> b. The current flowing from a, through the element, to b is
//     i = G * (Va - Vb - E)
//   wire / closed switch : E = 0,  G = 1 / tiny resistance
//   resistor             : E = 0,  G = 1 / R
//   battery              : E = +V, G = 1 / internal resistance   (a = +, b = -)
//   LED (diode)          : E = Vf, G = 1 / series resistance      (a = anode)
//   current source       : I = amps pushed out of terminal a (into the circuit) and
//                          back in at b, with a large resistance across it (G tiny)
// LEDs only conduct forwards, so we iterate, switching each LED on/off until
// nothing changes.

export const SPECS = {
  battery: { voltage: 9.0, rInternal: 1.5, shortAmps: 1.0 },
  led: { rs: 15, iFull: 0.02, iMax: 0.05 },
  resistor: { powerRating: 0.25 },
  switch: { rOn: 0.05 },
  wire: { r: 0.001 },
  supply: { rInternal: 0.05, shortAmps: 1.0 },
  isource: { rParallel: 1e6, vMax: 1000 },       // an "ideal" current source with a 1 MΩ leak
  diode: { vf: 0.7, rs: 0.5, iMax: 1.0 },        // 1N4001-style silicon diode
  pot: { rWiperMin: 1 },
  buzzer: { r: 200, iOn: 0.004 },               // piezo buzzer: ~25 mA at 5 V
  pushbutton: { rOn: 0.05 },
  // a transistor is a diode from base to emitter plus a collector-emitter path that closes
  // once enough base current flows (the app iterates, like it does for logic chips)
  transistor: { vbe: 0.7, rs: 2, ibMin: 0.0002, vceSat: 0.2, rOn: 1.5 },
  motor: { r: 12, iOn: 0.02, iFull: 0.3, maxSpeed: 30 },   // rad/s at full current
  servo: { rIdle: 500, vMin: 4.0 },            // ~10 mA idle; needs a real 5 V supply to move
  // the Uno's header acts as the board's own bench supply (USB powered in this app):
  // 5 V and 3.3 V rails, configurable H/L/floating digital pins
  arduino: { r5: 0.6, r33: 1.5, rOut: 40, rLow: 12, rFloat: 1e6, vLow: 0.15 },
  zener: { vf: 0.7, rs: 2 },             // forward like a diode, clamps in reverse at props.volts
  schottky: { vf: 0.3, rs: 0.8 },        // low forward drop
  fuse: { r: 0.02 },                     // a tiny resistance until it melts open
  ldr: { rMid: 20000, dark: 1.6 },       // light-dependent resistor: 20 kΩ at 50 % light
  thermistor: { r25: 10000, beta: 3500 }, // NTC: 10 kΩ at 25 °C
  inductor: { r: 0.05 },                 // a coil is just a wire at DC
  mosfet: { vth: 2.0, rdsOn: 0.8 },      // N-channel: gate above 2 V closes drain-source
  crystal: { r: 1e9 },                   // open at DC; it matters for timing, not DC levels
  regulator: { dropout: 2, rOut: 0.15, rPass: 0.4 },   // 7805 / LM317 linear regulator
  lm358: { gain: 200, rOut: 50, vMin: 3 },                // dual op-amp modelled as a high-gain source
  sensor: { vMin: 3.0, rOut: 200, vOut: 3.3 },            // 3-pin sensor modules: output follows the reading
  relay: { vMin: 3.0, vIn: 2.0, rCoil: 70, rIn: 10000, rOn: 0.1 },   // relay module: 5 V coil driver + changeover contact
  photodiode: { vf: 0.7, rs: 2, iFull: 0.001, rLeak: 1e8 },   // forward like a diode; reverse photocurrent follows light
  irled: { vf: 0.9, iOn: 0.0005 },                            // infrared LED: ~1.2 V measured forward drop, invisible light
  abuzzer: { r: 150, iOn: 0.015 },                            // active buzzer: built-in oscillator
  vibmotor: { r: 45, iOn: 0.015 },                            // coin vibration motor
  solenoid: { r: 30, iOn: 0.04 },                             // electromagnet coil pulls when enough current flows
  aabattery: { rInternal: 0.8, shortAmps: 2.0 },              // 2 x AA alkaline cells in series
  transformer: { rPri: 40, rSec: 2 },                         // windings at DC: resistance only, no coupling
  driver: { vMin: 4.0, vth: 1.4, rOn: 1.2 },                  // L293D / L298N H-bridge outputs
  timer555: { vMin: 3.0, rOut: 50, rDis: 25 },
  flop7474: { vMin: 4.0, vth: 1.4, rOut: 50 },
  adder7483: { vMin: 4.0, vth: 1.4, rOut: 50 },
  stepper: { rPhase: 50, iOn: 0.02 },
  bldc: { rPhase: 1.2, iOn: 0.05 },
  neopixel: { vMin: 3.5, vData: 1.5 },
  display: { vMin: 3.0 },
  seg4: { rPull: 100000 },
  matrix8x8: { rLeak: 1e9 },
  chip: {
    vMin: 4.0,          // a TTL chip needs at least ~4 V between VCC and GND to work
    vThreshold: 1.4,    // input voltage above this reads as logic HIGH
    rPullUp: 10000,     // TTL inputs pull themselves up, so a floating input reads HIGH
    rIdle: 700,         // supply current the chip itself uses (~7 mA at 5 V)
    low: { E: 0.15, r: 12 },   // output LOW: about 0.15 V, sinks current to GND
    high: { E: 3.4, r: 60 },   // totem-pole output HIGH: about 3.4 V
  },
};

// ---------------------------------------------------------------- 74xx logic chips
// Each gate is [input pins..., output pin]. Outputs are "open collector" on the
// 74LS47 (they can only pull LOW) and "totem pole" (drive HIGH and LOW) on gates.
const QUAD = [[1, 2, 3], [4, 5, 6], [9, 10, 8], [12, 13, 11]];
function gateChip(name, fn, gates = QUAD, inputs = 2) {
  const pinNames = { 7: 'GND', 14: 'VCC' };
  gates.forEach((g, i) => {
    const L = String.fromCharCode(65 + i);
    g.slice(0, inputs).forEach((p, k) => { pinNames[p] = `${L}${k + 1} (input)`; });
    pinNames[g[inputs]] = `${L} out (${name})`;
  });
  return {
    pins: 14, vcc: 14, gnd: 7, name, pinNames, openCollector: false,
    inputs: gates.flatMap(g => g.slice(0, inputs)),
    outputs: gates.map(g => g[inputs]),
    evaluate: hi => new Map(gates.map(g => [g[inputs], fn(...g.slice(0, inputs).map(p => hi(p)))])),
  };
}

// 74LS47 segments lit for each BCD input 0-15 (6 has no tail on top, 9 no tail at the bottom, 15 is blank)
const SEG47 = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'cdefg', 'abc', 'abcdefg', 'abcfg',
  'deg', 'cdg', 'bfg', 'adfg', 'defg', ''];
const OUT47 = { a: 13, b: 12, c: 11, d: 10, e: 9, f: 15, g: 14 };

export const CHIPS = {
  '74LS47': {
    pins: 16, vcc: 16, gnd: 8, name: 'BCD to 7-segment decoder', openCollector: true,
    pinNames: { 1: 'B (input, 2s)', 2: 'C (input, 4s)', 3: 'LT lamp test (active low)', 4: 'BI/RBO blanking (active low)',
      5: 'RBI ripple blanking (active low)', 6: 'D (input, 8s)', 7: 'A (input, 1s)', 8: 'GND',
      9: 'e out (active low)', 10: 'd out (active low)', 11: 'c out (active low)', 12: 'b out (active low)',
      13: 'a out (active low)', 14: 'g out (active low)', 15: 'f out (active low)', 16: 'VCC +5 V' },
    inputs: [7, 1, 2, 6, 3, 4, 5],
    outputs: Object.values(OUT47),
    evaluate(hi) {
      const n = hi(7) + 2 * hi(1) + 4 * hi(2) + 8 * hi(6);
      let lit = SEG47[n];
      if (!hi(3)) lit = 'abcdefg';                 // lamp test lights everything
      if (!hi(5) && n === 0) lit = '';             // ripple blanking hides a leading 0
      if (!hi(4)) lit = '';                        // blanking input wins over everything
      // active-low outputs: a lit segment means that output pulls LOW
      return new Map(Object.entries(OUT47).map(([seg, pin]) => [pin, !lit.includes(seg)]));
    },
  },
  '7400': gateChip('NAND', (a, b) => !(a && b)),
  '7402': gateChip('NOR', (a, b) => !(a || b), [[2, 3, 1], [5, 6, 4], [8, 9, 10], [11, 12, 13]]),
  '7404': gateChip('NOT', a => !a, [[1, 2], [3, 4], [5, 6], [9, 8], [11, 10], [13, 12]], 1),
  '7408': gateChip('AND', (a, b) => a && b),
  '7432': gateChip('OR', (a, b) => a || b),
  '7486': gateChip('XOR', (a, b) => a !== b),
};
export const CHIP_TITLES = {
  '74LS47': '74LS47 BCD → 7-segment', '7400': '7400 quad NAND', '7402': '7402 quad NOR', '7404': '7404 hex NOT',
  '7408': '7408 quad AND', '7432': '7432 quad OR', '7486': '7486 quad XOR',
};

export const LED_COLORS = {
  red: { label: 'Red', hex: '#e8341f', glow: '#ff2a12', vf: 1.8 },
  orange: { label: 'Orange', hex: '#f0701a', glow: '#ff7a00', vf: 2.0 },
  amber: { label: 'Amber', hex: '#f59a0c', glow: '#ffa200', vf: 2.1 },
  yellow: { label: 'Yellow', hex: '#f2b705', glow: '#ffcc00', vf: 2.0 },
  green: { label: 'Green', hex: '#1fa84f', glow: '#22ff44', vf: 2.2 },
  cyan: { label: 'Cyan', hex: '#12b5c4', glow: '#19e6f5', vf: 3.2 },
  blue: { label: 'Blue', hex: '#2467e8', glow: '#3a6bff', vf: 3.0 },
  violet: { label: 'Violet', hex: '#7d3fe0', glow: '#8f3dff', vf: 3.3 },
  pink: { label: 'Pink', hex: '#f0579f', glow: '#ff4fa3', vf: 3.2 },
  warmwhite: { label: 'Warm white', hex: '#f5e2bd', glow: '#ffd08a', vf: 3.0 },
  white: { label: 'White', hex: '#dfe8f2', glow: '#ffffff', vf: 3.0 },
  coolwhite: { label: 'Cool white', hex: '#c4dcfa', glow: '#cfe4ff', vf: 3.1 },
  // seen: how much of its light an eye can see
  ir: { label: 'Infrared (IR)', hex: '#2f2645', glow: '#3a0010', vf: 1.2, seen: 0, note: 'Infrared light is invisible, so this LED stays dark even while it is on. Watch the readings instead. TV remotes use it.' },
  uv: { label: 'Ultraviolet (UV)', hex: '#b9a9e6', glow: '#6a1fff', vf: 3.4, seen: 0.4, note: 'Ultraviolet light is mostly invisible, so you only see a faint violet glow. Never look into a real one: it can harm your eyes.' },
};
/** the colours that displays and light strips come in */
export const DISPLAY_COLORS = ['red', 'yellow', 'green', 'blue', 'white'];

const GMIN = 1e-9; // tiny leak to ground so floating pieces still solve

// The nodes are removed one by one, those with the fewest neighbours first: removing a node joins its neighbours to each other
// (star to mesh), and at the end the voltages are filled in backwards. Every node touches only a few others, so this takes far
// less work than a full table. Only positive numbers are added, so nothing is lost to rounding.
// The order depends on what is joined, not on the values. It is kept as long as no new pair of nodes gets joined.
let plan = null;
const PAIR = 1 << 20;                                              // one number for a pair of nodes
const pairOf = (a, b) => (a < b ? a * PAIR + b : b * PAIR + a);

function makePlan(n, pairs) {
  const near = Array.from({ length: n }, () => new Set());
  for (const k of pairs) { const a = Math.floor(k / PAIR), b = k % PAIR; near[a].add(b); near[b].add(a); }
  const heap = [[]], order = [], done = new Uint8Array(n), slot = new Map(), from = [0], ends = [];
  const put = i => { const d = near[i].size; (heap[d] ??= []).push(i); return d; };
  let low = 0;
  for (let i = 0; i < n; i++) put(i);
  while (order.length < n) {
    while (!heap[low]?.length) low++;
    const c = heap[low].pop();
    if (done[c] || near[c].size !== low) continue;                 // it has other neighbours by now, and stands elsewhere too
    done[c] = 1; order.push(c);
    const list = [...near[c]];
    for (const i of list) { slot.set(pairOf(c, i), ends.length); ends.push(i); }
    from.push(ends.length);
    for (const i of list) { near[i].delete(c); for (const j of list) if (j !== i) near[i].add(j); }
    for (const i of list) low = Math.min(low, put(i));
  }
  // where the new joint between two neighbours of a removed node is kept
  const mesh = [];
  for (let k = 0; k < n; k++) for (let x = from[k]; x < from[k + 1]; x++) for (let y = x + 1; y < from[k + 1]; y++) mesh.push(slot.get(pairOf(ends[x], ends[y])));
  return { n, pairs, order: Int32Array.from(order), slot, from: Int32Array.from(from), ends: Int32Array.from(ends), mesh: Int32Array.from(mesh) };
}

/** the plan for these elements, and where each element goes in it */
function planFor(n, elems) {
  const keys = elems.map(e => (e.a === e.b ? -1 : pairOf(e.a, e.b)));
  if (plan?.n !== n || keys.some(k => k >= 0 && !plan.pairs.has(k))) {
    const now = new Set(keys.filter(k => k >= 0));
    if (plan?.n === n) { const both = new Set([...plan.pairs, ...now]); plan = makePlan(n, both.size < now.size * 1.5 ? both : now); }
    else plan = makePlan(n, now);
  }
  const p = plan;
  return { p, at: keys.map(k => (k < 0 ? -1 : p.slot.get(k))) };
}

function nodal({ p, at }, elems, live) {
  const { n, order, from, ends, mesh } = p;
  const G = new Float64Array(ends.length), leak = new Float64Array(n).fill(GMIN), push = new Float64Array(n), sum = new Float64Array(n), V = new Float64Array(n);
  for (let k = 0; k < elems.length; k++) {
    if (at[k] < 0 || !live[k]) continue;
    const e = elems[k], flow = e.G * e.E + (e.I ?? 0);
    G[at[k]] += e.G; push[e.a] += flow; push[e.b] -= flow;
  }
  let m = 0;
  for (let k = 0; k < n; k++) {
    const c = order[k], lo = from[k], hi = from[k + 1];
    let all = leak[c];
    for (let x = lo; x < hi; x++) all += G[x];
    sum[k] = all;
    const l = leak[c] / all, r = push[c] / all;
    for (let x = lo; x < hi; x++) {
      const g = G[x], i = ends[x];
      if (!g) { m += hi - x - 1; continue; }
      leak[i] += g * l; push[i] += g * r;
      const share = g / all;
      for (let y = x + 1; y < hi; y++) G[mesh[m++]] += share * G[y];
    }
  }
  for (let k = n - 1; k >= 0; k--) {
    let t = push[order[k]];
    for (let x = from[k]; x < from[k + 1]; x++) t += G[x] * V[ends[x]];
    V[order[k]] = t / sum[k];
  }
  return V;
}

/**
 * n: number of nodes
 * elements: [{ id, a, b, G, E, diode? }]
 * before: the diodes that conducted last time (lit of an earlier answer), to start from
 * returns { V: node voltages, current: Map(id -> current a->b), on: Map(id -> diode conducting), lit }
 */
export function solveNetwork(n, elements, before) {
  const where = planFor(n, elements), live = elements.map(e => (!e.diode || !!before?.has(e.id)));
  const diodes = elements.map((e, k) => k).filter(k => elements[k].diode);
  const over = k => { const e = elements[k]; return V[e.a] - V[e.b] - e.E; };
  let V;
  for (let iter = 0; iter < 200 + 2 * diodes.length; iter++) {
    V = nodal(where, elements, live);
    // first turn off every diode pushing current backwards, otherwise turn on those that are forward-biased and off: all of them
    // at first, and if that does not come to rest, one at a time. There is only one state in which everything fits.
    let changed = false;
    for (const k of diodes) if (live[k] && elements[k].G * over(k) < -1e-9) { live[k] = false; changed = true; }
    if (!changed) {
      let best = -1, most = 1e-6;
      for (const k of diodes) {
        if (live[k] || elements[k].a === elements[k].b) continue;
        const v = over(k);
        if (v <= 1e-6) continue;
        if (iter < 24) { live[k] = true; changed = true; } else if (v > most) { best = k; most = v; }
      }
      if (best >= 0) { live[best] = true; changed = true; }
    }
    if (!changed) break;
  }
  const current = new Map(), on = new Map(), lit = new Set();
  elements.forEach((e, k) => {
    if (!e.diode) { current.set(e.id, e.a === e.b ? 0 : e.G * (V[e.a] - V[e.b] - e.E) - (e.I ?? 0)); return; }
    const i = live[k] && e.a !== e.b ? e.G * over(k) : 0;
    current.set(e.id, i); on.set(e.id, live[k] && i > 1e-5);
    if (live[k]) lit.add(e.id);
  });
  return { V, current, on, lit };
}

/** 4-band resistor colour code: [digit1, digit2, multiplier, tolerance] as colour names */
export const BAND_HEX = ['#111111', '#7a4a1d', '#d62a1e', '#f07c12', '#f2d21b', '#2f9e3a', '#2453c9', '#7d3cc1', '#8a8a8a', '#f4f4f4'];
export const GOLD_HEX = '#c9a227';
export function resistorBands(ohms) {
  let exp = Math.floor(Math.log10(ohms)) - 1;
  let two = Math.round(ohms / 10 ** exp);
  if (two >= 100) { exp += 1; two = Math.round(ohms / 10 ** exp); }   // 9.96 kΩ rounds up to 10 × 10²
  return [Math.floor(two / 10), two % 10, Math.max(0, Math.min(9, exp))];
}
export function fmtOhms(r) {
  if (r >= 1e9) return `${+(r / 1e9).toFixed(2)} GΩ`;
  if (r >= 1e6) return `${+(r / 1e6).toFixed(2)} MΩ`;
  if (r >= 1e3) return `${+(r / 1e3).toFixed(2)} kΩ`;
  return `${+r.toFixed(2)} Ω`;
}
