// The symbols the 2D view draws: one per part type, drawn the way a circuit
// diagram draws them. Coordinates are local to the symbol, which is centred on
// (0,0) with y pointing down; the caller rotates and moves the whole symbol.
import { fmtOhms } from '../sim.js';

export const LIGHT = { ink: '#1f2a37', dim: '#5b6b7d', fill: '#ffffff', accent: '#1e78d6', paper: '#f7f9fc', on: '#e8590c' };
export const DARK = { ink: '#e6ecf5', dim: '#9fb0c4', fill: '#141b26', accent: '#4c9bf0', paper: '#0c1018', on: '#ffb454' };

/** lines keep this weight on the screen however far the sheet is zoomed */
export const LINE_PX = 1.6;
const line = (color, width = LINE_PX) => `stroke="${color}" stroke-width="${width}" vector-effect="non-scaling-stroke"`;

const P = (x, y) => ({ x, y });
const f = n => +n.toFixed(2);
const pt = p => `${f(p.x)},${f(p.y)}`;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ln = (a, b, extra = '') => `<line x1="${f(a.x)}" y1="${f(a.y)}" x2="${f(b.x)}" y2="${f(b.y)}" ${extra}/>`;
const pl = (pts, extra = '') => `<polyline points="${pts.map(pt).join(' ')}" ${extra}/>`;
const pg = (pts, extra = '') => `<polygon points="${pts.map(pt).join(' ')}" ${extra}/>`;
const ci = (c, r, extra = '') => `<circle cx="${f(c.x)}" cy="${f(c.y)}" r="${f(r)}" ${extra}/>`;
const rc = (x1, y1, x2, y2, extra = '') => `<rect x="${f(Math.min(x1, x2))}" y="${f(Math.min(y1, y2))}" width="${f(Math.abs(x2 - x1))}" height="${f(Math.abs(y2 - y1))}" ${extra}/>`;

const along = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
const dirOf = (a, b) => { const d = Math.hypot(b.x - a.x, b.y - a.y) || 1; return { x: (b.x - a.x) / d, y: (b.y - a.y) / d }; };
const perp = d => ({ x: -d.y, y: d.x });
const off = (p, n, k) => ({ x: p.x + n.x * k, y: p.y + n.y * k });

function zigzag(a, b, amp = 0.55, n = 6) {
  const d = dirOf(a, b), nn = perp(d);
  const pts = [a];
  for (let i = 1; i <= n; i++) pts.push(off(along(a, b, i / (n + 1)), nn, (i % 2 ? 1 : -1) * amp));
  pts.push(b);
  return pts;
}

/** an arrow head pointing from a towards b */
function arrowHead(a, b, size, extra) {
  const d = dirOf(a, b), nn = perp(d);
  const base = off(b, d, -size);
  return pg([b, off(base, nn, size * 0.45), off(base, nn, -size * 0.45)], extra);
}

const ctxOf = c => ({
  th: c.th,
  ink: `stroke="${c.th.ink}" stroke-width="${LINE_PX}" vector-effect="non-scaling-stroke" fill="none" stroke-linecap="round" stroke-linejoin="round"`,
  solid: `fill="${c.th.ink}" stroke="none"`,
});

const twoPin = (pins, box, prefix, value, body, labels) => ({ prefix, box, pins, value, body: c => body(ctxOf(c), c), labels: labels ? c => labels(ctxOf(c), c) : undefined });

const resistor = twoPin(
  { p1: P(-3, 0), p2: P(3, 0) }, [-3, -1.1, 3, 1.1], 'R',
  p => fmtOhms(p.props?.ohms ?? 330),
  c => ln(P(-3, 0), P(-2, 0), c.ink) + pl(zigzag(P(-2, 0), P(2, 0)), c.ink) + ln(P(2, 0), P(3, 0), c.ink),
);

const led = twoPin(
  { anode: P(-3, 0), cathode: P(3, 0) }, [-3, -1.9, 3, 1.2], 'LED',
  p => p.props?.color ?? 'red',
  (c, o) => {
    const lit = !!o.live?.on && !o.part.burnt;
    const tri = pg([P(-0.9, -0.95), P(-0.9, 0.95), P(0.9, 0)], `${line(c.th.ink)} stroke-linejoin="round" fill="${lit ? c.th.on : 'none'}"`);
    const a1 = P(-0.75, -1.2), b1 = P(0.1, -1.75), a2 = P(0.15, -1.2), b2 = P(1.0, -1.75);
    return ln(P(-3, 0), P(-0.9, 0), c.ink) + tri + ln(P(0.9, -0.95), P(0.9, 0.95), c.ink) + ln(P(0.9, 0), P(3, 0), c.ink)
      + ln(a1, b1, c.ink) + arrowHead(a1, b1, 0.42, c.solid)
      + ln(a2, b2, c.ink) + arrowHead(a2, b2, 0.42, c.solid);
  },
);

const diode = twoPin(
  { anode: P(-3, 0), cathode: P(3, 0) }, [-3, -1.1, 3, 1.1], 'D',
  () => '1N4001',
  c => ln(P(-3, 0), P(-0.9, 0), c.ink)
    + pg([P(-0.9, -0.95), P(-0.9, 0.95), P(0.9, 0)], `${line(c.th.ink)} stroke-linejoin="round" fill="none"`)
    + ln(P(0.9, -0.95), P(0.9, 0.95), c.ink) + ln(P(0.9, 0), P(3, 0), c.ink),
);

const capacitor = twoPin(
  { pos: P(-3, 0), neg: P(3, 0) }, [-3, -1.3, 3, 1.3], 'C',
  p => `${p.props?.uf ?? 100} µF`,
  c => ln(P(-3, 0), P(-0.35, 0), c.ink) + ln(P(-0.35, -1.05), P(-0.35, 1.05), c.ink)
    + ln(P(0.35, -1.05), P(0.35, 1.05), c.ink) + ln(P(0.35, 0), P(3, 0), c.ink),
  () => [{ x: -1.0, y: -0.95, text: '+', size: 0.95 }],
);

