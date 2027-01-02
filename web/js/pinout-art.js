// The parts as flat drawings, for the pinouts on the Parts page (pinout-draw.js adds the names of the pins).
// Every drawing gives { w, h, s, pins }: its size, its SVG and where each pin ends. A pin is [x, y, side], and side is where
// its name goes: L, R, U or D. The pins stand in the same order as on the 3D models (schematic/geom-data.js).
import { PINS } from './schematic/geom-data.js';

const n1 = v => +(+v).toFixed(1);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const R = (x, y, w, h, fill, r = 0, more = '') => `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}"${r ? ` rx="${r}"` : ''} fill="${fill}" ${more}/>`;
const C = (x, y, r, fill, more = '') => `<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(r)}" fill="${fill}" ${more}/>`;
const E = (x, y, a, b, fill, more = '') => `<ellipse cx="${n1(x)}" cy="${n1(y)}" rx="${n1(a)}" ry="${n1(b)}" fill="${fill}" ${more}/>`;
const P = (d, fill, more = '') => `<path d="${d}" fill="${fill}" ${more}/>`;
const S = (d, stroke, w = 2, more = '') => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
const T = (x, y, s, size = 10, fill = '#fff', { turn = 0, anchor = 'middle', weight = 600, more = '' } = {}) =>
  `<text x="${n1(x)}" y="${n1(y)}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}" dominant-baseline="central" fill="${fill}"${turn ? ` transform="rotate(${turn} ${n1(x)} ${n1(y)})"` : ''} ${more}>${esc(s)}</text>`;
const times = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const at = (x, y, s, turn = 0) => `<g transform="translate(${n1(x)} ${n1(y)})${turn ? ` rotate(${turn})` : ''}">${s}</g>`;

const STEEL = '#b9bfc4', STEEL_D = '#8d959c', STEEL_L = '#dde1e4', GOLD = '#d9b04c', GOLD_D = '#a98328', BLACK = '#26292c', COAL = '#33373b', GREY = '#5a6167', EDGE = 'stroke="#0003" stroke-width="1"';
const RED = '#d8352c', GREEN = '#2f9e4f', BLUE = '#2d6fd2', COPPER = '#c9783a';

// ---------------------------------------------------------------- small things that sit on a board (each drawn around its middle)
const hole = (x, y) => C(x, y, 5.2, GOLD) + C(x, y, 2.7, '#fff');
const mount = (x, y, r = 6) => C(x, y, r, GOLD) + C(x, y, r * .6, '#fff');
const smd = (x, y, turn = 0, fill = BLACK) => at(x, y, R(-7, -3.5, 14, 7, STEEL_L, 1) + R(-4, -3.5, 8, 7, fill), turn);
const cap = (x, y, turn = 0) => smd(x, y, turn, '#c7a06a');
const lamp = (x, y, fill = '#7be495', turn = 0) => at(x, y, R(-6, -3.5, 12, 7, '#f3f1e8', 1) + R(-3, -3.5, 6, 7, fill, 1), turn);
const soic = (x, y, n, label = '', turn = 0) => {
  const w = n * 6 + 4;
  return at(x, y, times(n, i => R(-w / 2 + 3 + i * 6, -12, 3, 24, STEEL_L)) + R(-w / 2, -8, w, 16, BLACK, 1.5) + C(-w / 2 + 4, 4, 1.4, '#777') + (label ? T(1, 0, label, 6.5, '#c9cdd0') : ''), turn);
};
const qfp = (x, y, d, label = '', turn = 0) => at(x, y, times(8, i => { const p = -d / 2 + d / 16 + i * d / 8 - 1.2; return R(p, -d / 2 - 4, 2.4, d + 8, STEEL_L) + R(-d / 2 - 4, p, d + 8, 2.4, STEEL_L); }) + R(-d / 2, -d / 2, d, d, COAL, 2) + C(-d / 2 + 6, -d / 2 + 6, 1.8, '#80868b') + (label ? T(0, 0, label, 7, '#c9cdd0', { turn: 0 }) : ''), turn);
const can = (x, y, r = 12) => R(x - r, y - r, 2 * r, 2 * r, '#33373b', 2) + C(x, y, r - 1, STEEL_L) + P(`M${x - (r - 1)} ${y}A${r - 1} ${r - 1} 0 0 1 ${x} ${y - (r - 1)}Z`, '#44484c');
const trim = (x, y, d = 24) => R(x - d / 2, y - d / 2, d, d, '#2f73d8', 2) + C(x, y, d * .33, '#f4f5f6') + R(x - d * .22, y - 1.3, d * .44, 2.6, '#444') + R(x - 1.3, y - d * .22, 2.6, d * .44, '#444');
const xtal = (x, y, turn = 0) => at(x, y, R(-14, -6, 28, 12, STEEL, 6) + R(-11, -4, 22, 8, STEEL_L, 4), turn);
const button = (x, y, cap_ = '#e9ebec') => R(x - 9, y - 9, 18, 18, STEEL, 2) + C(x, y, 5.5, cap_, 'stroke="#0004"');
const usb = (x, y, w, h) => R(x - w / 2 - 3, y, w + 6, 6, STEEL_L, 1.5, EDGE) + R(x - w / 2, y + 4, w, h - 4, STEEL, 2, EDGE) + R(x - w / 2 + 3, y + 7, w * .12, h - 12, '#fff8', 1) + S(`M${x} ${y + h * .5}V${y + h - 2}`, STEEL_D, 1.2)
  + [-1, 1].map(d => P(`M${n1(x + d * w * .24 - w * .07)} ${n1(y + h * .24)}h${n1(w * .14)}l${n1(-w * .035)} ${n1(h * .34)}h${n1(-w * .07)}z`, STEEL_L, `stroke="${STEEL_D}" stroke-width="1.2" stroke-linejoin="round"`)).join('');
const jack = (x, y, w, h) => R(x - w / 2, y, w, h, BLACK, 2) + R(x - w / 2 + 3, y + 3, w - 6, h * .5, COAL, 2) + R(x - w / 2, y + h * .66, w, 2, '#111');
const icsp = (x, y, cols, rows) => R(x - cols * 6, y - rows * 6, cols * 12, rows * 12, BLACK, 1.5) + times(cols * rows, i => R(x - cols * 6 + 4 + (i % cols) * 12, y - rows * 6 + 4 + Math.floor(i / cols) * 12, 4, 4, GOLD));
const traces = (w, h) => `<g opacity=".16">${S(`M${w * .1} ${h * .3}h${w * .2}l10 10h${w * .3}M${w * .5} ${h * .18}h${w * .16}l8 8v${h * .2}M${w * .2} ${h * .72}l12 -12h${w * .34}`, '#fff', 1.6)}</g>`;

/** knurled knob with a mark, from above */
const knob = (x, y, r) => P(times(24, i => { const a = i * Math.PI / 12, b = a + Math.PI / 24; return `${i ? 'L' : 'M'}${n1(x + r * Math.cos(a))} ${n1(y + r * Math.sin(a))}L${n1(x + (r - 2) * Math.cos(b))} ${n1(y + (r - 2) * Math.sin(b))}`; }) + 'Z', BLACK) + C(x, y, r * .78, COAL) + R(x - 1.6, y - r * .78, 3.2, r * .5, '#fff', 1.5);

// ---------------------------------------------------------------- two rows of legs: boards and chips, with pin 1 at the top left
export function sides(type) {
  const all = Object.entries(PINS[type]);
  if (new Set(all.map(([, p]) => p[0])).size === 2 && type !== 'pushbutton' && type !== 'optocoupler') return [-1, 1].map(s => all.filter(([, p]) => Math.sign(p[0]) === s).sort((a, b) => a[1][1] - b[1][1]).map(e => [e[0], e[1][1]]));
  return [1, -1].map(s => all.filter(([, p]) => Math.sign(p[1]) === s).sort((a, b) => a[1][0] - b[1][0]).map(e => [e[0], e[1][0]]));
}
const SHORT = { '3v3': '3V3', '5v': '5V', gnd: 'GND', vin: 'VIN' };
/** a development board: `top` and `foot` are the room above the first and below the last pin */
function board(type, { w, color, top = 46, foot = 46, strips = false, inside, step = 22 }) {
  const [L, Q] = sides(type), all = [...L, ...Q].map(e => e[1]), low = Math.min(...all);
  const k = step / Math.min(...[L, Q].flatMap(s => s.slice(1).map((e, i) => e[1] - s[i][1])));
  const y = v => top + (v - low) * k, h = y(Math.max(...all)) + foot, pins = {}, edge = 11;
  let s = R(0, 0, w, h, color, 6, EDGE) + traces(w, h) + [[10, 10], [w - 10, 10], [10, h - 10], [w - 10, h - 10]].map(p => mount(...p)).join('');
  for (const [i, side] of [L, Q].entries()) {
    const x = i ? w - edge : edge;
    if (strips) s += R(x - 7, y(side[0][1]) - 10, 14, y(side.at(-1)[1]) - y(side[0][1]) + 20, BLACK, 1.5);
    for (const [id, v] of side) {
      s += strips ? R(x - 3, y(v) - 3, 6, 6, '#0b0c0d', 0, 'stroke="#6b7176" stroke-width="1"') : hole(x, y(v));
      s += T(i ? x - 11 : x + 11, y(v), SHORT[id] ?? id.toUpperCase(), 7.5, '#fff', { anchor: i ? 'end' : 'start', weight: 700 });
      pins[id] = [x, y(v), i ? 'R' : 'L'];
    }
  }
  return { w, h, s: s + inside(w, h, y), pins };
}
const wifi = color => ({
  w: 176, color, top: 40, foot: 40, inside: (w, h) => usb(w / 2, -8, 42, 28) + [w / 2 - 38, w / 2 + 38].map(x => button(x, 22)).join('') + soic(w / 2 + 6, 58, 5) + smd(w / 2 - 22, 84) + cap(w / 2 - 2, 84) + lamp(w / 2 + 22, 84, '#ff6b5e') + smd(w / 2 - 14, 104) + soic(w / 2 + 12, 112, 3)
    + R(w / 2 - 46, h - 156, 92, 150, '#1b1d1f', 2) + R(w / 2 - 41, h - 151, 82, 100, STEEL, 2) + R(w / 2 - 37, h - 147, 74, 92, STEEL_L, 1)
    + S(`M${w / 2 - 38} ${h - 12}V${h - 42}h13v24h13v-24h13v24h13v-24h13v24h11v-24`, GOLD, 3),
});
const BOARD = {
  arduino: { w: 236, color: '#00868c', top: 92, strips: true, inside: (w, h) => usb(w * .69, -14, 62, 74) + jack(w * .27, -8, 46, 74) + button(w * .82 + 6, 72, '#d8352c') + can(w * .38, 100, 12) + can(w * .38, 130, 12) + soic(w * .6, 100, 4) + xtal(w * .62, 128)
    + T(w * .66, h * .44, 'ARDUINO', 13, '#fff', { weight: 800 }) + T(w * .66, h * .44 + 20, 'UNO', 20, '#fff', { weight: 800 })
    + at(w * .36, h * .72, times(14, i => R(-21, -86 + i * 12, 42, 5, STEEL_L)) + R(-15, -90, 30, 172, BLACK, 2) + P('M-5 -90a5 5 0 0 0 10 0', '#0b0c0d') + T(0, 0, 'ATMEGA328P', 9, '#c9cdd0', { turn: 90 })) + icsp(w * .62, h - 32, 3, 2) + lamp(w * .7, h * .6) + lamp(w * .7, h * .6 + 14, '#ffd66b') + smd(w * .68, h * .68) + smd(w * .68, h * .72) },
  m2560: { w: 236, color: '#00868c', top: 92, strips: true, inside: (w, h) => usb(w * .69, -14, 62, 74) + jack(w * .27, -8, 46, 74) + can(w * .4, 100, 12) + can(w * .4, 130, 12) + soic(w * .62, 100, 5) + xtal(w * .62, 128) + qfp(w / 2, h * .6, 62, 'ATMEGA2560', 45)
    + T(w / 2, h * .42, 'ARDUINO', 13, '#fff', { weight: 800 }) + T(w / 2, h * .42 + 19, 'MEGA 2560', 15, '#fff', { weight: 800 }) + button(w * .62, h - 36, '#d8352c') + icsp(w * .38, h - 36, 3, 2) + smd(w * .4, h * .76) + smd(w * .6, h * .76) + lamp(w * .5, h * .76) },
  leonardo: { w: 210, color: '#00868c', top: 86, strips: true, inside: (w, h) => usb(w * .68, -8, 40, 30) + jack(w * .28, -8, 46, 74) + can(w * .4, 96, 11) + smd(w * .62, 50) + soic(w * .62, 78, 4) + xtal(w * .62, 104) + qfp(w / 2, h * .62, 52, '32U4', 45)
    + T(w / 2, h * .42, 'ARDUINO', 13, '#fff', { weight: 800 }) + T(w / 2, h * .42 + 18, 'LEONARDO', 13, '#fff', { weight: 800 }) + button(w * .62, h - 34, '#d8352c') + icsp(w * .38, h - 34, 3, 2) + lamp(w * .4, h * .78) + lamp(w * .6, h * .78, '#ffd66b') },
  nano: { w: 150, color: '#17579b', top: 50, foot: 50, inside: (w, h) => usb(w / 2, -16, 50, 58) + qfp(w / 2, h * .37, 44, '328P', 45) + at(w / 2 + 2, h * .54, xtal(0, 0, -45)) + button(w / 2, h * .64) + T(w / 2, h * .64 - 15, 'RESET', 6.5)
    + times(4, i => lamp(w / 2 - 24 + i * 16, h * .76, ['#ffd66b', '#7be495', '#ffd66b', '#ffd66b'][i], 90) + T(w / 2 - 24 + i * 16, h * .76 + 13, ['L', 'ON', 'RX', 'TX'][i], 6.5)) + icsp(w / 2, h - 20, 3, 2) },
  esp32: wifi('#2b2e31'), esp8266: wifi('#23489a'),
  pico: { w: 176, color: '#1c7a3c', top: 36, foot: 36, inside: (w, h) => usb(w / 2, -10, 40, 30) + lamp(w / 2 - 34, 26, '#7be495') + button(w / 2 + 24, 60, '#fff') + soic(w / 2 - 20, 66, 3) + smd(w / 2, 92) + cap(w / 2 - 22, 92) + qfp(w / 2, h / 2 + 6, 48, 'RP2040') + xtal(w / 2, h * .7) + soic(w / 2, h * .8, 4) + T(w / 2, h - 24, 'Pico', 16, '#fff', { weight: 800 }) },
};

const CHIP = { atmega328p: 'ATMEGA328P-PU', timer555: 'NE555P', ic16: 'SN74LS47N', dff7474: 'SN7474N', adder7483: '74LS283N', shift595: '74HC595N', counter4017: 'CD4017BE', l293d: 'L293D', uln2003: 'ULN2003A', lm358: 'LM358P', lm393: 'LM393P', optocoupler: 'PC817', lm741: 'LM741CN', lm324: 'LM324N', lm386: 'LM386N', cd4051: 'CD4051BE', hc138: '74HC138' };
function chip(type) {
  const gates = type === 'ic14', [L, Q] = sides(type), step = gates ? 30 : 24, w = gates ? 150 : 104, h = L.length * step + 10, pins = {}, x0 = 18, y = i => 5 + step / 2 + i * step;
  let s = '';
  for (const [i, side] of [L, Q].entries()) side.forEach(([id], k) => {
    s += i ? P(`M${x0 + w} ${y(k) - 6}h7l3 3h9v6h-9l-3 3h-7z`, STEEL) + R(x0 + w + 9, y(k) - 3, 9, 2, STEEL_L) : P(`M${x0} ${y(k) - 6}h-7l-3 3h-9v6h9l3 3h7z`, STEEL) + R(x0 - 18, y(k) - 3, 9, 2, STEEL_L);
    pins[id] = [i ? x0 * 2 + w : 0, y(k), i ? 'R' : 'L'];
  });
  s += R(x0, 0, w, h, BLACK, 4) + R(x0 + 5, 4, w - 10, h - 8, COAL, 3) + P(`M${x0 + w / 2 - 11} 0a11 11 0 0 0 22 0z`, '#0e1011') + C(x0 + 14, 14, 3.5, '#8b9196');
  for (const [i, side] of [L, Q].entries()) side.forEach(([id], k) => { s += T(i ? x0 + w - 11 : x0 + 11, y(k) + (k || i ? 0 : 8), id, 9, '#aeb4b9'); });
  if (gates) {
    const g = '#e8eaec', gate = (a, b, out, edge, dir) => {                  // two inputs and a NAND gate; the output is the third leg
      const Y = n => pins[n][1], g1 = edge + dir * 52, g2 = edge + dir * 38, m = (g1 + g2) / 2, t = Y(b) + 6;
      s += S(`M${edge + dir * 21} ${Y(a)}H${g1}V${t}M${edge + dir * 21} ${Y(b)}H${g2}V${t}`, g, 1.5) + P(`M${m - 12} ${t}h24v6a12 9 0 0 1 -24 0z`, '#4b5157', `stroke="${g}" stroke-width="1.5"`) + C(m, t + 18, 2.6, COAL, `stroke="${g}" stroke-width="1.4"`) + S(`M${m} ${t + 21}V${Y(out)}H${edge + dir * 21}`, g, 1.5);
    };
    gate(1, 2, 3, x0, 1); gate(4, 5, 6, x0, 1); gate(13, 12, 11, x0 + w, -1); gate(10, 9, 8, x0 + w, -1);
  } else s += L.length > 2 ? T(x0 + w / 2, h / 2 + 4, CHIP[type], Math.min(15, (h - 36) / CHIP[type].length * 1.6), '#dfe3e6', { turn: 90 }) : T(x0 + w / 2 + 2, h / 2 + 3, CHIP[type], 12, '#dfe3e6');
  return { w: w + 2 * x0, h, s, pins };
}
/** the same two rows of legs under something else: DIP switches and the bar graph */
function twoRows(type, w, body, inside) {
  const [L, Q] = sides(type), step = 24, h = L.length * step + 10, x0 = 14, pins = {}, y = i => 5 + step / 2 + i * step;
  let s = '';
  L.forEach(([id], i) => { pins[id] = [0, y(i), 'L']; s += R(0, y(i) - 3, x0 + 2, 6, STEEL); });
  Q.forEach(([id], i) => { pins[id] = [w + 2 * x0, y(i), 'R']; s += R(x0 + w - 2, y(i) - 3, x0 + 2, 6, STEEL); });
  return { w: w + 2 * x0, h, s: s + R(x0, 0, w, h, body, 3, EDGE) + L.map((_, i) => inside(x0, w, y(i), i)).join('') + (inside.over?.(x0, w, h) ?? ''), pins };
}
function levers(type) {
  const f = (x, w, y, i) => R(x + 22, y - 6.5, 40, 13, '#14181c', 1.5) + R(x + 23, y - 5.5, 17, 11, '#f7f8f8', 1.5) + T(x + 11, y, i + 1, 10, '#fff');
  f.over = (x, w, h) => T(x + w - 11, h / 2, 'ON', 11, '#fff', { turn: 90, weight: 800 });
  return twoRows(type, 86, type === 'dipswitch' ? '#2968cf' : '#d2322b', f);
}
const bars = () => { const f = (x, w, y) => R(x + 8, y - 12, w - 16, 24, BLACK) + R(x + 18, y - 7, w - 36, 14, y < 180 ? '#ff5a4a' : '#6e4a48', 1); f.over = (x) => T(x + 13, 17, '1', 7, '#fff'); return twoRows('bargraph', 92, '#eceeee', f); };
const push = () => {
  const w = 104, x0 = 18, Y = [24, 80], pins = { '1a': [0, Y[0], 'L'], '2a': [0, Y[1], 'L'], '1b': [w + 2 * x0, Y[0], 'R'], '2b': [w + 2 * x0, Y[1], 'R'] }, c = x0 + w / 2;
  return { w: w + 2 * x0, h: 104, pins, s: Y.map(y => R(0, y - 4, w + 2 * x0, 8, STEEL)).join('') + R(x0, 0, w, w, BLACK, 6) + R(x0 + 7, 7, w - 14, w - 14, STEEL, 4) + [[16, 16], [w - 16, 16], [16, w - 16], [w - 16, w - 16]].map(([x, y]) => C(x0 + x, y, 4.5, GREY)).join('')
    + Y.map(y => S(`M${x0 + 26} ${y}H${x0 + w - 26}`, '#5a6167', 2, 'stroke-dasharray="1 5"')).join('') + C(c, 52, 27, '#8f1f19') + C(c, 51, 25, RED) + C(c - 7, 43, 7, '#fff3') };
};

// ---------------------------------------------------------------- legs at the bottom
/** where the legs of a part with one row stand: the ids from left to right, `step` apart around the middle `mid` */
const rowOf = type => Object.entries(PINS[type]).sort((a, b) => a[1][0] - b[1][0]).map(e => e[0]);
function legs(type, w, h, { step = 30, mid = w / 2, len = 46, lens = {}, wire = STEEL, thick = 5, from = h - 4, xs } = {}) {
  const ids = rowOf(type), pins = {}; let s = '';
  ids.forEach((id, i) => {
    const x = xs?.[i] ?? mid + (i - (ids.length - 1) / 2) * step, y = h + (lens[id] ?? len);
    s += R(x - thick / 2, from, thick, y - from, wire, 1) + R(x - thick / 2, from, thick * .35, y - from, '#fff6');
    pins[id] = [x, y, 'D'];
  });
  return { s, pins, h: h + Math.max(...ids.map(id => lens[id] ?? len)) };
}
const legged = (type, w, h, body, o) => { const l = legs(type, w, h, o); return { w, h: l.h, s: l.s + body, pins: l.pins }; };
/** a black and a red lead, or other colours, that come out at the bottom */
function leads(type, w, h, body, { colors, step = 33, mid = w / 2, len = 40, from = h - 6 } = {}) {
  const ids = rowOf(type), pins = {}; let s = '';
  ids.forEach((id, i) => {
    const x0 = mid + (i - (ids.length - 1) / 2) * step * .55, x = mid + (i - (ids.length - 1) / 2) * step, y = h + len, c = colors?.[i] ?? (id === 'pos' ? RED : BLACK);
    s += S(`M${x0} ${from}C${x0} ${from + 20} ${x} ${y - 30} ${x} ${y - 8}`, c, 6) + S(`M${x0 - 1} ${from}C${x0 - 1} ${from + 20} ${x - 1} ${y - 30} ${x - 1} ${y - 10}`, '#fff4', 1.5) + R(x - 1.7, y - 9, 3.4, 9, STEEL);
    pins[id] = [x, y, 'D'];
  });
  return { w, h: h + len, s: s + body, pins };
}
/** a lead at each end */
const axial = (type, body, { w = 200, h = 50, ids = ['p1', 'p2'] } = {}) => ({ w, h, s: R(0, h / 2 - 2.5, w, 5, STEEL, 2) + R(0, h / 2 - 2.5, w, 1.6, '#fff8') + body(w, h), pins: { [ids[0]]: [0, h / 2, 'L'], [ids[1]]: [w, h / 2, 'R'] } });
const glass = (type, color, band, text, ink = '#fff') => axial(type, (w, h) => R(48, 5, 104, 40, color, 5) + R(128, 5, 13, 40, band) + R(48, 9, 104, 6, '#fff3', 3) + T(88, h / 2 + 2, text, 13, ink), { ids: ['anode', 'cathode'] });

