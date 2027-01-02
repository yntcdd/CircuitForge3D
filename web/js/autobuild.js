// Auto-builder: turns a netlist (parts + which pins are connected, e.g. read off
// a circuit diagram by Claude) into a Circuit Dynamix breadboard layout.
//
// Netlist format (also the JSON schema the server asks Claude to fill in):
// {
//   title, notes, unsupported: [string],
//   components: [{ id, kind, part, value, color, common }],
//     kind: resistor | led | switch | ic | seven_segment | battery | power_supply | voltage_source
//           | current_source | capacitor | diode | pushbutton | potentiometer | buzzer
//     value is in SI units: ohms, volts, amps, farads
//   ideal: true  -> a textbook circuit: resistors never overheat, sources have no current limit
//   nets: [{ name, role, pins: ["U1.16", "R3.1", "DS1.a", ...] }]
//     role: power | ground | input | signal
// }
//
// Steps: tidy the netlist -> place big chips across the centre channel ->
// place small parts in free strips -> add jumper wires for every net -> state.

import { CHIPS, LED_COLORS } from './sim.js';

const ROWS_BOT = ['a', 'b', 'c', 'd', 'e'];   // near half (towards the viewer)
const ROWS_TOP = ['f', 'g', 'h', 'i', 'j'];   // far half
const COLS = 60;                               // a full-size breadboard
const BOARD_PITCH_Z = 21;                      // extra breadboards stack right below the first, touching it
const MAX_BOARDS = 4;
const SIGNAL_COLORS = ['#2e9e44', '#1e6fd9', '#f0b400', '#ff7f00', '#8e44ad', '#0aa5a5', '#f5f5f5', '#9c6b30'];

// ------------------------------------------------------------------ pin name tidying
const PIN_ALIASES = {
  resistor: { 1: 'p1', 2: 'p2', p1: 'p1', p2: 'p2', a: 'p1', b: 'p2' },
  led: { anode: 'anode', a: 'anode', '+': 'anode', 1: 'anode', p: 'anode', cathode: 'cathode', k: 'cathode', c: 'cathode', '-': 'cathode', 2: 'cathode', n: 'cathode' },
  switch: { common: 'common', com: 'common', c: 'common', 2: 'common', left: 'left', 1: 'left', l: 'left', right: 'right', 3: 'right', r: 'right' },
  battery: { pos: 'pos', '+': 'pos', positive: 'pos', vcc: 'pos', 1: 'pos', neg: 'neg', '-': 'neg', negative: 'neg', gnd: 'neg', 2: 'neg' },
  sevenseg: { a: 'a', b: 'b', c: 'c', d: 'd', e: 'e', f: 'f', g: 'g', dp: 'dp', com: 'com', common: 'com', ca: 'com', cc: 'com', com1: 'com', com2: 'com2' },
};
PIN_ALIASES.supply = PIN_ALIASES.battery;
PIN_ALIASES.isource = { ...PIN_ALIASES.battery, out: 'pos', in: 'neg', 'v+': 'pos', 'v-': 'neg' };
PIN_ALIASES.capacitor = { ...PIN_ALIASES.battery, a: 'pos', b: 'neg' };
PIN_ALIASES.abuzzer = PIN_ALIASES.capacitor;
PIN_ALIASES.diode = PIN_ALIASES.led;
PIN_ALIASES.pushbutton = { 1: '1a', 2: '2a', 3: '1b', 4: '2b', '1a': '1a', '1b': '1b', '2a': '2a', '2b': '2b', a: '1a', b: '2a' };
PIN_ALIASES.pot = { 1: 'end1', 2: 'wiper', 3: 'end2', end1: 'end1', wiper: 'wiper', w: 'wiper', end2: 'end2', a: 'end1', b: 'end2' };
// 7-segment pin numbers (standard 10-pin 0.56" display)
const SEG_BY_NUMBER = { 1: 'e', 2: 'd', 3: 'com', 4: 'c', 5: 'dp', 6: 'b', 7: 'a', 8: 'com2', 9: 'f', 10: 'g' };

function typeOf(c) {
  if (c.kind === 'ic') return CHIPS[c.part] ? (CHIPS[c.part].pins === 16 ? 'ic16' : 'ic14') : null;
  return {
    resistor: 'resistor', led: 'led', switch: 'switch', seven_segment: 'sevenseg', battery: 'battery', power_supply: 'supply',
    voltage_source: 'supply', current_source: 'isource', capacitor: 'capacitor', diode: 'diode', pushbutton: 'pushbutton',
    potentiometer: 'pot', buzzer: 'abuzzer',
  }[c.kind] ?? null;
}
function normPin(type, raw) {
  const k = String(raw).trim().toLowerCase().replace(/^pin\s*/, '');
  if (type === 'ic14' || type === 'ic16' || type === 'dipswitch') return /^\d+$/.test(k) ? String(+k) : null;
  if (type === 'sevenseg' && /^\d+$/.test(k)) return SEG_BY_NUMBER[+k] ?? null;
  return PIN_ALIASES[type]?.[k] ?? null;
}

// ------------------------------------------------------------------ geometry (local pin offsets, rot 0)
const HALF_DIP = { ic14: 7, ic16: 8, dipswitch: 4 };
/** the holes a big part's legs go into; turned = the part is rotated half a turn, which reverses the pin order */
function bigPinHoles(type, col, turned = false) {
  // -> [{pin, col, row}]
  if (type === 'pushbutton') {             // straddles the channel: side 1 in column col, side 2 two columns over
    const [r1, r2] = turned ? ['f', 'e'] : ['e', 'f'], c1 = turned ? col + 2 : col, c2 = turned ? col : col + 2;
    return [{ pin: '1a', col: c1, row: r1 }, { pin: '1b', col: c1, row: r2 }, { pin: '2a', col: c2, row: r1 }, { pin: '2b', col: c2, row: r2 }];
  }
  if (type === 'sevenseg') {
    const bot = ['e', 'd', 'com', 'c', 'dp'], top = ['g', 'f', 'com2', 'a', 'b'];
    const at = i => (turned ? 4 - i : i);
    return [...bot.map((pin, i) => ({ pin, col: col + at(i), row: turned ? 'h' : 'c' })),
      ...top.map((pin, i) => ({ pin, col: col + at(i), row: turned ? 'c' : 'h' }))];
  }
  const w = HALF_DIP[type], out = [];
  for (let k = 1; k <= w * 2; k++) {
    out.push(k <= w
      ? { pin: String(k), col: turned ? col + w - k : col + k - 1, row: turned ? 'f' : 'e' }
      : { pin: String(k), col: turned ? col + k - w - 1 : col + w * 2 - k, row: turned ? 'e' : 'f' });
  }
  return out;
}
const BIG_WIDTH = { ic14: 7, ic16: 8, sevenseg: 5, pushbutton: 3, dipswitch: 4 };

// ------------------------------------------------------------------ main entry
/**
 * @param netlist  the netlist described above
 * @param layout   breadboard layout from parts.json ({ holes: [{key,x,z,group}] })
 * @returns { state, nets: [{name, refs:[{part, pin}]}], warnings: [string], summary }
 */
