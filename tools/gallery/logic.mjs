// Circuits made of single transistors: adders, subtractors, arithmetic units and a pocket calculator.
// Each one is a list of parts and the nets they join. boards.mjs lays them out on breadboards.
//
// The building blocks (5 V is 1, 0 V is 0; every base gets its input through 10 kΩ):
//   t(base, emitter, out)   an NPN transistor: it pulls `out` LOW while base is HIGH and emitter is LOW
//   up(net)                 a resistor to + that makes a net HIGH while nothing pulls it down
//   d(from, to)             a diode: `to` being LOW pulls `from` LOW
//   same(a, b, out)         two transistors: out is HIGH when a and b are equal (a and b must be able to pull LOW)
export class Logic {
  constructor() { this.parts = []; this.n = 0; }
  add(name, type, pins, props = {}) { this.parts.push({ name, type, pins, props }); return name; }
  t(base, emitter, out) { const k = ++this.n; this.add('q' + k, 'npn', { b: '_' + k, e: emitter, c: out }, {}); this.add('rb' + k, 'resistor', { p1: '_' + k, p2: base }, { ohms: 10000 }); return out; }
  up(net, ohms = 680) { this.add('up' + ++this.n, 'resistor', { p1: net, p2: '+' }, { ohms }); return net; }
  d(from, to) { this.add('d' + ++this.n, 'diode', { anode: from, cathode: to }); return from; }
  not(a, out, ohms) { this.t(a, '-', out); return this.up(out, ohms); }
  same(a, b, out, ohms) { this.t(a, b, out); this.t(b, a, out); return this.up(out, ohms); }
  row(list, out, end = '-') { list.forEach((a, k) => this.t(a, k === list.length - 1 ? end : `${out}_${k}`, k ? `${out}_${k - 1}` : out)); return out; }      // all of them HIGH: out goes LOW
  input(name, high, net = name) { this.add(name, 'switch', { common: net, right: '+', left: '-' }, { slide: high ? 'right' : 'left', label: `${name.toUpperCase()} (${name.toUpperCase()})` }); return net; }
  /** an LED with its resistor that is lit while the net is HIGH; nothing else should hang on that net */
  lamp(name, net, color) { this.add('r' + name, 'resistor', { p1: net, p2: '+' }, { ohms: 470 }); this.add(name, 'led', { anode: net, cathode: '-' }, { color, label: name }); }
  /** a net that other transistors need, shown on an LED through one more transistor; off: the net that is LOW when it should light */
  sign(name, off, color) { this.t(off, '-', name + '_l'); this.lamp(name, name + '_l', color); }
  label(text) { this.parts.push({ label: text }); }
}

/** one bit of an adder. Gives the sum on `s` (no pull-up yet) and the opposite of the carry on `n` */
export function addBit(c, a, b, cin, s, n) {
  c.same(a, b, s + 'x');
  c.t(s + 'x', cin, s); c.t(cin, s + 'x', s);
  c.row([a, b], n); c.t(cin, n + 'o', n); c.t(a, '-', n + 'o'); c.t(b, '-', n + 'o'); c.up(n);
}

const LIGHT = ['green', 'green', 'green', 'green', 'green', 'green', 'green', 'green'];
const bits = (v, n) => Array.from({ length: n }, (_, k) => !!(v >> k & 1));