/** a small transistor case: the flat side with the writing, and the round back seen a little from above */
const to92 = (type, a, b, o) => legged(type, 104, 104, P('M8 30C8 -6 96 -6 96 30Z', '#4a4f54') + R(8, 29, 88, 75, BLACK, 2) + R(8, 29, 88, 2, '#6d7378') + T(52, 58, a, 16, '#e3e6e8') + T(52, 78, b, 11, '#b8bec3'), { step: 30, ...o });
/** a power transistor case: a metal tab with a hole behind the black body */
/** a smaller one, all plastic with a screw hole through it */
const to126 = (type, a, b) => legged(type, 104, 128, R(4, 0, 96, 128, BLACK, 4) + R(4, 0, 96, 5, '#4a4f54', 3) + C(52, 32, 15, '#fff', `stroke="#15181a" stroke-width="3"`) + T(52, 76, a, 17, '#e3e6e8') + T(52, 98, b, 11, '#b8bec3'), { step: 30, thick: 7, len: 46 });
const to220 = (type, a, b) => legged(type, 116, 152, P('M8 6q0 -6 6 -6h88q6 0 6 6v18l-6 6v14h6v20H8V44h6V30l-6 -6z', STEEL) + C(58, 28, 13, '#fff', `stroke="${STEEL_D}" stroke-width="2"`) + R(6, 60, 104, 92, BLACK, 3) + R(6, 60, 104, 6, '#4a4f54', 3) + C(18, 76, 4, '#15181a') + T(58, 98, a, 17, '#e3e6e8') + T(58, 120, b, 11, '#b8bec3'), { step: 32, thick: 8, len: 50 });
/** a round lens on a rim that is cut flat on the side of the cathode */
function lens(type, fill, dark, light, { len = 64, lens: l, step = 26, xs, ids4 } = {}) {
  const w = 96, h = 112;
  const body = P(`M18 94V40a30 30 0 0 1 60 0V94z`, fill, `stroke="${dark}" stroke-width="1.5"`) + P('M36 94V74l-8 -9v-9h16l5 10v28zM58 94V60h7v34z', '#fff', 'opacity=".55"') + P(`M18 92H80q6 0 6 6v8q0 4 -4 4H18z`, dark) + P('M18 92H80q6 0 6 5H18z', fill) + S('M29 74V42a20 20 0 0 1 12 -18', light, 5, 'opacity=".8"');
  const g = legs(type, w, h, { len, lens: l, step, xs, from: 108, mid: 50 });
  return { w, h: g.h, s: g.s + body, pins: g.pins };
}
const disc = (type, fill, dark, text) => legged(type, 96, 92, S('M34 78C34 92 28 90 28 100M62 78C62 92 68 90 68 100', STEEL, 5) + C(48, 46, 44, fill, `stroke="${dark}" stroke-width="1.5"`) + P('M16 38a34 34 0 0 1 26 -25', 'none', 'stroke="#fff6" stroke-width="5" stroke-linecap="round"') + T(48, 48, text, 20, '#fff', { weight: 700 }), { step: 40, from: 98, len: 46 });
const drum = (type, sticker) => legged(type, 132, 104, P('M6 24V92a60 17 0 0 0 120 0V24z', BLACK) + P('M6 84v8a60 17 0 0 0 120 0v-8a60 17 0 0 1 -120 0z', '#3d4247') + E(66, 24, 60, 20, '#44494e') + (sticker ? E(62, 24, 38, 12, '#f5f6f6') + T(62, 24, 'REMOVE SEAL', 7, '#555') : E(66, 24, 11, 4.5, '#0d0f10')) + T(110, 24, '+', 17, '#fff', { weight: 800 }), { step: 60, lens: { pos: 48, neg: 34 }, from: 100 });
const pack = (type, n, one) => leads(type, 230, n * 38 + 20, R(0, 0, 230, n * 38 + 20, BLACK, 5) + R(6, 6, 218, n * 38 + 8, '#17191b', 3) + times(n, i => at(115, 29 + i * 38, one(), i % 2 ? 180 : 0)), { len: 38 });
const aa = () => R(-104, -10, 8, 20, STEEL_D, 2) + R(-96, -16, 176, 32, '#1f5a9e', 5) + R(24, -16, 56, 32, '#c9ced4', 3) + R(80, -6, 10, 12, STEEL, 2) + R(-96, -12, 176, 5, '#fff3', 2) + T(52, 0, '+', 20, '#26292c', { weight: 800 }) + T(-36, 1, 'AA 1.5 V', 14) + S('M90 -8l5 16l4 -16l4 16', STEEL, 2);
const meter = (type, color, letter, text) => leads(type, 170, 108, R(0, 0, 170, 108, color, 6) + R(9, 9, 152, 90, BLACK, 3) + T(85, 50, '0.00', 38, '#ff5a4a', { more: 'font-family="monospace"' }) + T(148, 84, letter, 15) + T(16, 86, text, 8.5, '#c9cdd0', { anchor: 'start' }));

const LEG = {
  resistor: () => axial('resistor', (w, h) => P('M46 12q0 -8 9 -8h12q6 0 10 4h46q4 -4 10 -4h12q9 0 9 8v26q0 8 -9 8h-12q-6 0 -10 -4H77q-4 4 -10 4H55q-9 0 -9 -8z', '#e6c794', EDGE) + R(58, 4, 9, 42, '#e07b2c') + R(82, 8, 9, 34, '#e07b2c') + R(98, 8, 9, 34, '#6b3f1f') + R(134, 4, 9, 42, '#c9a13b') + R(50, 10, 100, 5, '#fff5', 2)),
  fuse: () => axial('fuse', (w, h) => R(44, 5, 112, 40, '#dff0f5', 4, 'stroke="#9fb8c0"') + S('M62 25C86 15 112 35 138 25', GREY, 2) + R(38, 3, 28, 44, STEEL, 3) + R(134, 3, 28, 44, STEEL, 3) + R(38, 8, 28, 6, '#fff7') + R(134, 8, 28, 6, '#fff7') + R(70, 10, 60, 5, '#fff', 2)),
  reed: () => axial('reed', (w, h) => R(46, 0, 54, 28, RED, 3) + R(100, 0, 54, 28, '#2d6fd2', 3) + T(73, 14, 'N', 15) + T(127, 14, 'S', 15) + R(38, 40, 124, 32, '#d3efe6cc', 14, 'stroke="#8fb8aa"') + P('M40 53h72v4H40z', STEEL_D) + P('M88 59h72v4H88z', STEEL_D), { h: 112 }),
  diode: () => glass('diode', BLACK, STEEL_L, '1N4001'), schottky: () => glass('schottky', BLACK, STEEL_L, '1N5819'), zener: () => glass('zener', '#dd6f33', BLACK, '5V1'),
  pot: () => legged('pot', 120, 116, R(2, 2, 116, 114, '#2f73d8', 5, EDGE) + C(60, 56, 46, STEEL) + knob(60, 56, 41) + T(60, 108, 'B10K', 10), { step: 32, thick: 7 }),
  trimpot: () => legged('trimpot', 104, 104, R(0, 0, 104, 104, '#2f73d8', 4, EDGE) + C(52, 46, 32, '#23579f') + C(52, 45, 30, '#f4f5f6') + R(33, 41, 38, 8, '#3a3f44') + R(48, 41, 8, 24, '#3a3f44') + T(52, 92, '103', 13), { step: 30 }),
  slidepot: () => legged('slidepot', 240, 58, R(0, 0, 240, 58, STEEL, 3, EDGE) + C(12, 29, 5, '#fff', EDGE) + C(228, 29, 5, '#fff', EDGE) + R(28, 25, 184, 8, BLACK, 3) + times(11, i => R(39 + i * 16, 44, 1.6, 7, GREY)) + R(104, 10, 32, 38, BLACK, 3) + R(118, 10, 4, 38, '#fff'), { step: 30, thick: 6, len: 34 }),
  capacitor: () => legged('capacitor', 88, 138, P('M6 14V130q0 6 6 6H76q6 0 6 -6V14z', '#23306b') + P('M6 14H26V136H12q-6 0 -6 -6z', '#c9d0e6') + [44, 74, 104].map(y => R(11, y, 10, 4, '#23306b')).join('') + E(44, 14, 38, 11, STEEL_L, EDGE) + S('M44 14l-20 -6M44 14l20 -6M44 14v10', STEEL_D, 1.6) + T(55, 66, '100 µF', 12) + T(55, 84, '25 V', 12), { step: 34, lens: { neg: 38, pos: 58 } }),
  ceramic: () => disc('ceramic', '#e58a2b', '#b56516', '104'), thermistor: () => disc('thermistor', '#2a5a94', '#173a66', '103'),
  inductor: () => legged('inductor', 112, 112, R(20, 20, 72, 74, COPPER) + times(9, i => R(20, 24 + i * 8, 72, 2, '#8d4c1c')) + R(4, 0, 104, 24, COAL, 8) + R(4, 90, 104, 22, COAL, 8) + T(56, 12, '103', 13), { step: 56 }),
  transformer: () => legged('transformer', 170, 124, R(0, 0, 170, 124, '#4a4f54', 4) + times(3, i => R(5 + i * 5, 4, 2, 116, '#33373b') + R(153 + i * 5, 4, 2, 116, '#33373b')) + R(26, 26, 118, 72, BLACK, 3) + R(32, 32, 50, 60, COPPER) + R(88, 32, 50, 60, COPPER) + times(8, i => R(32, 35 + i * 7, 50, 1.6, '#8d4c1c') + R(88, 35 + i * 7, 50, 1.6, '#8d4c1c')) + R(32, 48, 50, 24, '#f0c22e') + R(88, 48, 50, 24, '#f0c22e') + T(57, 60, '230 V', 12, BLACK) + T(113, 60, '12 V', 12, BLACK), { xs: [42, 72, 98, 128], len: 40 }),
  crystal: () => legged('crystal', 124, 86, R(8, 0, 108, 82, STEEL, 16, EDGE) + R(14, 5, 96, 10, '#fff8', 5) + R(0, 72, 124, 14, STEEL_D, 6) + T(62, 42, '16.000', 19, '#474d52'), { step: 60 }),
  led: () => lens('led', '#ee4b3d', '#b3261a', '#ffc1b8', { lens: { cathode: 44, anode: 66 } }),
  irled: () => lens('irled', '#8a74b8', '#5b478a', '#ded2f5', { lens: { cathode: 44, anode: 66 } }),
  photodiode: () => lens('photodiode', '#343a4f', '#1a1e2c', '#8b93ad', { lens: { cathode: 44, anode: 66 } }),
  rgbled: () => lens('rgbled', '#e9eef2', '#aab4bc', '#fff', { lens: { g: 44, k: 66, r: 44, b: 44 }, xs: [27, 41, 57, 73] }),
  bulb: () => legged('bulb', 120, 158, C(60, 48, 44, '#fff6d8', 'stroke="#c9b98a" stroke-width="1.5"') + S('M48 92V60l5 -16l4 8l4 -8l4 8l5 -8l3 16V92', '#8a6d2f', 2) + R(40, 88, 40, 34, STEEL, 3) + times(4, i => R(38, 92 + i * 8, 44, 3, STEEL_D, 1.5)) + R(8, 120, 104, 38, BLACK, 5) + [22, 98].map(x => C(x, 138, 7, GOLD)).join(''), { step: 76 }),
  bridge: () => legged('bridge', 170, 112, P('M18 0H166q4 0 4 4V108q0 4 -4 4H4q-4 0 -4 -4V18z', BLACK) + T(85, 42, 'KBP206', 20, '#e3e6e8') + ['+', '~', '~', '−'].map((c, i) => T(25 + i * 40, 90, c, 20, '#fff', { weight: 800 })).join(''), { step: 40, thick: 7 }),
  ldr: () => legged('ldr', 104, 100, C(52, 50, 48, '#efeae0', EDGE) + S('M24 30v36q0 7 7 7t7 -7V34q0 -8 7 -8t7 8v36q0 8 7 8t7 -8V34q0 -7 7 -7t7 7v34', '#d1604a', 5) + C(12, 50, 4, STEEL) + C(92, 50, 4, STEEL), { step: 50, from: 92 }),
  lm35: () => to92('lm35', 'LM35', 'DZ'), tmp36: () => to92('tmp36', 'TMP36', 'GT9Z'), ds18b20: () => to92('ds18b20', '18B20', 'DALLAS'), npn: () => to92('npn', 'NPN', '2N2222'), pnp: () => to92('pnp', 'PNP', '2N3906'), mosfet: () => to92('mosfet', 'NMOS', '2N7000'),
  tip120: () => to220('tip120', 'TIP120', '60 V 5 A'), regulator: () => to220('regulator', 'L7805CV', '5 V 1.5 A'), lm317: () => to220('lm317', 'LM317T', 'ADJ 1.5 A'),
  varistor: () => disc('varistor', '#e7b23b', '#a9791d', '471K'),
  ferritebead: () => axial('ferritebead', (w, h) => R(74, 8, 52, 34, COAL, 10, EDGE) + S('M74 15h52M74 25h52M74 35h52', '#4a4f54', 2) + T(100, 25, 'FB', 12, '#c9cdd0'), { w: 200, h: 50 }),
  tvs: () => glass('tvs', BLACK, STEEL_L, '15A'),
  bicolorled: () => lens('bicolorled', '#e9f0e4', '#9fb09a', '#ffffff', { xs: [28, 52, 76], lens: { r: 44, k: 56, g: 68 } }),
  irfz44n: () => to220('irfz44n', 'IRFZ44N', 'N-CH 55V'), irf9540: () => to220('irf9540', 'IRF9540', 'P-CH 100V'), tip31: () => to220('tip31', 'TIP31', 'NPN 3A'),

  irreceiver: () => legged('irreceiver', 108, 128, R(6, 0, 96, 122, BLACK, 5) + R(0, 112, 108, 16, COAL, 2) + C(54, 58, 34, '#141722') + C(54, 58, 31, '#2a2e4a') + P('M32 50a24 24 0 0 1 16 -16', 'none', 'stroke="#fff5" stroke-width="5" stroke-linecap="round"') + T(54, 13, '1838', 10, '#b8bec3'), { step: 32 }),
  flex: () => legged('flex', 60, 214, R(12, 0, 36, 190, '#c98a4e', 3, EDGE) + times(11, i => R(18, 10 + i * 16, 24, 10, '#33373b')) + S('M15 6V188M45 6V188', STEEL_L, 2) + R(4, 188, 52, 26, BLACK, 2) + T(30, 201, 'FLEX', 9), { step: 33, len: 30 }),
  fsr: () => legged('fsr', 124, 186, P('M50 104V164H74V104z', '#f4f4ee', EDGE) + C(62, 60, 58, '#f4f4ee', EDGE) + C(62, 60, 48, BLACK) + [36, 24, 12].map(r => C(62, 60, r, 'none', `stroke="${STEEL}" stroke-width="2"`)).join('') + S('M56 106V164M68 106V164', STEEL_D, 3) + R(38, 162, 48, 24, BLACK, 2), { step: 33, len: 30 }),
  tilt: () => legged('tilt', 76, 138, R(4, 8, 68, 122, STEEL, 5) + R(14, 14, 10, 110, '#fff7', 5) + E(38, 9, 34, 9, STEEL_L, EDGE) + R(4, 124, 68, 14, BLACK, 5) + T(42, 70, 'SW-520D', 12, '#474d52', { turn: 90 }), { step: 33 }),
  limit: () => legged('limit', 190, 128, P('M20 32L170 14l3 9L22 40z', STEEL_D) + C(172, 16, 13, '#f4f5f6', 'stroke="#8d959c" stroke-width="2"') + C(172, 16, 3, GREY) + R(78, 28, 14, 16, RED, 2) + R(0, 40, 190, 88, BLACK, 4) + [28, 162].map(x => C(x, 78, 8, '#fff', 'stroke="#111" stroke-width="2"')).join('') + T(95, 72, '5A 250V', 14, '#e3e6e8') + ['COM', 'NO', 'NC'].map((c, i) => T(27 + i * 68, 114, c, 10)).join(''), { step: 68, thick: 9, len: 30 }),
  toggle: () => legged('toggle', 124, 158, P('M54 66L36 10a9 9 0 0 1 17 -6L72 64z', STEEL, EDGE) + S('M44 10L60 62', '#fff9', 3) + R(44, 60, 36, 24, STEEL_D, 2) + times(3, i => R(42, 64 + i * 7, 40, 3, STEEL_L)) + P('M34 84h56l6 8H28z', STEEL) + R(2, 92, 120, 66, '#3a93d6', 3) + R(0, 88, 124, 10, STEEL, 2) + T(62, 122, 'MTS-102', 14) + T(62, 141, '3A 250V', 10), { step: 36, thick: 8, len: 34 }),
  switch: () => legged('switch', 150, 78, R(34, 0, 30, 30, BLACK, 3) + times(4, i => R(38 + i * 6.5, 2, 2.5, 24, '#4e5459')) + R(0, 24, 150, 44, STEEL, 3, EDGE) + R(26, 30, 98, 10, '#17191b', 2) + R(34, 24, 30, 14, BLACK) + R(6, 66, 138, 12, BLACK, 2), { step: 42, thick: 8, len: 38 }),
  motor: () => leads('motor', 124, 172, E(62, 24, 13, 7, '#f0962d') + P('M62 24C40 4 6 8 8 20S44 32 62 24zM62 24C84 4 118 8 116 20S80 32 62 24z', '#f39c33', 'stroke="#c06f14"') + R(58, 24, 8, 30, STEEL_D) + R(14, 52, 96, 96, STEEL, 12) + R(14, 60, 96, 82, STEEL) + R(22, 56, 10, 88, '#fff7', 4) + R(48, 72, 28, 5, GREY, 2) + R(14, 142, 96, 30, '#f1f2f2', 4, EDGE) + T(66, 106, 'DC MOTOR', 11, '#3d4348') + T(28, 158, '+', 16, RED, { weight: 800 }), { step: 34, len: 40 }),
  servo: () => leads('servo', 170, 140, R(0, 60, 170, 12, '#2d6fd2', 2) + C(11, 66, 3.5, '#fff') + C(159, 66, 3.5, '#fff') + R(24, 38, 122, 102, '#2f7de0', 5) + R(24, 60, 122, 12, '#2566ba') + C(58, 38, 20, '#2566ba') + R(24, 38, 122, 22, '#2f7de0') + R(52, 8, 12, 14, '#f4f5f6') + R(6, 0, 104, 12, '#fafbfb', 6, 'stroke="#aab2b8"') + times(7, i => C(16 + i * 14, 6, 1.8, GREY)) + R(38, 84, 94, 40, BLACK, 3) + T(85, 104, 'MICRO SERVO', 11, '#ffb35c'), { colors: ['#7a4a22', RED, '#ee8a1d'], step: 52, len: 52 }),
  stepper: () => leads('stepper', 170, 152, P('M4 62a13 13 0 0 1 14 -13H152a13 13 0 0 1 0 26H18A13 13 0 0 1 4 62z', STEEL_D) + C(16, 62, 5, '#fff') + C(154, 62, 5, '#fff') + C(85, 66, 62, STEEL, EDGE) + C(85, 66, 52, STEEL_L) + C(85, 44, 12, GOLD) + C(85, 44, 7, STEEL_D) + R(80, 42, 10, 4, STEEL_L) + T(85, 80, '28BYJ-48', 13, '#474d52') + T(85, 96, '5V DC', 10, '#474d52') + R(48, 114, 74, 38, '#3a93d6', 4), { colors: [RED, '#ee8a1d', '#f0c22e', '#e78bb4', '#2d6fd2'], step: 30, len: 50 }),
  bldc: () => leads('bldc', 148, 146, C(74, 72, 70, '#8f1c22') + C(74, 72, 64, '#c22b33') + times(6, i => at(74, 72, P('M-9 -20L-20 -52A56 56 0 0 1 20 -52L9 -20z', '#26292c'), i * 60)) + C(74, 72, 20, '#c22b33') + C(74, 72, 11, STEEL) + C(74, 72, 5, STEEL_D) + T(74, 134, '1000 KV', 9), { colors: [RED, '#f0c22e', '#2d6fd2'], step: 32 }),
  vibmotor: () => leads('vibmotor', 124, 122, C(62, 61, 60, STEEL_D) + C(62, 60, 56, STEEL) + C(62, 60, 45, '#f7f8f8') + T(62, 54, '1027', 20, '#474d52') + T(62, 76, '3 V', 13, '#474d52'), { colors: [RED, '#2d6fd2'] }),
  solenoid: () => leads('solenoid', 190, 104, R(0, 34, 40, 34, STEEL_D, 4) + R(0, 38, 40, 7, '#fff7') + R(34, 0, 12, 104, STEEL, 2, EDGE) + R(46, 12, 116, 80, '#2c6b45', 3) + R(46, 12, 8, 80, COPPER) + R(156, 8, 12, 88, '#f1f2f2', 2, EDGE) + R(168, 0, 12, 104, STEEL, 2, EDGE) + T(106, 52, '5V SOLENOID', 12)),
  fan: () => leads('fan', 150, 150, R(0, 0, 150, 150, BLACK, 10) + C(75, 75, 68, '#eef0f1') + times(7, i => at(75, 75, P('M-8 -18C-14 -40 -2 -58 18 -62C28 -44 20 -28 12 -16z', '#5a6167'), i * 360 / 7)) + C(75, 75, 25, BLACK) + C(75, 75, 18, '#f7f8f8') + T(75, 75, '5V DC', 9, '#474d52') + [[12, 12], [138, 12], [12, 138], [138, 138]].map(p => C(...p, 5, '#fff')).join('')),
  pump: () => leads('pump', 178, 122, R(116, 0, 24, 34, '#e3e6e8', 3, EDGE) + E(128, 4, 12, 4, BLACK) + R(0, 26, 178, 96, '#f4f5f6', 26, EDGE) + R(36, 26, 82, 96, '#46a3e0') + R(36, 34, 82, 8, '#fff5') + times(5, i => R(134 + i * 7, 56, 3, 36, GREY, 1.5)) + T(77, 76, 'WATER', 14) + T(77, 92, 'PUMP', 14)),
  buzzer: () => drum('buzzer'), abuzzer: () => drum('abuzzer', true),
  speaker: () => leads('speaker', 150, 150, C(75, 75, 74, COAL) + C(75, 75, 66, '#1b1d1f') + C(75, 75, 54, '#3f454a') + C(75, 75, 40, '#33383c') + C(75, 75, 22, BLACK) + P('M61 68a18 18 0 0 1 10 -9', 'none', 'stroke="#fff6" stroke-width="4" stroke-linecap="round"') + R(52, 138, 46, 12, GREEN, 2)),
  voltmeter: () => meter('voltmeter', RED, 'V', 'DC VOLTMETER'), ammeter: () => meter('ammeter', '#2d6fd2', 'A', 'DC AMMETER'),
  battery: () => ({ w: 280, h: 118, s: S('M208 40C214 10 236 22 276 30', RED, 6) + S('M208 46C216 34 240 58 276 74', BLACK, 6) + R(274, 28.3, 12, 3.4, STEEL) + R(274, 72.3, 12, 3.4, STEEL) + R(166, 22, 16, 24, STEEL, 2) + R(166, 74, 16, 24, STEEL, 2) + R(0, 4, 168, 110, '#17191b', 8) + P('M130 4h30a8 8 0 0 1 8 8v94a8 8 0 0 1 -8 8h-30z', '#ffc928') + R(163, 12, 5, 94, '#1b1d1f', 2) + R(178, 14, 26, 92, '#1b1d1f', 11) + T(64, 46, 'Circuit Dynamix', 15, '#f4f4f0', { weight: 800 }) + T(64, 76, '9V', 26, '#ffc928', { weight: 800 }) + T(148, 34, '+', 22, '#17191b', { weight: 800 }) + T(148, 86, '−', 22, '#17191b', { weight: 800 }), pins: { pos: [286, 30, 'R'], neg: [286, 74, 'R'] } }),
  aabattery: () => pack('aabattery', 2, aa), aa4: () => pack('aa4', 4, aa),
  lipo: () => pack('lipo', 1, () => R(-104, -12, 8, 24, STEEL_D, 2) + R(-96, -18, 184, 36, '#3aa0dc', 6) + R(-96, -13, 184, 6, '#fff5', 3) + R(88, -7, 12, 14, STEEL, 2) + T(-12, 2, 'Li-ion 18650', 14) + T(74, 1, '+', 20, '#fff', { weight: 800 })),
  coincell: () => leads('coincell', 140, 142, C(70, 70, 69, BLACK) + C(70, 70, 60, STEEL) + C(70, 70, 55, STEEL_L) + T(70, 44, '+', 24, '#5a6167', { weight: 800 }) + T(70, 70, 'CR2032', 18, '#5a6167') + T(70, 90, '3 V', 13, '#5a6167') + P('M0 58h22v24H0z', STEEL_D) + P('M118 58h22v24h-22z', STEEL_D) + R(44, 128, 52, 14, BLACK, 2)),
  solar: () => leads('solar', 150, 178, R(0, 0, 150, 178, BLACK, 4) + R(5, 5, 140, 168, '#f4f5f6', 2) + times(24, i => R(9 + (i % 6) * 22.2, 9 + Math.floor(i / 6) * 40.5, 20.6, 38.5, '#24468f')) + times(6, i => R(18.5 + i * 22.2, 9, 1.6, 160, '#8fa8dc'))),
  usbpower: () => leads('usbpower', 140, 142, R(0, 0, 140, 142, '#fbfbfb', 16, 'stroke="#c3cacf" stroke-width="1.5"') + R(18, 34, 104, 80, '#c9ced2', 5) + R(36, 48, 68, 30, STEEL_D, 3) + R(40, 52, 60, 22, '#15181a', 1) + R(44, 61, 52, 9, '#2d6fd2') + times(4, i => R(48 + i * 12, 63, 6, 5, GOLD)) + T(70, 97, '5V 2A', 14, '#474d52') + T(70, 18, 'USB CHARGER', 9, '#8d959c')),
  barreljack: () => legged('barreljack', 118, 122, R(0, 0, 118, 122, BLACK, 6) + C(59, 64, 46, COAL) + C(59, 64, 36, STEEL) + C(59, 64, 31, '#0e1011') + C(59, 64, 9, STEEL_L) + C(59, 64, 5, STEEL) + T(59, 11, 'CENTRE +', 9), { step: 44, thick: 8, len: 32 }),
};
/** a bench supply from the front, with its two posts on top */
function bench(type) {
  const amps = type === 'isource', skin = amps ? '#d5c199' : '#9aa3ad', post = (x, c) => R(x - 9, 4, 18, 26, c, 4) + R(x - 11, 14, 22, 7, c, 3, 'stroke="#0004"') + C(x, 4, 4.5, GOLD);
  return { w: 260, h: 154, pins: { pos: [170, 0, 'U'], neg: [222, 0, 'U'] }, s: post(170, RED) + post(222, BLACK) + R(0, 28, 260, 120, skin, 5, EDGE) + R(10, 38, 240, 100, BLACK, 4) + R(22, 50, 112, 48, '#163a22', 3) + T(78, 75, amps ? '0.02 A' : '5.00 V', 25, '#6ee787', { more: 'font-family="monospace"' }) + C(192, 84, 27, COAL) + times(9, i => at(192, 84, R(-.8, -34, 1.6, 5, '#c9cdd0'), -120 + i * 30)) + knob(192, 84, 21) + T(192, 126, amps ? 'AMPS' : 'VOLTS', 9) + T(22, 118, amps ? 'CURRENT SOURCE' : 'DC POWER SUPPLY', 9, '#c9cdd0', { anchor: 'start' }) + R(228, 118, 14, 12, GREEN, 2) + [28, 232].map(x => R(x - 10, 148, 20, 6, '#17191b', 2)).join('') };
}