export function autobuild(netlist, layout, opts = {}) {
  const warnings = [];
  const holeByKey = new Map(layout.holes.map(h => [h.key, h]));
  // the hole grid as plain arrays: this runs for every candidate position of every part
  const ROW_LIST = [...ROWS_BOT, ...ROWS_TOP];
  const ROWZ = ROW_LIST.map(r => holeByKey.get(`${r}1`).z);
  const COLX = Array.from({ length: COLS + 2 }, (_, c) => holeByKey.get(`a${c}`)?.x ?? 0);
  const KEY = ROW_LIST.map(r => Array.from({ length: COLS + 2 }, (_, c) => `${r}${c}`));
  const colX = c => COLX[c];
  const rowZ = r => ROWZ[ROW_LIST.indexOf(r)];

  // ---------- 1. components
  const comps = new Map();       // id -> {id, type, props, label}
  for (const c of netlist.components ?? []) {
    const id = String(c.id ?? '').trim();
    if (!id || comps.has(id)) { warnings.push(`Skipped a part with a missing or repeated name (“${id}”).`); continue; }
    let type = typeOf(c);
    if (!type) {
      warnings.push(c.kind === 'ic' ? `${id}: the chip “${c.part}” isn't in the parts library yet, so it was left out.` : `${id}: “${c.kind}” parts aren't supported yet.`);
      continue;
    }
    const props = { label: id };
    if (type === 'resistor') props.ohms = c.value > 0 ? Math.round(c.value) : 330;
    if (type === 'led') props.color = Object.hasOwn(LED_COLORS, c.color) ? c.color : 'red';
    if (type === 'switch') props.slide = c.state === 'open' ? 'right' : 'left';   // a picture's switch uses common + left; open = slid away
    if (type === 'ic14' || type === 'ic16') props.chip = c.part;
    if (type === 'sevenseg') { props.common = c.common === 'cathode' ? 'cathode' : 'anode'; props.color = 'red'; }
    if (type === 'battery' && c.value > 0 && Math.abs(c.value - 9) > 0.01) { type = 'supply'; }
    if (type === 'supply') props.volts = c.value > 0 ? +c.value : 5;
    if (type === 'isource') props.amps = c.value > 0 ? +c.value : 0.02;
    if (type === 'capacitor') props.uf = c.value > 0 ? +(c.value * 1e6).toPrecision(3) : 100;
    if (type === 'pot') { props.ohms = c.value > 0 ? Math.round(c.value) : 10000; props.turn = 0.5; }
    if (type === 'pushbutton') props.pressed = false;
    if (netlist.ideal && (type === 'resistor' || type === 'supply' || type === 'battery')) props.ideal = true;
    if (netlist.ideal && type === 'battery') { type = 'supply'; props.volts = c.value > 0 ? +c.value : 9; }
    if (type === 'resistor' && !(c.value > 0)) warnings.push(`${id}: no resistance given on the diagram, so it uses 330 Ω.`);
    comps.set(id, { id, type, props });
  }

  // ---------- 2. nets: tidy pin names, merge nets that share a pin
  const rawNets = [];
  for (const n of netlist.nets ?? []) {
    const pins = [];
    for (const ref of n.pins ?? []) {
      const s = String(ref).trim();
      const dot = s.lastIndexOf('.');
      const cid = dot > 0 ? s.slice(0, dot) : s;
      const comp = comps.get(cid);
      if (!comp) { if (dot > 0) warnings.push(`Net ${n.name}: “${s}” refers to a part that wasn't built.`); continue; }
      const pin = normPin(comp.type, s.slice(dot + 1));
      if (!pin) { warnings.push(`Net ${n.name}: “${s}” isn't a pin I know on a ${comp.type}.`); continue; }
      pins.push(`${cid}.${pin}`);
    }
    // an unnamed net keeps an empty name so it is never merged with another unnamed one by name
    rawNets.push({ name: String(n.name ?? '').trim(), role: n.role || 'signal', pins });
  }
  // same label on the diagram = same net (a VCC stub on each chip, or an input
  // labelled A in several places), so join nets that carry the same name
  const byName = new Map();
  const namedNets = [];
  for (const n of rawNets) {
    const key = n.name.trim().toLowerCase();
    const first = key && byName.get(key);
    if (!first) { if (key) byName.set(key, n); namedNets.push(n); continue; }
    for (const p of n.pins) first.pins.push(p);
    if (first.role === 'signal' && n.role !== 'signal') { first.role = n.role; first.name = n.name; }
  }
  rawNets.length = 0;
  rawNets.push(...namedNets);
  rawNets.forEach((n, i) => { if (!n.name) n.name = `net ${i + 1}`; });

  const nets = [];
  const netOfPin = new Map();
  for (const n of rawNets) {
    const hits = [...new Set(n.pins.map(p => netOfPin.get(p)).filter(Boolean))];
    let target = hits[0];
    if (!target) { target = { name: n.name, role: n.role, pins: new Set() }; nets.push(target); }
    for (const other of hits.slice(1)) {             // merge
      for (const p of other.pins) { target.pins.add(p); netOfPin.set(p, target); }
      nets.splice(nets.indexOf(other), 1);
    }
    if (target.role === 'signal' && n.role !== 'signal') { target.role = n.role; target.name = n.name; }
    for (const p of n.pins) { target.pins.add(p); netOfPin.set(p, target); }
  }

  // ---------- 3. power: find or add the supply, give chips their VCC/GND pins
  let vcc = nets.find(n => n.role === 'power');
  let gnd = nets.find(n => n.role === 'ground');
  const extraPower = nets.filter(n => n.role === 'power' && n !== vcc);
  if (extraPower.length) warnings.push(`More than one supply voltage found; only ${vcc.name} is powered.`);
  let source = [...comps.values()].find(c => c.type === 'supply' || c.type === 'battery');
  // a circuit run only by a current source (and with no chips or logic inputs to power) uses it for the rails
  const needsPower = [...comps.values()].some(c => c.type === 'ic14' || c.type === 'ic16') || nets.some(n => n.role === 'input');
  if (!source && !needsPower) source = [...comps.values()].find(c => c.type === 'isource');
  if (source) {
    const posNet = netOfPin.get(`${source.id}.pos`), negNet = netOfPin.get(`${source.id}.neg`);
    if (posNet) vcc = posNet; if (negNet) gnd = negNet;
  }
  if (!vcc) { vcc = { name: 'VCC', role: 'power', pins: new Set() }; nets.push(vcc); }
  if (!gnd) { gnd = { name: 'GND', role: 'ground', pins: new Set() }; nets.push(gnd); }
  vcc.role = 'power'; gnd.role = 'ground';
  const addPin = (net, ref) => {
    const old = netOfPin.get(ref);
    if (old === net) return;
    if (old) { warnings.push(`${ref} was on ${old.name}; moved it to ${net.name}.`); old.pins.delete(ref); }
    net.pins.add(ref); netOfPin.set(ref, net);
  };
  if (!source) {
    const volts = parseFloat(String(vcc.name).replace(/[^\d.]/g, '')) || 5;
    source = { id: 'PS1', type: 'supply', props: { label: 'PS1', volts: volts > 0 && volts <= 15 ? volts : 5 } };
    comps.set(source.id, source);
  }
  addPin(vcc, `${source.id}.pos`);
  addPin(gnd, `${source.id}.neg`);
  for (const c of comps.values()) {
    if (c.type !== 'ic14' && c.type !== 'ic16') continue;
    const chip = CHIPS[c.props.chip];
    if (!netOfPin.has(`${c.id}.${chip.vcc}`)) addPin(vcc, `${c.id}.${chip.vcc}`);
    if (!netOfPin.has(`${c.id}.${chip.gnd}`)) addPin(gnd, `${c.id}.${chip.gnd}`);
  }

  // ---------- 4. switches. Several switches go in a switch box (a 4-position DIP switch);
  // a single one stays a slide switch.
  //   logic inputs (A, B, C, D ...): one alone gets a slide switch (left = 0 / GND, right = 1 / VCC);
  //   two or more share a switch box: each switch joins the input to VCC (ON = 1), with a 1 kΩ
  //   pull-down resistor to GND so the input reads 0 when the switch is off.
  const freeId = base => { let k = 1; while (comps.has(`${base}${k}`)) k++; return `${base}${k}`; };
  const boxes = [];                                // switch boxes being filled: {comp, used}
  const boxSlot = () => {
    let bx = boxes.find(b => b.used < 4);
    if (!bx) {
      const id = freeId('SB');
      bx = { comp: { id, type: 'dipswitch', props: { label: id, on: [false, false, false, false], names: ['', '', '', ''] }, inputs: [] }, used: 0 };
      comps.set(id, bx.comp);
      boxes.push(bx);
    }
    return [bx.comp, bx.used++];
  };
  const inputNets = nets.filter(n => n.role === 'input' && ![...n.pins].some(r => /\.(common|pos|neg)$/.test(r)));
  if (inputNets.length === 1) {
    const n = inputNets[0], id = freeId('SW');
    comps.set(id, { id, type: 'switch', props: { label: `${id} (${n.name})`, slide: 'left' }, input: n.name });
    addPin(n, `${id}.common`);
    addPin(gnd, `${id}.left`);
    addPin(vcc, `${id}.right`);
  } else {
    for (const n of inputNets) {
      const [box, k] = boxSlot();
      box.props.names[k] = n.name;
      box.inputs.push({ name: n.name, index: k });
      addPin(n, `${box.id}.${k + 1}`);                 // front-row pin k
      addPin(vcc, `${box.id}.${8 - k}`);               // the pin straight across it
      const rid = freeId('RPD');
      comps.set(rid, { id: rid, type: 'resistor', props: { label: `${rid} (pull-down)`, ohms: 1000 } });
      addPin(n, `${rid}.p1`);
      addPin(gnd, `${rid}.p2`);
    }
  }
  // on/off switches from a picture (only two legs used): two or more go in a switch box too
  const pinNet = ref => netOfPin.get(ref);
  const spst = [...comps.values()].filter(c => c.type === 'switch' && !c.input && pinNet(`${c.id}.common`) &&
    ((pinNet(`${c.id}.left`) ? 1 : 0) + (pinNet(`${c.id}.right`) ? 1 : 0)) === 1);
  if (spst.length >= 2) {
    if (boxes.length && boxes[boxes.length - 1].used < 4) boxes[boxes.length - 1].used = 4;   // keep logic inputs on their own box
    for (const c of spst) {
      const side = pinNet(`${c.id}.left`) ? 'left' : 'right';
      const [box, k] = boxSlot();
      box.props.names[k] = c.id;
      box.props.on[k] = c.props.slide === side;        // drawn closed -> ON
      for (const [pin, to] of [['common', `${box.id}.${k + 1}`], [side, `${box.id}.${8 - k}`]]) {
        const net = pinNet(`${c.id}.${pin}`);
        net.pins.delete(`${c.id}.${pin}`); netOfPin.delete(`${c.id}.${pin}`);
        net.pins.add(to); netOfPin.set(to, net);
      }
      comps.delete(c.id);
    }
  }

  // ---------- 5-7. placement and wiring, laid out the way a person wires a breadboard:
  //   * a leg goes straight into a strip that already carries its connection (no jumper needed);
  //   * strips of pins that aren't wired, or of a switch's unused side, are never shared;
  //   * jumpers run strip-to-strip or straight to the rail, and are chosen so they don't cross
  //     each other or pass over a part.
  // Several seeded layouts are tried and the tidiest kept (same picture -> same layout).
  const netIndex = new Map();                     // "R1.p1" -> index into nets
  nets.forEach((n, i) => { for (const r of n.pins) netIndex.set(r, i); });
  const railPol = i => (nets[i] === vcc ? 'p' : nets[i] === gnd ? 'n' : null);
  const holeAt = key => holeByKey.get(key);
  const halfOf = row => (ROWS_BOT.includes(row) ? 'bot' : 'top');
  const rowsOf = half => (half === 'bot' ? ROWS_BOT : ROWS_TOP);
  const stripKey = (col, half) => `${col}${half}`;
  // which net a pin's strip belongs to; pins joined inside a part share it
  const INTERNAL = { pushbutton: { '1b': '1a', '1a': '1b', '2b': '2a', '2a': '2b' }, sevenseg: { com2: 'com', com: 'com2' } };
  const ownerOf = (comp, pin) => {
    let n = netIndex.get(`${comp.id}.${pin}`);
    const twin = INTERNAL[comp.type]?.[pin];
    if (n === undefined && twin) n = netIndex.get(`${comp.id}.${twin}`);
    return n === undefined ? `X:${comp.id}.${twin && pin > twin ? twin : pin}` : n;
  };
  const SMALL = {
    switch: { offsets: [['left', 0], ['common', 1], ['right', 2]], span: 3, near: true, centre: 1 },
    diode: { offsets: [['anode', 0], ['cathode', 4]], span: 5, centre: 2 },
    capacitor: { offsets: [['neg', 0], ['pos', 1]], span: 2, centre: 0.5 },
    abuzzer: { offsets: [['neg', 0], ['pos', 3]], span: 4, centre: 1.5 },
    pot: { offsets: [['end1', 0], ['wiper', 1], ['end2', 2]], span: 3, near: true, centre: 1, dz: -1 },
    led: { offsets: [['cathode', 0], ['anode', 1]], span: 2, centre: 0.5 },
    resistor: { offsets: [['p1', 0], ['p2', 4]], span: 5, centre: 2 },
  };
  const bigComps = [...comps.values()].filter(c => BIG_WIDTH[c.type]);
  // the part with the most nets goes first: everything after it can then be placed next to it
  const netCount = c => nets.reduce((s, n) => s + ([...n.pins].some(r => r.startsWith(`${c.id}.`)) ? 1 : 0), 0);
  bigComps.sort((a, b) => netCount(b) - netCount(a));
  const smallComps = [...comps.values()].filter(c => SMALL[c.type]);
  const offboard = [...comps.values()].filter(c => c.type === 'supply' || c.type === 'battery' || c.type === 'isource');

  // ---- geometry for the tidiness score (top view, x/z in board units)
  function segCross(p1, p2, q1, q2) {
    const d = (a, b, c) => (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);
    const d1 = d(q1, q2, p1), d2 = d(q1, q2, p2), d3 = d(p1, p2, q1), d4 = d(p1, p2, q2);
    const E = 1e-9;
    if (((d1 > E && d2 < -E) || (d1 < -E && d2 > E)) && ((d3 > E && d4 < -E) || (d3 < -E && d4 > E))) return true;
    // lying on top of each other, or one wire ending on the other
    const onSeg = (a, b, c) => Math.abs(d(a, b, c)) < 1e-6 &&
      Math.min(a.x, b.x) - 1e-6 <= c.x && c.x <= Math.max(a.x, b.x) + 1e-6 &&
      Math.min(a.z, b.z) - 1e-6 <= c.z && c.z <= Math.max(a.z, b.z) + 1e-6;
    const same = (a, b) => Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.z - b.z) < 1e-6;
    for (const [a, b, c] of [[q1, q2, p1], [q1, q2, p2], [p1, p2, q1], [p1, p2, q2]]) {
      if (onSeg(a, b, c) && !same(a, c) && !same(b, c)) return true;
    }
    return false;
  }
  function segHitsRect(p, q, r) {                   // Liang-Barsky clip against r = {x0, x1, z0, z1}
    let t0 = 0, t1 = 1;
    const dx = q.x - p.x, dz = q.z - p.z;
    for (const [pp, qq] of [[-dx, p.x - r.x0], [dx, r.x1 - p.x], [-dz, p.z - r.z0], [dz, r.z1 - p.z]]) {
      if (Math.abs(pp) < 1e-12) { if (qq < 0) return false; continue; }
      const t = qq / pp;
      if (pp < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; }
    }
    return t1 - t0 > 1e-6;
  }
  /** two jumpers running the same way over the same stretch of board:
   *  2 = on top of each other in the same row / column, 1 = lying against each other in neighbouring
   *  rows / columns, 0 = clear */
  function overlap(pa, pb, qa, qb) {
    const alongX = (a, b) => Math.abs(a.z - b.z) < 0.01 && Math.abs(a.x - b.x) > 0.01;
    const alongZ = (a, b) => Math.abs(a.x - b.x) < 0.01 && Math.abs(a.z - b.z) > 0.01;
    const shared = (a, b, c, d, k) => Math.min(Math.max(a[k], b[k]), Math.max(c[k], d[k])) - Math.max(Math.min(a[k], b[k]), Math.min(c[k], d[k]));
    if (alongX(pa, pb) && alongX(qa, qb)) {
      if (shared(pa, pb, qa, qb, 'x') <= 0.5) return 0;
      const dz = Math.abs(pa.z - qa.z);
      return dz < 0.5 ? 2 : dz < 1.5 ? 1 : 0;
    }
    if (alongZ(pa, pb) && alongZ(qa, qb)) {
      if (shared(pa, pb, qa, qb, 'z') <= 0.5) return 0;
      const dx = Math.abs(pa.x - qa.x);
      return dx < 0.5 ? 2 : dx < 1.5 ? 1 : 0;
    }
    return 0;
  }

  function mulberry(seed) {
    return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  const BOARD_COST = opts.boardCost ?? 700;
  const WIRE_COST = opts.wireCost ?? 12;              // every jumper is a thing to plug in, however short
  // measured from the 3D models: half a body's length along its row and half its width across it (hole spacings)
  const FOOT = { resistor: [2.4, 0.55], diode: [2.4, 0.52], led: [1.15, 1.15], capacitor: [1.05, 1.13], switch: [1.75, 0.75], pot: [1.9, 2.2], abuzzer: [2.35, 2.35] };
  function attempt(rng, jitter, forced = new Map(), spread = false, routeSeed = 0) {
    const choice = new Map();                      // comp id -> where it went (for the improvement step)
    const boards = [];
    const newBoard = () => {
      const b = { index: boards.length, x: 0, z: boards.length * BOARD_PITCH_Z, used: new Set(), strip: new Map(), bigCols: new Set() };
      boards.push(b);
      return b;
    };
    newBoard();
    const stack = typeof spread === 'string' && spread.startsWith('stack');   // one big part gets a board of its own
    const spreadBoards = spread === true;
    for (let k = 1; spread && k < (stack ? 2 : opts.boards ?? 2); k++) newBoard();   // a roomier layout on several breadboards
    const placed = [];
    const rects = [];                               // part footprints wires shouldn't pass over
    const netStrips = new Map();                     // net index -> [{board, col, half}]
    const freeIn = (b, col, half) => rowsOf(half).filter(r => !b.used.has(`${r}${col}`));
    const claim = (b, col, half, owner, listed = true) => {
      if (!b.strip.has(stripKey(col, half))) {
        b.strip.set(stripKey(col, half), owner);
        if (typeof owner === 'number' && listed) {
          if (!netStrips.has(owner)) netStrips.set(owner, []);
          netStrips.get(owner).push({ board: b, col, half });
        }
      }
    };
    const stripX = (b, col) => b.x + colX(col);
    let warn = [];

    // the two nets a two-pin part joins: while the big parts are being placed the small ones aren't on the
    // board yet, so a net's other end can only be found through them
    const bridge = new Map();                        // net -> Map(other net -> holes between the two legs)
    for (const c of smallComps) {
      const offs = SMALL[c.type].offsets;
      if (offs.length !== 2) continue;
      const [p1, p2] = offs.map(([pin]) => ownerOf(c, pin));
      if (typeof p1 !== 'number' || typeof p2 !== 'number' || p1 === p2) continue;
      const reach = Math.abs(offs[0][1] - offs[1][1]);
      for (const [a, z] of [[p1, p2], [p2, p1]]) {
        if (!bridge.has(a)) bridge.set(a, new Map());
        const m = bridge.get(a);
        m.set(z, Math.min(m.get(z) ?? Infinity, reach));
      }
    }

    // how far apart two strips are, counted in jumpers as well as in holes: strips on the halves that face
    // each other across the gap between two boards are joined by one straight jumper, strips on the far
    // halves need three
    const JUMPER = 12;
    const estWire = (S, T) => {
      const d = Math.abs(S.col - T.col);
      if (S.board === T.board) {
        if (S.half === T.half) return JUMPER + d;                    // one jumper along a row
        return d === 0 ? JUMPER + 3 : 2 * JUMPER + d + 3;            // straight across the channel, or two jumpers
      }
      const step = Math.abs(S.board.index - T.board.index);
      const facing = S.board.index < T.board.index ? (S.half === 'bot' && T.half === 'top') : (S.half === 'top' && T.half === 'bot');
      const gap = 10 + (step - 1) * BOARD_PITCH_Z;
      return facing ? (d === 0 ? JUMPER + gap : 2 * JUMPER + d + gap) : 3 * JUMPER + d + gap + 3;
    };
    const distToNet = (n, b, col, half, far = false) => {
      let best = Infinity;
      const me = { board: b, col, half };
      for (const s of netStrips.get(n) ?? []) {
        const e = estWire(me, s);
        if (e < best) best = e;
      }
      if (!far) return best;
      // a resistor or an LED sits between two nets, so while the big parts are still being placed the far
      // end of this net is wherever the other side of its two-pin parts is going to be: one leg on the other
      // net's strip, the other leg `reach` holes along the same row
      for (const [m, reach] of bridge.get(n) ?? []) {
        for (const s of netStrips.get(m) ?? []) {
          for (const o of reach ? [-reach, reach] : [0]) {
            const c2 = s.col + o;
            if (c2 < 1 || c2 > COLS) continue;
            const e = estWire(me, { board: s.board, col: c2, half: s.half });
            if (e < best) best = e;
          }
        }
      }
      return best;
    };

    // ---- 5a. chips, the display and pushbuttons straddle the centre channel. They go where the jumpers
    // between them are shortest, and side by side in one compact group when nothing ties them down: a pin
    // on one board then often sits straight above the pin it has to reach on the next, which is one short
    // jumper instead of three.
    const freeCols = (b, w) => {
      const out = [];
      for (let col = 1; col + w - 1 <= COLS; col++) {
        let ok = true;
        for (let c = col - 1; c <= col + w; c++) {             // one empty column each side
          if (b.bigCols.has(c) || b.strip.has(stripKey(c, 'bot')) || b.strip.has(stripKey(c, 'top'))) { ok = false; break; }
        }
        if (ok) out.push(col);
      }
      return out;
    };
    const bigCost = (comp, b, col, turned, anchor = b.bigNext ?? Math.round(COLS / 2)) => {
      let s = Math.abs(col - anchor) * 0.5;                          // a pull towards the rest of the group
      for (const h of bigPinHoles(comp.type, col, turned)) {
        const n = ownerOf(comp, h.pin);
        if (typeof n !== 'number' || railPol(n)) continue;
        const d = distToNet(n, b, h.col, halfOf(h.row), true);
        if (d < Infinity) s += d;
      }
      return s;
    };
    let bigIdx = 0;
    // a stacked layout gives one big part a board of its own: "stack1" the one with the most nets, "stack2"
    // the next, and so on
    const solo = stack && bigComps.length > 1
      ? bigComps[Math.min((+spread.slice(5) || 1) - 1, bigComps.length - 1)]
      : null;
    const placeBig = (comp, best) => {
      const w = BIG_WIDTH[comp.type];
      const b = boards[best.bi], col = best.col;
      b.bigNext = col + w + 1;
      choice.set(comp.id, { bi: best.bi, col, turned: best.turned });
      const pinHoles = new Map();
      for (let c = col; c < col + w; c++) {
        b.bigCols.add(c);
        if (comp.type === 'sevenseg') for (const r of ['c', 'd', 'e', 'f', 'g', 'h']) b.used.add(`${r}${c}`);
      }
      const joined = new Set();
      for (const h of bigPinHoles(comp.type, col, best.turned)) {
        b.used.add(`${h.row}${h.col}`);
        const half = halfOf(h.row);
        // legs joined inside the part (a pushbutton's pairs, a display's two commons) need no jumper between them
        const twin = INTERNAL[comp.type]?.[h.pin];
        claim(b, h.col, half, ownerOf(comp, h.pin), !(twin && joined.has(twin)));
        joined.add(h.pin);
        pinHoles.set(h.pin, { board: b, key: `${h.row}${h.col}`, col: h.col, half });
      }
      // the columns between pins that a part body covers but no pin uses stay closed to others
      for (let c = col; c < col + w; c++) for (const half of ['bot', 'top']) claim(b, c, half, `X:${comp.id}#${c}${half}`);
      const zr = comp.type === 'sevenseg' ? [-3.87, 3.87] : [-1.87, 1.87];   // measured from the models
      const rect = { x0: stripX(b, col) - 0.45, x1: stripX(b, col + w - 1) + 0.45, z0: b.z + zr[0], z1: b.z + zr[1], big: true };
      rects.push(rect);
      const rec = { comp, board: b, x: b.x + colX(col) + (w - 1) / 2, z: b.z, rot: best.turned ? 2 : 0, pinHoles, rect };
      placed.push(rec);
      b.load = (b.load ?? 0) + 1;
      return rec;
    };
    const liftBig = rec => {
      const { comp, board: b, rect } = rec;
      const { col, turned } = choice.get(comp.id);
      const w = BIG_WIDTH[comp.type];
      for (let c = col; c < col + w; c++) {
        b.bigCols.delete(c);
        if (comp.type === 'sevenseg') for (const r of ['c', 'd', 'e', 'f', 'g', 'h']) b.used.delete(`${r}${c}`);
        for (const half of ['bot', 'top']) if (b.strip.get(stripKey(c, half)) === `X:${comp.id}#${c}${half}`) b.strip.delete(stripKey(c, half));
      }
      for (const h of bigPinHoles(comp.type, col, turned)) {
        b.used.delete(`${h.row}${h.col}`);
        const half = halfOf(h.row), key = stripKey(h.col, half), own = b.strip.get(key);
        if (typeof own === 'number') {
          const list = netStrips.get(own), i = list?.findIndex(s => s.board === b && s.col === h.col && s.half === half) ?? -1;
          if (i >= 0) list.splice(i, 1);
        }
        if (own !== undefined && !`${own}`.startsWith('X:')) b.strip.delete(key);
      }
      placed.splice(placed.indexOf(rec), 1);
      rects.splice(rects.indexOf(rect), 1);
      b.load -= 1;
    };
    for (const comp of bigComps) {
      const w = BIG_WIDTH[comp.type];
      const want = forced.get(comp.id);
      let best = null;
      for (let k = 0; k < MAX_BOARDS && !best; k++) {
        // spread over several boards: take turns; otherwise fill one board before starting the next
        const bi = solo ? (comp === solo ? 1 : 0) : spreadBoards ? (bigIdx + k) % boards.length : k;
        const b = boards[bi] ?? newBoard();
        const options = freeCols(b, w);
        if (!options.length) continue;
        if (want && want.bi === bi && options.includes(want.col)) { best = { bi, col: want.col, turned: !!want.turned }; break; }
        let top = null;
        for (const turned of [false, true]) {          // half a turn reverses the pin order: one of the two lines up better
          for (const col of options) {
            const s = bigCost(comp, b, col, turned) + (jitter ? rng() * 30 : 0);
            if (!top || s < top.s) top = { s, col, turned };
          }
        }
        best = { bi, col: top.col, turned: top.turned };
      }
      bigIdx++;
      if (!best) { warn.push(`${comp.id}: ran out of breadboard space.`); continue; }
      placeBig(comp, best);
    }
    // the first part down could not see where the others would land, so it may have turned its pins away
    // from them. Now that they are all on the board, lift each one out and put it back where it fits best
    // with the rest held still, a couple of times round
    for (let sweep = 0; sweep < 3; sweep++) {
      let moved = false;
      for (const rec of placed.filter(r => BIG_WIDTH[r.comp.type])) {
        const comp = rec.comp, w = BIG_WIDTH[comp.type], cur = choice.get(comp.id);
        if (forced.has(comp.id)) continue;
        const b = boards[cur.bi];
        liftBig(rec);
        const options = freeCols(b, w);
        const others = placed.filter(r => r.board === b && BIG_WIDTH[r.comp.type]);
        const anchor = others.length ? Math.round(others.reduce((s, r) => s + choice.get(r.comp.id).col, 0) / others.length) : Math.round(COLS / 2);
        let top = null;
        for (const turned of [false, true]) for (const col of options) {
          const s = bigCost(comp, b, col, turned, anchor);
          if (!top || s < top.s) top = { s, col, turned };
        }
        if (!top) { placeBig(comp, cur); continue; }
        if (top.col !== cur.col || top.turned !== cur.turned) moved = true;
        placeBig(comp, { bi: cur.bi, col: top.col, turned: top.turned });
      }
      if (!moved) break;
    }

    // ---- 5b. small parts, each where it needs the fewest and shortest jumpers
    const left = [...smallComps];
    const isPlaced = new Set();
    while (left.length) {
      // next: the part most tied to what is already on the board (ties: shuffled)
      left.sort((a, b) => {
        const score = c => SMALL[c.type].offsets.reduce((s, [pin]) => s + (typeof ownerOf(c, pin) === 'number' && netStrips.has(ownerOf(c, pin)) ? 1 : 0), 0);
        return score(b) - score(a);
      });
      const comp = jitter && left.length > 1 && rng() < 0.3 ? left[Math.floor(rng() * Math.min(3, left.length))] : left[0];
      left.splice(left.indexOf(comp), 1);
      const spec = SMALL[comp.type];
      let best = null;
      let want = forced.get(comp.id);
      const owners = {};
      for (const [pin] of spec.offsets) owners[pin] = ownerOf(comp, pin);
      const consider = (desc, b, half, pins, cover, cost, make, body) => {
        if (want && want.desc !== desc) return;
        // pins: [[pin, col, half]], cover: hole keys the body sits on
        if (cover.some(k => b.used.has(k))) return;
        // the body (as big as the real part) may not sit on another part or on another part's leg
        if (body) {
          const [x0, x1, z0, z1] = body;
          if (rects.some(r => r.x0 < x1 - 0.05 && x0 < r.x1 - 0.05 && r.z0 < z1 - 0.05 && z0 < r.z1 - 0.05)) return;
          // only the holes under the body matter, so look at those instead of the whole board
          for (let c = 1; c <= COLS; c++) {
            const x = b.x + COLX[c];
            if (x <= x0 || x >= x1) continue;
            for (let ri = 0; ri < ROW_LIST.length; ri++) {
              const z = b.z + ROWZ[ri];
              if (z <= z0 || z >= z1) continue;
              const key = KEY[ri][c];
              if (b.used.has(key) && !cover.includes(key)) return;
            }
            for (const g of ['Np', 'Nn', 'Fp', 'Fn']) {
              const key = `${g}${c}`;
              if (!b.used.has(key)) continue;
              const z = b.z + holeAt(key).z;
              if (z > z0 && z < z1) return;
            }
          }
        }
        let c = cost;
        const touched = new Map();
        for (const [pin, col, h] of pins) {
          const own = b.strip.get(stripKey(col, h));
          const want = owners[pin];
          if (own !== undefined && own !== want) return;
          const key = stripKey(col, h), was = touched.get(key);
          touched.set(key, [col, h, (was?.[2] ?? false) || own === want]);
          if (own === want) c -= 30;                                    // shares a strip: no jumper at all
          else if (typeof want === 'number') {
            if (railPol(want)) c += 3;                                  // one short jumper to the rail
            else { const d = distToNet(want, b, col, h); if (d < Infinity) c += d; }
          }
        }
        // every strip it touches keeps free holes for the jumpers that have to plug in next to it. A strip
        // this part already shares with the net it belongs to only needs one: the connection is made, and
        // the one hole left over is where the jumper to the rest of the net goes
        const freeLeft = (col, h) => {
          let n = 0;
          const base = h === 'bot' ? 0 : ROWS_BOT.length;
          for (let ri = base; ri < base + 5; ri++) {
            const key = KEY[ri][col];
            if (!b.used.has(key) && !cover.includes(key)) n++;
          }
          return n;
        };
        for (const [col, h, shared] of touched.values()) if (freeLeft(col, h) < (shared ? 1 : 2)) return;
        for (const k of cover) {
          const col = +k.slice(1), h = halfOf(k[0]);
          if (b.strip.has(stripKey(col, h)) && !touched.has(stripKey(col, h)) && freeLeft(col, h) < 2) return;
        }
        c += (jitter ? rng() * 1.5 : 0);
        if (!best || c < best.c) best = { c, make, desc };
      };
      for (let pass = 0; pass < 2 && !best; pass++) {
      if (pass === 1) { if (!want) break; want = null; }      // a forced spot that doesn't fit: place it normally
      for (let bi = 0; bi < MAX_BOARDS && (!best || spreadBoards || stack); bi++) {
        const b = boards[bi];
        if (!b) break;
        for (const half of ['bot', 'top']) {
          // parts sit next to the centre channel, leaving the outer rows free for straight jumpers
          const rowPref = half === 'bot' ? ['e', 'd', 'c', 'b', 'a'] : ['f', 'g', 'h', 'i', 'j'];
          rowPref.forEach((row, ri) => {
            for (let col = 1; col + spec.span - 1 <= COLS; col++) {
              if (want && want.desc !== `f:${bi}:${half}:${row}:${col}`) continue;
              let clash = false;                             // quick check before building anything
              for (const [pin, o] of spec.offsets) {
                const own = b.strip.get(stripKey(col + o, half));
                if (own !== undefined && own !== owners[pin]) { clash = true; break; }
              }
              if (clash) continue;
              const pins = spec.offsets.map(([pin, o]) => [pin, col + o, half]);
              const cover = [];
              for (let c = col; c < col + spec.span; c++) cover.push(`${row}${c}`);
              // the outer rows (a, j) stay free for the straight jumpers to the rails
              const cost = 0.15 * ri + (row === 'a' || row === 'j' ? 6 : 0) + 0.01 * col + (spec.near && half === 'top' ? 3 : 0)
                + (spreadBoards ? (b.load ?? 0) * 5 : bi * (stack ? 4 : 20));
              const [bfx, bfz] = FOOT[comp.type] ?? [spec.span / 2, 0.6], bcx = b.x + colX(col) + spec.centre, bcz = b.z + holeAt(`${row}1`).z + (spec.dz ?? 0);
              consider(`f:${bi}:${half}:${row}:${col}`, b, half, pins, cover, cost, () => {
                for (const k of cover) b.used.add(k);
                const pinHoles = new Map();
                for (const [pin, o] of spec.offsets) {
                  claim(b, col + o, half, ownerOf(comp, pin));
                  pinHoles.set(pin, { board: b, key: `${row}${col + o}`, col: col + o, half });
                }
                const z = b.z + holeAt(`${row}1`).z;
                const [fx, fz] = FOOT[comp.type] ?? [spec.span / 2, 0.6], cx = b.x + colX(col) + spec.centre, cz = z + (spec.dz ?? 0);
                rects.push({ x0: cx - fx, x1: cx + fx, z0: cz - fz, z1: cz + fz });
                placed.push({ comp, board: b, x: b.x + colX(col) + spec.centre, z: z + (spec.dz ?? 0), pinHoles });
              }, [bcx - bfx, bcx + bfx, bcz - bfz, bcz + bfz]);
            }
          });
        }
        // a resistor can also stand across the centre channel, one leg each side: a bridge between halves
        if (comp.type === 'resistor') {
          for (let col = 1; col <= COLS; col++) {
            for (const [r1, r2] of [['e', 'g'], ['d', 'f']]) {
              if (want && want.desc !== `x:${bi}:${col}:${r1}`) continue;
              const pins = [['p1', col, 'bot'], ['p2', col, 'top']];
              consider(`x:${bi}:${col}:${r1}`, b, 'bot', pins, [`${r1}${col}`, `${r2}${col}`], 1 + 0.01 * col + (spreadBoards ? (b.load ?? 0) * 5 : bi * (stack ? 4 : 20)), () => {
                b.used.add(`${r1}${col}`); b.used.add(`${r2}${col}`);
                claim(b, col, 'bot', ownerOf(comp, 'p1')); claim(b, col, 'top', ownerOf(comp, 'p2'));
                const pinHoles = new Map([
                  ['p1', { board: b, key: `${r1}${col}`, col, half: 'bot' }],
                  ['p2', { board: b, key: `${r2}${col}`, col, half: 'top' }],
                ]);
                const z = b.z + (holeAt(`${r1}1`).z + holeAt(`${r2}1`).z) / 2;
                rects.push({ x0: stripX(b, col) - FOOT.resistor[1], x1: stripX(b, col) + FOOT.resistor[1], z0: b.z + holeAt(`${r2}1`).z - 0.4, z1: b.z + holeAt(`${r1}1`).z + 0.4 });
                placed.push({ comp, board: b, x: b.x + colX(col), z, rot: 1, pinHoles });
              }, [stripX(b, col) - FOOT.resistor[1], stripX(b, col) + FOOT.resistor[1], b.z + holeAt(`${r2}1`).z - 0.4, b.z + holeAt(`${r1}1`).z + 0.4]);
            }
          }
          // a resistor to + or - can stand with one leg in its strip and the other straight in the rail (no jumper)
          for (const [pr, po] of [['p1', 'p2'], ['p2', 'p1']]) {
            const pol = typeof owners[pr] === 'number' ? railPol(owners[pr]) : null;
            if (!pol || (typeof owners[po] === 'number' && railPol(owners[po]))) continue;
            for (const half of ['bot', 'top']) {
              const far = (half === 'bot') === (pol === 'p'), row = half === 'bot' ? (far ? 'b' : 'c') : (far ? 'i' : 'h');      // the outer rail: + in front, - at the back
              const g = (half === 'bot' ? 'N' : 'F') + pol;
              const passG = far ? (half === 'bot' ? 'Nn' : 'Fp') : null;      // the inner rail it lies across
              for (let col = 1; col <= COLS; col++) {
                const desc = `r:${bi}:${col}:${half}:${pr}`;
                if (want && want.desc !== desc) continue;
                const rk = `${g}${col}`, pk = passG ? `${passG}${col}` : null;
                if (!holeAt(rk) || b.used.has(rk) || (pk && b.used.has(pk))) continue;
                const zs = holeAt(`${row}1`).z, zr = holeAt(rk).z, cx = b.x + colX(col);
                const lo = Math.min(zs, zr) - 0.4, hi = Math.max(zs, zr) + 0.4;
                const passed = [];
                for (const r of rowsOf(half)) { const z = holeAt(`${r}1`).z; if (z > lo && z < hi) passed.push(`${r}${col}`); }
                consider(desc, b, half, [[po, col, half]], passed, -6 + 0.01 * col + (spreadBoards ? (b.load ?? 0) * 5 : bi * (stack ? 4 : 20)), () => {
                  for (const k of passed) b.used.add(k);
                  b.used.add(rk); if (pk) b.used.add(pk);
                  claim(b, col, half, ownerOf(comp, po));
                  rects.push({ x0: cx - FOOT.resistor[1], x1: cx + FOOT.resistor[1], z0: b.z + lo, z1: b.z + hi });
                  // the rail hole is half a step to the right of the column, so that leg is bent over to it
                  const rot = (pr === 'p1') === (zr > zs) ? 1 : 3;          // rot 1 puts p1 towards +z
                  placed.push({ comp, board: b, x: cx, z: b.z + (zs + zr) / 2, rot, legs: { [pr]: { dx: 0, dz: rot === 1 ? 0.5 : -0.5, auto: true } }, pinHoles: new Map([
                    [po, { board: b, key: `${row}${col}`, col, half }],
                    [pr, { board: b, key: rk, col, half }]]) });
                }, [cx - FOOT.resistor[1], cx + FOOT.resistor[1], b.z + lo, b.z + hi]);
            }
          }
        }
        }
        if (!best && !want && bi === boards.length - 1 && boards.length < MAX_BOARDS) newBoard();
      }
      }
      if (best) {
        best.make();
        const bi = +best.desc.split(':')[1];
        if (boards[bi]) boards[bi].load = (boards[bi].load ?? 0) + 1;
        isPlaced.add(comp.id);
        choice.set(comp.id, { desc: best.desc });
      } else warn.push(`${comp.id}: ran out of breadboard space.`);
    }

    while (boards.length > 1 && !placed.some(p => p.board === boards[boards.length - 1])) boards.pop();   // no empty boards

    // ---- 5c. sources sit on the table left of the first board
    offboard.forEach((comp, i) => placed.push({ comp, board: null, x: -42, z: -4 + i * 16, pinHoles: new Map() }));
    const placedBy = new Map(placed.map(p => [p.comp.id, p]));

    // ---- 7. jumpers
    const wires = [];
    let failed = 0;
    const holePos = (b, key) => ({ x: b.x + holeAt(key).x, z: b.z + holeAt(key).z, b });
    const termPos = (p, pin) => ({ x: p.x + (pin === 'pos' ? -2 : 2), z: p.z + 3, b: null });
    // two jumpers running side by side over the same holes hide each other: they may not overlap at all
    const FAULT = 6000;                            // a crossing or a jumper under a part can't be built: worse than another board
    const LAP = FAULT * 3;                        // two jumpers lying on top of each other is the worst of all: it hides a mistake
    const CROWD = 60;                              // one free row / column between them is untidy but readable
    const DIAG = 400;                              // only jumpers to the power rails may run at an angle
    /** what one jumper costs against the jumpers already laid and the parts on the board (skip = wires to ignore) */
    const costOf = (pa, pb, skip) => {
      let c = 0, o = 0, n = 0, ov = 0, cr = 0;
      const x0 = Math.min(pa.x, pb.x), x1 = Math.max(pa.x, pb.x);
      const z0 = Math.min(pa.z, pb.z), z1 = Math.max(pa.z, pb.z);
      for (const w of wires) {
        if (!w.on || (skip && skip.has(w))) continue;
        if (w.x1 < x0 || w.x0 > x1 || w.z1 < z0 || w.z0 > z1) continue;      // nowhere near
        const v = overlap(pa, pb, w.pa, w.pb);
        if (v === 2) ov++;
        else if (v === 1) cr++;
        else if (segCross(pa, pb, w.pa, w.pb)) c++;
      }
      for (const r of rects) {
        if (r.x1 < x0 || r.x0 > x1 || r.z1 < z0 || r.z0 > z1) continue;
        if (segHitsRect(pa, pb, r)) { o += r.big ? 5 : 1; n++; }
      }
      const diag = Math.abs(pa.x - pb.x) > 0.01 && Math.abs(pa.z - pb.z) > 0.01;   // neat jumpers run straight
      const len = Math.hypot(pa.x - pb.x, pa.z - pb.z);
      return { c, o, n, ov, cr, diag, len, score: (c + n) * FAULT + ov * LAP + cr * CROWD + o * 100 + len };
    };
    const add = (a, b, pa, pb, color, onBoard = true, net = -1, rail = false) => {
      const w = {
        a, b, pa, pb, color, on: onBoard, net, rail,
        x0: Math.min(pa.x, pb.x), x1: Math.max(pa.x, pb.x), z0: Math.min(pa.z, pb.z), z1: Math.max(pa.z, pb.z),
      };
      wires.push(w);
      return w;
    };
    // the best pair of holes for a jumper between two groups of candidate holes
    const pick = (as, bs) => {
      let best = null;
      for (const A of as) for (const B of bs) {
        const k = costOf(A.p, B.p);
        const s = k.score + (k.diag ? 12 : 0);
        if (!best || s < best.s) best = { s, A, B };
      }
      return best;
    };
    const stripHoles = (b, col, half) => freeIn(b, col, half).map(r => ({ b, key: `${r}${col}`, p: holePos(b, `${r}${col}`) }));
    // the holes of a rail stand between the columns: rail hole 5 is half a step to the right of column 5. reach 0 asks for that one hole
    const railHoles = (b, g, nearCol, reach = 3) => layout.holes
      .filter(h => h.group === g && !b.used.has(h.key) && (reach ? Math.abs(h.x - colX(nearCol)) <= reach + 1e-6 : h.key === `${g}${nearCol}`))
      .map(h => ({ b, key: h.key, p: holePos(b, h.key) }));
    const use = H => H.b.used.add(H.key);
    const holeEp = H => ({ kind: 'hole', board: H.b, hole: H.key });

    const railsFed = new Set();
    const src = placedBy.get(source.id);
    const linkCols = new Map();                     // "board:board" -> columns already used by a rail link
    function linkRails(b, g, mate) {
      const pairKey = `${Math.min(b.index, mate.board.index)}:${Math.max(b.index, mate.board.index)}`;
      const taken = linkCols.get(pairKey) ?? new Set();
      linkCols.set(pairKey, taken);
      for (let col = 1; col <= COLS; col++) {
        if (taken.has(col)) continue;               // the two polarities must not run in the same column
        const from = railHoles(b, g, col, 0)[0], to = railHoles(mate.board, mate.group, col, 0)[0];
        if (!from || !to) continue;
        taken.add(col);
        use(from); use(to);
        add(holeEp(from), holeEp(to), from.p, to.p, g[1] === 'p' ? '#e53935' : '#222222', true, -1, true);
        return;
      }
      failed++;
    }
    const bridgeCols = new Map();                   // board index -> columns already used by a rail bridge
    /** one jumper across a board, joining its far rail to its near one so both sides are live */
    function bridgeRails(b, pol) {
      const key = `${b.index}:${pol}`;
      if (railsFed.has(key)) return;
      railsFed.add(key);
      const taken = bridgeCols.get(b.index) ?? new Set();
      bridgeCols.set(b.index, taken);
      const color = pol === 'p' ? '#e53935' : '#222222';
      let best = null;
      for (let col = 1; col <= COLS; col++) {
        if (taken.has(col)) continue;               // the two polarities must not run in the same column
        const from = railHoles(b, 'F' + pol, col, 0)[0], to = railHoles(b, 'N' + pol, col, 0)[0];
        if (!from || !to) continue;
        const s = costOf(from.p, to.p).score;
        if (!best || s < best.s) best = { s, col, from, to };
      }
      if (!best) { failed++; return; }
      taken.add(best.col);
      use(best.from); use(best.to);
      add(holeEp(best.from), holeEp(best.to), best.from.p, best.to.p, color, true, -1, true);
    }
    /** the supply comes in once, on the far rails of the first board; every other rail is reached by a
     *  jumper from there: across each board to its near rails, and over the gap to the next board */
    function feedRails() {
      for (const pol of ['p', 'n']) {
        const color = pol === 'p' ? '#e53935' : '#222222';
        const pin = pol === 'p' ? 'pos' : 'neg';
        for (let bi = 0; bi < boards.length; bi++) {
          const b = boards[bi];
          if (bi === 0) {
            const to = railHoles(b, 'F' + pol, 1, 2).sort((u, v) => u.p.x - v.p.x)[0];
            if (!to) { failed++; continue; }
            use(to);
            add({ kind: 'pin', part: src.comp.id, pin }, holeEp(to), termPos(src, pin), to.p, color, false);
          } else linkRails(boards[bi - 1], 'N' + pol, { board: b, group: 'F' + pol });
          bridgeRails(b, pol);                       // both sides of every board are live, as on a real build
        }
      }
    }
    feedRails();

    // rail connections first (short and straight), then signal nets, shortest first
    const order = nets.map((n, i) => i);
    let colorIdx = 0;
    const netColor = new Map();
    for (const i of order) {
      const pol = railPol(i);
      if (!pol) continue;
      const color = pol === 'p' ? '#e53935' : '#222222';
      for (const s of netStrips.get(i) ?? []) {
        const g = (s.half === 'top' ? 'F' : 'N') + pol;
        const best = pick(stripHoles(s.board, s.col, s.half), railHoles(s.board, g, s.col, 3));
        if (!best) { failed++; continue; }
        use(best.A); use(best.B);
        add(holeEp(best.A), holeEp(best.B), best.A.p, best.B.p, color, true, i, true);
      }
      // another off-board part on a rail (a second source) gets its own lead
      for (const ref of nets[i].pins) {
        const cid = ref.slice(0, ref.lastIndexOf('.')), pin = ref.slice(ref.lastIndexOf('.') + 1);
        const p = placedBy.get(cid);
        if (!p || p.board || cid === source.id) continue;
        const to = railHoles(boards[0], 'F' + pol, 1, 3)[0];
        if (!to) { failed++; continue; }
        use(to);
        add({ kind: 'pin', part: cid, pin }, holeEp(to), termPos(p, pin), to.p, color, false);
      }
    }
    const signal = order.filter(i => !railPol(i)).map(i => {
      const nodes = (netStrips.get(i) ?? []).map(s => ({ s, p: { x: stripX(s.board, s.col), z: s.board.z + (s.half === 'top' ? -3.5 : 3.5) } }));
      for (const ref of nets[i].pins) {
        const cid = ref.slice(0, ref.lastIndexOf('.')), pin = ref.slice(ref.lastIndexOf('.') + 1);
        const p = placedBy.get(cid);
        if (p && !p.board) nodes.push({ term: { cid, pin, p }, p: termPos(p, pin) });
      }
      // a minimum spanning tree over the strips: the fewest, shortest jumpers that join them
      const edges = [];
      const inTree = new Set(nodes.length ? [0] : []);
      while (inTree.size < nodes.length) {
        let e = null;
        for (const u of inTree) for (let v = 0; v < nodes.length; v++) {
          if (inTree.has(v)) continue;
          const d = Math.abs(nodes[u].p.x - nodes[v].p.x) + Math.abs(nodes[u].p.z - nodes[v].p.z);
          if (!e || d < e.d) e = { u, v, d };
        }
        inTree.add(e.v);
        edges.push(e);
      }
      return { i, nodes, edges, span: edges.reduce((s, e) => s + e.d, 0) };
    });
    // signal jumpers run only straight: horizontal along a row (between strips on the same half of one
    // board) or vertical down a column (across the centre channel, or between two stacked boards).
    // When one straight jumper can't join two strips, the connection turns a corner in a free strip.
    const rr = routeSeed ? mulberry(routeSeed) : null;
    const ownerAt = S => S.board.strip.get(stripKey(S.col, S.half));
    const sameStrip = (S, T) => S.board === T.board && S.col === T.col && S.half === T.half;
    const free = (S, taken) => freeIn(S.board, S.col, S.half).filter(r => !taken.has(`${S.board.index}:${r}${S.col}`));
    const H = (S, r) => ({ b: S.board, key: `${r}${S.col}`, p: holePos(S.board, `${r}${S.col}`) });
    /** the best holes for one straight jumper S -> T, or null */
    const straight = (S, T, taken, extra) => {
      const fs = free(S, taken), ft = free(T, taken);
      const pairs = [];
      if (S.half === T.half && S.board === T.board && !sameStrip(S, T)) {
        for (const r of fs) if (ft.includes(r)) pairs.push([H(S, r), H(T, r)]);        // along one row
      } else if (S.col === T.col && (S.board !== T.board || S.half !== T.half)) {
        // down one column. Across the centre channel that only works where nothing is plugged into rows e/f
        // and no part body is in the way, which is what clearCol checks
        if (S.board === T.board && !clearCol(S.board, S.col)) return null;
        for (const r1 of fs) for (const r2 of ft) pairs.push([H(S, r1), H(T, r2)]);
      }
      let best = null;
      for (const [A, B] of pairs) {
        const k = costOf(A.p, B.p);
        let s = k.score;
        for (const e of extra) {                        // the earlier jumpers of this same connection
          const v = overlap(A.p, B.p, e.A.p, e.B.p);
          if (v === 2) s += LAP; else if (v === 1) s += CROWD; else if (segCross(A.p, B.p, e.A.p, e.B.p)) s += FAULT;
        }
        if (!best || s < best.s) best = { s, A, B };
      }
      return best;
    };
    // a column a jumper can cross the channel in: nothing plugged into rows e/f and no part body over it
    const clearCol = (b, c) => !b.used.has(`e${c}`) && !b.used.has(`f${c}`) &&
      !rects.some(r => r.x0 <= stripX(b, c) && stripX(b, c) <= r.x1 && r.z0 <= b.z + 1.5 && r.z1 >= b.z - 1.5);
    const usable = (S, net) => { const o = ownerAt(S); return (o === undefined || o === net) && free(S, new Set()).length >= 2; };
    /** route between two strips: straight, an L through a corner strip, or a detour through a free strip */
    const routeEdge = (net, S, T) => {
      const paths = [[S, T]];
      const mk = (b, col, half) => ({ board: b, col, half });
      if (S.board === T.board && S.col !== T.col && S.half !== T.half) {
        paths.push([S, mk(S.board, T.col, S.half), T], [S, mk(S.board, S.col, T.half), T]);
      }
      if (S.board === T.board && S.half !== T.half) {
        // a "Z": along a row to a free column, straight across the channel there, then along the other side
        const zs = [];
        for (let c = 1; c <= COLS; c++) {
          if (c === S.col || c === T.col || !clearCol(S.board, c)) continue;
          const X1 = mk(S.board, c, S.half), X2 = mk(S.board, c, T.half);
          if (ownerAt(X1) === undefined && ownerAt(X2) === undefined) zs.push([Math.abs(c - S.col) + Math.abs(c - T.col), X1, X2]);
        }
        zs.sort((u, v) => u[0] - v[0]);
        for (const [, X1, X2] of zs.slice(0, 8)) paths.push([S, X1, X2, T]);
      }
      if (S.board !== T.board) {
        // two stacked boards: cross the gap in a free column. A jumper only crosses cleanly between the
        // halves that face each other, so the path first moves onto the facing half of S's board and
        // then, on T's board, from the facing half onto T's own half.
        const gapFrom = S.board.index < T.board.index ? 'bot' : 'top';
        const gapTo = gapFrom === 'bot' ? 'top' : 'bot';
        const build = c => {
          const seq = [S];
          if (S.half !== gapFrom) { if (c !== S.col) seq.push(mk(S.board, c, S.half)); seq.push(mk(S.board, c, gapFrom)); }
          else if (c !== S.col) seq.push(mk(S.board, c, gapFrom));
          seq.push(mk(T.board, c, gapTo));
          if (T.half !== gapTo) seq.push(mk(T.board, c, T.half));
          seq.push(T);
          return seq.filter((X, k) => k === 0 || !sameStrip(X, seq[k - 1]));
        };
        const cols = [S.col, T.col];
        const rest = [];
        for (let c = 1; c <= COLS; c++) {
          if (c === S.col || c === T.col) continue;
          rest.push([Math.abs(c - S.col) + Math.abs(c - T.col), c]);
        }
        rest.sort((u, v) => u[0] - v[0]);
        for (const [, c] of rest.slice(0, 8)) cols.push(c);
        for (const c of cols) paths.push(build(c));
      }
      if (S.half === T.half && S.board === T.board) {
        // change rows in a free strip on the same half, or go round through the other half. The free strip
        // can be anywhere along the run: the two halves of it then lie on different rows, so a long run
        // can step over a row another jumper is already using
        const other = S.half === 'top' ? 'bot' : 'top';
        paths.push([S, mk(S.board, S.col, other), mk(S.board, T.col, other), T]);
        const lo = Math.min(S.col, T.col), hi = Math.max(S.col, T.col);
        const inside = [], outside = [];
        for (let c = 1; c <= COLS; c++) {
          const X = mk(S.board, c, S.half);
          if (sameStrip(X, S) || sameStrip(X, T) || ownerAt(X) !== undefined) continue;
          (c > lo && c < hi ? inside : outside).push(X);
        }
        const step = Math.max(1, Math.floor(inside.length / 14));
        const mids = [];
        for (let i = 0; i < inside.length; i += step) { paths.push([S, inside[i], T]); mids.push(inside[i]); }
        // two row changes, for a long run that has to step over more than one busy row
        for (let i = 0; i + 1 < mids.length; i++) paths.push([S, mids[i], mids[i + 1], T]);
        outside.sort((u, v) => Math.min(Math.abs(u.col - lo), Math.abs(u.col - hi)) - Math.min(Math.abs(v.col - lo), Math.abs(v.col - hi)));
        for (const X of outside.slice(0, 6)) paths.push([S, X, T]);
      }
      let best = null;
      for (const path of paths) {
        if (path.slice(1, -1).some(X => !usable(X, net))) continue;
        const taken = new Set(), segs = [];
        let total = (path.length - 2) * 8, ok = true;
        for (let k = 0; k + 1 < path.length; k++) {
          const sg = straight(path[k], path[k + 1], taken, segs);
          if (!sg) { ok = false; break; }
          total += sg.s;
          segs.push(sg);
          taken.add(`${sg.A.b.index}:${sg.A.key}`); taken.add(`${sg.B.b.index}:${sg.B.key}`);
        }
        if (ok && (!best || total < best.total)) best = { total, segs, path };
      }
      return best;
    };
    /** wire one net edge: straight, an L, a Z or a detour (see routeEdge), or a plain jumper when nothing fits */
    const wireEdge = (net, e, color, retry = false) => {
      const nu = net.nodes[e.u], nv = net.nodes[e.v];
      const rec = { net: net.i, wires: [], holes: [], claims: [], corners: 0 };
      if (nu.s && nv.s) {
        const r = routeEdge(net.i, nu.s, nv.s);
        if (r) {
          rec.corners = r.path.length - 2;
          for (const X of r.path.slice(1, -1)) {         // the corner strip joins this net
            const key = stripKey(X.col, X.half);
            rec.claims.push([X, X.board.strip.get(key)]);
            claim(X.board, X.col, X.half, net.i);
          }
          for (const sg of r.segs) {
            use(sg.A); use(sg.B);
            rec.holes.push(sg.A, sg.B);
            rec.wires.push(add(holeEp(sg.A), holeEp(sg.B), sg.A.p, sg.B.p, color, true, net.i));
          }
          return rec;
        }
      }
      // a lead to an off-board part (or nothing straight fits): one direct jumper
      const end = n => (n.s ? stripHoles(n.s.board, n.s.col, n.s.half) : [{ term: n.term, p: n.p }]);
      const best = pick(end(nu), end(nv));
      if (!best) { if (!retry) failed++; return null; }
      const ep = Hh => (Hh.term ? { kind: 'pin', part: Hh.term.cid, pin: Hh.term.pin } : (use(Hh), rec.holes.push(Hh), holeEp(Hh)));
      rec.wires.push(add(ep(best.A), ep(best.B), best.A.p, best.B.p, color, !(best.A.term || best.B.term), net.i));
      return rec;
    };
    const install = rec => {
      for (const [X, prev] of rec.claims) if (prev === undefined) claim(X.board, X.col, X.half, rec.net);
      for (const h of rec.holes) h.b.used.add(h.key);
      for (const w of rec.wires) wires.push(w);
    };
    const uninstall = rec => {
      for (const w of rec.wires) wires.splice(wires.indexOf(w), 1);
      for (const h of rec.holes) h.b.used.delete(h.key);
      for (const [X, prev] of rec.claims) {
        const key = stripKey(X.col, X.half);
        if (prev === undefined) X.board.strip.delete(key); else X.board.strip.set(key, prev);
      }
    };
    const costRec = rec => {
      const own = new Set(rec.wires);
      return rec.corners * 8 + rec.wires.reduce((s, w) => {
        if (!w.on) return s;
        const k = costOf(w.pa, w.pb, own);
        return s + k.score + (k.diag && !w.rail ? DIAG : 0);
      }, 0);
    };
    const faulty = rec => rec.wires.some(w => {
      if (!w.on) return false;
      const k = costOf(w.pa, w.pb, new Set(rec.wires));
      return k.c || k.n || k.ov || (k.diag && !w.rail);
    });

    // lay the jumpers left to right, the way a person would: the runs that share a stretch of a row then
    // get different rows, which is the fewest rows there can be (colouring intervals). A route seed
    // shuffles that order a little, and leads to an off-board part always go last.
    const jobs = [];
    for (const net of signal) {
      if (!netColor.has(net.i)) netColor.set(net.i, SIGNAL_COLORS[colorIdx++ % SIGNAL_COLORS.length]);
      net.recs = new Map();
      for (const e of net.edges) {
        const nu = net.nodes[e.u], nv = net.nodes[e.v];
        jobs.push({ net, e, key: Math.min(nu.p.x, nv.p.x) + (nu.s && nv.s ? 0 : 100) + (rr ? rr() * 8 : 0) });
      }
    }
    jobs.sort((a, b) => a.key - b.key);
    for (const j of jobs) {
      const rec = wireEdge(j.net, j.e, netColor.get(j.net.i));
      if (rec) j.net.recs.set(j.e, rec);
    }
    // rip-up and reroute: a jumper that crosses another, overlaps it or runs under a part gets another go,
    // now that every other jumper is in place. A new route is kept only when the whole board comes out
    // cleaner, so one jumper can never be tidied by making another one worse.
    const allFaults = () => {
      let n = 0;
      for (const w of wires) {
        if (!w.on) continue;
        const k = costOf(w.pa, w.pb);
        n += k.c + k.n + k.ov * 3 + (k.diag && !w.rail ? 1 : 0);
      }
      return n;
    };
    for (let pass = 0; pass < 10; pass++) {
      let better = false;
      for (const net of signal) {
        const color = netColor.get(net.i);
        for (const e of net.edges) {
          const old = net.recs.get(e);
          if (!old || !faulty(old)) continue;
          const before = allFaults();
          uninstall(old);
          const again = wireEdge(net, e, color, true);
          if (again && allFaults() < before) { net.recs.set(e, again); better = true; }
          else { if (again) uninstall(again); install(old); }
        }
      }
      if (!better) break;
    }
    // what is left is usually a row two jumpers both need. Pulling them all out and laying them again in a
    // different order is the only way out of that, so try a few orders and keep the first that is cleaner
    const shuffler = mulberry((routeSeed || 1) * 31 + 7);
    for (let round = 0; round < 8; round++) {
      const bad = [];
      for (const net of signal) for (const e of net.edges) {
        const rec = net.recs.get(e);
        if (rec && faulty(rec)) bad.push([net, e, rec]);
      }
      if (!bad.length) break;
      const before = allFaults();
      for (const [, , rec] of bad) uninstall(rec);
      for (let i = bad.length - 1; i > 0; i--) {
        const j = Math.floor(shuffler() * (i + 1));
        [bad[i], bad[j]] = [bad[j], bad[i]];
      }
      const fresh = [];
      for (const [net, e] of bad) {
        const rec = wireEdge(net, e, netColor.get(net.i), true);
        if (rec) { net.recs.set(e, rec); fresh.push(rec); }
      }
      if (allFaults() < before) continue;             // cleaner: keep it and go round again
      // this order was no better: put the old ones back and try the next order
      for (const rec of fresh) uninstall(rec);
      for (const [net, e, rec] of bad) { install(rec); net.recs.set(e, rec); }
    }

    // count the faults over the finished wiring
    let crossings = 0, overParts = 0, overScore = 0, length = 0, diagonals = 0, overlaps = 0, crowded = 0;
    for (let i = 0; i < wires.length; i++) {
      const w = wires[i];
      if (!w.on) continue;
      for (let j = i + 1; j < wires.length; j++) {
        const v = wires[j];
        if (!v.on) continue;
        const ov = overlap(w.pa, w.pb, v.pa, v.pb);
        if (ov === 2) overlaps++; else if (ov === 1) crowded++; else if (segCross(w.pa, w.pb, v.pa, v.pb)) crossings++;
      }
      for (const r of rects) if (segHitsRect(w.pa, w.pb, r)) { overScore += r.big ? 5 : 1; overParts++; }
      if (!w.rail && Math.abs(w.pa.x - w.pb.x) > 0.01 && Math.abs(w.pa.z - w.pb.z) > 0.01) diagonals++;
      length += Math.hypot(w.pa.x - w.pb.x, w.pa.z - w.pb.z);
    }
    const badNets = new Set();                     // nets with a messy jumper: their parts get moved first
    for (const w of wires) {
      if (!w.on || w.net < 0) continue;
      const k = costOf(w.pa, w.pb);
      if (k.c || k.n || k.ov || (k.diag && !w.rail)) badNets.add(w.net);
    }
    if (failed) warn.push(`${failed} wire${failed > 1 ? 's' : ''} had no free hole to plug into.`);
    const badComps = new Set();
    for (const i of badNets) for (const r of nets[i].pins) badComps.add(r.slice(0, r.lastIndexOf('.')));
    return { boards, placed, wires, warn, crossings, overParts, diagonals, overlaps, crowded, length, choice, badComps, routeSeed, variant: spread,
      score: boards.length * BOARD_COST + (crossings + overParts) * FAULT + overlaps * LAP + crowded * CROWD + overScore * 100 + diagonals * DIAG + wires.length * WIRE_COST + length + failed * 5000 + warn.length * 5000 };
  }

  // a fixed number of seeded tries, so the same netlist always builds the same way
  const perfect = r => r.crossings === 0 && r.overParts === 0 && r.diagonals === 0 && r.overlaps === 0 && !r.warn.length;
  const roomyEnough = r => !r.warn.length && r.overlaps === 0 && r.crossings + r.overParts <= 3;
  const TRIES = opts.tries ?? 5, MOVES = opts.moves ?? 60, PATIENCE = opts.patience ?? 35;
  const movable = [...bigComps, ...smallComps];
  // then improve it one part at a time. Each turn a part is taken off the board and put back wherever it
  // needs the fewest and shortest jumpers with everything else left where it is; a layout is kept whenever
  // its wiring comes out tidier or shorter. Every few turns the parts stay put and only the wiring order
  // changes, and now and then a part is shoved somewhere random to get out of a corner.
  const improve = start => {
    let best = start;
    const rng = mulberry(424242);
    let stale = 0;                                    // moves since the layout last got better
    for (let it = 0; it < MOVES && movable.length && stale < PATIENCE; it++) {
      const score0 = best.score;
      const roll = rng();
      if (roll < 0.12) {                              // keep the parts, wire the nets in another order
        const res = attempt(mulberry(7 + it), false, new Map(best.choice), best.variant, 1000 + it);
        if (res.score < best.score) best = res;
        stale = best.score < score0 ? 0 : stale + 1;
        continue;
      }
      const bad = movable.filter(c => best.badComps.has(c.id));
      const pool = bad.length && rng() < 0.7 ? bad : movable;
      const comp = pool[Math.floor(rng() * pool.length)];
      const forced = new Map(best.choice);
      if (roll < 0.3) {                               // a shove: somewhere random, to get out of a corner
        const cur = forced.get(comp.id);
        if (BIG_WIDTH[comp.type]) {
          const span = COLS - BIG_WIDTH[comp.type] + 1;
          forced.set(comp.id, { bi: cur?.bi ?? 0, col: 1 + Math.floor(rng() * span) });
        } else {
          const spec = SMALL[comp.type];
          const bi = Math.min(best.boards.length - 1, Math.floor(rng() * best.boards.length));
          const half = rng() < 0.5 ? 'bot' : 'top';
          const rows = half === 'bot' ? ['b', 'c', 'd', 'e'] : ['f', 'g', 'h', 'i'];
          forced.set(comp.id, { desc: `f:${bi}:${half}:${rows[Math.floor(rng() * 4)]}:${1 + Math.floor(rng() * (COLS - spec.span + 1))}` });
        }
      } else forced.delete(comp.id);                  // the usual move: let it find its own best spot
      const res = attempt(mulberry(7 + it), false, forced, best.variant, best.routeSeed);
      if (res.score < best.score) best = res;
      stale = best.score < score0 ? 0 : stale + 1;
    }
    return best;
  };
  // every way of laying the circuit out gets its own tries and its own improvement pass: everything on one
  // breadboard, one big part on a board of its own above the rest (once for each big part), or the parts
  // shared out over two boards
  const VARIANTS = opts.spread !== undefined ? [opts.spread]
    : [false, ...bigComps.slice(0, 2).map((_, i) => `stack${i + 1}`), true];
  let bestTry = null;
  for (const variant of VARIANTS) {
    let cur = null;
    for (let t = 0; t < TRIES && !(t >= 3 && perfect(cur)); t++) {
      const res = attempt(mulberry(9001 + t * 7919), t % 4 === 3, new Map(), variant);
      if (!cur || res.score < cur.score) cur = res;
    }
    if (!cur) continue;
    cur = improve(cur);
    if (opts.debug) console.error(`${variant}: score ${cur.score} boards ${cur.boards.length} wires ${cur.wires.length} ov ${cur.overlaps} cross ${cur.crossings} over ${cur.overParts} diag ${cur.diagonals}`);
    if (!bestTry || cur.score < bestTry.score) bestTry = cur;
    // a small circuit that already sits tidily on one board does not deserve a second one just to save
    // a jumper or two, so the wider layouts are not even tried
    if (cur.boards.length === 1 && VARIANTS.length > 1 && roomyEnough(cur)) break;
  }
  const { boards, placed } = bestTry;
  warnings.push(...bestTry.warn);
  if (bestTry.overlaps) warnings.push(`${bestTry.overlaps} pair${bestTry.overlaps > 1 ? 's' : ''} of jumpers lie on top of each other in the same row on this layout.`);
  if (bestTry.crossings) warnings.push(`${bestTry.crossings} jumper crossing${bestTry.crossings > 1 ? 's' : ''} couldn't be avoided on this layout.`);
  if (bestTry.overParts) warnings.push(`${bestTry.overParts} jumper${bestTry.overParts > 1 ? 's bridge' : ' bridges'} over a part on this layout.`);
  if (bestTry.diagonals) warnings.push(`${bestTry.diagonals} jumper${bestTry.diagonals > 1 ? 's' : ''} couldn't be laid straight (horizontal or vertical).`);

  // ---------- 6. ids + parts
  const partId = new Map();
  let nextId = 1;
  const stateParts = boards.map(b => ({ id: nextId++, type: 'breadboard', x: b.x, z: b.z, rot: 0, props: { rails: 3 } }));
  boards.forEach((b, i) => { b.id = stateParts[i].id; });
  for (const p of placed) {
    const id = nextId++;
    partId.set(p.comp.id, id);
    stateParts.push({ id, type: p.comp.type, x: +p.x.toFixed(3), z: +p.z.toFixed(3), rot: p.rot ?? 0, props: p.legs ? { ...p.comp.props, legs: p.legs } : p.comp.props });
  }
  let wireId = 1000;
  const toEp = e => (e.kind === 'hole' ? { kind: 'hole', board: e.board.id, hole: e.hole } : { kind: 'pin', part: partId.get(e.part), pin: e.pin });
  const stateWires = bestTry.wires.map(w => ({ id: wireId++, a: toEp(w.a), b: toEp(w.b), color: w.color }));

  // ---------- 8. result (with the nets in terms of state part ids, for the self-check)
  const checkNets = nets
    .map(n => ({ name: n.name, role: n.role, refs: [...n.pins].map(r => { const d = r.lastIndexOf('.'); return { ref: r, part: partId.get(r.slice(0, d)), pin: r.slice(d + 1) }; }).filter(r => r.part) }))
    .filter(n => n.refs.length);
  const inputs = [...comps.values()].flatMap(c => c.input ? [{ name: c.input, part: partId.get(c.id) }]
    : (c.inputs ?? []).map(i => ({ name: i.name, part: partId.get(c.id), index: i.index })));
  return {
    state: { version: 3, parts: stateParts, wires: stateWires },
    nets: checkNets,
    inputs,
    warnings,
    summary: { parts: placed.length, boards: boards.length, wires: stateWires.length, crossings: bestTry.crossings, overParts: bestTry.overParts, diagonals: bestTry.diagonals, overlaps: bestTry.overlaps },
  };
}

