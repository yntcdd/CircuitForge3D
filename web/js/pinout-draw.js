// Puts the names of the pins around the drawing of a part (pinout-art.js), coloured by what each pin is for.
import { SYMBOLS, LIGHT, outward } from './schematic/symbols.js';
import { PINOUT, NUMBERED } from './pinouts.js';
import { artOf, isModule, rowOf } from './pinout-art.js';

const INK = '#17191b', DIM = '#4d5357';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const wide = (s, size) => [...String(s)].reduce((w, c) => w + (c === '\u0304' ? 0 : c.codePointAt(0) > 0x2e80 ? 1 : /[ilj.,|1 ]/.test(c) ? .36 : /[A-ZMW]/.test(c) ? .72 : .6), 0) * size + 2;
const word = (x, y, s, { size = 13, anchor = 'middle', fill = INK, weight = 600 } = {}) =>
  `<text x="${+x.toFixed(1)}" y="${+y.toFixed(1)}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}" dominant-baseline="central" fill="${fill}">${esc(s).replace(/(.)\u0304/g, '<tspan text-decoration="overline">$1</tspan>')}</text>`;
const html = ({ x, y, w, h, inside }) => `<svg viewBox="${[x, y, w, h].map(n => +n.toFixed(1)).join(' ')}" width="${Math.round(w)}" height="${Math.round(h)}" aria-hidden="true">${inside}</svg>`;
const svg = (x, y, w, h, inside) => ({ x, y, w, h, inside });

// ---------------------------------------------------------------- what a pin is for, and its colour
/** kind -> [colour, its name under the drawing, colour of the letters] */
const KIND = {
  power: ['#cf2a27', 'Power (+)'], gnd: ['#25292c', 'Ground (−)'], digital: ['#7f3f9e', 'Digital'], analog: ['#c95f0c', 'Analog'], spi: ['#1f78c8', 'SPI'], i2c: ['#3d4f78', 'I²C'],
  uart: ['#1c8a4a', 'Serial'], int: ['#f0c419', 'Interrupt', INK], control: ['#7fd4dc', 'Control', INK], in: ['#7f3f9e', 'Input'], out: ['#b8327f', 'Output'], plain: ['#5d6870', 'Connection'],
};
const NOT_I2C = new Set(['tft24', 'tft35', 'nokia5110', 'epaper']);
const CHIPS = new Set(['timer555', 'ic14', 'ic16', 'dff7474', 'adder7483', 'l293d', 'lm358', 'uln2003', 'shift595', 'counter4017']);
/** the labels of one pin: [words, kind], the most important one first */
function tags(type, [id, name, text], shown) {
  const extra = [], add = (re, kind, f = m => m[1]) => { const m = text.match(re); if (m) extra.push([f(m), kind]); };
  const all = kind => [[shown, kind], ...extra];
  if (/^(gnd|neg|sleeve|inn|outn|−)$/.test(id) || /^(GND|V−|−)$/.test(name)) return all('gnd');
  if (/^(vcc|5v|3v3|vin|pos|center|inp|outp|\+)$/.test(id) || /^(VCC\d?|AVCC|VDD|V\+|\+)$/.test(name) || (type === 'uln2003' && name === 'COM') || ((type === 'regulator' || type === 'lm317') && id !== 'adj')) return all('power');
  if (/^(led|irled|diode|schottky)$/.test(type)) return all(id === 'anode' ? 'power' : 'gnd');
  if (type === 'atmega328p') {
    add(/Digital pin (\d+) of/, 'digital', m => 'D' + m[1]); add(/Analog input (A\d)/, 'analog');
  }
  if (/^[ad]\d+$/.test(id) && /^(Digital|Analog)/.test(text) || type === 'atmega328p') {
    add(/also (SDA|SCL)\b/i, 'i2c'); add(/also (RX|TX)\b/i, 'uart'); add(/also (SS|MOSI|MISO|SCK)\b/i, 'spi'); add(/(interrupt)/, 'int', () => 'INT');
    return all(type === 'atmega328p' ? (/RESET/.test(name) ? 'control' : 'plain') : id[0] === 'a' ? 'analog' : 'digital');
  }
  if (/^(RESET|EN|STATE|ST|RST|CE|ADJ|SRCLR|OE|[12](CLR|PRE)|LT|BI\/RBO|RBI|1,2EN|3,4EN|CTRL|ENA|ENB)$/.test(name)) return all('control');
  if (/^(IRQ|SQW)$/.test(name)) return all('int');
  if (/^(TXD|RXD)$/.test(name)) return all('uart');
  if (type === 'rfid' || type === 'nrf24' || type === 'microsd') return all('spi');
  if (/^(SDA|SCL)$/.test(name) && !NOT_I2C.has(type)) return all('i2c');
  if (/analog pin|^Analog output|^Its voltage/i.test(text)) return all('analog');
  if (CHIPS.has(type)) return all(/^(The )?Output|^Answer|^Carry out|^Bit \d|^Passes|^Discharge/i.test(text) || /^Q\d$/.test(name) ? 'out' : 'in');
  if (type === 'l298n') return all(/^OUT/.test(name) ? 'out' : 'in');
  if (isModule(type) && !/^(rotary|relay|matrix8x8|seg4|keypad44)$/.test(type) || type === 'servo' || type === 'irreceiver' || type === 'ds18b20' || id === 'in') return all('digital');
  return all('plain');
}