/** adds two numbers of n bits; with `sub` a switch makes it subtract */
export function adder(n, { a = 0, b = 0, cin = null, sub = null } = {}) {
  const c = new Logic();
  bits(a, n).forEach((on, k) => c.input('a' + k, on)); bits(b, n).forEach((on, k) => c.input('b' + k, on));
  if (cin !== null) c.input('cin', cin);
  if (sub !== null) { c.input('sub', sub); c.not('sub', 'add'); }
  let carry = cin !== null ? 'cin' : sub !== null ? 'sub' : null;
  for (let k = 0; k < n; k++) {
    c.label(`bit ${k}`);
    const B = sub !== null ? c.same('b' + k, 'add', 'y' + k) : 'b' + k;
    if (carry) addBit(c, 'a' + k, B, carry, 's' + k, 'n' + k);
    else { c.same('a' + k, B, 's' + k + 'x'); c.t('s' + k + 'x', '-', 's' + k); c.row(['a' + k, B], 'n' + k); c.up('n' + k); }
    c.lamp('S' + k, 's' + k, LIGHT[k]);
    if (k < n - 1) { carry = 'c' + (k + 1); c.not('n' + k, carry); }
  }
  c.sign('C', 'n' + (n - 1), 'red');
  return c;
}
/** A - B - borrow for one bit, the way it is done on paper */
export function borrower({ a = 0, b = 0, bin = null } = {}) {
  const c = new Logic();
  c.input('a', a); c.input('b', b); if (bin !== null) c.input('bin', bin);
  c.label('difference');
  c.same('a', 'b', 'x');
  if (bin === null) { c.t('x', '-', 'D0'); c.lamp('D', 'D0', 'green'); c.label('borrow'); c.t('b', 'a', 'n'); c.up('n'); }
  else { c.t('x', 'bin', 'D0'); c.t('bin', 'x', 'D0'); c.lamp('D', 'D0', 'green'); c.label('borrow'); c.t('b', 'a', 'n'); c.t('bin', 'm', 'n'); c.t('b', '-', 'm'); c.not('a', 'na'); c.t('na', '-', 'm'); c.up('n'); }
  c.sign('B', 'n', 'red');
  return c;
}

/**
 * An arithmetic and logic unit: f1 f0 = 00 A+B, 01 A-B, 10 A AND B, 11 A OR B.
 * An adder knows AND and OR already: without a carry coming in, the carry out of a bit is A AND B, and with one it is A OR B.
 */
export function alu(n, { a = 0, b = 0, f = 0 } = {}) {
  const c = new Logic();
  bits(a, n).forEach((on, k) => c.input('a' + k, on)); bits(b, n).forEach((on, k) => c.input('b' + k, on));
  c.input('f0', f & 1); c.input('f1', f >> 1 & 1);
  c.label('control');
  c.not('f1', 'arith');                                            // add or subtract
  c.t('f0', 'f1', 'plain'); c.up('plain');                         // LOW only when subtracting: then B is turned around
  c.t('f1', 'f0', 'and'); c.up('and'); c.not('and', 'zero', n > 4 ? 470 : 680);       // zero: no carry goes on (AND)
  c.row(['f0', 'f1'], 'nor1'); c.up('nor1'); c.not('nor1', 'one', n > 4 ? 470 : 680); // one: every carry is 1 (OR)
  const first = n > 4 ? ['plain2', 'arith2', 'logic2'] : ['plain', 'arith', 'f1'];
  if (n > 4) { c.not('plain', 'pl'); c.not('pl', 'plain2'); c.not('f1', 'arith2'); c.not('arith', 'logic2'); }
  for (let k = 0; k < n; k++) {
    c.label(`bit ${k}`);
    const [plain, arith, logic] = k > 3 ? first : ['plain', 'arith', 'f1'];
    c.same('b' + k, plain, 'y' + k);
    const cin = k ? 'c' + k : 'f0';                                // the first carry: 1 for A-B and for OR, 0 for A+B and for AND
    c.same('a' + k, 'y' + k, `x${k}`); c.same(`x${k}`, cin, 's' + k);
    c.t('a' + k, `u${k}`, 'n' + k); c.t('y' + k, '-', `u${k}`);
    c.t(cin, `v${k}`, 'n' + k); c.t('a' + k, '-', `v${k}`); c.t('y' + k, '-', `v${k}`); c.up('n' + k);
    // the result: the sum when counting, the carry when comparing
    c.not('s' + k, 'i' + k);
    c.t('i' + k, `g${k}`, 'r' + k); c.t(arith, '-', `g${k}`);
    c.t('n' + k, `h${k}`, 'r' + k); c.t(logic, '-', `h${k}`);
    c.lamp('S' + k, 'r' + k, 'green');
    if (k < n - 1) { c.not('n' + k, 'c' + (k + 1)); c.t('zero', '-', 'c' + (k + 1)); c.t('one', '-', c.parts.find(p => p.type === 'npn' && p.pins.c === 'c' + (k + 1)).pins.b); }
  }
  c.t('n' + (n - 1), '-', 'C_l'); c.t('f1', '-', 'C_l'); c.lamp('C', 'C_l', 'red');
  return c;
}