// ---------------------------------------------------------------- boards with one row of pins along the bottom
const BLUEB = '#2350a8', REDB = '#b92c2c', GREENB = '#22723f', BLACKB = '#26292c', PURPLE = '#5f3591';
/** w and h of the board, its colour, its name and what is on it. The letters beside the pins are printed on it as on a real one */
function module(type, names, step, { w: least = 130, h = 104, color = BLUEB, title = '', ty = 13, art = () => '', letters = true, corners = true, clear = 0, l = 0, header = true, ink = '#fff', xs }) {
  const ids = rowOf(type), w = Math.max(least, ids.length * step + 14), pins = {};
  let s = R(0, clear, w, h - clear, color, 5, EDGE) + at(0, clear, traces(w, h - clear));
  if (corners) s += [[10, 10], [w - 10, 10]].map(p => mount(...p, 5)).join('');
  s += art(w, h);
  if (title) s += T(w / 2, ty, title, 10, ink, { weight: 700 });
  const X = ids.map((_, i) => xs?.(w)[i] ?? w / 2 + (i - (ids.length - 1) / 2) * step);
  if (header) s += R(X[0] - Math.min(12, step / 2), h - 4, X.at(-1) - X[0] + 2 * Math.min(12, step / 2), 13, BLACK, 2);
  ids.forEach((id, i) => {
    const x = X[i], y = h + (header ? 28 : 14);
    s += R(x - 2.5, h + (header ? 9 : -6), 5, header ? 19 : 20, GOLD, 1) + (header ? C(x, h - 11, 4, GOLD) + C(x, h - 11, 1.8, GOLD_D) : '');
    if (letters && step >= 24) s += T(x, h - 22, names[id], step < 30 ? 6.5 : 8, ink, { weight: 700 });
    pins[id] = [x, y, 'D'];
  });
  return { w, h: h + (header ? 28 : 14), s, pins, l };
}
const parts1 = w => soic(w * .5, 34, 4, 'LM393') + trim(w - 24, 34) + lamp(24, 28, '#ff6b5e') + smd(24, 44);
const dome = (big) => (w, h) => R(w / 2 - big - 4, h * .42 - big - 4, 2 * big + 8, 2 * big + 8, '#fafbfb', 3, EDGE) + C(w / 2, h * .42, big, '#eceff0', EDGE) + [.72, .42].map(k => C(w / 2, h * .42, big * k, 'none', 'stroke="#c3cacf"')).join('') + times(8, i => at(w / 2, h * .42, R(-.5, -big, 1, big * .9, '#c3cacf'), i * 45));
const grid = (x, y, w, h, cols, rows, fill, line) => R(x, y, w, h, fill, 3, EDGE) + times(cols * rows, i => R(x + 5 + (i % cols) * (w - 10) / cols, y + 5 + Math.floor(i / cols) * (h - 10) / rows, (w - 10) / cols - 2.5, (h - 10) / rows - 2.5, line, 1));
const glassy = (x, y, w, h, text, { frame = '#111416', back = '#0b1220', ink = '#9fdcff', size = 13, rows = 1 } = {}) => R(x - 6, y - 6, w + 12, h + 12, frame, 3) + R(x, y, w, h, back, 1) + P(`M${x + w * .6} ${y}h${w * .16}L${x + w * .5} ${y + h}h${-w * .16}z`, '#fff1') + text.map((l, i) => T(x + w / 2, y + h / 2 + (i - (text.length - 1) / 2) * size * 1.35, l, size, ink, { more: 'font-family="monospace"' })).join('');
const lcd = (h, lines, title) => ({ w: 250, h, color: GREENB, title: '', letters: true, art: w => glassy(24, 22, w - 48, h - 66, lines, { frame: '#1a1d1f', back: '#4d7a1f', ink: '#10240a', size: 15 }) });
const oled = (w, h) => ({ w, h: h + 8, color: '#1d3f91', art: W => R(W / 2 - 22, 4, 44, 14, '#c9783a') + glassy(20, 24, W - 40, h - 62, ['Circuit', 'Dynamix'], { size: 11 }) });
const tft = (w, h) => ({ w, h, color: REDB, art: W => glassy(16, 22, W - 32, h - 66, ['TFT', 'Ready'], { back: '#122a5c', ink: '#fff', size: 15 }) });
const bigdigit = (x, y, k, on = '#ff5a4a', letter = false) => {
  const seg = { a: [[14, 0], [56, 0]], b: [[60, 4], [54, 46]], c: [[53, 54], [47, 96]], d: [[2, 100], [44, 100]], e: [[5, 54], [-1, 96]], f: [[12, 4], [6, 46]], g: [[10, 50], [50, 50]] }; let s = '';
  for (const [name, [[x1, y1], [x2, y2]]] of Object.entries(seg)) {
    const d = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / d, uy = (y2 - y1) / d, r = 6.4, q = (t, n) => `${n1(x + (x1 + ux * t - uy * n) * k)} ${n1(y + (y1 + uy * t + ux * n) * k)}`;
    s += P(`M${q(1, 0)}L${q(r, r)}L${q(d - r, r)}L${q(d - 1, 0)}L${q(d - r, -r)}L${q(r, -r)}Z`, on) + (letter ? T(x + (x1 + x2) / 2 * k, y + (y1 + y2) / 2 * k, name.toUpperCase(), 11, '#1c1f21', { weight: 800 }) : '');
  }
  return s + C(x + 64 * k, y + 100 * k, 5.6 * k, on);
};
const screw = (x, y, n, step = 24) => R(x, y, n * step, 30, '#2d6fd2', 2, EDGE) + times(n, i => C(x + step / 2 + i * step, y + 11, 6.5, STEEL) + R(x + step / 2 + i * step - 5, y + 10, 10, 2, GREY) + R(x + step / 2 + i * step - 5, y + 21, 10, 7, '#173f80'));