// ---------------------------------------------------------------- the labels
const SIZE = 13, H = 20, SLANT = 5, GAP = 3, LEAD = '#6b7378';
const size = s => Math.max(26, wide(s, SIZE) + 2 * SLANT + 8);
const tag = (x, y, w, [s, kind]) => {
  const [fill, , ink = '#fff'] = KIND[kind];
  return `<path d="M${(x + SLANT).toFixed(1)} ${y - H / 2}H${(x + w).toFixed(1)}L${(x + w - SLANT).toFixed(1)} ${y + H / 2}H${x.toFixed(1)}Z" fill="${fill}"/>` + word(x + w / 2, y + .5, s, { size: SIZE, fill: ink, weight: 700 });
};
const ring = (x, y) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5" fill="#fff" stroke="#9aa2a7" stroke-width="2"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.2" fill="${INK}"/>`;
const lead = d => `<path d="${d}" fill="none" stroke="${LEAD}" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/>`;
/** a line to the label, or a wave on a pin with PWM */
const reach = (x, y, dir, pwm) => lead(pwm ? `M${x} ${y}h${dir * 6}c${dir * 4} -12 ${dir * 8} -12 ${dir * 11} 0s${dir * 7} 12 ${dir * 11} 0h${dir * 6}` : `M${x} ${y}h${dir * 34}`);

/** moves labels apart so that none touches the next, and keeps them as near to their pins as that allows */
function spread(want, widths, gap) {
  const at = [...want];
  for (let n = 0; n < 200; n++) {
    let moved = false;
    for (let i = 1; i < at.length; i++) {
      const over = (widths[i] + widths[i - 1]) / 2 + gap - (at[i] - at[i - 1]);
      if (over > .1) { at[i] += over / 2; at[i - 1] -= over / 2; moved = true; }
    }
    if (!moved) break;
  }
  return at;
}