const battery = twoPin(
  { pos: P(0, -3), neg: P(0, 3) }, [-1.4, -3, 2.3, 3], 'BT',
  () => '9 V',
  c => ln(P(0, -3), P(0, -0.35), c.ink) + ln(P(-1.15, -0.35), P(1.15, -0.35), c.ink)
    + ln(P(-0.6, 0.35), P(0.6, 0.35), c.ink) + ln(P(0, 0.35), P(0, 3), c.ink),
  () => [{ x: 1.6, y: -0.6, text: '+', size: 1 }],
);

const supply = twoPin(
  { pos: P(0, -3), neg: P(0, 3) }, [-1.6, -3, 1.6, 3], 'PS',
  p => `${p.props?.volts ?? 5} V`,
  c => ln(P(0, -3), P(0, -1.5), c.ink) + ci(P(0, 0), 1.5, c.ink) + ln(P(0, 1.5), P(0, 3), c.ink),
  () => [{ x: 0, y: -0.72, text: '+', size: 1.1 }, { x: 0, y: 0.78, text: '−', size: 1.1 }],
);

const isource = twoPin(
  { pos: P(0, -3), neg: P(0, 3) }, [-1.6, -3, 1.6, 3], 'I',
  p => `${+(p.props?.amps ?? 0.02)} A`,
  c => ln(P(0, -3), P(0, -1.5), c.ink) + ci(P(0, 0), 1.5, c.ink) + ln(P(0, 1.5), P(0, 3), c.ink)
    + ln(P(0, 0.85), P(0, -0.85), c.ink) + arrowHead(P(0, 0.85), P(0, -0.85), 0.5, c.solid),
);

const buzzer = twoPin(
  { pos: P(-3, 0), neg: P(3, 0) }, [-3, -1.5, 3, 1.5], 'BZ',
  () => null,
  c => ln(P(-3, 0), P(-1.3, 0), c.ink) + ci(P(0, 0), 1.3, c.ink) + ln(P(1.3, 0), P(3, 0), c.ink),
  () => [{ x: 0, y: 0.05, text: '♪', size: 1.3 }],
);

const motor = twoPin(
  { pos: P(-3, 0), neg: P(3, 0) }, [-3, -1.5, 3, 1.5], 'M',
  () => null,
  c => ln(P(-3, 0), P(-1.4, 0), c.ink) + ci(P(0, 0), 1.4, c.ink) + ln(P(1.4, 0), P(3, 0), c.ink),
  () => [{ x: 0, y: 0.05, text: 'M', size: 1.25 }],
);

const slideSwitch = twoPin(
  { left: P(-3, -1), right: P(3, -1), common: P(0, 2) }, [-3.4, -2.2, 3.4, 2.8], 'SW',
  () => null,
  (c, o) => {
    const a = P(-1.5, -1), b = P(1.5, -1), m = P(0, 1.5);
    return ln(P(-3, -1), a, c.ink) + ln(P(3, -1), b, c.ink) + ln(P(0, 2), m, c.ink)
      + ci(a, 0.28, c.ink) + ci(b, 0.28, c.ink) + ci(m, 0.28, c.ink)
      + ln(m, (o.part.props?.slide ?? 'left') === 'left' ? a : b, c.ink);
  },
);

const pushbutton = twoPin(
  { '1a': P(-3, 0), '1b': P(-3, 0), '2a': P(3, 0), '2b': P(3, 0) }, [-3.4, -2, 3.4, 1.4], 'S',
  () => null,
  (c, o) => {
    const a = P(-1.3, 0), b = P(1.3, 0);
    let s = ln(P(-3, 0), a, c.ink) + ln(P(3, 0), b, c.ink) + ci(a, 0.28, c.ink) + ci(b, 0.28, c.ink);
    if (o.part.props?.pressed) s += ln(a, b, c.ink);
    else s += ln(P(-1.3, -0.85), P(1.3, -0.85), c.ink) + ln(P(0, -0.85), P(0, -1.5), c.ink) + ln(P(-0.55, -1.5), P(0.55, -1.5), c.ink);
    return s;
  },
);

const pot = twoPin(
  { end1: P(-3, 0), end2: P(3, 0), wiper: P(0, -3) }, [-3.4, -3, 3.4, 1.2], 'RV',
  p => fmtOhms(p.props?.ohms ?? 10000),
  c => ln(P(-3, 0), P(-2, 0), c.ink) + pl(zigzag(P(-2, 0), P(2, 0)), c.ink) + ln(P(2, 0), P(3, 0), c.ink)
    + ln(P(0, -3), P(0, -1.05), c.ink) + arrowHead(P(0, -3), P(0, -0.8), 0.45, c.solid),
);

const transistor = type => twoPin(
  { b: P(-3, 0), c: P(1.2, -3), e: P(1.2, 3) }, [-3, -3.2, 2.9, 3.2], 'Q',
  () => (type === 'npn' ? '2N2222' : '2N3906'),
  c => {
    const col = [P(-1, -0.75), P(1.2, -2.2), P(1.2, -3)];
    const emi = [P(-1, 0.75), P(1.2, 2.2), P(1.2, 3)];
    return ln(P(-3, 0), P(-1, 0), c.ink) + ln(P(-1, -1.5), P(-1, 1.5), c.ink)
      + pl(col, c.ink) + pl(emi, c.ink) + ci(P(0.35, 0), 2.45, c.ink)
      + (type === 'npn' ? arrowHead(emi[0], emi[1], 0.5, c.solid) : arrowHead(emi[1], emi[0], 0.5, c.solid));
  },
);

const servo = twoPin(
  { vcc: P(-4, -2), gnd: P(-4, 0), sig: P(-4, 2) }, [-4, -3.2, 3.4, 3.2], 'SV',
  () => null,
  c => rc(-3, -3, 3, 3, c.ink) + [-2, 0, 2].map(y => ln(P(-4, y), P(-3, y), c.ink)).join(''),
  () => [
    { x: -2.55, y: -2, text: 'V+', size: 0.7 }, { x: -2.55, y: 0, text: 'GND', size: 0.7 }, { x: -2.55, y: 2, text: 'SIG', size: 0.7 },
    { x: 1.05, y: 0, text: 'SERVO', size: 0.9 },
  ],
);