const MODULE = {
  pir: { w: 140, h: 142, color: GREENB, art: dome(36) }, hcsr501: { w: 150, h: 150, color: GREENB, art: (w, h) => dome(44)(w, h) },
  ir: { w: 140, h: 146, clear: 18, art: w => [[46, '#e6ebef'], [w - 46, '#2a2438']].map(([x, c]) => P(`M${x - 12} 34V13a12 12 0 0 1 24 0V34z`, c, 'stroke="#0004"') + R(x - 14, 30, 28, 7, c, 1, 'stroke="#0004"') + S(`M${x - 6} 26V13`, '#fff9', 3)).join('') + at(0, 26, parts1(w)), corners: false },
  sound: { w: 140, h: 134, color: REDB, art: w => parts1(w) + C(w / 2, 74, 22, STEEL_D) + C(w / 2, 74, 19, STEEL) + times(6, i => at(w / 2, 74, C(0, -9, 2.4, '#222'), i * 60)) + C(w / 2, 74, 2.4, '#222') },
  soil: { w: 140, h: 200, clear: 104, title: 'SOIL MOISTURE', ty: 122, art: w => P(`M24 106V24l14 -22l14 22V106zM${w - 52} 106V24l14 -22l14 22V106z`, '#c9a24a', EDGE) + soic(w * .32, 142, 3) + smd(w * .64, 138) + lamp(w * .64, 150, '#ff6b5e'), corners: false },
  water: { w: 130, h: 200, color: REDB, title: 'WATER LEVEL', ty: 136, art: w => times(9, i => R(14 + i * (w - 28 - 5) / 8, 10, 5, 110, GOLD)) + R(14, 8, w - 28, 4, GOLD) + soic(w * .3, 158, 3) + lamp(w * .7, 158, '#ff6b5e'), corners: false },
  rain: { w: 156, h: 214, clear: 106, art: w => R(22, 0, w - 44, 80, '#6e5b43', 3, EDGE) + times(5, i => R(32, 10 + i * 15, w - 72, 3.5, STEEL_L) + R(40, 17 + i * 15 * (i < 4 ? 1 : 1), i < 4 ? w - 72 : 0, 3.5, STEEL_L)) + R(30, 8, 3.5, 66, STEEL_L) + R(w - 34, 8, 3.5, 66, STEEL_L) + S('M50 80C50 96 42 96 42 116', BLACK, 5) + S(`M${w - 50} 80C${w - 50} 96 ${w - 42} 96 ${w - 42} 116`, RED, 5) + soic(w / 2, 138, 4, 'LM393') + trim(w - 26, 140) + lamp(26, 132, '#ff6b5e') + lamp(26, 148) + T(w / 2, 162, 'RAIN', 10), corners: false },
  hall: { w: 140, h: 122, art: w => R(w / 2 - 19, 8, 38, 34, BLACK, 3) + P(`M${w / 2 - 19} 14l6 -6h26l6 6z`, '#4a4f54') + T(w / 2, 28, '44E', 12, '#e3e6e8') + [-12, 0, 12].map(d => R(w / 2 + d - 1.8, 42, 3.6, 16, STEEL)).join('') + trim(w - 24, 50) + soic(28, 48, 3) + lamp(w / 2, 72) },
  mq2: { w: 160, h: 164, title: '', art: w => C(w / 2, 62, 50, BLACK) + C(w / 2, 62, 46, STEEL_D) + C(w / 2, 62, 41, STEEL) + `<g opacity=".55">${times(9, i => S(`M${w / 2 - 36} ${30 + i * 8}H${w / 2 + 36}M${w / 2 - 32 + i * 8} ${28}V${96}`, '#6b7278', 1.4))}</g>` + C(w / 2, 62, 41, 'none', `stroke="${STEEL}" stroke-width="7"`) + trim(w - 20, 122, 20) + T(24, 122, 'MQ-2', 11) },
  flame: { w: 150, h: 134, clear: 14, color: REDB, art: w => P(`M${w / 2 - 12} 32V9a12 12 0 0 1 24 0V32z`, '#2a2438') + R(w / 2 - 14, 28, 28, 7, '#1b1728', 1) + S(`M${w / 2 - 6} 24V9`, '#fff6', 3) + soic(w / 2, 58, 4, 'LM393') + trim(w - 24, 60) + lamp(26, 52, '#ff6b5e') + lamp(26, 70) + T(w / 2, 86, 'FLAME', 10), corners: false },
  hcsr04: { w: 260, h: 112, corners: true, art: w => [58, w - 58].map(x => C(x, 48, 41, STEEL_D) + C(x, 48, 37, STEEL) + C(x, 48, 28, '#3d4348') + `<g opacity=".7">${times(7, i => S(`M${x - 22} ${27 + i * 7}H${x + 22}M${x - 21 + i * 7} ${26}V${70}`, '#8d959c', 1.2))}</g>` + C(x, 48, 28, 'none', `stroke="${STEEL}" stroke-width="6"`)).join('') + xtal(w / 2, 22) + T(w / 2, 44, 'HC-SR04', 11) },
  dht11: { w: 130, h: 160, title: 'DHT11', ty: 118, art: w => grid(w / 2 - 42, 12, 84, 94, 5, 6, '#3aa3dc', '#1f7bb0'), corners: false },
  dht22: { w: 130, h: 172, color: '#eef0f0', ink: '#33383c', title: 'DHT22', ty: 130, art: w => grid(w / 2 - 44, 10, 88, 108, 5, 7, '#fdfdfd', '#c3cacf'), corners: false },
  bmp280: { w: 130, h: 96, color: PURPLE, title: 'BMP280', art: w => R(w / 2 - 14, 28, 28, 24, STEEL, 2, EDGE) + C(w / 2 + 7, 34, 2, '#444') + cap(28, 40, 90) + smd(w - 28, 40, 90) },
  bme280: { w: 130, h: 96, color: BLUEB, title: 'BME280', art: w => R(w / 2 - 14, 28, 28, 24, STEEL, 2, EDGE) + C(w / 2 + 7, 34, 2, '#444') + cap(28, 40, 90) + smd(w - 28, 40, 90) },
  mq135: { w: 160, h: 164, title: '', art: w => C(w / 2, 62, 50, BLACK) + C(w / 2, 62, 46, STEEL_D) + C(w / 2, 62, 41, STEEL) + `<g opacity=".55">${times(9, i => S(`M${w / 2 - 36} ${30 + i * 8}H${w / 2 + 36}M${w / 2 - 32 + i * 8} ${28}V${96}`, '#6b7278', 1.4))}</g>` + C(w / 2, 62, 41, 'none', `stroke="${STEEL}" stroke-width="7"`) + trim(w - 20, 122, 20) + T(32, 122, 'MQ-135', 9) },
  turbidity: { w: 150, h: 122, title: 'TURBIDITY', art: w => smd(w / 2, 54) + lamp(26, 50, '#ff6b5e') + smd(w - 30, 50, 90) + R(w - 58, 34, 30, 26, '#9fd3e8', 6, EDGE) + C(w - 43, 47, 7, '#fff', EDGE) },
  ph: { w: 270, h: 150, title: 'PH-4502C', art: w => C(44, 64, 38, STEEL) + C(44, 64, 30, COAL) + C(44, 64, 22, '#b9bfc4') + C(44, 64, 8, GOLD) + trim(108, 50, 26) + trim(144, 50, 26) + soic(w - 70, 46, 5, 'TL082') + lamp(w - 70, 80, '#ff6b5e') + cap(w - 36, 64, 90) + smd(w - 36, 80) },
  mpu6050: { w: 200, h: 140, title: 'MPU6050', art: w => qfp(w / 2 - 6, 64, 38, 'MPU') + smd(28, 44) + cap(28, 62) + smd(w - 36, 44) + cap(w - 36, 62) + lamp(w - 36, 84, '#7be495') + T(w / 2, 120, 'GY-521', 9) },
  acs712: { w: 220, h: 122, title: 'ACS712', art: w => R(w / 2 - 42, 8, 84, 36, '#2f9e4f', 5, EDGE) + C(w / 2 - 18, 25, 10, STEEL) + C(w / 2 + 18, 25, 10, STEEL) + R(w / 2 - 20, 24, 40, 2, GREY) + soic(w / 2 - 65, 72, 4, 'ACS712') + smd(w / 2 + 58, 64) + cap(w / 2 + 58, 82) + T(w / 2 - 20, 106, 'IP+   IP-', 8) },
  gps: { w: 220, h: 176, title: 'NEO-6M', art: w => R(w / 2 - 48, 30, 96, 92, '#f2f3f2', 7, EDGE) + C(w / 2, 76, 35, STEEL_L, `stroke="${STEEL_D}" stroke-width="2"`) + C(w / 2, 76, 5, GOLD) + C(32, 78, 25, STEEL_D) + C(32, 78, 21, STEEL_L) + T(32, 78, '+', 16, '#5a6167') + R(w / 2 - 62, 140, 30, 14, '#222', 2) + T(w / 2 - 47, 147, 'CHG', 7) + lamp(w / 2 + 54, 146, '#5a8cff') + qfp(w / 2 + 70, 64, 22, '') },
  laser: { w: 210, h: 122, color: REDB, title: 'KY-008', art: w => C(w / 2 + 12, 62, 34, STEEL_D) + C(w / 2 + 12, 62, 30, '#c6a048', EDGE) + C(w / 2 + 12, 62, 25, '#d9b55a') + C(w / 2 + 12, 62, 14, '#7d1616') + C(w / 2 + 12, 62, 7, '#ff6b5e') + smd(w / 2 + 66, 54) + smd(w / 2 + 66, 70) },
  tcs34725: { w: 230, h: 130, color: PURPLE, title: 'TCS34725', art: w => C(w / 2 - 18, 68, 31, '#262a2e') + C(w / 2 - 18, 68, 25, '#dfeaf0', 'stroke="#fff" stroke-width="2"') + C(w / 2 - 18, 64, 9, '#fff', 'opacity=".45"') + [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => R(w / 2 - 18 + a * 51 - 10, 68 + b * 31 - 8, 20, 16, '#fff', 2, EDGE)).join('') + qfp(w / 2 + 64, 58, 26, '') + smd(w / 2 + 64, 86) },
  tds: { w: 160, h: 132, title: 'TDS', art: w => smd(w / 2, 56) + lamp(28, 54, '#ff6b5e') + cap(w - 30, 50) + S(`M${w / 2 + 26} 72v26M${w / 2 + 32} 72v26`, STEEL_L, 3) + C(w / 2 + 29, 104, 6, '#bfe6f5') },
  vibration: { w: 190, h: 148, title: 'SW-420', art: w => R(w / 2 - 68, 62, 136, 34, '#4aa7d8', 17, EDGE) + R(w / 2 - 68, 66, 136, 7, '#fff4', 3) + C(w / 2 - 70, 79, 17, STEEL) + C(w / 2 + 70, 79, 17, STEEL) + trim(w / 2 + 54, 32) + soic(w / 2 - 48, 36, 4) + lamp(32, 38, '#ff6b5e') + lamp(32, 52) },
  mhz19: { w: 264, h: 132, color: '#e8e1cf', ink: '#3a3b3f', title: 'MH-Z19B', ty: 14, art: w => R(w / 2 - 86, 26, 172, 72, '#c9ad72', 4, EDGE) + R(w / 2 - 44, 44, 88, 34, '#25292c', 2) + times(8, i => R(w / 2 - 40 + i * 11, 48, 4, 26, '#c8cdd0')) + C(w / 2 - 78, 34, 3, '#8d7a51') + C(w / 2 + 78, 34, 3, '#8d7a51') + T(w / 2, 116, 'NDIR CO2', 8, '#4d4d4d') },
  pulse: { w: 220, h: 190, color: BLUEB, title: '', art: w => T(w / 2, 62, 'PULSE', 18, '#fff', { weight: 700 }) + C(w / 2 + 52, 42, 13, '#5bd67b') + R(w / 2 - 66, 78, 28, 24, '#2a2d31', 3) + lamp(w / 2 + 64, 150, '#5b8cff') },
  linefinder: { w: 170, h: 136, title: 'LINE', art: w => R(w / 2 - 30, 38, 60, 28, BLACK, 8) + C(w / 2 - 14, 52, 8.5, '#2a2e4a') + C(w / 2 + 14, 52, 8.5, '#2a2e4a') + soic(w / 2 - 42, 94, 4, 'LM393') + trim(w / 2 + 42, 94, 22) + lamp(28, 92, '#ff6b5e') + lamp(28, 108) },
  flightcontroller: { w: 264, h: 142, title: 'FLIGHT CTRL', art: w => qfp(w / 2 - 30, 68, 46, 'STM32') + qfp(w / 2 + 36, 58, 24, '') + cap(w / 2 + 66, 48) + smd(w / 2 + 66, 68) + lamp(w / 2 + 64, 94, '#5a8cff') + S(`M${w / 2 - 88} 80l42 -16m-12 5l12 -5l-2 12`, '#fff', 2.2) + R(w / 2 - 70, 6, 44, 22, STEEL, 3, EDGE) },
  rcreceiver: { w: 234, h: 138, color: BLACKB, title: 'RC RECEIVER', art: w => qfp(w / 2 - 12, 62, 34, '') + lamp(w / 2 + 52, 76, '#ff6b5e') + smd(w / 2 + 52, 96) + S(`M${w / 2 - 64} 30C${w / 2 - 80} 16 ${w / 2 - 46} 12 ${w / 2 - 62} 0M${w / 2 + 64} 30C${w / 2 + 80} 16 ${w / 2 + 46} 12 ${w / 2 + 62} 0`, GOLD, 2.4) },
  carchassis: { w: 280, h: 176, color: '#f2b705', ink: '#25292c', title: 'CAR CHASSIS', ty: 92, art: w => [[24, 0], [w - 74, 0], [24, 104], [w - 74, 104]].map(([x, y]) => R(x, y, 50, 24, '#25292c', 6) + times(5, i => R(x + 5 + i * 9, y + 3, 3, 18, '#4a5055'))).join('') + R(w / 2 - 50, 142, 100, 26, '#1f5fbf', 4, EDGE) + C(w - 12, 46, 7, '#fff8dc', EDGE) + C(w - 12, 84, 7, '#fff8dc', EDGE) },
  droneframe: { w: 300, h: 190, color: '#25292c', title: 'DRONE FRAME', ty: 86, art: w => [[40, 34, '#33373b'], [w - 40, 34, '#ff8a1f'], [40, 128, '#33373b'], [w - 40, 128, '#ff8a1f']].map(([x, y, c]) => times(3, i => at(x, y, R(0, -5, 34, 10, c, 5, EDGE), i * 120 + 20)) + C(x, y, 11, '#8b1f24', EDGE) + C(x, y, 4, STEEL_L)).join('') + R(w - 8, 60, 5, 42, '#ffc928', 2) },
  dronemotor: { w: 210, h: 156, title: 'ESC + MOTOR', art: w => at(w / 2, 68, R(-78, -6, 156, 12, '#25292c', 5), 28) + at(w / 2, 68, R(-78, -6, 156, 12, '#25292c', 5), -28) + C(w / 2, 68, 36, '#33373b') + C(w / 2, 68, 30, '#8b1f24') + C(w / 2, 68, 8, STEEL_L) + R(w / 2 - 66, 122, 132, 26, '#174d3a', 4, EDGE) + times(3, i => R(w / 2 - 42 + i * 30, 128, 20, 14, BLACK, 2)) },
  sht31: { w: 150, h: 112, color: BLUEB, title: 'SHT31', art: w => R(w / 2 - 22, 26, 44, 42, '#f4f5f6', 4, EDGE) + R(w / 2 - 15, 34, 30, 22, '#d7dde1', 2) + C(w / 2, 45, 6, '#98a4aa') + cap(28, 42, 90) + smd(w - 28, 42, 90) },
  bh1750: { w: 156, h: 112, color: PURPLE, title: 'BH1750', art: w => C(w / 2, 54, 22, '#dfeaf0', 'stroke="#8ea0aa" stroke-width="2"') + C(w / 2, 54, 15, '#f6fbfd') + C(w / 2 - 5, 48, 4, '#fff') + smd(28, 48, 90) + cap(w - 28, 48, 90) },
  vl53l0x: { w: 180, h: 116, color: PURPLE, title: 'VL53L0X', art: w => R(w / 2 - 58, 28, 70, 46, STEEL, 5, EDGE) + R(w / 2 - 50, 34, 30, 32, COAL, 2) + R(w / 2 + 6, 34, 8, 32, COAL, 2) + C(w / 2 - 35, 50, 8, '#1a1d22') + C(w / 2 - 35, 50, 4, '#54606a') + R(w / 2 + 30, 36, 20, 34, STEEL_L, 3) + cap(w - 28, 52, 90) },
  max30102: { w: 156, h: 112, color: PURPLE, title: 'MAX30102', art: w => R(w / 2 - 30, 26, 60, 40, '#121416', 5, EDGE) + R(w / 2 - 23, 32, 46, 28, '#22262b', 3) + C(w / 2 - 12, 46, 6, '#7a1b1b') + C(w / 2 + 12, 46, 6, '#4a1a55') + smd(28, 42, 90) + cap(w - 28, 42, 90) },
  mlx90614: { w: 150, h: 112, color: BLUEB, title: 'MLX90614', art: w => C(w / 2, 52, 27, STEEL_D) + C(w / 2, 52, 24, STEEL_L) + C(w / 2, 52, 17, '#2b3035') + C(w / 2, 52, 11, '#111417') + C(w / 2 - 7, 45, 4, '#fff8') + smd(28, 40, 90) + cap(w - 28, 40, 90) },
  sgp30: { w: 150, h: 112, color: BLUEB, title: 'SGP30', art: w => R(w / 2 - 18, 30, 36, 34, STEEL, 5, EDGE) + R(w / 2 - 11, 37, 22, 20, STEEL_L, 2) + C(w / 2 + 7, 38, 3, '#666') + smd(28, 42, 90) + cap(w - 28, 42, 90) },
  hmc5883l: { w: 160, h: 112, color: BLUEB, title: 'HMC5883L', art: w => R(w / 2 - 14, 32, 28, 24, COAL, 3) + C(w / 2 - 8, 38, 2, '#888') + S('M' + (w / 2 - 42) + ' 60l24 -12M' + (w / 2 + 42) + ' 60l-24 -12', '#fff', 1.6) + smd(28, 42, 90) + cap(w - 28, 42, 90) },
  apds9960: { w: 156, h: 112, color: BLUEB, title: 'APDS9960', art: w => R(w / 2 - 24, 28, 48, 38, '#dfeaf0', 6, EDGE) + R(w / 2 - 18, 34, 36, 26, '#f8fbfc', 4) + C(w / 2, 47, 9, '#20262c') + smd(28, 42, 90) + cap(w - 28, 42, 90) },
  mq3: { w: 160, h: 164, title: '', art: w => C(w / 2, 62, 50, BLACK) + C(w / 2, 62, 46, STEEL_D) + C(w / 2, 62, 41, STEEL) + '<g opacity=".55">' + times(9, i => S('M' + (w / 2 - 36) + ' ' + (30 + i * 8) + 'H' + (w / 2 + 36) + 'M' + (w / 2 - 32 + i * 8) + ' 28V96', '#6b7278', 1.4)) + '</g>' + trim(w - 20, 122, 20) + T(28, 122, 'MQ-3', 11) },
  mq7: { w: 160, h: 164, title: '', art: w => C(w / 2, 62, 50, BLACK) + C(w / 2, 62, 46, STEEL_D) + C(w / 2, 62, 41, STEEL) + '<g opacity=".55">' + times(9, i => S('M' + (w / 2 - 36) + ' ' + (30 + i * 8) + 'H' + (w / 2 + 36) + 'M' + (w / 2 - 32 + i * 8) + ' 28V96', '#6b7278', 1.4)) + '</g>' + trim(w - 20, 122, 20) + T(28, 122, 'MQ-7', 11) },
  uv: { w: 144, h: 112, color: BLUEB, title: 'GUVA-S12SD', art: w => R(w / 2 - 20, 28, 40, 38, '#dfeaf0', 7, EDGE) + R(w / 2 - 14, 34, 28, 26, STEEL_L, 3) + C(w / 2, 47, 7, '#6d82b5') + smd(26, 42, 90) + cap(w - 26, 42, 90) },
  dust: { w: 220, h: 128, color: BLACKB, title: 'GP2Y1010', art: w => R(w / 2 - 54, 28, 108, 58, COAL, 5, EDGE) + R(w / 2 - 42, 36, 84, 36, STEEL, 4) + R(w / 2 - 34, 42, 28, 24, '#111', 3) + R(w / 2 + 6, 42, 28, 24, '#111', 3) + C(w / 2 - 20, 54, 9, '#3b4a55') + C(w / 2 + 20, 54, 9, '#3b4a55') + T(w / 2, 112, 'SHARP', 8) },
  ina219: { w: 200, h: 124, color: PURPLE, title: 'INA219', art: w => R(w / 2 - 38, 10, 76, 30, '#2f9e4f', 4, EDGE) + C(w / 2 - 18, 25, 9, STEEL) + C(w / 2 + 18, 25, 9, STEEL) + R(w / 2 - 20, 24, 40, 2, GREY) + soic(w / 2 - 62, 72, 4, 'INA219') + R(w / 2 + 22, 52, 28, 14, '#333', 2) + cap(w / 2 + 58, 60) + smd(w / 2 + 58, 78) },
  voltagesensor: { w: 180, h: 116, color: BLUEB, title: '25V SENSOR', art: w => R(w / 2 - 30, 8, 60, 28, '#2f9e4f', 4, EDGE) + C(w / 2 - 15, 22, 9, STEEL) + C(w / 2 + 15, 22, 9, STEEL) + R(w / 2 - 52, 56, 34, 16, STEEL_L, 2) + R(w / 2 - 52, 56, 14, 16, '#b07a3a', 2) + T(w / 2 + 22, 52, '30k', 9) + T(w / 2 + 22, 78, '7.5k', 9) + smd(w / 2 + 60, 68) },
  hx711: { w: 170, h: 126, color: REDB, title: 'HX711', art: w => soic(w / 2 - 20, 58, 8, 'HX711') + R(w / 2 - 70, 14, 48, 20, '#2f9e4f', 3, EDGE) + R(w / 2 - 64, 18, 36, 12, '#111', 2) + cap(w / 2 + 58, 44) + cap(w / 2 + 58, 64) + lamp(w / 2 + 58, 84, '#ff6b5e') },
  amg8833: { w: 170, h: 122, color: PURPLE, title: 'AMG8833', art: w => R(w / 2 - 30, 24, 60, 54, STEEL, 5, EDGE) + R(w / 2 - 22, 32, 44, 38, COAL, 3) + C(w / 2, 51, 14, STEEL_D) + C(w / 2, 51, 10, '#1b1f23') + smd(28, 42, 90) + cap(w - 28, 42, 90) },
  ads1115: { w: 260, h: 124, color: PURPLE, title: 'ADS1115', art: w => soic(w / 2 - 10, 62, 4, 'ADS1115') + cap(w / 2 - 64, 44) + cap(w / 2 - 64, 68) + smd(w / 2 + 58, 50) + smd(w / 2 + 58, 70) + lamp(w / 2 + 34, 98, '#ff6b5e') },
  mcp4725: { w: 160, h: 112, color: PURPLE, title: 'MCP4725', art: w => soic(w / 2 - 10, 54, 3, 'MCP4725') + R(w / 2 + 38, 36, 26, 22, '#333') + C(w / 2 + 51, 47, 6, STEEL) + cap(w / 2 + 51, 74) + smd(28, 42, 90) },
  tm1637: { w: 220, h: 128, color: BLACKB, title: 'TM1637', art: w => R(w / 2 - 80, 14, 160, 70, '#111315', 4, EDGE) + times(4, i => bigdigit(w / 2 - 58 + i * 38, 26, 0.54, '#ff4a3c')) + smd(w / 2 - 104, 80) + smd(w / 2 + 100, 80) },
  max7219seg: { w: 320, h: 126, color: BLACKB, title: 'MAX7219', art: w => R(w / 2 - 130, 14, 260, 70, '#111315', 4, EDGE) + times(8, i => bigdigit(w / 2 - 112 + i * 31, 26, 0.42, '#ff4a3c')) + soic(w / 2 - 40, 100, 4, 'MAX7219') + cap(w / 2 + 30, 100) },
  keypad43: { w: 180, h: 210, color: BLACKB, letters: false, corners: false, art: w => R(6, 6, w - 12, 198, '#33383c', 6) + [...'123456789*0#'].map((k, i) => { const x = w / 2 + (i % 3 - 1) * 48, y = 34 + Math.floor(i / 3) * 46, red = '*0#'.includes(k); return R(x - 20, y - 20, 40, 40, red ? '#cf3830' : '#2a62bd', 5, 'stroke="#fff" stroke-width="1.6"') + T(x, y, k, 18, '#fff', { weight: 800 }); }).join('') },
  eeprom: { w: 160, h: 118, color: BLUEB, title: 'AT24C256', art: w => soic(w / 2, 54, 4, '24C256') + R(w / 2 - 64, 34, 16, 16, GOLD, 2) + R(w / 2 - 64, 56, 16, 16, GOLD, 2) + R(w / 2 - 64, 78, 16, 16, GOLD, 2) + cap(w / 2 + 56, 48) + smd(w / 2 + 56, 68) },
  canbus: { w: 220, h: 126, color: BLUEB, title: 'MCP2515 CAN', art: w => soic(w / 2 - 40, 54, 9, 'MCP2515') + soic(w / 2 + 36, 54, 4, 'TJA1050') + xtal(w / 2 - 4, 78) + R(w / 2 - 46, 92, 92, 24, '#2f9e4f', 4, EDGE) + C(w / 2 - 26, 104, 8, STEEL) + C(w / 2 + 26, 104, 8, STEEL) },
  pn532: { w: 240, h: 142, color: REDB, title: 'PN532 NFC', art: w => [0, 7, 14].map(d => R(24 + d, 16 + d, w - 100 - 2 * d, 92 - 2 * d, 'none', 12, 'stroke="' + (d === 0 ? GOLD : '#c9a24a') + '" stroke-width="2.4"')).join('') + T(24 + (w - 100) / 2, 62, '13.56 MHz', 11) + R(w - 54, 30, 30, 30, STEEL, 4, EDGE) + T(w - 39, 45, 'NFC', 8) },
  usbttl: { w: 230, h: 124, color: BLUEB, title: 'CH340G', art: w => usb(56, 8, 60, 18) + soic(w / 2 + 10, 54, 8, 'CH340G') + xtal(w / 2 - 54, 44) + lamp(w / 2 + 54, 38, '#ff6b5e') + lamp(w / 2 + 54, 56, '#7be495') + C(w / 2 - 70, 100, 7, '#111') + C(w / 2 - 50, 100, 7, '#111') },
  ams1117: { w: 160, h: 110, color: BLUEB, title: 'AMS1117 3.3V', art: w => R(w / 2 - 26, 28, 52, 34, COAL, 3) + R(w / 2 - 20, 34, 40, 22, STEEL, 2) + cap(28, 44) + cap(w - 28, 44) + lamp(w / 2, 82, '#7be495') },
  soilcap: { w: 120, h: 220, clear: 110, title: 'CAP SOIL', ty: 130, art: w => R(w / 2 - 24, 8, 48, 100, GOLD, 4, EDGE) + R(w / 2 - 20, 12, 40, 92, '#1a1d20', 2) + S('M' + (w / 2 - 8) + ' 16V96M' + (w / 2 + 8) + ' 16V96', '#d9b04c', 3) + smd(w / 2, 20) },

  adxl335: { w: 150, h: 112, title: 'ADXL335', art: w => qfp(w / 2, 50, 28) + cap(34, 42) + cap(34, 56) + S(`M${w - 44} 62h22m-4 -3l4 3l-4 3M${w - 44} 62v-24m-3 4l3 -4l3 4`, '#fff', 1.6) + T(w - 16, 62, 'X', 9) + T(w - 44, 30, 'Y', 9) },
  rotaryencoder: { w: 150, h: 156, color: BLACKB, art: w => R(w / 2 - 34, 24, 68, 68, GREENB, 3) + R(w / 2 - 30, 20, 60, 72, STEEL, 3) + knob(w / 2, 56, 29) + smd(24, 40, 90) + smd(24, 66, 90) },
  joystick: { w: 170, h: 178, color: BLACKB, art: w => R(w / 2 - 48, 22, 96, 96, STEEL_D, 6) + C(w / 2, 70, 46, '#1b1d1f') + C(w / 2, 70, 33, '#44494e') + C(w / 2, 70, 27, '#363b3f') + R(14, 44, 22, 48, GREEN, 3) },
  rfid: { w: 260, h: 148, title: '', art: w => [0, 6, 12].map(d => R(18 + d, 14 + d, w - 100 - 2 * d, 84 - 2 * d, 'none', 10, `stroke="${GOLD}" stroke-width="2.4"`)).join('') + T(18 + (w - 100) / 2, 56, 'RFID-RC522', 13) + qfp(w - 42, 40, 26) + xtal(w - 42, 78) + lamp(w - 42, 98, '#ff6b5e') },
  captouch: { w: 130, h: 134, color: REDB, art: w => R(16, 24, w - 32, 54, GOLD, 8) + R(20, 28, w - 40, 46, '#e8c56a', 6) + T(w / 2, 52, 'TOUCH', 15, '#7a2020', { weight: 800 }) + smd(w / 2, 90) },
  keypad44: { w: 200, h: 222, color: BLACKB, letters: false, corners: false, art: w => R(6, 6, w - 12, 210, '#33383c', 6) + [...'123A456B789C*0#D'].map((k, i) => { const x = w / 2 + (i % 4 - 1.5) * 44, y = 32 + (i >> 2) * 44, red = 'ABCD*#'.includes(k); return R(x - 18, y - 18, 36, 36, red ? '#cf3830' : '#2a62bd', 5, 'stroke="#fff" stroke-width="1.6"') + T(x, y, k, 18, '#fff', { weight: 800 }); }).join('') + T(w / 2, 197, '1  2  3  4', 1, 'none') },
  rotary: { w: 160, h: 170, title: '', art: w => C(w / 2, 72, 42, '#17191b') + knob(w / 2, 72, 34) + [[-58, -10, '1'], [-34, -46, '2'], [34, -46, '3'], [58, -10, '4']].map(([x, y, c]) => T(w / 2 + x, 72 + y, c, 13, '#fff', { weight: 800 })).join('') },
  relay: { w: 290, h: 172, xs: w => [-2.5, -1.5, -.5, .5, 1.5, 2.5].map(i => w / 2 + i * 48), art: w => screw(w / 2 + 2, 6, 3, 34) + R(18, 14, 86, 84, '#2a6fd0', 3, EDGE) + R(18, 14, 86, 8, '#fff3', 3) + T(61, 46, '5V RELAY', 12) + T(61, 64, '10A 250V', 9) + soic(w - 70, 66, 2) + lamp(w - 30, 60, '#ff6b5e') + lamp(w - 30, 76) + smd(w - 70, 92) },
  neopixel: { w: 262, h: 74, color: BLACKB, letters: true, corners: false, art: w => times(8, i => R(10 + i * 31, 9, 25, 25, '#fafbfb', 2) + C(22.5 + i * 31, 21.5, 9, ['#ff5a4a', '#ff9f40', '#ffd84a', '#6fdc6f', '#4fd0e0', '#5a8cff', '#a86bff', '#ff6bc0'][i])) },
  l298n: { w: 330, h: 178, corners: false, color: REDB, art: w => screw(12, 6, 3) + screw(w - 108, 6, 4) + R(w / 2 - 50, 26, 86, 84, '#17191b', 3) + times(8, i => R(w / 2 - 46 + i * 10.4, 22, 5, 92, '#3d4348', 1)) + can(w / 2 + 62, 84, 16) + soic(40, 74, 4) + smd(38, 100) + lamp(74, 100, '#ff6b5e') + T(w - 52, 118, 'L298N', 13) },
  bbps: { w: 220, l: -14, h: 112, color: BLACKB, corners: false, art: w => R(-12, 14, 66, 52, '#17191b', 4) + R(-12, 14, 14, 52, COAL, 3) + usb(78, 4, 34, 30) + soic(118, 26, 3) + can(150, 28, 12) + can(180, 28, 12) + lamp(w - 22, 62, '#7be495') + button(w - 22, 88, '#fff') + T(120, 60, 'BREADBOARD POWER', 9) + mount(w - 12, 12, 5) },
  buck: { w: 250, h: 116, corners: false, xs: w => [34, 74, w - 74, w - 34], art: w => can(28, 28, 17) + can(w - 28, 28, 17) + R(62, 14, 34, 28, BLACK, 2) + R(66, 42, 26, 5, STEEL_L) + C(148, 40, 26, COPPER) + times(16, i => at(148, 40, R(-1.4, -27, 2.8, 16, '#7a3f16'), i * 22.5)) + C(148, 40, 10, BLUEB) + trim(80, 72, 22) + T(w / 2, 98, 'LM2596', 11) + T(54, 106, 'IN', 1, 'none') },
  boost: { w: 250, h: 104, corners: false, xs: w => [34, 74, w - 74, w - 34], art: w => can(24, 24, 13) + can(w - 24, 24, 13) + R(66, 10, 44, 44, '#33383c', 6) + T(88, 32, '4R7', 13, '#c9cdd0') + soic(136, 28, 3) + R(158, 16, 26, 22, BLACK, 2) + trim(136, 60, 20) + T(w / 2, 86, 'MT3608', 11) },
  hc05: { w: 200, h: 134, title: 'HC-05', ty: 12, art: w => R(30, 26, w - 60, 62, '#2f8a50', 2) + times(11, i => R(36 + i * (w - 78) / 10, 84, 6, 6, GOLD)) + S('M38 78V34h8v36h8V34h8v36h8V34', GOLD, 2.6) + R(82, 32, w - 124, 48, STEEL, 2, EDGE) + T(82 + (w - 124) / 2, 56, 'BC417', 10, '#474d52') + lamp(w - 15, 60, '#ff6b5e', 90) },
  nrf24: { w: 230, h: 128, color: BLACKB, title: 'nRF24L01+', ty: 76, art: w => xtal(40, 32) + qfp(92, 36, 24) + cap(126, 28) + smd(126, 44) + S(`M${w - 78} 56V18h12v28h12V18h12v28h12V18h12v28`, GOLD, 4) },
  ds3231: { w: 190, h: 156, title: 'DS3231', ty: 14, art: w => C(w / 2 - 30, 68, 40, '#17191b') + C(w / 2 - 30, 68, 36, STEEL) + C(w / 2 - 30, 68, 32, STEEL_L) + T(w / 2 - 30, 60, '+', 16, '#5a6167') + T(w / 2 - 30, 78, 'CR2032', 11, '#5a6167') + soic(w - 44, 50, 6, 'DS3231') + smd(w - 44, 78) + lamp(w - 44, 96, '#ff6b5e') },
  microsd: { w: 190, h: 146, title: 'microSD', ty: 13, art: w => R(w / 2 - 38, 24, 76, 70, STEEL, 3, EDGE) + R(w / 2 - 32, 30, 64, 12, STEEL_L, 1) + R(w / 2 - 26, 50, 14, 5, GREY) + R(w / 2 + 12, 50, 14, 5, GREY) + P(`M${w / 2 - 28} 94v8h56v-8z`, BLACK) + soic(26, 56, 4, '', 90) + smd(w - 26, 50) + cap(w - 26, 66) },
  lcd1602: lcd(118, ['Hello, Circuit', 'Dynamix!']), lcd2004: lcd(158, ['Line one', 'Line two', 'Line three', 'Line four']),
  oled096: oled(146, 132), oled130: oled(160, 142), tft24: tft(160, 182), tft35: tft(190, 196),
  nokia5110: { w: 160, h: 158, color: REDB, art: w => glassy(24, 24, w - 48, 82, ['84×48', 'LCD'], { frame: STEEL, back: '#b7c7a3', ink: '#26301f', size: 14 }) },
  epaper: { w: 170, h: 160, color: '#1d3f91', art: w => R(w / 2 - 20, 2, 40, 12, '#e0862c') + glassy(20, 22, w - 40, 86, ['E-Paper'], { frame: '#fff', back: '#e9e8e2', ink: '#222', size: 18 }) },
  seg4: { w: 300, h: 126, color: BLACKB, letters: false, corners: false, art: w => R(6, 6, w - 12, 100, '#1b1d1f', 3, 'stroke="#fff" stroke-width="2"') + times(4, i => bigdigit(w / 2 + (i - 2) * 62 + 12, 22, .66)) },
  matrix8x8: { w: 300, h: 196, color: BLACKB, letters: false, art: w => R(w / 2 - 80, 10, 160, 160, '#17191b', 3, 'stroke="#fff" stroke-width="2"') + times(64, i => { const c = i % 8, r = i >> 3; return C(w / 2 + (c - 3.5) * 19, 90 + (r - 3.5) * 19, 7.4, ['00000000', '01100110', '11111111', '11111111', '01111110', '00111100', '00011000', '00000000'][r][c] === '1' ? '#ff4a3a' : '#5b3634'); }) },
};