/** a calculator for two digits, from a keypad to a display, without a single chip */
export function calculator() {
  const c = new Logic();
  // ---- the keypad: a key joins a row to a column. Current flows out of a PNP transistor, through the key, into an NPN transistor
  c.add('keys', 'keypad44', { r1: 'R1', r2: 'R2', r3: 'R3', r4: 'R4', c1: 'K1', c2: 'K2', c3: 'K3', c4: 'K4' }, { keys: Array(16).fill(false) });
  c.label('keypad');
  for (let r = 1; r <= 4; r++) { c.add('p' + r, 'pnp', { e: '+', b: 'pb' + r, c: 'w' + r }); c.add('rp' + r, 'resistor', { p1: 'pb' + r, p2: 'R' + r }, { ohms: 4700 }); c.add('pd' + r, 'resistor', { p1: 'w' + r, p2: '-' }, { ohms: 10000 }); }
  for (let k = 1; k <= 4; k++) { c.t('K' + k, '-', 'k' + k); c.up('k' + k); }
  // which number: each of these goes LOW for the keys that have this bit
  c.label('digit');
  const key = (r, k, out) => c.t('w' + r, 'k' + k, out);
  for (const [out, ...list] of [['m0', 11, 13, 22, 31, 33], ['m1', 12, 13, 23, 31], ['m2', 21, 22, 23, 31], ['m3', 32, 33]]) { for (const rk of list) key(Math.floor(rk / 10), rk % 10, out); c.up(out); }
  for (let k = 0; k < 4; k++) { c.not('m' + k, 'D' + k); c.not('D' + k, 'e' + k); }      // D: the bit, e: its opposite
  // a digit is being pressed
  c.label('which key');
  for (let k = 1; k <= 3; k++) c.d('any', 'k' + k);
  for (let r = 1; r <= 3; r++) c.t('w' + r, 'any', 'nd');
  key(4, 2, 'nd'); c.up('nd');
  key(1, 4, 'plus'); key(2, 4, 'minus'); key(3, 4, 'clear'); key(4, 4, 'equal'); key(4, 3, 'equal');
  for (const x of ['plus', 'minus', 'clear', 'equal']) c.up(x);
  // ---- what it remembers: two transistors that hold each other. A diode pulls one side LOW
  c.label('memory');
  const flip = (q, nq) => { c.t(q, '-', nq); c.t(nq, '-', q); c.up(q); c.up(nq); };
  flip('S', 'nS'); c.d('nS', 'plus'); c.d('nS', 'minus'); c.d('S', 'clear');            // S: now the second number
  flip('M', 'nM'); c.d('nM', 'minus'); c.d('M', 'plus'); c.d('M', 'clear');              // M: minus
  flip('E', 'nE'); c.d('nE', 'equal'); c.d('E', 'clear'); c.d('E', 'plus'); c.d('E', 'minus');  // E: show the answer
  // a digit goes into a while S is LOW, and into b while it is HIGH
  c.t('nd', '-', 'wa'); c.t('S', '-', 'wa'); c.up('wa'); c.t('nd', '-', 'wb'); c.t('nS', '-', 'wb'); c.up('wb');
  for (const [x, w] of [['a', 'wa'], ['b', 'wb']]) for (let k = 0; k < 4; k++) { c.label(`${x}${k}`); flip(x + k, `n${x}${k}`); c.t(w, 'e' + k, `n${x}${k}`); c.t(w, 'D' + k, x + k); c.d(x + k, 'clear'); }
  // ---- adding and subtracting. While the second number is typed, the first one is left out, so the display shows what you type
  c.label('control');
  c.t('nS', '-', 'hide'); c.t('E', '-', 'hide'); c.up('hide', 470);
  c.t('nM', '-', 'sub'); c.t('nE', '-', 'sub'); c.up('sub', 470); c.not('sub', 'add', 470);
  let cin = 'c0';
  for (let k = 0; k < 4; k++) {
    c.label(`bit ${k}`);
    c.t('na' + k, '-', 'A' + k); c.t('hide', '-', 'A' + k); c.up('A' + k);
    c.same('b' + k, 'add', 'B' + k);
    addBit(c, 'A' + k, 'B' + k, cin, 's' + k, 'n' + k); c.up('s' + k);
    c.not('n' + k, cin = 'c' + (k + 1));
  }
  // when it subtracts, a carry out comes back in at the other end; without one the answer is below zero and gets turned around
  c.label('below zero');
  for (let k = 0; k < 4; k++) c.t(`s${k}x`, '-', 'P');
  c.up('P'); c.t('n3', 'P', 'c0'); c.t('add', '-', 'c0'); c.up('c0');
  c.t('sub', 'c0', 'neg'); c.up('neg');                            // LOW: the answer is below zero
  for (let k = 0; k < 4; k++) c.same('s' + k, 'neg', 'o' + k);
  // ---- ten or more: a 1 in front, and 6 more behind it
  c.label('ten');
  c.t('c4', 'sub', 'nT'); c.t('o3', 'ge', 'nT'); c.t('o2', '-', 'ge'); c.t('o1', '-', 'ge'); c.up('nT', 470); c.not('nT', 'T');
  c.not('o0', 'na'); c.not('na', 'a', 330); c.same('o1', 'nT', 'bx'); c.t('T', 'o1', 'z'); c.up('z'); c.same('o2', 'z', 'cx');
  c.t('o3', 'T', 'nd3'); c.t('o1', 'ov', 'nd3'); c.t('c4', 'sub', 'ov'); c.up('nd3');
  // ---- from the number to the seven lights: a light goes off when a transistor takes its current away
  c.label('display');
  c.not('bx', 'nb'); c.not('nb', 'b', 330); c.not('cx', 'nc'); c.not('nc', 'c', 330);      // fresh, strong signals
  c.row(['na', 'nb'], 'M1'); c.up('M1'); c.same('a', 'b', 'X1'); c.row(['nc', 'na'], 'V1'); c.up('V1');
  c.t('a', '-', 'Y1'); c.t('nc', '-', 'Y1'); c.up('Y1');              // Y1 is LOW unless a = 0 and c = 1
  c.row(['nd3', 'nc'], 'W1'); c.up('W1'); c.row(['a', 'b'], 'U1'); c.up('U1'); c.t('nb', 'W1', 'H1'); c.up('H1');
  c.t('a', 'H1', 'sa'); c.t('c', 'M1', 'sa');
  c.t('c', 'X1', 'sb');
  c.t('b', 'V1', 'sc');
  c.t('a', 'H1', 'sd'); c.t('c', 'M1', 'sd'); c.t('c', 'U1', 'sd');
  c.t('a', '-', 'se'); c.t('c', 'b', 'se');
  c.t('b', 'Y1', 'sf'); c.t('a', 'W1', 'sf');
  c.t('nb', 'W1', 'sg'); c.t('c', 'U1', 'sg');
  c.add('ones', 'sevenseg', { ...Object.fromEntries([...'abcdefg'].map(x => [x, 's' + x])), com: '-' }, { common: 'cathode', color: 'red' });
  for (const x of 'abcdefg') c.up('s' + x, 470);
  c.t('nT', '-', 'tb'); c.t('nT', '-', 'tc'); c.t('neg', '-', 'tg');
  c.add('tens', 'sevenseg', { b: 'tb', c: 'tc', g: 'tg', com: '-' }, { common: 'cathode', color: 'red' });
  for (const x of 'bcg') c.up('t' + x, 470);
  return c;
}