/** a DIP package: pins 1..n down the left, 2n..n+1 down the right, like the real chip */
const chip = n => {
  const per = n / 2;
  const pins = {};
  for (let i = 1; i <= per; i++) pins[String(i)] = P(-4, i - 1 - (per - 1) / 2);
  for (let j = 0; j < per; j++) pins[String(n - j)] = P(4, j - (per - 1) / 2);
  const top = -(per - 1) / 2 - 0.9, bottom = (per - 1) / 2 + 0.9;
  return {
    prefix: 'U',
    box: [-4, top - 0.3, 4, bottom + 0.3],
    pins,
    hideValue: true,                 // the chip name is written inside the outline
    value: p => p.props?.chip ?? null,
    body: c => {
      const k = ctxOf(c);
      let s = rc(-3, top, 3, bottom, k.ink) + `<path d="M -0.6 ${f(top)} A 0.6 0.6 0 0 0 0.6 ${f(top)}" ${k.ink}/>`;
      for (const p of Object.values(pins)) s += ln(p, P(Math.sign(p.x) * 3, p.y), k.ink);
      return s;
    },
    labels: c => [
      ...Object.entries(pins).map(([name, p]) => ({ x: p.x < 0 ? -2.35 : 2.35, y: p.y, text: name, size: 0.62 })),
      { x: 0, y: 0, text: String(c.part.props?.chip ?? ''), size: 1 },
    ],
  };
};

const dip = n => {
  const pins = {};
  for (let i = 1; i <= n; i++) pins[String(i)] = P(-4, i - 1 - (n - 1) / 2);
  for (let j = 0; j < n; j++) pins[String(2 * n - j)] = P(4, j - (n - 1) / 2);
  const top = -(n - 1) / 2 - 0.9, bottom = (n - 1) / 2 + 0.9;
  return {
    prefix: 'DIP',
    box: [-4, top - 0.3, 4, bottom + 0.3],
    pins,
    value: () => null,
    body: c => {
      const k = ctxOf(c);
      const on = c.part.props?.on ?? [];
      let s = rc(-3, top, 3, bottom, k.ink);
      for (let i = 0; i < n; i++) {
        const y = i - (n - 1) / 2;
        const a = P(-1.6, y), b = P(1.6, y);
        s += ln(P(-4, y), a, k.ink) + ln(P(4, y), b, k.ink) + ci(a, 0.22, k.ink) + ci(b, 0.22, k.ink);
        s += on[i] ? ln(a, b, k.ink) : ln(a, P(1.45, y - 0.55), k.ink);
      }
      return s;
    },
    labels: () => Object.entries(pins).map(([name, p]) => ({ x: p.x < 0 ? -2.35 : 2.35, y: p.y, text: name, size: 0.6 })),
  };
};

const SEG_ORDER = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'dp'];
const sevenseg = (() => {
  const pins = {};
  SEG_ORDER.forEach((s, i) => { pins[s] = P(-4, i - 3.5); });
  pins.com = P(4, 0);
  pins.com2 = P(4, 0);
  return {
    prefix: 'DS',
    box: [-4, -4.2, 4, 4.2],
    pins,
    value: p => (p.props?.common === 'anode' ? 'CA' : 'CC'),
    body: c => {
      const k = ctxOf(c);
      const cx = 0.75, cy = 0, w = 1.9, h = 3.6;
      const l = cx - w / 2, r = cx + w / 2, t = cy - h / 2, b = cy + h / 2, m = cy;
      const segs = {
        a: [P(l, t), P(r, t)], b: [P(r, t), P(r, m)], c: [P(r, m), P(r, b)], d: [P(l, b), P(r, b)],
        e: [P(l, m), P(l, b)], f: [P(l, t), P(l, m)], g: [P(l, m), P(r, m)],
      };
      let s = rc(-3, -4, 3, 4, k.ink);
      for (const [name, p] of Object.entries(pins)) s += ln(p, P(Math.sign(p.x) * 3, p.y), k.ink);
      for (const [name, [a, b2]] of Object.entries(segs)) {
        const lit = (c.live?.segs?.[name] ?? 0) > 0;
        s += ln(a, b2, `${line(lit ? k.th.on : k.th.dim, lit ? 2.8 : 1.2)} stroke-linecap="round"`);
      }
      const dp = (c.live?.segs?.dp ?? 0) > 0;
      s += ci(P(r + 0.5, b), 0.26, `fill="${dp ? k.th.on : 'none'}" ${line(dp ? k.th.on : k.th.dim, 1.2)}`);
      return s;
    },
    labels: () => [
      ...SEG_ORDER.map((s, i) => ({ x: -2.35, y: i - 3.5, text: s, size: 0.7 })),
      { x: 2.2, y: 0, text: 'COM', size: 0.62 },
    ],
  };
})();

/** an Arduino Uno: two header rows of pins around a labelled board outline */
const arduino = (() => {
  const pins = {};
  for (let i = 0; i <= 13; i++) pins[`d${i}`] = P(-6.5 + i, -6.6);
  for (let i = 0; i <= 5; i++) pins[`a${i}`] = P(-6.5 + i, 6.6);
  ['vin', 'gnd', '5v', '3v3'].forEach((name, i) => { pins[name] = P(1 + i, 6.6); });
  return {
    prefix: 'A',
    box: [-7.5, -5.5, 7.5, 5.5],
    pins,
    hideValue: true,
    value: () => null,
    body: c => {
      const k = ctxOf(c);
      let s = rc(-7.5, -5.5, 7.5, 5.5, k.ink) + rc(-6.9, -4.9, 6.9, 4.9, `${line(k.th.dim, 1)} fill="none" stroke-dasharray="0.6 0.5"`);
      for (const p of Object.values(pins)) s += ln(p, P(p.x, Math.sign(p.y) * 5.5), k.ink);
      return s;
    },
    labels: () => [
      ...Array.from({ length: 14 }, (_, i) => ({ x: -6.5 + i, y: -4.35, text: `D${i}`, size: 0.44 })),
      ...Array.from({ length: 6 }, (_, i) => ({ x: -6.5 + i, y: 4.35, text: `A${i}`, size: 0.44 })),
      ...['VIN', 'GND', '5V', '3V3'].map((text, i) => ({ x: 1 + i, y: 4.35, text, size: 0.36 })),
      { x: 0.4, y: -0.4, text: 'ARDUINO UNO', size: 1.05 },
      { x: 0.4, y: 0.9, text: 'USB · 5 V', size: 0.6 },
    ],
  };
})();