/** the seven segment display from the front: five legs above it and five below */
function sevenseg() {
  const w = 170, top = 24, h = 226, X = i => w / 2 + (i - 2) * 30, pins = {}; let s = '';
  ['g', 'f', 'com2', 'a', 'b'].forEach((id, i) => { pins[id] = [X(i), 0, 'U']; s += R(X(i) - 3, 0, 6, top + 4, STEEL); });
  ['e', 'd', 'com', 'c', 'dp'].forEach((id, i) => { pins[id] = [X(i), top * 2 + h, 'D']; s += R(X(i) - 3, top + h - 4, 6, top + 4, STEEL); });
  s += R(0, top, w, h, '#e9ebeb', 4, EDGE) + R(6, top + 6, w - 12, h - 12, BLACK, 2) + bigdigit(42, top + 40, 1.45, '#ff7a6b', true);
  s += [1, 2, 3, 4, 5].map((n, i) => T(X(i), top + h - 15, n, 9, '#aeb4b9')).join('') + [10, 9, 8, 7, 6].map((n, i) => T(X(i), top + 15, n, 9, '#aeb4b9')).join('');
  return { w, h: h + 2 * top, s, pins };
}

// ---------------------------------------------------------------- holes and wires
function holes(type) {
  const rails = type !== 'miniboard', cols = 11, p = 19, x0 = 30, w = x0 * 2 + (cols - 1) * p, pins = {}, Y = '#ffc928';
  const sq = (x, y) => R(x - 3.6, y - 3.6, 7.2, 7.2, '#2b2f33', 1); let s = '', y = rails ? 28 : 22;
  const rail = (sign, c) => { s += R(x0 - 9, y - 8, (cols - 1) * p + 18, 16, c, 8, 'opacity=".28"') + T(12, y, sign, 15, c, { weight: 800 }) + times(cols - 1, i => (i % 6 !== 5 ? sq(x0 + (i + .5) * p, y) : '')); if (rails) pins[sign] ??= [0, y, 'L']; y += p; };
  const half = (name, letters) => { const t = y; s += times(cols, i => R(x0 + i * p - 7.5, t - 8, 15, 4 * p + 16, Y, 7.5, `opacity="${i === 3 ? 1 : .32}"`) + times(5, j => sq(x0 + i * p, t + j * p))) + [...letters].map((c, j) => T(12, t + j * p, c, 10, '#7a8086')).join(''); pins[name] = [0, t + 2 * p, 'L']; y = t + 4 * p; };
  // as on a real board: on both edges the + rail comes first, seen from the front
  const pair = () => { s += R(8, y - 14, w - 16, 2, BLUE); rail('−', BLUE); rail('+', RED); s += R(8, y - 6, w - 16, 2, RED); };
  if (rails) { pair(); y += 12; }
  half('f–j', 'jihgf'); y += 20; s += R(0, y - 5, w, 12, '#dcdad2'); y += 22; half('a–e', 'edcba');
  if (rails) { y += 36; pair(); y += 5; } else y += 22;
  // the tabs that hold on to the next board, in front and on the right
  const tab = d => `<path d="${d}" fill="#f8f7f3" stroke="#c9c7bd" stroke-width="1.5"/>`, long = rails ? [.19, .5, .81] : [.25, .75], short = rails ? [.25, .75] : [.5];
  const tabs = long.map(k => tab(`M${n1(w * k - 7)} ${n1(y - 2)}v2l-5 7h24l-5-7v-2`)).join('') + short.map(k => tab(`M${n1(w - 2)} ${n1(y * k - 7)}h2l7-5v24l-7-5h-2`)).join('');
  return { w: w + 8, h: y + 8, s: tabs + R(0, 0, w, y, '#f8f7f3', 5, 'stroke="#c9c7bd" stroke-width="1.5"') + s, pins };
}
const wires = plug => ({ w: 230, h: 92, pins: { 1: [0, 70, 'L'], 2: [230, 70, 'R'] }, s: S('M34 70C70 70 60 14 115 14S160 70 196 70', '#1d7a36', 9) + S('M34 70C70 70 60 14 115 14S160 70 196 70', '#36a855', 6) + R(0, 68, 22, 4, STEEL, 1) + R(208, 68, 22, 4, STEEL, 1) + (plug ? R(14, 62, 36, 16, BLACK, 3) + R(180, 62, 36, 16, BLACK, 3) + R(17, 65, 30, 3, '#fff3') + R(183, 65, 30, 3, '#fff3') : '') });
/** boards for soldering: nothing on them is a pin */
const pads = (w, h, nx, ny, color, ring, more = () => '', skip = () => false) => ({ w, h, pins: {}, s: R(0, 0, w, h, color, 5, EDGE) + more(w, h) + times(nx * ny, i => { const x = w / 2 + (i % nx - (nx - 1) / 2) * 17, r = Math.floor(i / nx), y = h / 2 + (r - (ny - 1) / 2) * 17; return skip(r) ? '' : C(x, y, 5.4, ring) + C(x, y, 2.6, '#fff'); }) + [[10, 10], [w - 10, 10], [10, h - 10], [w - 10, h - 10]].map(p => mount(...p, 6)).join('') });
const OTHER = {
  led1w: () => leads('led1w', 190, 160, C(95, 82, 76, STEEL_D, EDGE) + C(95, 82, 70, STEEL) + C(95, 82, 62, STEEL_L) + P('M95 6l8 8h-16zM95 158l8 -8h-16zM6 82l8 -8v16zM184 82l-8 -8v16z', GOLD) + S('M70 42a56 56 0 0 1 48 0M70 122a56 56 0 0 0 48 0', '#fff', 12, 'opacity=".35"') + C(95, 82, 46, '#f4f5f6', 'stroke="#c3cacf" stroke-width="2"') + C(95, 82, 38, '#ffd84a') + S('M75 62a30 30 0 0 1 22 -14', '#fff', 6, 'opacity=".7"'), { colors: [RED, BLACK], step: 42, len: 38 }),
  servo360: () => leads('servo360', 170, 140, R(0, 60, 170, 12, '#2d6fd2', 2) + C(11, 66, 3.5, '#fff') + C(159, 66, 3.5, '#fff') + R(24, 38, 122, 102, '#2f7de0', 5) + R(24, 60, 122, 12, '#2566ba') + C(58, 38, 20, '#2566ba') + R(24, 38, 122, 22, '#2f7de0') + R(52, 8, 12, 14, '#f4f5f6') + C(58, 8, 26, '#fafbfb', 'stroke="#aab2b8" stroke-width="3"') + R(38, 84, 94, 40, BLACK, 3) + T(85, 100, '360 SERVO', 11, '#ffb35c') + T(85, 116, 'CONTINUOUS', 8, '#c9cdd0'), { colors: ['#7a4a22', RED, '#ee8a1d'], step: 52, len: 52 }),
  linearactuator: () => leads('linearactuator', 230, 132, R(0, 44, 112, 48, STEEL, 10, EDGE) + R(18, 50, 82, 34, '#fff8', 8) + R(104, 58, 72, 20, STEEL_L, 8) + R(176, 48, 48, 40, STEEL_D, 8, EDGE) + R(0, 38, 34, 60, COAL, 5) + T(17, 68, '12V', 10, '#fff') + T(92, 68, '4 cm', 11, '#474d52'), { colors: [RED, BLACK], step: 38, len: 40 }),
  floatswitch: () => leads('floatswitch', 140, 156, R(65, 0, 10, 100, STEEL, 4) + C(71, 64, 30, '#d9e2e5', 'stroke="#8d959c" stroke-width="2"') + E(71, 64, 22, 12, '#b9c6cb', 'stroke="#8d959c" stroke-width="1.8"') + R(52, 110, 38, 36, BLACK, 4) + T(71, 128, 'FLOAT', 8), { colors: [RED, '#2d6fd2'], step: 38 }),
  lipo2s: () => leads('lipo2s', 230, 124, R(0, 0, 230, 124, BLACK, 6) + R(8, 8, 214, 108, '#2364a3', 4) + R(16, 0, 70, 14, '#f0c22e', 2) + T(115, 46, 'LiPo 2S', 22, '#fff') + T(115, 78, '7.4V 2200mAh', 12, '#dce9f5') + R(168, 20, 26, 84, STEEL, 3, EDGE) + R(172, 26, 18, 72, '#333', 2) + C(181, 38, 5, '#c9cdd0') + C(181, 62, 5, '#c9cdd0') + C(181, 86, 5, '#c9cdd0'), { colors: [BLACK, RED], step: 50 }),
  lipo3s: () => leads('lipo3s', 230, 124, R(0, 0, 230, 124, BLACK, 6) + R(8, 8, 214, 108, '#284f9a', 4) + R(16, 0, 70, 14, '#f0c22e', 2) + T(115, 46, 'LiPo 3S', 22, '#fff') + T(115, 78, '11.1V 2200mAh', 12, '#dce9f5') + R(168, 20, 26, 84, STEEL, 3, EDGE) + R(172, 26, 18, 72, '#333', 2) + C(181, 38, 5, '#c9cdd0') + C(181, 62, 5, '#c9cdd0') + C(181, 86, 5, '#c9cdd0'), { colors: [BLACK, RED], step: 50 }),
  usbc: () => leads('usbc', 150, 128, R(16, 30, 118, 68, '#1f4f9a', 6, EDGE) + R(60, 8, 44, 38, STEEL, 8, EDGE) + R(68, 16, 28, 22, COAL, 4) + R(70, 56, 24, 16, STEEL_L, 2) + T(74, 42, 'USB-C', 9) + T(42, 78, '5V', 12), { colors: [BLACK, RED], step: 42 }),
  waterflow: () => leads('waterflow', 210, 142, R(18, 52, 72, 34, STEEL, 6, EDGE) + R(0, 58, 26, 22, GOLD, 4) + R(86, 58, 26, 22, GOLD, 4) + R(84, 50, 46, 38, BLACK, 6) + C(108, 69, 15, '#39424a', 'stroke="#8d959c" stroke-width="2"') + R(102, 62, 12, 14, '#d8352c', 2) + T(107, 104, 'YF-S201', 9), { colors: [RED, BLACK, '#f0c22e'], step: 40 }),

  gearmotor: () => leads('gearmotor', 190, 146, R(18, 30, 86, 74, '#f0c22e', 8, EDGE) + R(78, 22, 32, 54, STEEL_L, 12, EDGE) + R(0, 34, 40, 36, STEEL, 12, EDGE) + C(132, 70, 56, '#25292c') + C(132, 70, 46, '#f0c22e') + C(132, 70, 16, STEEL_L) + times(5, i => at(132, 70, R(-4, -40, 8, 20, '#e0ae16'), i * 72 - 90)), { colors: [RED, BLACK], step: 38, len: 40 }),
  sevenseg, bargraph: bars, dipswitch: () => levers('dipswitch'), dipswitch8: () => levers('dipswitch8'), pushbutton: push, supply: () => bench('supply'), isource: () => bench('isource'),
  breadboard: () => holes('breadboard'), halfboard: () => holes('halfboard'), miniboard: () => holes('miniboard'), wire: () => wires(false), cable: () => wires(true),
  perfboard: () => pads(280, 172, 14, 8, '#cf9a62', '#b8692e'), protoboard: () => pads(280, 172, 14, 8, '#2461b8', GOLD),
  solderboard: () => pads(350, 200, 19, 9, '#e3c588', STEEL, (w, h) => R(20, 20, w - 40, 7, COPPER, 3) + R(20, h - 27, w - 40, 7, COPPER, 3) + times(19, i => { const x = w / 2 + (i - 9) * 17; return R(x - 4, h / 2 - 72, 8, 60, COPPER, 3) + R(x - 4, h / 2 + 12, 8, 60, COPPER, 3); }), r => r === 4),
};


// ---------------------------------------------------------------- 100 more parts: drawings for the parts pages
Object.assign(CHIP, {
  lm339: 'LM339N', lm311: 'LM311N', tl072: 'TL072CP', tl081: 'TL081CP', cd4052: 'CD4052BE', cd4066: 'CD4066BE',
  hc165: '74HC165N', hc245: '74HC245N', hc573: '74HC573N', uln2803: 'ULN2803A', sn754410: 'SN754410NE',
  mcp3008: 'MCP3008N', max232: 'MAX232N', max485: 'MAX485N', pcf8574: 'PCF8574N', lm3914: 'LM3914N',
  op07: 'OP07CP', ds1307: 'DS1307N', tc4427: 'TC4427N',
});

const modArt = {
  chip: (label, icon) => w => (icon ?? '') + soic(w / 2, 48, 4, label) + cap(24, 38, 90) + smd(w - 26, 38, 90),
  gas: (label) => w => C(w / 2, 54, 38, BLACK) + C(w / 2, 54, 35, STEEL_D) + C(w / 2, 54, 31, STEEL) + '<g opacity=".55">' + times(8, i => S(`M${w / 2 - 27} ${26 + i * 8}H${w / 2 + 27}M${w / 2 - 24 + i * 8} 24V84`, '#6b7278', 1.3)) + '</g>' + trim(w - 20, 98, 16) + T(20, 100, label, 10),
  can: (label, hole = true) => w => R(w / 2 - 27, 24, 54, 44, STEEL, 6, EDGE) + R(w / 2 - 22, 29, 44, 34, STEEL_L, 3) + (hole ? C(w / 2 + 12, 36, 3.5, '#444') : '') + T(w / 2, 53, label, 9, '#4a4f54') + cap(24, 44, 90) + smd(w - 25, 44, 90),
  white: (label) => w => R(w / 2 - 24, 24, 48, 44, '#f1f3f4', 5, EDGE) + R(w / 2 - 17, 32, 34, 22, '#dfe5e8', 3) + C(w / 2, 44, 7, '#b4c0c6') + T(w / 2, 80, label, 9, '#4a4f54') + cap(24, 44, 90) + smd(w - 25, 44, 90),
  imu: (label, icon) => w => qfp(w / 2, 54, 34, label) + cap(24, 40) + cap(24, 58) + smd(w - 26, 40) + smd(w - 26, 58) + (icon ?? ''),
  tof: (label) => w => R(w / 2 - 52, 26, 72, 44, STEEL, 5, EDGE) + R(w / 2 - 45, 32, 32, 32, COAL, 2) + R(w / 2 + 8, 32, 9, 32, COAL, 2) + C(w / 2 - 29, 48, 8, '#1a1d22') + C(w / 2 - 29, 48, 4, '#54606a') + cap(w - 26, 46, 90) + T(w / 2, 86, label, 9, '#fff'),
  mic: (label) => w => C(w / 2, 56, 30, STEEL_D) + C(w / 2, 56, 27, STEEL) + C(w / 2, 56, 21, '#3b4147') + times(6, i => S(`M${w / 2 - 17} ${48 + i * 4}H${w / 2 + 17}`, '#7b838a', 1.4)) + trim(w - 22, 46, 20) + T(26, 86, label, 9),
};