// ------------------------------------------------------------------ the sample diagram
// The 74LS47 decoder driving a common-anode 7-segment display (BCD inputs A-D on slide switches).
export const SAMPLE_7SEG = {
  title: '74LS47 BCD to 7-segment decoder (common anode)',
  notes: 'Rx not given on the diagram: 330 Ω used for each segment.',
  unsupported: [],
  components: [
    { id: 'U1', kind: 'ic', part: '74LS47', value: 0, color: 'none', common: 'none' },
    { id: 'DS1', kind: 'seven_segment', part: '', value: 0, color: 'red', common: 'anode' },
    ...'abcdefg'.split('').map((s, i) => ({ id: `R${i + 1}`, kind: 'resistor', part: '', value: 330, color: 'none', common: 'none' })),
  ],
  nets: [
    { name: '+5V', role: 'power', pins: ['U1.16', 'DS1.com'] },
    { name: '0V', role: 'ground', pins: ['U1.8'] },
    { name: 'A', role: 'input', pins: ['U1.7'] },
    { name: 'B', role: 'input', pins: ['U1.1'] },
    { name: 'C', role: 'input', pins: ['U1.2'] },
    { name: 'D', role: 'input', pins: ['U1.6'] },
    { name: 'LT/BI/RBI', role: 'signal', pins: ['U1.3', 'U1.4', 'U1.5'] },
    ...Object.entries({ a: 13, b: 12, c: 11, d: 10, e: 9, f: 15, g: 14 }).flatMap(([seg, pin], i) => [
      { name: `${seg} out`, role: 'signal', pins: [`U1.${pin}`, `R${i + 1}.1`] },
      { name: `seg ${seg}`, role: 'signal', pins: [`R${i + 1}.2`, `DS1.${seg}`] },
    ]),
  ],
};