const diodeShape = (c, { bar }) => ln(P(-3, 0), P(-0.9, 0), c.ink)
  + pg([P(-0.9, -0.95), P(-0.9, 0.95), P(0.9, 0)], `${line(c.th.ink)} stroke-linejoin="round" fill="none"`)
  + bar + ln(P(0.9, 0), P(3, 0), c.ink);

const zener = twoPin(
  { anode: P(-3, 0), cathode: P(3, 0) }, [-3, -1.2, 3, 1.2], 'ZD',
  p => `${p.props?.volts ?? 5.1} V`,
  c => diodeShape(c, { bar: pl([P(1.35, -1.0), P(0.9, -0.62), P(0.9, 0.62), P(0.45, 1.0)], c.ink) }),
);

const schottky = twoPin(
  { anode: P(-3, 0), cathode: P(3, 0) }, [-3, -1.2, 3, 1.2], 'SD',
  () => '0.3 V',
  c => diodeShape(c, { bar: pl([P(1.35, -1.02), P(0.9, -1.02), P(0.9, 1.02), P(0.45, 1.02)], c.ink) }),
);

const fuse = twoPin(
  { p1: P(-3, 0), p2: P(3, 0) }, [-3, -1.1, 3, 1.1], 'F',
  p => `${p.props?.amps ?? 0.5} A`,
  c => ln(P(-3, 0), P(-1.8, 0), c.ink) + rc(-1.8, -0.85, 1.8, 0.85, c.ink) + ln(P(-1.8, 0), P(1.8, 0), c.ink) + ln(P(1.8, 0), P(3, 0), c.ink),
);

const ldr = twoPin(
  { p1: P(-3, 0), p2: P(3, 0) }, [-3, -1.9, 3, 1.3], 'LDR',
  p => `${p.props?.light ?? 50}% light`,
  c => ln(P(-3, 0), P(-1.8, 0), c.ink) + rc(-1.8, -0.85, 1.8, 0.85, c.ink) + ln(P(1.8, 0), P(3, 0), c.ink)
    + ln(P(2.3, -2.1), P(0.9, -0.8), c.ink) + arrowHead(P(2.3, -2.1), P(0.8, -0.7), 0.42, c.solid)
    + ln(P(3.2, -1.2), P(1.8, 0.1), c.ink) + arrowHead(P(3.2, -1.2), P(1.7, 0.2), 0.42, c.solid),
);

const thermistor = twoPin(
  { p1: P(-3, 0), p2: P(3, 0) }, [-3, -1.5, 3, 1.5], 'TH',
  p => `${p.props?.temp ?? 25} °C`,
  c => ln(P(-3, 0), P(-1.8, 0), c.ink) + rc(-1.8, -0.85, 1.8, 0.85, c.ink) + ln(P(1.8, 0), P(3, 0), c.ink)
    + pl([P(2.1, -1.6), P(-0.9, 1.5), P(-1.9, 1.5)], c.ink),
);

const ceramic = twoPin(
  { p1: P(-3, 0), p2: P(3, 0) }, [-3, -1.3, 3, 1.3], 'C',
  p => `${p.props?.uf ?? 0.1} µF`,
  c => ln(P(-3, 0), P(-0.35, 0), c.ink) + ln(P(-0.35, -1.1), P(-0.35, 1.1), c.ink)
    + ln(P(0.35, -1.1), P(0.35, 1.1), c.ink) + ln(P(0.35, 0), P(3, 0), c.ink),
);

const inductor = twoPin(
  { p1: P(-3, 0), p2: P(3, 0) }, [-3, -1.3, 3, 1.2], 'L',
  p => `${p.props?.mh ?? 10} mH`,
  c => ln(P(-3, 0), P(-1.8, 0), c.ink) + ln(P(1.8, 0), P(3, 0), c.ink)
    + `<path d="M -1.8 0 a 0.45 0.45 0 0 1 0.9 0 a 0.45 0.45 0 0 1 0.9 0 a 0.45 0.45 0 0 1 0.9 0 a 0.45 0.45 0 0 1 0.9 0" ${c.ink} fill="none"/>`,
);

const mosfet = twoPin(
  { g: P(-3, 0), d: P(1.2, -3), s: P(1.2, 3) }, [-3, -3.2, 2.9, 3.2], 'Q',
  () => 'N-MOS',
  c => {
    const gate = pl([P(-3, 0), P(-1.6, 0)], c.ink) + ln(P(-1.6, -1.1), P(-1.6, 1.1), c.ink);
    const ch1 = ln(P(-1.05, -1.25), P(-1.05, -0.65), c.ink);
    const ch2 = ln(P(-1.05, -0.3), P(-1.05, 0.3), c.ink);
    const ch3 = ln(P(-1.05, 0.65), P(-1.05, 1.25), c.ink);
    const drain = pl([P(1.2, -3), P(1.2, -1.0), P(-1.05, -1.0)], c.ink);
    const source = pl([P(-1.05, 1.0), P(1.2, 1.0), P(1.2, 3)], c.ink);
    const arrow = ln(P(-1.05, 0), P(0.25, 0), c.ink) + arrowHead(P(0.25, 0), P(-0.4, 0), 0.42, c.solid);
    return gate + ch1 + ch2 + ch3 + drain + source + arrow;
  },
);


const crystal = twoPin(
  { p1: P(-3, 0), p2: P(3, 0) }, [-3, -1.5, 3, 1.5], 'Y',
  () => '16 MHz',
  c => ln(P(-3, 0), P(-0.85, 0), c.ink) + ln(P(-0.85, -1.25), P(-0.85, 1.25), c.ink)
    + rc(-0.55, -1.05, 0.55, 1.05, c.ink) + ln(P(0.85, -1.25), P(0.85, 1.25), c.ink) + ln(P(0.85, 0), P(3, 0), c.ink),
);