/** the art with its labels; the pins of one row that has many are named on two lines */
function labelled(type, art, list, names, onlyNumber) {
  let s = '', l = art.l ?? 0, t = 0, r = art.w, b = art.h;
  const pins = list.filter(p => art.pins[p[0]]).map(p => ({ at: art.pins[p[0]], tags: tags(type, p, names[p[0]] || (onlyNumber ? p[0] : p[1])), pwm: /PWM\)|, with PWM|\bPWM, and/.test(p[2]) }));
  const up = new Map();                                                    // rows closer together than a label is high are spread
  for (const side of ['L', 'R']) {
    const col = pins.filter(p => p.at[2] === side).sort((a, c) => a.at[1] - c.at[1]);
    spread(col.map(p => p.at[1]), col.map(() => H), 1.5).forEach((y, i) => up.set(col[i], y));
  }
  for (const pin of pins) {
    const { at: [x, y, side], tags: list, pwm } = pin, Y = up.get(pin);
    if (side !== 'L' && side !== 'R') continue;
    const dir = side === 'L' ? -1 : 1;
    // the labels of a board start outside the board
    const from = side === 'L' ? Math.min(0, x) - 10 : Math.max(art.w, x) + 10;
    s += lead(`M${x + (Math.abs(from - x) > 12 ? dir * 6 : 0)} ${y}H${from}`) + (Math.abs(Y - y) > .5 ? lead(`M${from} ${y}h${dir * 8}L${from + dir * 20} ${Y}h${dir * 14}`) : reach(from, y, dir, pwm)) + ring(from, y);
    let e = from + dir * 36;
    for (const one of list) { const w = size(one[0]); s += tag(dir < 0 ? e - w : e, Y, w, one); e += dir * (w - SLANT + GAP); }
    l = Math.min(l, e - 6); r = Math.max(r, e + 6); t = Math.min(t, Y - 12); b = Math.max(b, Y + 12);
  }
  for (const side of ['U', 'D']) {
    const row = pins.filter(p => p.at[2] === side).sort((a, c) => a.at[0] - c.at[0]), dir = side === 'U' ? -1 : 1;
    if (!row.length) continue;
    const two = isModule(type) && row.length > 7, w = row.map(p => size(p.tags[0][0])), far = Math.max(...row.map(p => p.at[1] * dir)) * dir;
    const place = two ? row.map(p => p.at[0]) : spread(row.map(p => p.at[0]), w, 5);
    const bent = place.some((x, i) => Math.abs(x - row[i].at[0]) > 1);
    row.forEach((p, i) => {
      const [x, y] = p.at, X = place[i], a = far + dir * 10, c = a + dir * (bent ? 20 : 6), end = c + dir * (two && i % 2 ? 34 : 8);
      s += lead(`M${x} ${y}V${a}L${X.toFixed(1)} ${c}V${end}`) + ring(x, y + dir * 8) + tag(X - w[i] / 2, end + dir * H / 2, w[i], p.tags[0]);
      l = Math.min(l, X - w[i] / 2); r = Math.max(r, X + w[i] / 2);
      if (dir < 0) t = Math.min(t, end - H); else b = Math.max(b, end + H);
    });
  }
  const over = art.over ?? 18;                                             // connectors stick out of the top of a board
  return { d: svg(l - 3, Math.min(t, -over) - 3, r - l + 6, b - Math.min(t, -over) + 6, `<g class="art">${art.s}</g>${s}`), kinds: new Set(pins.flatMap(p => p.tags.map(x => x[1]))), pwm: pins.some(p => p.pwm) };
}

/** what the colours mean, only for parts where that says something */
function key(kinds, pwm, t) {
  if (![...kinds].some(k => !['plain', 'power', 'gnd'].includes(k))) return '';
  const item = (pic, s) => `<li><svg width="26" height="14" viewBox="0 0 26 14" aria-hidden="true">${pic}</svg>${esc(s)}</li>`;
  return `<ul class="pin-key" translate="no">${Object.entries(KIND).filter(([k]) => kinds.has(k)).map(([, [c, s]]) => item(`<path d="M5 0H26L21 14H0Z" fill="${c}"/>`, t(s))).join('')}${pwm ? item(`<path d="M1 7h4c3 -9 6 -9 8 0s5 9 8 0h4" fill="none" stroke="${LEAD}" stroke-width="1.6"/>`, t('Can fade (PWM)')) : ''}</ul>`;
}