const mArt = (title, color, art, o = {}) => ({ w: 160, h: 112, color, title, art, ...o });
Object.assign(MODULE, {
  ws2812: { w: 150, h: 100, color: BLACKB, title: 'WS2812B', art: w => R(w / 2 - 24, 22, 48, 48, '#f7f8f8', 5, EDGE) + R(w / 2 - 15, 31, 30, 30, '#fff', 4, EDGE) + C(w / 2, 46, 10, '#ff5a4a') + R(w / 2 - 19, 43, 9, 7, GOLD, 1) + R(w / 2 + 10, 43, 9, 7, GOLD, 1) + cap(26, 40, 90) + smd(w - 26, 40, 90) },
  relay2: { w: 320, h: 150, color: BLUEB, title: '2 CHANNEL RELAY', corners: true, art: w => R(26, 26, 96, 66, '#2466c4', 5, EDGE) + T(74, 48, '5V RELAY', 12) + T(74, 66, '10A 250V', 9) + R(142, 26, 96, 66, '#2466c4', 5, EDGE) + T(190, 48, '5V RELAY', 12) + T(190, 66, '10A 250V', 9) + R(252, 28, 36, 62, '#2d6fd2', 4) + times(4, i => C(270, 38 + i * 15, 5.5, STEEL)) + soic(42, 102, 4, 'PC817') + soic(84, 102, 4, 'PC817') + lamp(122, 102, '#ff6b5e') + cap(144, 102) },
  ssr: { w: 170, h: 128, color: BLACKB, title: 'SSR-5DA', art: w => R(w / 2 - 60, 20, 120, 58, '#22262a', 5, EDGE) + R(w / 2 - 54, 28, 108, 38, '#e9ecee', 3) + R(w / 2 - 44, 38, 88, 14, '#dfe3e5', 2) + T(w / 2, 45, 'SSR-25DA', 11, '#3b4147') + [[-46, 22], [46, 22], [-46, 76], [46, 76]].map(([x, y]) => C(w / 2 + x, y, 5, STEEL)).join('') + T(w / 2, 94, '3-32 VDC  5A', 9) + cap(26, 72) + R(w - 46, 62, 22, 14, RED, 2) },
  tp4056: { w: 176, h: 122, color: BLUEB, title: 'TP4056', art: w => R(w / 2 - 28, 12, 56, 28, STEEL, 4, EDGE) + R(w / 2 - 20, 17, 40, 18, COAL, 3) + soic(w / 2 - 34, 62, 4, 'TP4056') + R(w / 2 + 18, 50, 24, 22, '#3b3f43', 3) + C(w / 2 + 30, 61, 5, STEEL) + cap(w / 2 + 46, 78) + lamp(w / 2 + 54, 48, '#ff6b5e') + lamp(w / 2 + 68, 48, '#7be495') },
  buckboost: { w: 240, h: 132, color: PURPLE, title: 'XL6009', art: w => can(28, 30, 17) + can(w - 28, 30, 17) + C(138, 44, 26, COPPER) + times(14, i => at(138, 44, R(-1.5, -27, 3, 15, '#7a3f16'), i * 25.7)) + C(138, 44, 10, BLUEB) + trim(84, 64, 22) + soic(112, 74, 4, 'XL6009') + cap(70, 46) },
  hm10: { w: 190, h: 128, color: BLUEB, title: 'HM-10 BLE', art: w => R(28, 26, w - 56, 52, '#2d8a5c', 4, EDGE) + times(10, i => R(36 + i * (w - 80) / 9, 68, 6, 6, GOLD)) + R(60, 32, w - 120, 38, STEEL, 3, EDGE) + T(w / 2, 52, 'BT 4.0', 10, '#474d52') + lamp(w - 26, 58, '#7be495') },
  hc06: { w: 190, h: 124, color: GREEN, title: 'HC-06', art: w => R(26, 24, w - 52, 50, '#2d8a5c', 4, EDGE) + times(11, i => R(32 + i * (w - 70) / 10, 66, 6, 6, GOLD)) + R(62, 30, w - 124, 36, STEEL, 3, EDGE) + T(w / 2, 49, 'BC417', 10, '#474d52') + lamp(w - 24, 56, '#ff6b5e') },
  gsm: { w: 220, h: 150, color: REDB, title: 'SIM800L', art: w => R(w / 2 - 62, 24, 62, 54, STEEL, 5, EDGE) + R(w / 2 - 54, 34, 46, 34, COAL, 3) + T(w / 2 - 31, 52, 'SIM', 11, '#fff') + soic(w / 2 + 44, 48, 5, 'SIM800L') + C(w - 24, 96, 5, GOLD) + times(6, i => R(w - 34, 96 - i * 0, 20, 3, GOLD)) + S(`M${w - 22} 96V44m-8 8l8 -8l8 8M${w - 22} 60h12M${w - 22} 72h12`, STEEL_L, 2.2) + cap(34, 98) + lamp(w / 2, 98, '#7be495') },
  lora: { w: 230, h: 140, color: BLUEB, title: 'SX1278 LoRa 433 MHz', art: w => R(w / 2 - 36, 22, 72, 48, STEEL, 5, EDGE) + R(w / 2 - 30, 28, 60, 36, STEEL_L, 3) + T(w / 2, 47, 'SX1278', 11, '#474d52') + xtal(30, 42) + cap(30, 66) + C(w - 30, 46, 7, GOLD) + T(w - 30, 64, 'U.FL', 7, '#fff') + lamp(w - 30, 86, '#7be495') },
  fingerprint: { w: 180, h: 170, color: BLACKB, title: 'R307', art: w => C(w / 2, 72, 42, '#14171a') + C(w / 2, 72, 36, '#e8ecef', 'stroke="#8d959c" stroke-width="3"') + C(w / 2, 72, 28, '#f7fbfd') + times(4, i => S(`M${w / 2 - 22 + i * 5} 58c18 8 30 8 44 0M${w / 2 - 20 + i * 4} 68c18 8 34 8 42 0`, '#8a949a', 1.8)) + lamp(w / 2, 128, '#ff6b5e') + soic(w / 2 - 40, 132, 4, 'DSP') },
  flash: { w: 200, h: 128, color: PURPLE, title: 'W25Q64', art: w => soic(w / 2, 52, 5, 'W25Q64') + R(w / 2 - 70, 34, 18, 18, GOLD, 2) + R(w / 2 - 70, 58, 18, 18, GOLD, 2) + cap(w / 2 + 58, 44) + smd(w / 2 + 58, 64) + lamp(w / 2 + 40, 86, '#7be495') },
  mq4: mArt('', BLUEB, modArt.gas('MQ-4')), mq5: mArt('', BLUEB, modArt.gas('MQ-5')), mq8: mArt('', BLUEB, modArt.gas('MQ-8')),
  sharp: mArt('GP2Y0A21', BLUEB, w => R(w / 2 - 42, 26, 84, 44, '#252a2f', 5, EDGE) + [-20, 20].map(dx => C(w / 2 + dx, 48, 13, '#15191d', `stroke="${STEEL_D}" stroke-width="2.5"`) + C(w / 2 + dx, 48, 7, '#2f3640')).join('') + soic(28, 88, 3) + T(w / 2, 90, 'SHARP  GP2Y0A21', 8)),
  us100: { w: 220, h: 112, color: BLUEB, title: 'US-100', art: w => [50, w - 50].map(x => C(x, 46, 36, STEEL_D) + C(x, 46, 32, STEEL) + C(x, 46, 24, '#3d4348') + times(5, i => S(`M${x - 18} ${30 + i * 8}H${x + 18}M${x - 16 + i * 8} ${28}V${64}`, '#8d959c', 1.2))).join('') + soic(w / 2, 46, 8) },
  pms5003: { w: 220, h: 150, color: BLACKB, title: 'PMS5003', art: w => R(w / 2 - 58, 20, 104, 72, '#252a2e', 6, EDGE) + R(w / 2 - 46, 30, 80, 40, '#3c4247', 4) + times(6, i => R(w / 2 - 43 + i * 13, 32, 8, 36, '#17191b')) + R(w / 2 + 44, 32, 16, 40, STEEL, 3) + T(w / 2, 112, 'LASER PM SENSOR', 8) },
  scd30: mArt('SCD30', GREEN, w => R(w / 2 - 34, 22, 68, 52, '#c9a24a', 6, EDGE) + R(w / 2 - 27, 30, 54, 36, '#e0be6a', 4) + C(w / 2 + 16, 40, 4, '#5b4b26') + T(w / 2, 50, 'SCD30', 11, '#4e3d16') + T(w / 2, 88, 'NDIR CO2', 8)),
  max6675: mArt('MAX6675', BLUEB, w => R(w / 2 + 32, 30, 34, 36, '#2d6fd2', 4, EDGE) + [[-8, 8], [8, 8], [-8, -8], [8, -8]].map(([dx, dy]) => C(w / 2 + 49 + dx * 1.4, 48 + dy * 1.4, 3, STEEL)).join('') + soic(w / 2 - 26, 50, 4, 'MAX6675') + cap(w / 2 - 30, 78) + T(w / 2, 88, 'K-THERMOCOUPLE', 8)),
  max31865: mArt('MAX31865', BLUEB, w => R(w / 2 + 38, 28, 36, 38, '#2f9e4f', 4, EDGE) + [[-9, 9], [9, 9], [-9, -9], [9, -9]].map(([dx, dy]) => C(w / 2 + 56 + dx * 1.4, 47 + dy * 1.4, 3, STEEL)).join('') + soic(w / 2 - 28, 50, 4, 'MAX31865') + T(w / 2, 88, 'PT100 / PT1000', 8)),
  mpu9250: mArt('MPU9250', PURPLE, modArt.imu('MPU')),
  icm20948: mArt('ICM-20948', PURPLE, modArt.imu('ICM')),
  ms5611: mArt('MS5611', BLUEB, modArt.can('MS5611')),
  bmp390: mArt('BMP390', PURPLE, modArt.can('BMP390')),
  bme680: mArt('BME680', BLUEB, w => R(w / 2 - 27, 22, 54, 52, STEEL, 6, EDGE) + R(w / 2 - 21, 28, 42, 38, STEEL_L, 3) + C(w / 2 - 8, 40, 4, '#444') + T(w / 2, 60, 'BME680', 8, '#4a4f54') + cap(24, 90) + smd(w - 25, 90)),
  aht20: mArt('AHT20', BLUEB, modArt.white('AHT20')),
  sht40: mArt('SHT40', PURPLE, modArt.white('SHT40')),
  tmp117: mArt('TMP117', PURPLE, w => R(w / 2 - 22, 30, 44, 34, '#2a2e33', 4, EDGE) + R(w / 2 - 16, 36, 32, 22, '#42484e', 2) + C(w / 2 - 9, 43, 2.4, '#8d959c') + T(w / 2, 82, 'TMP117', 9, '#4a4f54') + cap(24, 44, 90) + smd(w - 26, 44, 90)),
  tsl2591: mArt('TSL2591', PURPLE, w => R(w / 2 - 28, 24, 56, 46, '#1c2024', 6, EDGE) + R(w / 2 - 21, 31, 42, 32, '#2f3c4c', 4) + C(w / 2, 47, 11, '#4b6584') + T(w / 2, 86, 'LUX + IR', 8, '#4a4f54') + cap(24, 44, 90) + smd(w - 26, 44, 90)),
  adxl345: mArt('ADXL345', BLUEB, modArt.imu('ADXL')),
  vl53l1x: mArt('VL53L1X', PURPLE, modArt.tof('4 m TOF')),
  as5600: mArt('AS5600', PURPLE, w => qfp(w / 2, 50, 34, 'AS5600') + R(w / 2 - 28, 34, 56, 32, 'none', 16, `stroke="${GOLD}" stroke-width="2" stroke-dasharray="4 4"`) + cap(24, 42) + cap(24, 62) + T(w / 2, 88, 'MAGNETIC ENCODER', 7.5)),
  rcwl0516: mArt('RCWL-0516', REDB, w => soic(w / 2 - 26, 48, 4, 'RCWL') + R(w / 2 + 18, 28, 40, 40, 'none', 14, `stroke="${GOLD}" stroke-width="2.5"`) + times(3, i => S(`M${w / 2 + 30 + i * 6} 36v24`, GOLD, 2)) + lamp(w / 2 + 34, 82, '#ff6b5e') + T(w / 2, 90, 'RADAR MOTION', 8)),
  knock: mArt('KNOCK', BLUEB, w => C(w / 2, 52, 34, '#f1f3f4', EDGE) + C(w / 2, 52, 30, STEEL_L) + C(w / 2, 52, 24, '#c9ced3', `stroke="${STEEL_D}" stroke-width="3"`) + T(w / 2, 54, 'KNOCK', 9, '#4a4f54') + trim(w - 22, 92, 18) + soic(28, 90, 3)),
  max4466: mArt('MAX4466', BLUEB, modArt.mic('MAX4466')),
  ad8232: mArt('AD8232', BLUEB, w => soic(w / 2 - 32, 50, 5, 'AD8232') + R(w / 2 + 28, 30, 38, 30, STEEL, 4, EDGE) + C(w / 2 + 47, 45, 8, COAL) + T(w / 2 + 47, 66, 'ECG', 8) + cap(w / 2 - 70, 44) + lamp(w / 2 - 68, 64, '#7be495')),
  tfmini: mArt('TF-LUNA', BLUEB, w => R(w / 2 - 46, 26, 84, 46, STEEL, 6, EDGE) + R(w / 2 - 38, 32, 32, 34, '#2a3038', 3) + R(w / 2 + 4, 32, 32, 34, '#2a3038', 3) + C(w / 2 - 22, 48, 9, '#3b4a55') + C(w / 2 + 20, 48, 9, '#3b4a55') + T(w / 2, 86, 'LIDAR 12 m', 8)),
  ht16k33: { w: 190, h: 116, color: BLACKB, title: '4-DIGIT 14-SEG', art: w => R(w / 2 - 64, 16, 128, 62, '#111315', 4, EDGE) + times(4, i => T(w / 2 - 45 + i * 30, 50, '8', 38, '#ff4a3c', { weight: 700 })) + soic(w / 2 - 38, 92, 5, 'HT16K33') + cap(34, 88) + smd(w - 32, 88) },
  tm1638: { w: 310, h: 132, color: BLACKB, title: 'TM1638', art: w => R(w / 2 - 120, 14, 240, 62, '#111315', 4, EDGE) + times(8, i => bigdigit(w / 2 - 105 + i * 28, 24, 0.36, '#ff4a3c')) + soic(w / 2 - 50, 94, 5, 'TM1638') + cap(w / 2 + 22, 94) + times(3, i => C(w / 2 + 60 + i * 26, 96, 8, STEEL) + C(w / 2 + 60 + i * 26, 96, 4, BLACK)) },
  lcd12864: { w: 250, h: 178, color: GREENB, title: '128 x 64 LCD', art: w => glassy(26, 26, w - 52, 108, ['Circuit Dynamix', '128 x 64'], { frame: '#16191d', back: '#102f56', ink: '#c9ebff', size: 17 }) + R(26, 148, 60, 10, '#c9cdd0', 2) + soic(w / 2, 156, 4, 'ST7920') },
  lcd1602_3v3: { w: 250, h: 142, color: GREEN, title: '', art: w => glassy(24, 22, w - 48, 90, ['3.3 V LCD', 'Ready!'], { frame: '#1a1d1f', back: '#4d7a1f', ink: '#10240a', size: 15 }) },
});

const rowPins = (type, w, h) => {
  const ids = rowOf(type), pins = {}, X = id => ids.indexOf(id) * 22 + 16;
  ids.forEach((id, i) => { pins[id] = [X(id), h + 10, 'D']; });
  return pins;
};
const moveLever = (cx, cy) => S(`M${cx} ${cy}l16 -26`, STEEL, 7) + C(cx + 16, cy - 26, 8, '#d6dadf', EDGE);
const dpdtArt = (type, title, centre) => {
  const pins = {};
  const L = Object.entries(PINS[type]);
  L.forEach(([id, p]) => { pins[id] = [60 + (p[0] + 1) * 44, 150 + (p[1] < 0 ? 0 : 26), p[1] < 0 ? 'D' : 'D']; });
  const s = R(26, 18, 176, 112, '#d9dde0', 10, EDGE) + R(36, 28, 156, 92, '#eef0f2', 8, EDGE) + centre(114, 74) + T(114, 144 - 8, title, 10, '#333')
    + times(6, i => S(`M${30 + i * 33} 130v20`, STEEL, 6));
  return { w: 228, h: 184, pins, s };
};
const twoLug = (type, title, w, h, art) => {
  const ids = rowOf(type), pins = {};
  ids.forEach((id, i) => { pins[id] = [w / 2 + (i - (ids.length - 1) / 2) * 60, h + 22, 'D']; });
  return { w, h: h + 22, pins, s: art(w) + T(w / 2, h + 8, title, 10) };
};

Object.assign(OTHER, {
  jst2: () => {
    const x = [0, 46, 176, 222], y = 86, s = S('M24 86C58 86 48 34 112 34S166 86 198 86', '#24272b', 9) + S('M24 86C58 86 48 34 112 34S166 86 198 86', RED, 6)
      + R(0, 36, 84, 72, '#f3f4f4', 6, EDGE) + R(148, 36, 84, 72, '#e8e3cf', 6, EDGE) + [[20, 58], [52, 58], [168, 58], [200, 58]].map(([a, b]) => R(a - 7, b - 4, 14, 8, BLACK, 1)).join('') + T(42, 128, 'JST-XH 2P', 9, '#fff');
    return { w: 232, h: 150, pins: { p1: [x[0] + 18, y, 'D'], p2: [x[1] + 18, y, 'D'], q1: [x[2] + 18, y, 'D'], q2: [x[3] + 18, y, 'D'] }, s };
  },
  alligator: () => {
    const pins = { r1: [18, 152, 'D'], r2: [70, 152, 'D'], k1: [148, 152, 'D'], k2: [200, 152, 'D'] };
    const clip = (x, y, c) => R(x - 22, y - 16, 44, 26, STEEL, 8, EDGE) + R(x - 24, y - 10, 26, 22, c, 5, EDGE) + R(x - 12, y - 22, 24, 14, STEEL_D, 5) + S(`M${x - 18} ${y - 22}l8 -8l8 8`, STEEL, 3);
    const s = S('M18 134C18 82 44 70 70 92', RED, 7) + S('M70 134C70 82 44 70 18 92', RED, 7) + S('M148 134C148 82 174 70 200 92', BLACK, 7) + S('M200 134C200 82 174 70 148 92', BLACK, 7)
      + clip(34, 120, RED) + clip(58, 120, RED) + clip(164, 120, BLACK) + clip(188, 120, BLACK) + T(46, 34, 'RED LEAD', 9, RED) + T(176, 34, 'BLACK LEAD', 9, '#9aa1a8');
    return { w: 224, h: 160, pins, s };
  },
  fuseholder: () => axial('fuseholder', (w, h) => R(30, 8, w - 60, 34, '#191b1e', 12, EDGE) + R(66, 12, w - 132, 26, '#cfe4ea', 8, `stroke="#7fa0aa"`) + S(`M${w / 2 - 50} 25C${w / 2 - 28} 13 ${w / 2 + 26} 37 ${w / 2 + 50} 25`, COPPER, 2) + R(52, 4, 26, 42, STEEL, 4) + R(w - 78, 4, 26, 42, STEEL, 4) + T(w / 2, 26, 'F5A', 11, '#333')),
  powerresistor: () => axial('powerresistor', (w, h) => R(44, 2, w - 88, 46, '#f1f0e6', 7, EDGE) + R(50, 8, w - 100, 8, '#fff', 4) + T(w / 2, 28, '10 Ω  5 W', 13, '#33383c')),
  shunt: () => axial('shunt', (w, h) => R(36, 4, w - 72, 42, '#1d2024', 5, EDGE) + R(58, 12, w - 116, 18, GOLD, 3, EDGE) + R(48, 8, 30, 34, STEEL_L, 3) + R(w - 78, 8, 30, 34, STEEL_L, 3) + T(w / 2, 26, '0.01 ohm', 11, '#fff')),
  tvsbidir: () => axial('tvsbidir', (w, h) => R(48, 8, w - 96, 34, '#202429', 4, EDGE) + R(42, 5, 18, 40, STEEL, 3) + R(w - 60, 5, 18, 40, STEEL, 3) + T(w / 2, 27, 'SMBJ15CA', 11, '#e8ebed')),
  crystal32: () => legged('crystal32', 118, 88, R(8, 0, 102, 80, STEEL, 18, EDGE) + R(14, 6, 90, 10, '#fff8', 5) + R(0, 64, 118, 16, STEEL_D, 7) + T(59, 40, '32.768 kHz', 14, '#3e4348'), { step: 60 }),
  choke: () => legged('choke', 180, 118, S('M58 60C58 22 122 22 122 60C122 98 58 98 58 60', '#3d4348', 18) + times(10, i => S(`M${48 + i * 8} 38l8 26M${48 + i * 8} 82l8 -26`, COPPER, 4)) + T(90, 110, '2 x 10 mH', 10), { step: 34 }),
  rgbled_ca: () => lens('rgbled_ca', '#eef2f5', '#9aa5ad', '#fff', { lens: { r: 44, g: 44, b: 44, a: 66 }, xs: [27, 41, 57, 73] }),
  phototransistor: () => lens('phototransistor', '#dfeaf0', '#9fb4c0', '#fff', { lens: { c: 44, e: 66 } }),
  uvled: () => lens('uvled', '#7a4be8', '#4a2aa0', '#e6dcff', { lens: { cathode: 44, anode: 66 } }),
  tl431: () => to92('tl431', 'TL431', '2.5 V'),
  lm7809: () => to220('lm7809', 'L7809CV', '9V 1A'),
  lm7812: () => to220('lm7812', 'L7812CV', '12V 1A'),
  jfet: () => to92('jfet', 'JFET', '2N5457'),
  bd139: () => to126('bd139', 'BD139', 'NPN 1.5A'),
  tip32: () => to220('tip32', 'TIP32C', 'PNP 3A'),
  tip122: () => to220('tip122', 'TIP122', 'NPN DARL 5A'),
  tip127: () => to220('tip127', 'TIP127', 'PNP DARL 5A'),
  igbt: () => to220('igbt', 'IRG4BC20U', 'IGBT 600V'),
  toggle6: () => dpdtArt('toggle6', 'TOGGLE DPDT', (cx, cy) => C(cx, cy, 20, STEEL_D) + C(cx, cy, 15, STEEL) + moveLever(cx, cy)),
  slide6: () => dpdtArt('slide6', 'SLIDE DPDT', (cx, cy) => R(cx - 28, cy - 10, 56, 20, BLACK, 4) + R(cx - 8, cy - 14, 22, 28, '#2d6fd2', 4) + R(cx - 2, cy - 10, 4, 20, '#fff8', 2)),
  footswitch: () => twoLug('footswitch', 'FOOT SWITCH', 136, 132, w => R(20, 28, w - 40, 68, '#4a4f54', 10, EDGE) + R(34, 18, w - 68, 52, STEEL, 8, EDGE) + times(10, i => R(40 + i * 11, 4, 6, 34, BLACK, 2)) + T(w / 2, 82, 'PRESS', 11, '#fff')),
  keyswitch: () => twoLug('keyswitch', 'KEY SWITCH', 118, 128, w => C(w / 2, 60, 36, STEEL_D) + C(w / 2, 60, 30, STEEL) + C(w / 2, 60, 22, '#e3e7ea') + C(w / 2, 60, 8, BLACK) + R(w / 2 - 3, 34, 6, 30, BLACK, 2) + T(w / 2, 116, 'ON / OFF', 9)),
  pushbutton_illum: () => {
    const pins = { '1a': [24, 150, 'D'], '1b': [74, 150, 'D'], ledp: [124, 150, 'D'], ledn: [174, 150, 'D'], '2a': [224, 150, 'D'], '2b': [274, 150, 'D'] };
    const s = C(149, 74, 62, STEEL_D) + C(149, 74, 56, STEEL) + C(149, 74, 44, '#35c46a') + C(149, 74, 36, '#22262a') + C(149, 74, 30, '#34393e') + T(149, 140, 'PRESS', 9) + times(6, i => R(pins[Object.keys(pins)[i]][0] - 7, 126, 14, 28, GOLD, 2));
    return { w: 298, h: 162, pins, s };
  },
  relay2: () => ({ ...MODULE.relay2, pins: rowPins('relay2', 320, 150) }),
  ssr: () => ({ ...MODULE.ssr, pins: rowPins('ssr', 170, 128) }),
  hm10: () => ({ ...MODULE.hm10, pins: rowPins('hm10', 190, 128) }),
  hc06: () => ({ ...MODULE.hc06, pins: rowPins('hc06', 190, 124) }),
  gsm: () => ({ ...MODULE.gsm, pins: rowPins('gsm', 220, 150) }),
  lora: () => ({ ...MODULE.lora, pins: rowPins('lora', 230, 140) }),
  fingerprint: () => ({ ...MODULE.fingerprint, pins: rowPins('fingerprint', 180, 170) }),
  flash: () => ({ ...MODULE.flash, pins: rowPins('flash', 200, 128) }),
  ws2812: () => ({ ...MODULE.ws2812, pins: rowPins('ws2812', 150, 100) }),
  lcd12864: () => ({ ...MODULE.lcd12864, pins: rowPins('lcd12864', 250, 178) }),
  lcd1602_3v3: () => ({ ...MODULE.lcd1602_3v3, pins: rowPins('lcd1602_3v3', 250, 142) }),
  ht16k33: () => ({ ...MODULE.ht16k33, pins: rowPins('ht16k33', 190, 116) }),
  tm1638: () => ({ ...MODULE.tm1638, pins: rowPins('tm1638', 310, 132) }),
  tp4056: () => ({ ...MODULE.tp4056, pins: rowPins('tp4056', 176, 122) }),
  buckboost: () => ({ ...MODULE.buckboost, pins: rowPins('buckboost', 240, 132) }),
});


Object.assign(LEG, {
  ptc: () => disc('ptc', '#e0a12e', '#9b6a12', 'PTC'),
  resnet: () => legged('resnet', 300, 92, R(10, 0, 280, 90, '#d0701e', 5, EDGE) + R(16, 6, 268, 8, '#fff3', 4) + T(150, 46, '8 x 10k', 20, '#fff', { weight: 700 }) + times(8, i => R(30 + i * 33, 84, 8, 8, GOLD)), { step: 30, from: 92 }),
});