const regulatorBody = labelsFn => c => {
  const k = ctxOf(c);
  let s = rc(-2, -1.7, 2, 1.8, k.ink);
  for (const p of Object.values(labelsFn)) s += ln(p, P(p.x < 0 ? -2 : p.x > 0 ? 2 : 0, p.x === 0 ? 1.8 : p.y), k.ink);
  return s;
};
const regulatorPins = { in: P(-3, 0), gnd: P(0, 3), out: P(3, 0) };
const lm317Pins = { in: P(-3, 0), adj: P(0, 3), out: P(3, 0) };
const regulator = {
  prefix: 'VR', box: [-3, -2, 3, 3.2], pins: regulatorPins, hideValue: true,
  value: () => '5 V',
  body: c => { const k = ctxOf(c); return rc(-2, -1.7, 2, 1.8, k.ink)
    + ln(regulatorPins.in, P(-2, 0), k.ink) + ln(regulatorPins.gnd, P(0, 1.8), k.ink) + ln(regulatorPins.out, P(2, 0), k.ink); },
  labels: () => [{ x: 0, y: 0, text: '7805', size: 0.9 }],
};
const lm317 = {
  prefix: 'VR', box: [-3, -2, 3, 3.2], pins: lm317Pins, hideValue: true,
  value: p => `${p.props?.volts ?? 5} V`,
  body: c => { const k = ctxOf(c); return rc(-2, -1.7, 2, 1.8, k.ink)
    + ln(lm317Pins.in, P(-2, 0), k.ink) + ln(lm317Pins.adj, P(0, 1.8), k.ink) + ln(lm317Pins.out, P(2, 0), k.ink); },
  labels: () => [{ x: 0, y: 0, text: 'LM317', size: 0.9 }, { x: 0, y: 1.1, text: 'ADJ', size: 0.55 }],
};
const lm358 = (() => {
  const pins = {};
  for (let i = 0; i < 4; i++) pins[String(i + 1)] = P(-4, i - 1.5);
  for (let i = 0; i < 4; i++) pins[String(8 - i)] = P(4, i - 1.5);
  const top = -2.4, bottom = 2.4;
  return {
    prefix: 'U', box: [-4, top - 0.3, 4, bottom + 0.3], pins, hideValue: true,
    value: () => 'LM358',
    body: c => {
      const k = ctxOf(c);
      let s = rc(-3, top, 3, bottom, k.ink);
      for (const p of Object.values(pins)) s += ln(p, P(Math.sign(p.x) * 3, p.y), k.ink);
      return s;
    },
    labels: () => [
      ...Object.entries(pins).map(([n, p]) => ({ x: p.x < 0 ? -2.3 : 2.3, y: p.y, text: n, size: 0.6 })),
      { x: 0, y: 0, text: 'LM358', size: 0.95 },
    ],
  };
})();


const rgbled = (() => {
  const pins = { r: P(-3, -1.7), g: P(-3, 0), b: P(-3, 1.7), k: P(3, 0) };
  const rows = [-1.7, 0, 1.7];
  return {
    prefix: 'D', box: [-3, -2.5, 3, 2.5], pins, hideValue: true,
    value: p => p.props?.color ?? 'RGB',
    body: c => {
      const k = ctxOf(c);
      let s = '';
      for (const y of rows) {
        s += ln(P(-3, y), P(-1.8, y), k.ink)
          + pg([P(-1.8, y - 0.42), P(-1.8, y + 0.42), P(-0.9, y)], `${line(k.th.ink)} stroke-linejoin="round" fill="none"`)
          + ln(P(-0.9, y), P(0.9, y), k.ink);
      }
      s += ln(P(0.9, -1.7), P(0.9, 1.7), k.ink) + ln(P(0.9, 0), P(3, 0), k.ink);
      return s;
    },
    labels: () => [
      { x: -2.45, y: -1.7, text: 'r', size: 0.62 }, { x: -2.45, y: 0, text: 'g', size: 0.62 },
      { x: -2.45, y: 1.7, text: 'b', size: 0.62 }, { x: 2.45, y: 0, text: 'k', size: 0.62 },
    ],
  };
})();

const sensorSym = (tag, prefix) => ({
  prefix, box: [-3, -2, 3, 2], pins: { vcc: P(-3, -1), gnd: P(-3, 1), out: P(3, 0) }, hideValue: true,
  value: () => tag,
  body: c => {
    const k = ctxOf(c);
    return rc(-2, -1.5, 2, 1.5, k.ink)
      + ln(P(-3, -1), P(-2, -1), k.ink) + ln(P(-3, 1), P(-2, 1), k.ink) + ln(P(2, 0), P(3, 0), k.ink);
  },
  labels: () => [
    { x: -1.45, y: -1, text: 'VCC', size: 0.56 }, { x: -1.45, y: 1, text: 'GND', size: 0.56 },
    { x: 1.45, y: 0, text: 'OUT', size: 0.56 }, { x: 0, y: 0.55, text: tag, size: 0.8 },
  ],
});
const pir = sensorSym('PIR', 'S');
const ir = sensorSym('IR', 'S');
const sound = sensorSym('MIC', 'S');
const soil = sensorSym('SOIL', 'S');


const relaySym = {
  prefix: 'K', box: [-4, -3, 4, 3],
  pins: { vcc: P(-4, -2), gnd: P(-4, 0), in: P(-4, 2), com: P(4, 2), no: P(4, 0), nc: P(4, -2) },
  hideValue: true, value: () => 'RELAY',
  body: c => {
    const k = ctxOf(c);
    let s = rc(-2.7, -0.6, 1.7, 1.2, k.ink);
    s += ln(P(-4, -2), P(-2.7, -2), k.ink) + ln(P(-2.7, 0), P(-4, 0), k.ink) + ln(P(-4, 2), P(-2.7, 2), k.ink);
    const m = P(2.2, 1.6);
    s += ln(P(4, 2), m, k.ink) + ci(m, 0.28, k.ink) + ln(m, P(3, -2), k.ink);
    s += ci(P(4, 0), 0.28, k.ink) + ln(P(4, 0), P(3.2, 0), k.ink);
    return s;
  },
  labels: () => [
    { x: -3.1, y: -2, text: 'VCC', size: 0.52 }, { x: -3.2, y: 0, text: 'GND', size: 0.52 }, { x: -3.4, y: 2, text: 'IN', size: 0.52 },
    { x: 3.1, y: 2, text: 'COM', size: 0.52 }, { x: 3.35, y: 0, text: 'NO', size: 0.52 }, { x: 3.1, y: -2, text: 'NC', size: 0.52 },
    { x: -0.5, y: 1.55, text: 'RELAY', size: 0.5 },
  ],
};
const hall = sensorSym('HALL', 'U');
const captouch = sensorSym('TOUCH', 'U');
const mq2 = {
  prefix: 'U', box: [-4, -2.2, 4, 2.2],
  pins: { vcc: P(-4, -1.5), gnd: P(-4, 1.5), do: P(4, -1.5), ao: P(4, 1.5) },
  hideValue: true, value: () => 'MQ-2',
  body: c => {
    const k = ctxOf(c);
    return rc(-2.6, -1.6, 2.6, 1.6, k.ink)
      + ln(P(-4, -1.5), P(-2.6, -1.5), k.ink) + ln(P(-4, 1.5), P(-2.6, 1.5), k.ink)
      + ln(P(2.6, -1.5), P(4, -1.5), k.ink) + ln(P(2.6, 1.5), P(4, 1.5), k.ink)
      + ci(P(0, 0), 0.75, k.ink);
  },
  labels: () => [
    { x: -1.9, y: -1.5, text: 'VCC', size: 0.5 }, { x: -1.9, y: 1.5, text: 'GND', size: 0.5 },
    { x: 2.05, y: -1.5, text: 'DO', size: 0.5 }, { x: 2.05, y: 1.5, text: 'AO', size: 0.5 },
    { x: 0, y: 0, text: 'MQ-2', size: 0.62 },
  ],
};