/**
 * A processor on breadboards, from ordinary chips. The clock has two halves: on the way up an instruction is fetched, on the way down it is done.
 *   step counter (4017) -> program (switch boxes and diodes) -> instruction register (74574) -> adder -> accumulator (74574)
 * Every step of the program is one row of switches: a number, and ADD (nothing set), SUB, LOAD, BACK (to step 0 unless there is a carry) or HALT.
 */
export function cpu(n, program) {
  const c = new Logic(), hex = (name, chip, pins) => c.add(name, 'ic14', { 7: '-', 14: '+', ...pins }, { chip });
  const OPS = ['SUB', 'LOAD', 'BACK', 'HALT'];
  const word = ([op, v]) => [...bits(v ?? 0, n), ...OPS.map(o => o === op)];
  const lines = [...Array.from({ length: n }, (_, k) => 'p' + k), ...OPS.map(o => 'p' + o)], regs = [...Array.from({ length: n }, (_, k) => 'd' + k), ...OPS];
  c.label('clock');
  c.add('slow', 'timer555', { 1: '-', 2: 'rc', 3: 'tick', 4: '+', 6: 'rc', 7: 'dis', 8: '+' });
  c.add('ra', 'resistor', { p1: 'dis', p2: '+' }, { ohms: 1000 }); c.add('rt', 'resistor', { p1: 'rc', p2: 'dis' }, { ohms: 33000 }); c.add('ct', 'capacitor', { pos: 'rc', neg: '-' }, { uf: 22 });
  c.add('auto', 'switch', { left: 'step', common: 'CLK', right: 'tick' }, { slide: 'right' });
  c.add('go', 'pushbutton', { '1a': '+', '2a': 'step' }); c.add('rgo', 'resistor', { p1: 'step', p2: '-' }, { ohms: 1000 });
  c.add('clear', 'pushbutton', { '1a': '+', '2a': 'again' }); c.add('rcl', 'resistor', { p1: 'again', p2: '-' }, { ohms: 1000 });
  c.label('control');
  hex('nor', '7402', { 2: 'CLK', 3: 'HALT', 1: 'next', 5: 'CLK', 6: 'stop', 4: 'do', 8: 'noback', 9: 'carry', 10: 'jump', 11: 'LOAD', 12: 'LOAD', 13: 'keep' });
  hex('or', '7432', { 1: 'HALT', 2: 'BACK', 3: 'stop', 4: 'jump', 5: 'again', 6: 'reset' });
  hex('inv', '7404', { 1: 'BACK', 2: 'noback' });
  c.label('steps');
  c.add('pc', 'counter4017', { 16: '+', 8: '-', 13: '-', 14: 'next', 15: 'reset', ...Object.fromEntries(program.map((_, k) => [['3', '2', '4', '7', '10', '1', '5'][k], 'q' + k])) });
  program.forEach((_, k) => { c.add('rs' + k, 'resistor', { p1: 'q' + k, p2: 'ls' + k }, { ohms: 2200 }); c.add('step' + k, 'led', { anode: 'ls' + k, cathode: '-' }, { color: 'yellow', label: 'step' + k }); });
  program.forEach((line, k) => {
    c.label('program ' + k);
    const on = word(line);
    for (let at = 0, box = 0; at < on.length; box++) {
      const w = on.length - at >= 8 ? 8 : 4, pins = {};
      for (let j = 0; j < w; j++) { pins[j + 1] = 'q' + k; pins[2 * w - j] = `w${k}_${at + j}`; }
      c.add(`box${k}${'ab'[box]}`, w === 8 ? 'dipswitch8' : 'dipswitch', pins, { on: on.slice(at, at + w) });
      for (let j = 0; j < w; j++) c.add(`d${k}_${at + j}`, 'diode', { anode: `w${k}_${at + j}`, cathode: lines[at + j] });
      at += w;
    }
  });
  for (let at = 0, k = 0; at < lines.length; at += 8, k++) {
    c.label('instruction');
    const pins = { 20: '+', 10: '-', 1: '-', 11: 'CLK' };
    for (let j = 0; j < 8; j++) { const l = lines[at + j]; pins[2 + j] = l ?? '-'; if (l) pins[19 - j] = regs[at + j]; }
    c.add('ir' + k, 'hc574', pins);
    for (let j = 0; j < 8; j++) if (lines[at + j]) c.add('pl' + (at + j), 'resistor', { p1: lines[at + j], p2: '-' }, { ohms: 10000 });
  }
  c.label('carry');
  c.add('flag', 'dff7474', { 14: '+', 7: '-', 1: '+', 4: '+', 2: 'co' + (n / 4 - 1), 3: 'do', 5: 'carry' });
  for (let h = 0; h < n / 4; h++) {
    c.label('arithmetic');
    const k = j => h * 4 + j;
    hex('and' + h, '7408', { 1: 'a' + k(0), 2: 'keep', 3: 'x' + k(0), 4: 'a' + k(1), 5: 'keep', 6: 'x' + k(1), 9: 'a' + k(2), 10: 'keep', 8: 'x' + k(2), 12: 'a' + k(3), 13: 'keep', 11: 'x' + k(3) });
    hex('xor' + h, '7486', { 1: 'd' + k(0), 2: 'SUB', 3: 'y' + k(0), 4: 'd' + k(1), 5: 'SUB', 6: 'y' + k(1), 9: 'd' + k(2), 10: 'SUB', 8: 'y' + k(2), 12: 'd' + k(3), 13: 'SUB', 11: 'y' + k(3) });
    c.add('add' + h, 'adder7483', { 16: '+', 8: '-', 7: h ? 'co' + (h - 1) : 'SUB', 9: 'co' + h, 5: 'x' + k(0), 3: 'x' + k(1), 14: 'x' + k(2), 12: 'x' + k(3), 6: 'y' + k(0), 2: 'y' + k(1), 15: 'y' + k(2), 11: 'y' + k(3), 4: 's' + k(0), 1: 's' + k(1), 13: 's' + k(2), 10: 's' + k(3) });
  }
  c.label('accumulator');
  const pins = { 20: '+', 10: '-', 1: '-', 11: 'do' };
  for (let j = 0; j < 8; j++) { pins[2 + j] = j < n ? 's' + j : '-'; if (j < n) pins[19 - j] = 'a' + j; }
  c.add('acc', 'hc574', pins);
  c.label('lights');
  for (let j = n - 1; j >= 0; j--) { c.add('rA' + j, 'resistor', { p1: 'a' + j, p2: 'la' + j }, { ohms: 680 }); c.add('A' + j, 'led', { anode: 'la' + j, cathode: '-' }, { color: 'green', label: 'A' + j }); }
  c.add('rCY', 'resistor', { p1: 'carry', p2: 'lc' }, { ohms: 470 }); c.add('CY', 'led', { anode: 'lc', cathode: '-' }, { color: 'red', label: 'carry' });
  return c;
}