// ---------------------------------------------------------------- the schematic symbol, with the name of each leg
const COIL = { ...SYMBOLS.inductor, pins: { pos: SYMBOLS.inductor.pins.p1, neg: SYMBOLS.inductor.pins.p2 } };      // a solenoid is a coil
const TWICE = new Set(['+', '−']);                                       // these stand beside the legs already
function symbol(type, names) {
  const sym = type === 'solenoid' ? COIL : SYMBOLS[type], k = 21, [x1, y1, x2, y2] = sym.box;
  let s = `<g transform="scale(${k})">${sym.body({ th: { ...LIGHT, ink: INK, fill: '#fff' }, part: { type, props: {} } })}</g>`;
  for (const l of sym.labels?.({ th: LIGHT, part: { type, props: {} } }) ?? []) if (!TWICE.has(l.text) && l.text.length < 3) s += word(l.x * k, l.y * k, l.text, { size: l.size * 18 });
  let [l, t, r, b] = [x1 * k - 4, y1 * k - 4, x2 * k + 4, y2 * k + 4];
  for (const [id, p] of Object.entries(sym.pins)) {
    const d = outward(p), x = p.x * k, y = p.y * k, w = wide(names[id], 13);
    s += `<circle cx="${x}" cy="${y}" r="4" fill="${INK}"/>`;
    if (d.x) { s += word(x + d.x * 11, y, names[id], { anchor: d.x < 0 ? 'end' : 'start' }); d.x < 0 ? l = Math.min(l, x - 13 - w) : r = Math.max(r, x + 13 + w); }
    else { s += word(x + 11, y, names[id], { anchor: 'start' }); r = Math.max(r, x + 13 + w); }
    t = Math.min(t, y - 9); b = Math.max(b, y + 9);
  }
  return svg(l, t, r - l, b - t, s);
}

const SYMBOL = new Set(['led', 'irled', 'photodiode', 'rgbled', 'capacitor', 'buzzer', 'abuzzer', 'npn', 'pnp', 'mosfet', 'pot', 'switch', 'toggle', 'rotary', 'trimpot', 'slidepot', 'tip120', 'limit', 'resistor', 'ceramic', 'inductor', 'fuse', 'ldr', 'thermistor', 'crystal', 'diode', 'zener', 'schottky', 'transformer', 'motor', 'vibmotor', 'solenoid', 'battery', 'aabattery', 'usbpower', 'supply', 'isource', 'coincell', 'lipo', 'aa4', 'bulb', 'tilt', 'reed', 'flex', 'fsr', 'speaker', 'fan', 'pump', 'voltmeter', 'ammeter']);

/** the drawings of one part as HTML text: the part with its pins, and beside it the symbol it has in a circuit diagram. `t` translates a name */
export function drawPinout(type, t = s => s) {
  const list = PINOUT[type] ?? [], names = Object.fromEntries(list.map(([id, name]) => [id, NUMBERED.has(type) && name === id ? '' : t(name)]));
  const row = isModule(type) ? rowOf(type).map(id => size(names[id])) : [], many = row.length > 7;
  const art = artOf(type, names, Math.max(many ? 20 : 28, ...row.map(w => (many ? (w + 9) / 2 : w + 5))));
  if (!art) return [];
  const { d, kinds, pwm } = labelled(type, art, list, names, NUMBERED.has(type)), out = [html(d)];
  if (SYMBOL.has(type)) {
    const y = symbol(type, names), w = wide(t('Circuit symbol'), 12), l = Math.min(y.x, y.x + y.w / 2 - w / 2), r = Math.max(y.x + y.w, y.x + y.w / 2 + w / 2);
    out.push(html(svg(l, y.y, r - l, y.h + 24, y.inside + word(y.x + y.w / 2, y.y + y.h + 13, t('Circuit symbol'), { size: 12, fill: DIM }))));
  }
  return [...out, key(kinds, pwm, t)];
}