const irled = twoPin(
  { anode: P(-3, 0), cathode: P(3, 0) }, [-3, -1.9, 3, 1.2], 'D',
  () => 'IR',
  (c, o) => {
    const lit = !!o.live?.on && !o.part.burnt;
    const tri = pg([P(-0.9, -0.95), P(-0.9, 0.95), P(0.9, 0)], `${line(c.th.ink)} stroke-linejoin="round" fill="${lit ? c.th.on : 'none'}"`);
    const a1 = P(-0.75, -1.2), b1 = P(0.1, -1.75), a2 = P(0.15, -1.2), b2 = P(1.0, -1.75);
    return ln(P(-3, 0), P(-0.9, 0), c.ink) + tri + ln(P(0.9, -0.95), P(0.9, 0.95), c.ink) + ln(P(0.9, 0), P(3, 0), c.ink)
      + ln(a1, b1, c.ink) + arrowHead(a1, b1, 0.42, c.solid)
      + ln(a2, b2, c.ink) + arrowHead(a2, b2, 0.42, c.solid);
  },
);
const photodiode = twoPin(
  { anode: P(-3, 0), cathode: P(3, 0) }, [-3, -2.2, 3, 1.2], 'D',
  () => 'PD',
  c => {
    const a1 = P(2.7, -1.9), b1 = P(1.4, -0.9), a2 = P(1.5, -2.3), b2 = P(0.2, -1.3);
    return ln(P(-3, 0), P(-0.9, 0), c.ink)
      + pg([P(-0.9, -0.95), P(-0.9, 0.95), P(0.9, 0)], `${line(c.th.ink)} stroke-linejoin="round" fill="none"`)
      + ln(P(0.9, -0.95), P(0.9, 0.95), c.ink) + ln(P(0.9, 0), P(3, 0), c.ink)
      + ln(a1, b1, c.ink) + arrowHead(a1, b1, 0.42, c.solid)
      + ln(a2, b2, c.ink) + arrowHead(a2, b2, 0.42, c.solid);
  },
);
const abuzzer = twoPin(
  { pos: P(-3, 0), neg: P(3, 0) }, [-3, -1.5, 3, 1.5], 'BZ',
  () => 'active',
  c => ln(P(-3, 0), P(-1.3, 0), c.ink) + ci(P(0, 0), 1.3, c.ink) + ln(P(1.3, 0), P(3, 0), c.ink),
  () => [{ x: 0, y: 0.05, text: 'A', size: 1.2 }],
);
const vibmotor = twoPin(
  { pos: P(-3, 0), neg: P(3, 0) }, [-3, -1.5, 3, 1.5], 'M',
  () => 'vib',
  c => ln(P(-3, 0), P(-1.4, 0), c.ink) + ci(P(0, 0), 1.4, c.ink) + ln(P(1.4, 0), P(3, 0), c.ink) + ci(P(0.55, -0.55), 0.32, c.solid),
  () => [{ x: -0.25, y: 0.05, text: 'M', size: 1.15 }],
);
const solenoid = twoPin(
  { pos: P(-3, 0), neg: P(3, 0) }, [-3, -2, 3, 1.6], 'L',
  () => 'solenoid',
  c => ln(P(-3, 0), P(-2, 0), c.ink) + pl(zigzag(P(-2, 0), P(2, 0), 0.55, 6), c.ink) + ln(P(2, 0), P(3, 0), c.ink)
    + ln(P(0, -1.9), P(0, -0.9), c.ink) + arrowHead(P(0, -1.9), P(0, -0.7), 0.5, c.solid),
);