// ---------------------------------------------------------------- the projects of the gallery
const down = (x, n) => Array.from({ length: n }, (_, k) => x + (n - 1 - k)), gaps = (list, by = 1) => list.flatMap(x => [x, ...Array(by).fill(null)]);
/** switches for A and B and the lights of the answer, the highest bit at the left as on paper */
function front(n, more = []) {
  const a = gaps(down('a', n)), b = gaps(down('b', n)), out = gaps(['C', ...down('S', n)]);
  return n > 4 ? [[...a, 36, ...gaps(more)], [...b, 34, ...out]] : [[...a, null, ...b, null, ...gaps(more), null, ...out]];
}
const lit = (P, x, n) => down(x, n).reduce((v, k) => v * 2 + (P[k].on ? 1 : 0), 0);
const WORD = { 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six', 7: 'seven', 8: 'eight' };
const count = c => c.parts.filter(p => p.type === 'npn' || p.type === 'pnp').length;
const project = (id, title, c, about, panel, check, more = {}) => ({ id, title, category: 'Digital Logic', about: about.replace('#', count(c)), circuit: c, panel, check, ...more });
const added = [[2, 2, 1], [3, 5, 2], [4, 11, 6], [5, 21, 9], [6, 45, 17], [7, 100, 27], [8, 200, 55]], taken = [[2, 3, 1], [3, 6, 2], [4, 13, 5], [5, 25, 8], [6, 50, 20], [7, 100, 42], [8, 200, 77]];
export const PROGRAMS = { 4: [['ADD', 3], ['BACK'], ['LOAD', 9], ['SUB', 4], ['HALT']], 8: [['ADD', 50], ['BACK'], ['LOAD', 200], ['SUB', 58], ['HALT']] };
const cpuFront = n => [[...gaps(['CY', ...down('A', n)]), null, ...gaps(PROGRAMS[n].map((_, k) => 'step' + k)), null, 'auto', null, 'go', null, 'clear']];

export const LOGIC_PROJECTS = [
  project('full-adder', 'Full adder from ten transistors', adder(1, { a: 1, b: 1, cin: 1 }),
    'Adds three bits: A, B and a carry from the digit before. The green LED is the sum and the red LED is the carry to the next digit. All three switches are at the right, so both LEDs are on: 1 + 1 + 1 = 11 in binary, which is three. Put these in a row and you can add numbers of any length.',
    [], P => P.S0.on && P.C.on),
  ...added.map(([n, a, b]) => project(`adder-${n}-bit`, `${WORD[n][0].toUpperCase() + WORD[n].slice(1)}-bit adder from transistors`, adder(n, { a, b }),
    `Adds two numbers from 0 to ${2 ** n - 1} with # transistors and no chips. Set A and B with the slide switches: right is 1, the highest bit is at the left. The green LEDs show the sum and the red LED is the carry, worth ${2 ** n}. It starts with ${a} + ${b} = ${a + b}.`,
    front(n), P => lit(P, 'S', n) + (P.C.on ? 2 ** n : 0) === a + b)),
  project('half-subtractor', 'Half subtractor from five transistors', borrower({ a: 0, b: 1 }),
    'Takes one bit away from another: A minus B. The green LED is the difference. The red LED is the borrow: it comes on for 0 - 1, when you have to borrow from the next digit, just as on paper.',
    [], P => P.D.on && P.B.on),
  project('full-subtractor', 'Full subtractor from ten transistors', borrower({ a: 1, b: 1, bin: 1 }),
    'A minus B, minus what the digit before has borrowed. The green LED is the difference and the red LED means that this digit must borrow too. It starts with 1 - 1 - 1: both LEDs are on.',
    [], P => P.D.on && P.B.on),
  ...taken.map(([n, a, b]) => project(`add-subtract-${n}-bit`, `${WORD[n][0].toUpperCase() + WORD[n].slice(1)}-bit add and subtract machine`, adder(n, { a, b, sub: 1 }),
    `One switch chooses between A + B and A - B. To subtract, it turns every bit of B around and adds 1, the trick that every computer uses. # transistors, no chips. The green LEDs are the answer. When you subtract, the red LED means that the answer is not below zero. It starts with ${a} - ${b} = ${a - b}.`,
    front(n, ['sub']), P => lit(P, 'S', n) === a - b && P.C.on)),
  ...[[1, 1, 1, 3, 'One'], [4, 12, 10, 2, 'Four'], [8, 170, 15, 1, 'Eight']].map(([n, a, b, f, word]) => project(`alu-${n}-bit`, `${word}-bit ALU from transistors`, alu(n, { a, b, f }),
    `An ALU is the part of a processor that does the work. Switches F1 and F0 choose what: 00 is A + B, 01 is A - B, 10 is A AND B, 11 is A OR B. # transistors, no chips. The green LEDs show the answer and the red LED is the carry. It starts with ${a} ${['+', '-', 'AND', 'OR'][f]} ${b}.`,
    front(n, ['f1', 'f0']), P => lit(P, 'S', n) === [a + b, a - b, a & b, a | b][f])),
  ...[4, 8].map(n => project(`cpu-${n}-bit`, `${n === 4 ? 'Four' : 'Eight'}-bit breadboard CPU`, cpu(n, PROGRAMS[n]),
    `A working computer. Every red switch box is one step of the program: the first ${n} levers are a number (lowest bit first), the last four are SUB, LOAD, BACK and HALT. With none of those four it adds. BACK goes to step 0 again unless there was a carry. The green LEDs are its memory, the accumulator, and the yellow LEDs show the step. ${n === 4 ? 'The program counts in threes until it is over 15, then works out 9 - 4' : 'The program counts in fifties until it is over 255, then works out 200 - 58'} and stops. Flip levers to write your own, and press the second button to start again. Slide the switch to the left to go step by step with the first button.`,
    cpuFront(n), P => P.slow && !P.pc.burnt, { brief: undefined })),
  project('calculator', 'Calculator from 206 transistors', (() => { const c = calculator(); return c; })(),
    'A pocket calculator without a single chip: a keypad, two displays and # transistors. Press a digit, then A for plus or B for minus, another digit, and D for the answer. C clears. It remembers the digits, adds or subtracts them, notices when the answer is ten or more or below zero, and lights the right segments. Try 9 A 9 D, or 3 B 8 D.',
    [['tens', null, 'ones']], P => P.ones.segs !== undefined, { off: { keys: [-44, 24, 0] } }),
];
