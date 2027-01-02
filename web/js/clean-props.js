// Circuit files, shared circuits and gallery circuits come from other people. Every part gets its settings through here
// (createPart in main.js), so the simulator and the side panel only ever see values they know: a colour that exists,
// a number that is a number. Without this a circuit could stop the simulator, or put its own HTML in the panel.
import { CHIPS, LED_COLORS } from './sim.js';

const RANGE = {
  ohms: [0.1, 1e10], volts: [0, 1e6], amps: [0, 1e4], uf: [1e-9, 1e6], mh: [1e-9, 1e6],
  light: [0, 100], moisture: [0, 100], level: [0, 100], gas: [0, 100], humidity: [0, 100], force: [0, 100], flame: [0, 100],
  x: [0, 100], y: [0, 100], bend: [0, 90], temp: [-273, 1000], distance: [0, 1000], pressure: [0, 2000], position: [1, 4],
  value: [0, 99999999],
};
const CHOICES = { slide: ['left', 'right'], common: ['anode', 'cathode'] };
const MODES = ['H', 'L', 'X', 'P'];
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const text = (v, max) => (typeof v === 'string' ? v.slice(0, max) : undefined);
/** the entries of an object that pass, or nothing when it is no object */
const only = (v, ok) => (isObj(v) ? Object.fromEntries(Object.entries(v).filter(([k, x]) => /^[a-z0-9]{1,8}$/i.test(k) && ok(x))) : undefined);

/** settings a part may have besides the ones it starts with */
const EXTRA = {
  label: v => text(v, 80),
  sketch: v => text(v, 100000),
  ideal: v => v === true,
  off: v => v === true,
  pinout: v => (v === 2 ? 2 : undefined),
  names: v => (Array.isArray(v) ? v.slice(0, 16).map(n => text(n, 40) ?? '') : undefined),
  modes: v => only(v, m => MODES.includes(m)),
  pwm: v => only(v, n => Number.isFinite(n) && n >= 0 && n <= 255),
};

function cleanOne(type, key, v, start) {
  if (key === 'color') return Object.hasOwn(LED_COLORS, v) ? v : start;
  if (key === 'chip') return Object.hasOwn(CHIPS, v) && (CHIPS[v].pins === 16) === (type === 'ic16') ? v : start;
  if (CHOICES[key]) return CHOICES[key].includes(v) ? v : start;
  if (typeof start === 'number') {
    if (!Number.isFinite(v)) return start;
    const [low, high] = key === 'turn' ? [0, start === 0.5 ? 1 : 3] : RANGE[key] ?? [-1e6, 1e6];      // a knob goes from 0 to 1, an encoder has 4 steps
    return Math.min(high, Math.max(low, v));
  }
  if (typeof start === 'boolean') return v === true;
  if (typeof start === 'string') return text(v, 500) ?? start;
  return v;                                        // the levers and keys, which createPart checks itself
}

/** @param start the settings a new part of this type has. Returns those, with every usable setting from raw over them */
export function cleanProps(type, raw, start) {
  const out = { ...start };
  if (!isObj(raw)) return out;
  for (const [key, v] of Object.entries(raw)) {
    const value = Object.hasOwn(EXTRA, key) ? EXTRA[key](v) : Object.hasOwn(start, key) ? cleanOne(type, key, v, start[key]) : v;
    if (value !== undefined) out[key] = value;
  }
  return out;
}