const keypadSym = {
  prefix: 'KP', box: [-3, -3, 3, 3],
  pins: { r1: P(-4, -2.4), r2: P(-4, -0.8), r3: P(-4, 0.8), r4: P(-4, 2.4), c1: P(4, -2.4), c2: P(4, -0.8), c3: P(4, 0.8), c4: P(4, 2.4) },
  hideValue: true, value: () => '4×4 KEYPAD',
  body: c => {
    const k = ctxOf(c);
    const keys = c.part.props?.keys ?? [];
    const rows = [-1.6, -0.55, 0.55, 1.6], cols = [-1.6, -0.55, 0.55, 1.6];
    let s = rc(-2.3, -2.7, 2.3, 2.7, k.ink);
    for (const pin of [['r1', -2.4], ['r2', -0.8], ['r3', 0.8], ['r4', 2.4]]) s += ln(P(-4, pin[1]), P(-2.3, pin[1]), k.ink);
    for (const pin of [['c1', -2.4], ['c2', -0.8], ['c3', 0.8], ['c4', 2.4]]) s += ln(P(4, pin[1]), P(2.3, pin[1]), k.ink);
    for (const y of rows) s += ln(P(-1.6, y), P(1.6, y), k.ink);
    for (const x of cols) s += ln(P(x, -1.6), P(x, 1.6), k.ink);
    for (let r = 0; r < 4; r++) for (let cI = 0; cI < 4; cI++) {
      const on = keys[r * 4 + cI];
      s += ci(P(cols[cI], rows[r]), 0.26, on ? `fill="${c.th.on}" stroke="${c.th.on}"` : `fill="${c.th.fill}" stroke="${c.th.ink}" stroke-width="1.2"`);
    }
    return s;
  },
  labels: () => [
    { x: 0, y: 3.75, text: '4×4 KEYPAD', size: 0.72 },
    { x: -2.75, y: -2.4, text: 'R1', size: 0.42 }, { x: -2.75, y: -0.8, text: 'R2', size: 0.42 },
    { x: -2.75, y: 0.8, text: 'R3', size: 0.42 }, { x: -2.75, y: 2.4, text: 'R4', size: 0.42 },
    { x: 2.75, y: -2.4, text: 'C1', size: 0.42 }, { x: 2.75, y: -0.8, text: 'C2', size: 0.42 },
    { x: 2.75, y: 0.8, text: 'C3', size: 0.42 }, { x: 2.75, y: 2.4, text: 'C4', size: 0.42 },
  ],
};
const rotarySym = {
  prefix: 'SW', box: [-4, -2.6, 4, 2.6],
  pins: { common: P(-4, 0), '1': P(4, -2.2), '2': P(4, -0.75), '3': P(4, 0.75), '4': P(4, 2.2) },
  hideValue: true, value: () => 'ROTARY',
  body: c => {
    const k = ctxOf(c);
    const pos = String(Math.max(1, Math.min(4, Math.round(c.part.props?.position ?? 1))));
    const com = P(-1.9, 0), cts = { '1': P(1.9, -1.6), '2': P(1.9, -0.55), '3': P(1.9, 0.55), '4': P(1.9, 1.6) };
    let s = ci(P(0, 0), 2.05, k.ink);
    s += ln(P(-4, 0), com, k.ink) + ci(com, 0.26, k.ink);
    for (const [n, pt] of Object.entries(cts)) {
      const pin = P(4, parseFloat(n) <= 2 ? (parseFloat(n) === 1 ? -2.2 : -0.75) : (n === '3' ? 0.75 : 2.2));
      s += ln(pt, pin, k.ink) + ci(pt, 0.22, k.ink);
    }
    s += ln(com, cts[pos], k.ink);
    return s;
  },
  labels: () => [
    { x: 2.05, y: -1.6, text: '1', size: 0.5 }, { x: 2.05, y: -0.55, text: '2', size: 0.5 },
    { x: 2.05, y: 0.55, text: '3', size: 0.5 }, { x: 2.05, y: 1.6, text: '4', size: 0.5 },
    { x: 0, y: 3.7, text: 'ROTARY', size: 0.72 },
  ],
};


function modSym(pins, title, w = 3.4) {
  const left = pins.slice(0, Math.ceil(pins.length / 2));
  const right = pins.slice(Math.ceil(pins.length / 2));
  const rows = Math.max(left.length, right.length);
  const half = Math.max(1.4, (rows - 1) * 0.55 + 0.7);
  const map = {};
  left.forEach((np, i) => { map[np] = P(-(w + 1), (i - (left.length - 1) / 2) * 1.1); });
  right.forEach((np, i) => { map[np] = P(w + 1, (i - (right.length - 1) / 2) * 1.1); });
  return {
    prefix: 'U', box: [-w, -half, w, half], pins: map, hideValue: true, value: () => title,
    body: c => {
      const k = ctxOf(c);
      let out = rc(-w, -half, w, half, k.ink);
      for (const pt of Object.values(map)) out += ln(pt, P(Math.sign(pt.x) * w, pt.y), k.ink);
      return out;
    },
    labels: () => [
      ...Object.entries(map).map(([np, pt]) => ({ x: pt.x > 0 ? w - 0.5 : -(w - 0.5), y: pt.y, text: String(np).toUpperCase(), size: 0.4 })),
      { x: 0, y: half + 0.75, text: title, size: 0.62 },
    ],
  };
}
const mod = (type, pins, title, w) => ({ [type]: modSym(pins, title, w) });
const MOD_SYMBOLS = Object.assign({},
  mod('hcsr04', ['vcc', 'trig', 'echo', 'gnd'], 'HC-SR04'),
  mod('dht11', ['vcc', 'gnd', 'out'], 'DHT11'),
  mod('bmp280', ['vcc', 'gnd', 'sda', 'scl'], 'BMP280'),
  mod('ds18b20', ['vcc', 'gnd', 'out'], 'DS18B20'),
  mod('rotaryencoder', ['vcc', 'gnd', 'clk', 'dt', 'sw'], 'ENCODER'),
  mod('joystick', ['vcc', 'gnd', 'vrx', 'vry', 'sw'], 'JOYSTICK'),
  mod('rfid', ['vcc', 'gnd', 'sda', 'sck', 'mosi', 'miso', 'irq', 'rst'], 'RC522'),
  mod('hcsr501', ['vcc', 'gnd', 'out'], 'HC-SR501'),
  mod('hc05', ['vcc', 'gnd', 'txd', 'rxd', 'state', 'en'], 'HC-05'),
  mod('nrf24', ['gnd', 'vcc', 'ce', 'csn', 'sck', 'mosi', 'miso', 'irq'], 'NRF24L01'),
  mod('ds3231', ['32k', 'sqw', 'scl', 'sda', 'vcc', 'gnd'], 'DS3231'),
  mod('microsd', ['vcc', 'gnd', 'cs', 'mosi', 'clk', 'miso'], 'MICROSD'),
  mod('lcd1602', ['vcc', 'gnd', 'sda', 'scl'], 'LCD 16x2'),
  mod('lcd2004', ['vcc', 'gnd', 'sda', 'scl'], 'LCD 20x4'),
  mod('oled096', ['vcc', 'gnd', 'sda', 'scl'], 'OLED 0.96'),
  mod('oled130', ['vcc', 'gnd', 'sda', 'scl'], 'OLED 1.3'),
  mod('tft24', ['vcc', 'gnd', 'sda', 'scl'], 'TFT 2.4'),
  mod('tft35', ['vcc', 'gnd', 'sda', 'scl'], 'TFT 3.5'),
  mod('nokia5110', ['vcc', 'gnd', 'sda', 'scl'], 'NOKIA 5110'),
  mod('epaper', ['vcc', 'gnd', 'sda', 'scl'], 'E-PAPER'),
  mod('stepper', ['common', 'a', 'b', 'c', 'd'], 'STEPPER'),
  mod('bldc', ['a', 'b', 'c'], 'BLDC'),
  mod('neopixel', ['vcc', 'gnd', 'din'], 'NEOPIXEL'),
  mod('l298n', ['vcc', 'gnd', 'ena', 'in1', 'in2', 'enb', 'in3', 'in4', 'out1', 'out2', 'out3', 'out4'], 'L298N', 4.2),
  mod('bbps', ['gnd', '3v3', '5v'], 'PWR MODULE'),
);
const seg4Sym = modSym(['d1', 'd2', 'd3', 'd4', 'a', 'b', 'c', 'd', 'e', 'f', 'g', 'dp'], '4-DIGIT 7-SEG', 4.2);
const matrixSym = modSym([...Array.from({ length: 8 }, (_, i) => `r${i + 1}`), ...Array.from({ length: 8 }, (_, i) => `c${i + 1}`)], '8x8 MATRIX', 4.2);
const transformerSym = {
  prefix: 'T', box: [-3, -2.2, 3, 2.2],
  pins: { pri1: P(-4, -1.1), pri2: P(-4, 1.1), sec1: P(4, -1.1), sec2: P(4, 1.1) },
  hideValue: true, value: () => 'TRANSFORMER',
  body: c => {
    const k = ctxOf(c);
    let out = rc(-2.8, -1.6, 2.8, 1.6, k.ink);
    out += ln(P(-4, -1.1), P(-2.8, -1.1), k.ink) + ln(P(-4, 1.1), P(-2.8, 1.1), k.ink);
    out += ln(P(4, -1.1), P(2.8, -1.1), k.ink) + ln(P(4, 1.1), P(2.8, 1.1), k.ink);
    out += pl(zigzag(P(-2.2, -1.5), P(-2.2, 1.5), 0.4, 6), k.ink);
    out += pl(zigzag(P(2.2, -1.5), P(2.2, 1.5), 0.4, 6), k.ink);
    out += ln(P(-1.6, -2.0), P(-1.6, 2.0), k.ink) + ln(P(1.6, -2.0), P(1.6, 2.0), k.ink);
    return out;
  },
  labels: () => [{ x: 0, y: -1.95, text: 'XFMR', size: 0.55 }],
};
const barrelSym = modSym(['center', 'sleeve'], 'DC JACK', 2.0);
const aabatterySym = twoPin({ pos: P(-3, 0), neg: P(3, 0) }, [-3, -1.6, 3, 1.6], 'BT', () => '2xAA 3V',
  c => ln(P(-3, 0), P(-0.9, 0), c.ink) + ln(P(-0.9, -1.1), P(-0.9, 1.1), c.ink) + ln(P(-0.3, -0.65), P(-0.3, 0.65), c.ink)
    + ln(P(0.3, -1.1), P(0.3, 1.1), c.ink) + ln(P(0.9, -0.65), P(0.9, 0.65), c.ink) + ln(P(0.9, 0), P(3, 0), c.ink));
