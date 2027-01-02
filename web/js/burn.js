// What a part can take before it burns out. The limits are those of the usual kind of each part, with a little room, so a circuit that is
// built sensibly never gets near them. An LED and a 7-segment display have their own rule in main.js.

import { MORE } from './more-parts.js';

const SEGS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'dp'];
const LED_AMPS = 0.05;

/** m: { V(pin), I(prefix, suffix), joined(pin, pin) } reads the part in the circuit that was just solved. Each rule gives what is too much, or null */
const amps = (got, max) => (got > max ? { kind: 'amps', got, max } : null);
const watts = (got, max) => (got > max ? { kind: 'watts', got, max } : null);
const volts = (got, max) => (got > max ? { kind: 'volts', got, max } : null);
const back = got => (got < -1.5 ? { kind: 'back' } : null);
const two = (a, b) => m => m.V(a) - m.V(b);
const across = two('pos', 'neg'), legs = two('p1', 'p2');
const coil = max => m => volts(Math.abs(across(m)), max);

const RULES = {
  resistor: (m, p) => (p.props.ideal ? null : watts(m.I('p') ** 2 * p.props.ohms, 1)),
  pot: (m, p) => watts(Math.max(Math.abs(m.I('p') * (m.V('end1') - m.V('wiper'))), Math.abs(m.I('q') * (m.V('wiper') - m.V('end2')))), 1),
  ldr: m => watts(Math.abs(m.I('p') * legs(m)), 0.5),
  thermistor: m => watts(Math.abs(m.I('p') * legs(m)), 0.5),
  capacitor: m => back(across(m)) ?? volts(across(m), 25),
  inductor: m => amps(Math.abs(m.I('p')), 3),
  diode: m => amps(m.I('p'), 1),
  schottky: m => amps(m.I('p'), 1),
  zener: m => { const v = Math.abs(m.V('anode') - m.V('cathode')); return watts(v * Math.max(m.I('p'), m.I('p', '_rev')), 1); },
  irled: m => amps(m.I('p'), LED_AMPS),
  photodiode: m => amps(m.I('p'), LED_AMPS),
  rgbled: m => amps(Math.max(...['r', 'g', 'b'].map(c => m.I('p', `_${c}`))), LED_AMPS),
  seg4: m => amps(Math.max(...[1, 2, 3, 4].flatMap(d => SEGS.map(s => m.I('g', `_${d}_${s}`)))), LED_AMPS),
  matrix8x8: m => { let most = 0; for (let r = 1; r <= 8; r++) for (let c = 1; c <= 8; c++) most = Math.max(most, m.I('x', `_${r}_${c}`)); return amps(most, LED_AMPS); },
  npn: m => amps(Math.abs(m.I('t')), 0.6) ?? amps(m.I('p', '_be'), 0.2),
  pnp: m => amps(Math.abs(m.I('t')), 0.6) ?? amps(m.I('p', '_be'), 0.2),
  mosfet: m => amps(Math.abs(m.I('m')), 3) ?? volts(Math.abs(m.V('g') - m.V('s')), 20),
  buzzer: coil(16), abuzzer: coil(16), motor: coil(13), vibmotor: coil(6), solenoid: coil(16),
  stepper: m => volts(Math.max(...['a', 'b', 'c', 'd'].map(x => Math.abs(m.V(x) - m.V('common')))), 15),
  bldc: m => amps(Math.max(...['a', 'b', 'c'].map(x => Math.abs(m.I('bl', `_${x}`)))), 8),
  transformer: m => amps(Math.abs(m.I('p')), 0.4) ?? amps(Math.abs(m.I('s')), 2),
};

/** parts with a power input: [the + pin, the − pin, the most volts between them] */
const LOGIC = ['14', '7', 7];
const FED = {
  dff7474: LOGIC, adder7483: ['16', '8', 7], timer555: ['8', '1', 18], lm358: ['8', '4', 32], atmega328p: ['7', '8', 6], l293d: ['16', '4', 36], l298n: ['vcc', 'gnd', 46],
  servo: ['vcc', 'gnd', 7.5], relay: ['vcc', 'gnd', 7], neopixel: ['vcc', 'gnd', 7], pir: ['vcc', 'gnd', 20], hcsr501: ['vcc', 'gnd', 20], regulator: ['in', 'gnd', 35], lm317: ['in', 'adj', 40],
};
RULES.trimpot = (m, p) => { const bad = RULES.pot(m, p); return bad ?? watts(Math.max(Math.abs(m.I('p') * (m.V('end1') - m.V('wiper'))), Math.abs(m.I('q') * (m.V('wiper') - m.V('end2')))), 0.5); };
RULES.slidepot = RULES.pot;
for (const [type, d] of Object.entries(MORE)) { if (d.burn) RULES[type] = d.burn; if (d.fed) FED[type] = d.fed; }
const MODULE = ['vcc', 'gnd', 6.5];

/** @param d { V(p, pin), I(id), joined(p, a, b): do both pins lead into one circuit outside the part, isBoard, isChip, chipOf(p), isModule(p), boardPins }
 *  @returns null, or { kind, got, max } */
export function tooMuch(p, d) {
  const m = { V: pin => d.V(p, pin), I: (prefix, suffix = '') => d.I(prefix === 'p' ? `p${p.id}${suffix}` : `${prefix}${p.id}${suffix}`), joined: (a, b) => d.joined(p, a, b) };
  if (d.isBoard(p)) {
    const over = (pin, max) => { const v = m.V(pin) - m.V('gnd'); return (v > max || v < -1.5) && d.joined(p, pin, 'gnd') ? (v < 0 ? { kind: 'back' } : { kind: 'volts', got: v, max }) : null; };
    let bad = over('5v', 6.5) ?? over('3v3', 4.5) ?? over('vin', 20);
    for (const pin of d.boardPins) bad ??= over(pin, 6.5);
    return bad;
  }
  const chip = d.isChip(p) ? d.chipOf(p) : null;
  const fed = chip ? [String(chip.vcc), String(chip.gnd), 7] : FED[p.type] ?? (d.isModule(p) ? MODULE : null);
  if (fed) {
    const v = m.V(fed[0]) - m.V(fed[1]), bad = back(v) ?? volts(v, fed[2]);
    if (bad && d.joined(p, fed[0], fed[1])) return bad;
  }
  return RULES[p.type]?.(m, p) ?? null;
}

/** a burnt part is charred; mending gives it its colours back */
export function char(part, on) {
  part.model.traverse(o => {
    if (!o.isMesh || !o.material?.color || o.material.visible === false) return;
    const u = o.material.userData;
    if (on && !u.fresh) {
      u.fresh = { color: o.material.color.clone(), glow: o.material.emissiveIntensity };
      o.material.color.multiplyScalar(0.16);
      if (o.material.emissive) o.material.emissiveIntensity = 0;
    } else if (!on && u.fresh) {
      o.material.color.copy(u.fresh.color);
      if (o.material.emissive) o.material.emissiveIntensity = u.fresh.glow;
      delete u.fresh;
    }
  });
}