const dualArt100 = (type, label, sub, color) => {
  const [A, B] = sides(type), n = Math.max(A.length, B.length), step = 22, h = n * step + 12, x0 = 18, w = 122, pins = {};
  let s = R(x0, 0, w, h, color, 6, EDGE) + traces(w, h);
  for (const [i, side] of [A, B].entries()) side.forEach(([id], k) => {
    const y = 8 + k * step; pins[id] = [i ? x0 + w + 18 : 0, y, i ? 'R' : 'L'];
    s += R(i ? x0 + w - 2 : x0 - 16, y - 3, 18, 6, GOLD, 1) + C(i ? x0 + w - 6 : x0 + 6, y, 3.5, GOLD);
  });
  s += R(x0 + 10, 12, w - 20, h - 24, '#252b30', 5, EDGE) + T(x0 + w / 2, h / 2 - 8, label, 12, '#e8ebed', { weight: 700 }) + T(x0 + w / 2, h / 2 + 10, sub, 8, '#a9b0b6');
  if (type === 'esp01') s += R(x0 + w / 2 - 28, 6, 56, 10, GOLD, 2) + times(5, i => R(x0 + w / 2 - 24 + i * 10, 8, 5, 6, GOLD, 1));
  return { w: w + 2 * x0, h, pins, s };
};
Object.assign(OTHER, {
  a4988: () => dualArt100('a4988', 'A4988', 'STEPPER DRIVER', REDB),
  tb6612: () => dualArt100('tb6612', 'TB6612FNG', 'DUAL MOTOR DRIVER', '#5b3b9a'),
  esp01: () => dualArt100('esp01', 'ESP-01', 'ESP8266 Wi-Fi', '#2364a3'),
  solenoidvalve: () => leads('solenoidvalve', 220, 150, R(0, 56, 220, 58, '#202428', 12, EDGE) + R(22, 20, 76, 54, '#2d3237', 8, EDGE) + R(30, 12, 60, 22, '#3c4248', 5) + T(60, 56, '12V DC', 13, '#fff') + R(0, 76, 28, 22, GOLD, 4) + R(192, 76, 28, 22, GOLD, 4) + T(150, 84, 'WATER VALVE', 10), { colors: [RED, BLACK], step: 46, len: 44 }),
  motor_encoder: () => leads('motor_encoder', 240, 132, R(22, 40, 92, 70, '#f0c22e', 8, EDGE) + R(86, 26, 36, 60, STEEL_L, 12, EDGE) + R(0, 44, 44, 40, STEEL, 12, EDGE) + C(160, 74, 58, '#25292c') + C(160, 74, 46, '#f0c22e') + C(160, 74, 16, STEEL_L) + times(5, i => at(160, 74, R(-4, -40, 8, 20, '#e0ae16'), i * 72 - 90)) + R(196, 34, 34, 58, '#2f8a50', 4, EDGE) + T(213, 62, 'ENC', 8), { colors: [RED, BLACK, '#ee8a1d', BLACK, GREEN, BLUE], step: 33, len: 40 }),
  stepper_nema17: () => leads('stepper_nema17', 180, 152, R(34, 20, 106, 104, '#2b2f33', 6, EDGE) + R(42, 28, 90, 10, '#4a5056', 4) + [[38, 24], [136, 24], [38, 120], [136, 120]].map(([x, y]) => C(x, y, 5, '#17191b')).join('') + C(87, 66, 26, STEEL_D) + C(87, 66, 20, STEEL) + C(87, 66, 8, '#4a4f54') + T(87, 106, 'NEMA 17', 9, '#e8ebed'), { colors: [RED, BLUE, GREEN, BLACK], step: 36, len: 38 }),
  peristalticpump: () => leads('peristalticpump', 220, 142, R(0, 72, 220, 32, STEEL, 8, EDGE) + R(118, 26, 84, 88, STEEL_D, 8, EDGE) + C(160, 70, 37, '#e9ecef', EDGE) + C(160, 70, 28, '#f8fafb') + times(3, i => C(160 + 15 * Math.cos(i * 2.094), 70 + 15 * Math.sin(i * 2.094), 7, '#9aa4ab')) + T(68, 58, '12V PUMP', 12) + T(160, 122, 'PERISTALTIC', 8), { colors: [RED, BLACK], step: 46, len: 42 }),
  siren: () => leads('siren', 180, 128, R(58, 20, 86, 82, RED, 18, EDGE) + C(101, 62, 30, '#e14c3d', EDGE) + C(101, 62, 22, BLACK) + times(3, i => R(78, 56 + i * 5, 46, 3, STEEL_L)) + R(44, 94, 114, 24, '#2b3034', 6) + T(48, 116, '110 dB', 9), { colors: [RED, BLACK], step: 40, len: 38 }),
  lipo4s: () => leads('lipo4s', 230, 128, R(0, 0, 230, 128, BLACK, 6) + R(8, 8, 214, 112, '#2364a3', 4) + R(16, 0, 72, 14, '#f0c22e', 2) + T(115, 46, 'LiPo 4S', 24, '#fff') + T(115, 80, '14.8 V  5000 mAh', 12, '#dce9f5') + times(4, i => R(164 + i * 9, 22, 4, 84, '#2f6fae')), { colors: [BLACK, RED], step: 50 }),
  lipo6s: () => leads('lipo6s', 230, 128, R(0, 0, 230, 128, BLACK, 6) + R(8, 8, 214, 112, '#284f9a', 4) + R(16, 0, 72, 14, '#f0c22e', 2) + T(115, 46, 'LiPo 6S', 24, '#fff') + T(115, 80, '22.2 V  5000 mAh', 12, '#dce9f5') + times(6, i => R(154 + i * 8, 22, 4, 84, '#3163ad')), { colors: [BLACK, RED], step: 50 }),
  sla12: () => leads('sla12', 220, 150, R(0, 0, 220, 150, '#2b2f33', 8, EDGE) + R(12, 12, 196, 126, '#3a3f44', 5) + R(26, 22, 168, 42, '#e7e9ea', 4) + T(110, 40, '12 V 7 Ah', 24, '#25292c', { weight: 800 }) + T(110, 60, 'SEALED LEAD-ACID', 9, '#555') + C(44, 108, 12, STEEL) + C(176, 108, 12, STEEL) + T(44, 108, '-', 15, '#333') + T(176, 108, '+', 15, RED), { colors: [BLACK, RED], step: 52 }),
  wall12v: () => leads('wall12v', 220, 150, R(28, 18, 164, 104, '#22262a', 10, EDGE) + R(44, 32, 132, 40, '#f1f2f2', 4) + T(110, 52, '12V 2A', 22, '#25292c', { weight: 800 }) + R(88, 2, 10, 26, GOLD, 2) + R(122, 2, 10, 26, GOLD, 2) + S('M110 122C142 150 60 152 88 128', BLACK, 6) + T(110, 138, 'AC ADAPTER', 8), { colors: [BLACK, RED], step: 46, len: 38 }),
  loadcell: () => leads('loadcell', 220, 168, R(28, 18, 164, 132, '#c8ccd0', 8, EDGE) + C(110, 42, 11, '#3a4046') + C(110, 126, 11, '#3a4046') + R(72, 58, 76, 52, '#3d4348', 6, EDGE) + times(4, i => R(82 + (i % 2) * 34, 68 + Math.floor(i / 2) * 20, 24, 12, ['#fff', '#333', RED, GREEN][i], 2)) + T(110, 146, '20 kg', 8), { colors: [RED, BLACK, '#e8e8e8', GREEN], step: 34, len: 40 }),
});


// ---------------------------------------------------------------- 400-part catalogue: pinout drawings
Object.assign(CHIP, {
  optotriac: 'MOC3021', hc00: '74HC00N', hc04: '74HC04N', hc08: '74HC08N', hc32: '74HC32N', hc86: '74HC86N',
  hc151: 'SN74HC151N', hc574: 'SN74HC574N', hc125: 'SN74HC125N', cd40106: 'CD40106BE', cd4093: 'CD4093BE',
  cd4013: 'CD4013BE', mcp23008: 'MCP23008', ne5532: 'NE5532P', tl074: 'TL074CN',
});

Object.assign(MODULE, {
  usba_breakout: { w: 154, h: 108, color: BLUEB, title: 'USB-A BREAKOUT', art: w => usb(w / 2 - 25, 20, 50, 34) + cap(30, 88, 90) + cap(w - 30, 88, 90) + T(33, 62, 'VBUS', 7) + T(w - 32, 62, 'GND', 7) },
  microusb_breakout: { w: 154, h: 106, color: BLUEB, title: 'MICRO-USB', art: w => R(w / 2 - 22, 24, 44, 20, STEEL, 4, EDGE) + R(w / 2 - 18, 28, 36, 12, '#1c1f22', 2) + R(w / 2 - 15, 45, 30, 6, STEEL_L, 2) + cap(30, 80, 90) + smd(w - 32, 80, 90) + T(w / 2, 72, 'USB B', 9) },
  sma_breakout: { w: 140, h: 104, color: BLUEB, title: 'SMA BREAKOUT', art: w => C(w / 2, 56, 31, STEEL_D) + P(times(6, i => `${i ? 'L' : 'M'}${n1(w / 2 + 25 * Math.cos(i * Math.PI / 3))} ${n1(56 + 25 * Math.sin(i * Math.PI / 3))}`) + 'Z', STEEL, EDGE) + C(w / 2, 56, 18, STEEL_L) + C(w / 2, 56, 6, GOLD) + C(w / 2, 56, 2.5, '#1a1c1e') + cap(24, 88) + smd(w - 26, 88) },
  bnc_breakout: { w: 144, h: 108, color: BLUEB, title: 'BNC BREAKOUT', art: w => R(w / 2 - 28, 22, 56, 30, STEEL_D, 5, EDGE) + R(w / 2 - 24, 25, 48, 8, STEEL_L, 3) + C(w / 2, 56, 27, STEEL) + C(w / 2, 56, 22, STEEL_L) + C(w / 2, 56, 13, '#1a1c1e') + C(w / 2, 56, 5.5, GOLD) + R(w / 2 - 38, 36, 9, 17, STEEL, 3, EDGE) + R(w / 2 + 29, 36, 9, 17, STEEL, 3, EDGE) + cap(24, 90) },
  ubec5v: { w: 174, h: 112, color: BLUEB, title: 'UBEC 5V 3A', art: w => C(38, 58, 24, COPPER) + times(12, i => at(38, 58, R(-1.2, -26, 2.4, 17, '#7a3f16'), i * 30)) + C(38, 58, 8, BLUEB) + soic(w - 54, 56, 5, 'REG') + cap(w - 24, 88) + lamp(w - 36, 84, '#7be495') },
  hc12: { w: 160, h: 110, color: GREEN, title: 'HC-12 433MHz', art: w => R(w / 2 - 42, 26, 58, 44, '#2f8a50', 3, EDGE) + R(w / 2 - 36, 32, 38, 30, STEEL, 3, EDGE) + T(w / 2 - 17, 48, 'SI4463', 8, '#474d52') + S(`M${w / 2 + 16} 34C${w / 2 + 16} 16 ${w / 2 + 42} 24 ${w / 2 + 42} 10S${w / 2 + 30} 2 ${w / 2 + 40} 4`, GOLD, 3) + lamp(26, 66, '#ff6b5e') + cap(28, 88) },
  fram: { w: 154, h: 108, color: PURPLE, title: 'FRAM 256K', art: w => soic(w / 2, 56, 4, 'MB85RC') + cap(26, 48, 90) + smd(w - 28, 48, 90) + lamp(w - 28, 82, '#7be495') + C(w / 2 + 34, 86, 5, GOLD) },
  sim7600: { w: 184, h: 124, color: REDB, title: 'SIM7600 4G', art: w => R(w / 2 - 60, 24, 60, 48, STEEL, 5, EDGE) + R(w / 2 - 52, 31, 44, 34, '#2a2d30', 3) + T(w / 2 - 30, 49, 'SIM', 10) + soic(w / 2 + 46, 50, 7, 'SIM7600') + C(w - 24, 94, 6, GOLD) + times(6, i => R(w - 33, 94 - i * 0, 18, 2.5, GOLD)) + S(`M${w - 22} 94V58m-7 7l7 -7l7 7`, STEEL_L, 2) + cap(28, 96) + lamp(w / 2, 98, '#7be495') },
  e32: { w: 176, h: 116, color: BLUEB, title: 'E32 433MHz', art: w => R(w / 2 - 45, 26, 90, 44, STEEL, 5, EDGE) + R(w / 2 - 38, 32, 76, 32, STEEL_L, 3) + T(w / 2, 48, 'SX1276', 10, '#474d52') + C(w - 28, 48, 9, GOLD) + C(w - 28, 48, 4, '#1b1d1f') + T(w - 28, 66, 'SMA', 7) + lamp(26, 48, '#7be495') + cap(26, 82, 90) },
  rtc_pcf8523: { w: 154, h: 112, color: PURPLE, title: 'PCF8523 RTC', ty: 12, art: w => C(w / 2 - 34, 68, 32, '#1b1d1f') + C(w / 2 - 34, 68, 28, STEEL_L) + T(w / 2 - 34, 62, '+', 14, '#5a6167') + T(w / 2 - 34, 78, 'CR1220', 8, '#5a6167') + soic(w - 42, 52, 4, 'PCF8523') + cap(w - 42, 86) + lamp(w - 64, 86, '#ff6b5e') },
  mq9: mArt('', BLUEB, modArt.gas('MQ-9')),
  mq131: mArt('', BLUEB, modArt.gas('MQ-131')),
  mpx5010: { w: 156, h: 112, color: BLUEB, title: 'MPX5010', art: w => R(w / 2 - 34, 22, 68, 44, '#eef1f2', 6, EDGE) + R(w / 2 - 26, 28, 52, 32, '#d8dee2', 3) + [w / 2 - 15, w / 2 + 15].map(x => R(x - 6, 14, 12, 14, '#f7f8f8', 2, EDGE) + C(x, 15, 5, '#2a2e31')).join('') + cap(24, 84, 90) + smd(w - 26, 84, 90) + T(w / 2, 88, '0-10 kPa', 8) },
  acs758: { w: 214, h: 112, color: BLUEB, title: 'ACS758 50A', art: w => R(w / 2 - 58, 26, 116, 50, '#bb772a', 6, EDGE) + R(w / 2 - 44, 32, 22, 38, COPPER, 3) + R(w / 2 + 22, 32, 22, 38, COPPER, 3) + C(w / 2 - 33, 51, 7, '#2a2d30') + C(w / 2 + 33, 51, 7, '#2a2d30') + R(w / 2 - 20, 24, 40, 54, BLACK, 3) + T(w / 2, 51, 'ACS758', 8, '#e8ebed') + cap(26, 90) + lamp(w - 28, 92, '#ff6b5e') },
  tvs_array: { w: 170, h: 104, color: PURPLE, title: 'USBLC6-4 ESD', art: w => soic(w / 2, 52, 6, 'USBLC6') + cap(28, 44, 90) + cap(28, 64, 90) + smd(w - 30, 44, 90) + smd(w - 30, 64, 90) + S('M24 84C46 68 62 100 84 84S122 68 146 84', GOLD, 2.4) + T(w / 2, 90, '4-CH 5V', 8, '#fff') },
  ina226: { w: 200, h: 112, color: PURPLE, title: 'INA226', art: w => R(24, 24, 56, 30, '#2f9e4f', 4, EDGE) + C(38, 39, 8, STEEL) + C(66, 39, 8, STEEL) + R(40, 38, 24, 2, GREY) + soic(w / 2 + 22, 62, 5, 'INA226') + cap(28, 88) + lamp(w - 34, 88, '#7be495') },
  zmpt101b: { w: 164, h: 114, color: BLUEB, title: 'ZMPT101B', art: w => R(w / 2 - 40, 26, 56, 48, '#2b70c9', 5, EDGE) + R(w / 2 - 34, 32, 44, 36, '#3d82da', 3) + T(w / 2 - 12, 51, 'ZMPT', 8, '#e8ebed') + trim(w - 32, 52, 24) + cap(26, 88) + lamp(w - 30, 88, '#7be495') },
  sct013: { w: 168, h: 112, color: BLUEB, title: 'SCT-013 100A', art: w => C(w / 2 - 28, 54, 30, '#191b1e') + C(w / 2 - 28, 54, 23, '#2f73d8') + C(w / 2 - 28, 54, 16, '#181a1d') + soic(w / 2 + 38, 56, 5, 'BURDEN') + cap(26, 88) + lamp(w - 28, 88, '#7be495') },
  pzem004t: { w: 196, h: 132, color: BLACKB, title: 'PZEM-004T', ty: 12, art: w => R(w / 2 - 66, 26, 44, 48, '#2b70c9', 4, EDGE) + R(w / 2 - 60, 32, 32, 36, '#3d82da', 2) + C(w / 2 - 2, 48, 22, '#17191c') + C(w / 2 - 2, 48, 12, '#2b70c9') + R(w / 2 + 34, 28, 34, 46, '#2b70c9', 4, EDGE) + times(2, i => C(w / 2 + 43 + i * 16, 40, 4.5, STEEL)) + soic(w / 2 - 30, 98, 5, 'V9881') + lamp(w - 28, 104, '#7be495') + T(w / 2 + 51, 84, 'AC', 8) },
  as7341: { w: 158, h: 112, color: PURPLE, title: 'AS7341', art: w => R(w / 2 - 26, 24, 52, 44, '#181b1e', 5, EDGE) + R(w / 2 - 20, 30, 40, 32, '#262b30', 3) + C(w / 2, 46, 9, '#dfe9ef') + C(w / 2, 46, 5, '#9fc5d8') + cap(26, 84, 90) + smd(w - 28, 84, 90) + lamp(26, 66, '#7be495') },
  pmw3901: { w: 158, h: 112, color: BLUEB, title: 'PMW3901', art: w => R(w / 2 - 28, 22, 56, 46, '#191c1f', 6, EDGE) + C(w / 2, 45, 16, STEEL_D) + C(w / 2, 45, 12, '#2c3a44') + C(w / 2 - 4, 40, 4, '#fff8') + cap(26, 86, 90) + smd(w - 28, 86, 90) + T(w / 2, 84, 'OPTICAL FLOW', 8) },
  linearray8: { w: 290, h: 96, color: BLACKB, title: 'LINE ARRAY 8', art: w => times(8, i => { const x = 24 + i * 34; return R(x, 32, 26, 34, '#202428', 4, EDGE) + C(x + 7, 48, 5.5, '#7a4d8a') + C(x + 19, 48, 5.5, '#22262c', 'stroke="#8d959c" stroke-width="1.5"'); }) + T(w / 2, 84, '8 CHANNEL IR', 8, '#c9cdd0') },
  emg: { w: 160, h: 114, color: REDB, title: 'EMG SENSOR', art: w => [w / 2 - 42, w / 2, w / 2 + 42].map((x, i) => C(x, 54, 16, STEEL_D) + C(x, 54, 13, ['#2a2d31', '#3a3f44', '#2a2d31'][i]) + C(x + 4, 50, 3, '#fff5')).join('') + soic(w / 2, 88, 4, 'AD8226') + lamp(w - 24, 88, '#7be495') },
  gsr: { w: 160, h: 112, color: BLUEB, title: 'GSR SENSOR', art: w => R(w / 2 - 36, 24, 28, 58, STEEL, 4, EDGE) + R(w / 2 + 8, 24, 28, 58, STEEL, 4, EDGE) + times(5, i => R(w / 2 - 31, 32 + i * 10, 18, 3, GOLD) + R(w / 2 + 13, 32 + i * 10, 18, 3, GOLD)) + C(w / 2, 90, 7, STEEL_D) + T(w / 2, 90, '+', 10, '#333') },
  ld2410: { w: 170, h: 120, color: BLUEB, title: 'LD2410 24GHz', art: w => R(w / 2 - 44, 26, 60, 52, STEEL, 5, EDGE) + R(w / 2 - 38, 32, 48, 40, STEEL_L, 3) + T(w / 2 - 14, 52, 'RADAR', 9, '#4a4f54') + times(4, i => R(w / 2 + 28, 32 + i * 11, 36, 4, GOLD)) + lamp(24, 88, '#7be495') + cap(40, 92) },
  mlx90640: { w: 158, h: 112, color: PURPLE, title: 'MLX90640', art: w => R(w / 2 - 28, 24, 56, 46, '#17191c', 6, EDGE) + R(w / 2 - 20, 32, 40, 30, '#242a2f', 4) + C(w / 2, 47, 12, '#3c4d5a') + C(w / 2 - 4, 43, 4, '#9fc5d8') + cap(26, 86, 90) + smd(w - 28, 86, 90) },
  oled128x32: { w: 144, h: 98, color: '#1d3f91', art: w => R(w / 2 - 22, 4, 44, 13, '#c9783a') + glassy(20, 24, w - 40, 48, ['128 x 32 OLED'], { size: 11, back: '#05090e', ink: '#8fe9ff' }) },
  tft144: { w: 164, h: 132, color: REDB, title: '1.44 TFT', ty: 11, art: w => glassy(24, 25, w - 48, 76, ['128 x 128', 'TFT'], { size: 14, back: '#122a5c', ink: '#fff' }) },
  tft18: { w: 164, h: 140, color: REDB, title: '1.8 TFT', ty: 11, art: w => glassy(24, 25, w - 48, 84, ['128 x 160', 'TFT'], { size: 14, back: '#0e2c12', ink: '#eaffd8' }) },
  lcd1602_par: { w: 350, h: 132, color: GREENB, title: '', art: w => glassy(24, 18, w - 48, 82, ['Hello!', '16x2 LCD'], { frame: '#1a1d1f', back: '#4d7a1f', ink: '#10240a', size: 16 }) + trim(w - 32, 106, 20) },
  seg2: { w: 270, h: 132, color: BLACKB, letters: false, corners: false, art: w => R(8, 8, w - 16, 104, '#111315', 4, EDGE) + bigdigit(w / 2 - 72, 21, 0.78) + bigdigit(w / 2 + 16, 21, 0.78) },
});