const usbSym = twoPin({ pos: P(0, -3), neg: P(0, 3) }, [-1.6, -3, 1.6, 3], 'PS', () => 'USB 5V',
  c => ln(P(0, -3), P(0, -1.5), c.ink) + ci(P(0, 0), 1.5, c.ink) + ln(P(0, 1.5), P(0, 3), c.ink),
  () => [{ x: 0, y: -0.7, text: '+', size: 1.1 }, { x: 0, y: 0.8, text: '−', size: 1.1 }]);

export const SYMBOLS = {
  resistor, led, diode, capacitor, battery, supply, isource, buzzer, motor,
  switch: slideSwitch, pushbutton, pot, arduino,
  zener, schottky, fuse, ldr, thermistor, ceramic, inductor, mosfet,
  crystal, regulator, lm317, lm358, rgbled, pir, ir, sound, soil,
  toggle: slideSwitch, relay: relaySym, hall, captouch, mq2,
  irled, photodiode, abuzzer, vibmotor, solenoid, keypad44: keypadSym, rotary: rotarySym,
  m2560: arduino, nano: arduino, leonardo: arduino, esp32: arduino, esp8266: arduino, pico: arduino,
  atmega328p: chip(28), timer555: chip(8), dff7474: chip(14), adder7483: chip(16), l293d: chip(16),
  seg4: seg4Sym, matrix8x8: matrixSym, transformer: transformerSym, barreljack: barrelSym, aabattery: aabatterySym, usbpower: usbSym,
  ...MOD_SYMBOLS,
  npn: transistor('npn'), pnp: transistor('pnp'),
  servo, ic14: chip(14), ic16: chip(16), dipswitch: dip(4), dipswitch8: dip(8), sevenseg,
};

/** pins that share a spot on the symbol are one terminal: a pushbutton's two legs, a display's two commons */
const terminalCache = new Map();
export function terminalsOf(type) {
  let map = terminalCache.get(type);
  if (!map) {
    map = {};
    const seen = new Map();
    for (const [pin, p] of Object.entries(SYMBOLS[type]?.pins ?? {})) {
      const k = `${p.x},${p.y}`;
      if (!seen.has(k)) seen.set(k, seen.size);
      map[pin] = seen.get(k);
    }
    terminalCache.set(type, map);
  }
  return map;
}

/** rotate a local point by whole quarter turns, clockwise on the page */
export function rotate(p, r) {
  const a = ((r % 4) + 4) % 4;
  if (a === 0) return { x: p.x, y: p.y };
  if (a === 1) return { x: -p.y, y: p.x };
  if (a === 2) return { x: -p.x, y: -p.y };
  return { x: p.y, y: -p.x };
}

/** the way a pin leaves its symbol, so wires and ground symbols point away from the body */
export function outward(p) {
  if (Math.abs(p.x) >= Math.abs(p.y)) return { x: Math.sign(p.x) || 1, y: 0 };
  return { x: 0, y: Math.sign(p.y) || 1 };
}

export const text = (x, y, s, size, fill, anchor = 'middle') =>
  `<text x="${f(x)}" y="${f(y)}" font-size="${size}" text-anchor="${anchor}" dominant-baseline="middle" fill="${fill}">${esc(s)}</text>`;