Object.assign(OTHER, {
  resnet_iso: () => legged('resnet_iso', 300, 92, R(10, 0, 280, 90, '#d0701e', 5, EDGE) + R(16, 6, 268, 8, '#fff3', 4) + T(150, 34, '4 x 10k', 20, '#fff', { weight: 700 }) + T(150, 58, 'ISOLATED', 11, '#fff3') + times(4, i => R(40 + i * 66, 78, 28, 11, '#f3f4f4', 3)), { step: 30, thick: 5, from: 92, len: 30 }),
  header8: () => { const xs = i => 115 + (i - 3.5) * 26; const body = R(24, 26, 182, 48, BLACK, 3, EDGE) + times(8, i => R(xs(i) - 3, 36, 6, 28, GOLD, 1) + R(xs(i) - 1.5, 34, 3, 32, GOLD_D, 0.5) + T(xs(i), 66, i + 1, 7, '#c9cdd0')) + T(28, 20, 'PIN 1', 7, '#fff'); return legged('header8', 230, 94, body, { step: 26, thick: 4, len: 30 }); },
  header_female8: () => { const xs = i => 115 + (i - 3.5) * 26; const body = R(24, 26, 182, 48, '#202428', 3, EDGE) + times(8, i => R(xs(i) - 5, 34, 10, 14, '#0c0e10', 2) + R(xs(i) - 4, 36, 8, 3, '#4a5056', 1) + T(xs(i), 66, i + 1, 7, '#c9cdd0')) + T(28, 20, 'PIN 1', 7, '#fff'); return legged('header_female8', 230, 94, body, { step: 26, thick: 4, len: 30 }); },
  screwterm2: () => { const body = R(22, 20, 106, 64, '#2d6fd2', 5, EDGE) + [45, 105].map((x, i) => C(x, 44, 13, STEEL) + R(x - 9, 43, 18, 2.4, '#444') + R(x - 8, 56, 16, 9, '#173f80', 2) + T(x, 74, i + 1, 8)).join(''); return legged('screwterm2', 150, 108, body, { step: 60, thick: 8, len: 32 }); },
  screwterm3: () => { const body = R(22, 20, 166, 64, '#2d6fd2', 5, EDGE) + [45, 105, 165].map((x, i) => C(x, 44, 13, STEEL) + R(x - 9, 43, 18, 2.4, '#444') + R(x - 8, 56, 16, 9, '#173f80', 2) + T(x, 74, i + 1, 8)).join(''); return legged('screwterm3', 210, 108, body, { step: 60, thick: 8, len: 32 }); },
  rj45: () => { const xs = i => 115 + (i - 3.5) * 24; const body = R(22, 18, 186, 94, STEEL_D, 5, EDGE) + R(28, 24, 174, 82, STEEL, 3, EDGE) + R(68, 36, 94, 34, '#1c1f22', 2) + times(8, i => R(xs(i) - 2, 38, 4, 26, GOLD, 1) + T(xs(i), 102, i + 1, 6.5, '#33383c')) + T(115, 82, 'RJ45  8P8C', 9, '#33383c'); return legged('rj45', 230, 142, body, { step: 24, thick: 4, len: 28 }); },
  audiojack3: () => { const body = R(50, 34, 68, 58, BLACK, 8, EDGE) + R(70, 12, 28, 36, STEEL_D, 8, EDGE) + R(74, 10, 20, 34, STEEL_L, 6) + C(84, 10, 9, '#1a1c1e') + C(84, 10, 4, GOLD) + T(84, 80, 'TRS 3.5', 9) + S('M76 92h16M78 96h12', GOLD, 3); return legged('audiojack3', 170, 114, body, { step: 44, thick: 6, len: 30 }); },
  banana_jack: () => twoLug('banana_jack', 'BANANA SOCKETS', 190, 128, w => R(20, 86, 150, 26, '#22262a', 5, EDGE) + C(62, 46, 27, STEEL_D) + C(62, 46, 23, RED) + C(62, 46, 12, '#7a1c17') + C(128, 46, 27, STEEL_D) + C(128, 46, 23, BLACK) + C(128, 46, 12, '#0c0e10') + T(62, 104, '+', 16, '#fff', { weight: 800 }) + T(128, 104, '-', 16, '#fff', { weight: 800 })),
  header2x5: () => dualArt100('header2x5', '2x5 HEADER', '10 PIN IDC', BLACKB),
  trimpot_multi: () => legged('trimpot_multi', 120, 122, R(10, 10, 100, 96, '#2f73d8', 6, EDGE) + C(60, 54, 36, '#23579f') + C(60, 53, 34, '#f4f5f6') + R(40, 49, 40, 8, '#3a3f44') + R(56, 49, 8, 24, '#3a3f44') + T(60, 100, '10K 10-TURN', 9), { step: 40, thick: 7, len: 32 }),
  ind_power: () => legged('ind_power', 160, 122, R(28, 12, 104, 96, '#2b2f33', 16, EDGE) + R(38, 20, 84, 80, '#5a6167', 10, EDGE) + R(44, 26, 72, 24, '#fff2', 5) + C(80, 64, 12, '#9aa1a6') + T(80, 104, '10 µH', 11), { step: 62, thick: 8, len: 34 }),
  pot_dual: () => legged('pot_dual', 290, 126, R(18, 22, 254, 80, '#2f73d8', 8, EDGE) + R(26, 28, 238, 8, '#fff3', 4) + knob(78, 62, 34) + knob(212, 62, 34) + T(145, 114, 'DUAL 10K', 11), { step: 40, thick: 7, len: 34 }),
  shunt_50a: () => axial('shunt_50a', (w, h) => R(48, 8, 164, 50, BLACK, 6, EDGE) + R(70, 18, 120, 26, '#c9a34a', 3, EDGE) + R(64, 12, 18, 42, STEEL_L, 3) + R(178, 12, 18, 42, STEEL_L, 3) + R(92, 24, 76, 14, '#8a6a2a', 2) + T(130, 32, '0.001 Ω 50A', 11, '#1a1a1a'), { w: 260, h: 66 }),
  capacitor_film: () => axial('capacitor_film', (w, h) => R(44, 6, 112, 40, '#a92d24', 5, EDGE) + R(44, 10, 112, 8, '#fff3', 3) + R(50, 12, 30, 16, '#c94a3d', 3) + T(104, 28, '1 µF 63V', 11, '#fff'), { w: 200, h: 52 }),
  mov_275: () => disc('mov_275', '#e7b23b', '#a9791d', '275'),
  inductor_axial: () => axial('inductor_axial', (w, h) => P('M56 6h108q10 0 12 10v18q-2 10 -12 10H56q-10 0 -12 -10V16q2 -10 12 -10z', '#80401a', EDGE) + R(68, 6, 8, 40, '#c9a13b') + R(92, 6, 8, 40, '#e07b2c') + R(152, 6, 8, 40, '#c9a13b') + T(120, 26, '1 mH', 12, '#fff'), { w: 230, h: 52 }),
  rgbled_cc: () => lens('rgbled_cc', '#eef2f5', '#9aa5ad', '#fff', { lens: { r: 44, g: 44, b: 44, k: 66 }, xs: [27, 41, 57, 73] }),
  diode_4148: () => axial('diode_4148', (w, h) => R(52, 8, 116, 34, '#dd8a3a', 6, EDGE) + R(146, 8, 13, 34, BLACK) + R(58, 12, 100, 7, '#fff4', 3) + T(98, 26, '1N4148', 12, '#33383c'), { w: 220, h: 50, ids: ['anode', 'cathode'] }),
  diode_power: () => axial('diode_power', (w, h) => R(50, 4, 120, 42, BLACK, 5, EDGE) + R(150, 4, 14, 42, STEEL_L) + R(56, 9, 108, 8, '#fff2', 4) + T(100, 28, '1N5408', 12, '#e3e6e8'), { w: 220, h: 50, ids: ['anode', 'cathode'] }),
  tvs_unidir: () => axial('tvs_unidir', (w, h) => R(50, 6, 120, 38, '#24282c', 4, EDGE) + R(50, 6, 16, 38, STEEL_L) + R(154, 6, 16, 38, STEEL_L) + R(70, 7, 7, 36, '#dfe3e6') + T(115, 27, 'SMBJ15A', 12, '#e8ebed'), { w: 220, h: 50, ids: ['cathode', 'anode'] }),
  fuse_blade: () => legged('fuse_blade', 190, 134, P('M38 40q0 -10 10 -10h94q10 0 10 10v58q0 10 -10 10H48q-10 0 -10 -10z', '#e7b93b', 8, EDGE) + R(60, 38, 64, 58, '#f4f5f2', 4) + R(54, 54, 8, 28, '#a92d24', 2) + T(112, 60, '10A', 17, '#33383c') + T(112, 80, '32V', 11, '#5a6167') + times(2, i => R(48 + i * 96, 102, 14, 16, STEEL, 2, EDGE)), { step: 80, thick: 8, len: 28 }),
  tvs_5v: () => axial('tvs_5v', (w, h) => R(62, 10, 92, 30, '#25292d', 4, EDGE) + R(62, 10, 12, 30, STEEL_L) + R(142, 10, 12, 30, STEEL_L) + R(78, 11, 6, 28, '#dfe3e6') + T(114, 26, '5V0', 13, '#fff'), { w: 216, h: 50 }),
  tip41: () => to220('tip41', 'TIP41C', 'NPN 6A'),
  tip42: () => to220('tip42', 'TIP42C', 'PNP 6A'),
  bd140: () => to126('bd140', 'BD140', 'PNP 1.5A'),
  irf4905: () => to220('irf4905', 'IRF4905', 'P-CH 55V'),
  triac: () => to220('triac', 'BT136', 'TRIAC 600V'),
  scr: () => to92('scr', 'SCR', '2N5060'),
  rocker: () => twoLug('rocker', 'ROCKER SWITCH', 160, 122, w => R(20, 22, 120, 80, '#17191b', 8, EDGE) + R(30, 30, 100, 64, '#2b2f33', 5, EDGE) + R(40, 36, 34, 52, '#3d4348', 6, EDGE) + R(40, 36, 34, 8, '#4f565c', 3) + T(112, 60, 'I', 18, '#e8ebed') + T(112, 82, 'O', 18, '#9aa1a6') + T(w / 2, 114, '10A 125V', 8)),
  pushbutton_latch: () => twoLug('pushbutton_latch', 'LATCHING BUTTON', 160, 132, w => C(w / 2, 66, 48, STEEL_D) + C(w / 2, 66, 44, STEEL) + C(w / 2, 66, 35, BLACK) + C(w / 2, 66, 28, RED) + C(w / 2, 66, 23, '#f4f5f6') + C(w / 2 - 7, 59, 7, '#fff8') + T(w / 2, 120, 'PUSH ON / OFF', 9)),
  microswitch: () => legged('microswitch', 210, 128, R(22, 28, 166, 72, BLACK, 5, EDGE) + P('M150 42L198 26l3 7L154 50z', STEEL_D) + C(198, 28, 5, '#fff', EDGE) + R(36, 56, 72, 34, '#2f3438', 4, EDGE) + T(72, 73, '5A 250V', 9, '#e8ebed') + times(3, i => C(52 + i * 48, 128, 3, GOLD)) + ['COM', 'NC', 'NO'].map((c, i) => T(52 + i * 48, 112, c, 7, '#c9cdd0')).join(''), { step: 48, thick: 6, len: 30 }),
  slide_spdt: () => legged('slide_spdt', 180, 100, R(24, 26, 132, 60, '#202428', 6, EDGE) + R(24, 26, 132, 8, STEEL, 3, EDGE) + R(62, 28, 56, 14, '#111', 3) + R(78, 24, 24, 22, '#2d6fd2', 4, EDGE) + R(87, 28, 6, 14, '#fff6', 2) + T(112, 96, 'SPDT 0.3A', 8), { step: 54, thick: 7, len: 30 }),
  dipswitch6: () => levers('dipswitch6'),
  servo_large: () => leads('servo_large', 200, 156, R(4, 66, 192, 18, '#2d6fd2', 4, EDGE) + C(16, 75, 4, '#fff') + C(184, 75, 4, '#fff') + R(36, 42, 128, 108, '#2f7de0', 8, EDGE) + R(36, 68, 128, 16, '#2566ba') + C(84, 42, 26, '#2566ba') + R(60, 4, 18, 20, '#f4f5f6', 3) + R(28, 0, 140, 14, '#fafbfb', 7, 'stroke="#aab2b8" stroke-width="1.5"') + times(8, i => C(40 + i * 16, 7, 2, GREY)) + C(84, 42, 8, STEEL_L) + R(52, 94, 96, 38, BLACK, 4, EDGE) + T(100, 110, '20KG SERVO', 11, '#ffb35c') + T(100, 126, 'METAL GEAR', 8, '#c9cdd0'), { colors: ['#7a4a22', '#ee8a1d', RED], step: 56, len: 44 }),
  blower: () => leads('blower', 200, 148, R(22, 30, 76, 42, '#3a3f44', 8, EDGE) + R(26, 34, 68, 10, '#4a5056', 4) + C(118, 66, 54, '#3a3f44', EDGE) + C(118, 66, 43, '#2b2f33', EDGE) + times(10, i => at(118, 66, P('M-4 -12L-15 -38a40 40 0 0 1 26 -4L4 -14z', '#5a6167'), i * 36)) + C(118, 66, 15, '#1c1f22') + C(118, 66, 8, STEEL) + T(118, 136, '12V CENTRIFUGAL', 9), { colors: [RED, BLACK], step: 40, len: 38 }),
  electromagnet: () => leads('electromagnet', 180, 146, C(90, 60, 48, '#202428', EDGE) + C(90, 60, 40, '#33383c') + times(7, i => S(`M52 ${36 + i * 8}Q90 ${44 + i * 8} 128 ${36 + i * 8}`, '#5a3030', 3)) + R(52, 82, 76, 18, RED, 4, EDGE) + C(90, 60, 14, STEEL) + C(90, 60, 7, STEEL_L) + T(90, 124, '12V HOLD', 13, '#fff') + T(90, 140, 'LIFTING MAGNET', 8, '#c9cdd0'), { colors: [RED, BLACK], step: 40, len: 36 }),
  peltier: () => leads('peltier', 190, 142, R(38, 26, 114, 18, '#f7f8f8', 4, EDGE) + R(44, 44, 102, 44, '#202428', 4, EDGE) + times(6, i => R(50 + (i % 3) * 32, 50 + Math.floor(i / 3) * 18, 18, 10, '#3d82da', 2)) + R(38, 88, 114, 18, '#f7f8f8', 4, EDGE) + T(95, 122, 'TEC1-12706', 11, '#ffb35c') + T(95, 136, '12V 6A', 9, '#c9cdd0'), { colors: [RED, BLACK], step: 44, len: 36 }),
  lock_solenoid: () => leads('lock_solenoid', 210, 142, R(36, 28, 82, 80, '#3a3f44', 6, EDGE) + R(118, 28, 20, 80, '#2b2f33', 4, EDGE) + R(138, 52, 44, 26, STEEL, 4, EDGE) + R(168, 59, 14, 12, STEEL_L, 2, EDGE) + C(166, 66, 4, '#333') + times(5, i => S(`M46 ${36 + i * 13}H108`, '#5a3030', 3)) + T(77, 72, '12V LOCK', 10, '#ffd27a') + T(77, 128, 'FAIL-SECURE', 8), { colors: [RED, BLACK], step: 44, len: 36 }),
  lm7905: () => to220('lm7905', 'L7905CV', '-5V 1A'),
  lm7912: () => to220('lm7912', 'L7912CV', '-12V 1A'),
  lm337: () => to220('lm337', 'LM337T', 'NEG ADJ'),
  solar12: () => leads('solar12', 190, 152, R(20, 14, 150, 112, '#1b4c98', 4, EDGE) + R(24, 18, 142, 104, '#f4f5f6', 2) + times(12, i => R(27 + (i % 3) * 45.5, 21 + Math.floor(i / 3) * 24.5, 42, 21.5, '#24468f', 1)) + times(2, i => R(27, 21 + i * 49, 136, 1.6, '#b9c8e8')) + times(3, i => R(27 + i * 45.5, 21, 1.6, 98, '#b9c8e8')) + T(95, 136, '12V 10W SOLAR', 10, '#fff'), { colors: [BLACK, RED], step: 56, len: 38 }),
  usbpd: () => twoLug('usbpd', 'USB-C PD TRIGGER', 160, 122, w => R(20, 28, 120, 68, '#1f4f9a', 8, EDGE) + R(w / 2 - 24, 14, 48, 34, STEEL, 8, EDGE) + R(w / 2 - 16, 20, 32, 20, COAL, 5) + R(w / 2 - 10, 24, 20, 8, '#111') + T(w / 2, 68, '5 / 9 / 12 / 15 / 20V', 9, '#fff') + T(w / 2, 86, '3A MAX', 8, '#c9e0ff')),
  lifepo4: () => leads('lifepo4', 170, 154, R(24, 18, 112, 112, '#1f5a9e', 6, EDGE) + R(34, 30, 92, 12, '#fff3', 4) + R(34, 54, 92, 44, '#f4f5f6', 4, EDGE) + T(80, 72, 'LiFePO4', 15, '#25579a', { weight: 800 }) + T(80, 89, '3.2V 6Ah', 10, '#33383c') + R(46, 8, 22, 14, STEEL, 3, EDGE) + R(92, 8, 22, 14, STEEL, 3, EDGE) + R(52, 4, 10, 12, STEEL_L, 2) + T(57, 10, '+', 9, '#333') + T(103, 10, '-', 9, '#fff'), { colors: [BLACK, RED], step: 56, len: 40 }),
  nimh_pack: () => leads('nimh_pack', 190, 148, R(14, 16, 162, 114, BLACK, 8, EDGE) + times(4, i => R(24, 26 + i * 24, 142, 20, '#2d7a4a', 8, EDGE) + R(24, 29 + i * 24, 142, 6, '#fff3', 4) + C(164, 36 + i * 24, 9, STEEL, EDGE) + C(164, 36 + i * 24, 4, '#444')) + R(52, 48, 78, 58, '#e7b93b', 5, EDGE) + T(91, 68, 'NiMH', 16, '#33383c', { weight: 800 }) + T(91, 86, '4.8V 2000mAh', 9, '#33383c'), { colors: [BLACK, RED], step: 56, len: 40 }),
  powerbank: () => leads('powerbank', 190, 136, R(20, 18, 150, 92, '#1b2a44', 14, EDGE) + R(34, 34, 32, 18, STEEL, 3, EDGE) + R(38, 38, 24, 10, COAL, 2) + R(34, 64, 26, 14, STEEL, 3, EDGE) + R(38, 67, 18, 8, COAL, 2) + times(4, i => C(94 + i * 15, 56, 4, i < 1 ? '#7be495' : '#3a4a5a')) + R(88, 72, 62, 22, '#0e1726', 4) + T(119, 84, '10000mAh', 10, '#e8ebed') + T(119, 40, '5V 2.4A', 9, '#9fc5ff'), { colors: [BLACK, RED], step: 56, len: 38 }),
  ds18b20_probe: () => leads('ds18b20_probe', 200, 132, R(58, 26, 84, 56, '#b9bfc4', 26, EDGE) + R(58, 38, 84, 12, '#fff5', 6) + C(142, 54, 26, STEEL) + C(142, 54, 20, STEEL_L) + R(90, 82, 22, 8, '#b92c2c', 2) + R(20, 30, 78, 28, '#f4f5f6', 4, EDGE) + T(59, 44, 'DS18B20', 11, '#25579a') + S('M20 44H84', '#202428', 5), { colors: [RED, BLACK, '#e7b93b'], step: 38, len: 46 }),
  pt100: () => leads('pt100', 190, 124, R(54, 24, 84, 52, '#b9bfc4', 24, EDGE) + R(54, 34, 84, 12, '#fff5', 6) + C(138, 50, 24, STEEL) + C(138, 50, 18, STEEL_L) + R(84, 76, 22, 8, '#2d6fd2', 2) + R(18, 28, 76, 26, '#f4f5f6', 4, EDGE) + T(56, 42, 'PT100', 12, '#25579a') + S('M18 42H80', RED, 5), { colors: [RED, RED], step: 44, len: 40 }),
  hall_linear: () => to92('hall_linear', '49E', 'HALL'),
  anemometer: () => legged('anemometer', 156, 168, R(34, 118, 88, 24, '#f4f5f6', 6, EDGE) + R(70, 60, 16, 62, STEEL, 4) + C(78, 48, 12, STEEL_D) + times(3, i => { const a = i * Math.PI * 2 / 3 - Math.PI / 2; const x = 78 + 46 * Math.cos(a), y = 48 + 46 * Math.sin(a); return S(`M78 48L${n1(x)} ${n1(y)}`, STEEL, 4) + C(x, y, 14, BLACK, EDGE) + C(x - 4, y - 4, 6, '#4a5056'); }) + T(78, 156, 'WIND SPEED', 8), { step: 42, thick: 5, len: 28 }),
  windvane: () => legged('windvane', 176, 172, R(34, 116, 108, 24, '#f4f5f6', 6, EDGE) + R(80, 58, 16, 62, STEEL, 4) + C(88, 50, 12, STEEL_D) + S('M22 50H154', STEEL, 5) + P('M112 34L170 42L170 58L112 66z', RED, `stroke="#7a1c17" stroke-width="1.5"`) + P('M66 40L22 30L22 70L66 60z', '#f4f5f6', `stroke="${STEEL_D}" stroke-width="1.5"`) + T(88, 156, 'WIND VANE', 8), { step: 42, thick: 5, len: 28 }),
  raingauge: () => legged('raingauge', 170, 166, R(44, 84, 82, 58, '#f4f5f6', 6, EDGE) + P('M26 84Q85 118 144 84L132 62H38z', '#e3e7ea', EDGE) + R(38, 60, 94, 8, STEEL, 3, EDGE) + T(85, 118, 'RAIN 0.2mm', 9, '#33383c') + T(85, 134, 'TIPPING BUCKET', 7.5, '#5a6167') + times(9, i => S(`M${44 + i * 10} 68l-2 -10`, '#9fc5e8', 2)), { step: 42, thick: 5, len: 28 }),
});

Object.assign(OTHER, {
  l9110s: () => dualArt100('l9110s', 'L9110S', 'DUAL H-BRIDGE', REDB),
  drv8825: () => dualArt100('drv8825', 'DRV8825', 'STEPPER DRIVER', PURPLE),
});

export const isModule = type => type in MODULE;
/** the drawing of a part, or null. `step` is how far apart the pins of a module stand, so that the names under them fit */
export function artOf(type, names, step) {
  if (BOARD[type]) return board(type, BOARD[type]);
  if (type in CHIP || type === 'ic14') return chip(type);
  if (MODULE[type]) return module(type, names, step, MODULE[type]);
  return (OTHER[type] ?? LEG[type])?.() ?? null;
}
export { rowOf };
