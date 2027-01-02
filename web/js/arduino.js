// Runs an Arduino sketch on a board in the circuit. sketch.js turns the text into JavaScript; this file gives that JavaScript
// its pins, clock, Serial and libraries. Several boards can each run their own sketch at the same time.
import { compileSketch, SketchError } from './sketch.js';
export { compileSketch, SketchError };

class StopSignal extends Error { constructor() { super('stopped'); this.name = 'StopSignal'; } }
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const num = (v, d = 0) => { const n = Number(v); return Number.isFinite(n) ? n : d; };
const nap = ms => new Promise(r => setTimeout(r, ms));
const BURST = 6;                                                                     // milliseconds a sketch may work before the page gets a turn

export class ArduinoRuntime {
  /**
   * attached(pin, types) → [{ part, pin }] parts of those types on that board pin; onPixels(part, colors) shows colors on a NeoPixel;
   * onSync() solves the circuit now if pins have changed
   */
  constructor({ boardId, boardType, pins, getPinVoltage, onModeChange, onSerial, onStatus, onScreen, onSync, attached, onPixels, onTone }) {
    Object.assign(this, { onTone, boardId, boardType, pins, getPinVoltage, onModeChange, onSerial, onStatus, onScreen, onPixels });
    this.onSync = onSync ?? (() => { }); this.attached = attached ?? (() => []);
    this.modes = {}; this.pwm = {}; this.out = new Set(); this.warned = new Set();
    this.running = false; this.serial = []; this.text = ''; this.inbox = ''; this.isrs = new Map(); this.wake = 0; this.burst = 0; this.seed = 1;
  }

  // ---------------------------------------------------------------- pins
  pinName(pin, analog = false) {
    const n = Math.round(num(pin, -1));
    return n >= 14 && n <= 19 ? `a${n - 14}` : analog && n >= 0 && n <= 5 ? `a${n}` : `d${n}`;
  }
  has(p) {
    if (this.pins.includes(p)) return true;
    this.note(`There is no pin ${p.slice(1)} on this board. It has pins 0 to 13 and A0 to A5.`, p);
    return false;
  }
  note(text, key = text) { if (this.warned.has(key)) return; this.warned.add(key); this.print((this.text ? '\n' : '') + `[!] ${text}\n`); }
  set(p, mode, duty) {
    if (!this.has(p) || (this.modes[p] === mode && this.pwm[p] === duty)) return;
    this.modes[p] = mode;
    if (duty === undefined) delete this.pwm[p]; else this.pwm[p] = duty;
    this.onModeChange(this.boardId, { ...this.modes }, { ...this.pwm });
  }
  drive(pin, mode, duty) { const p = this.pinName(pin); this.out.add(p); this.set(p, mode, duty); }
  volts(p) { return this.has(p) ? num(this.getPinVoltage(this.boardId, p)) : 0; }
  level(p) { return this.modes[p] === 'H' && this.pwm[p] === undefined ? 1 : this.modes[p] === 'L' ? 0 : this.volts(p) > 2.5 ? 1 : 0; }

  // ---------------------------------------------------------------- time
  now() { return Math.max(performance.now(), this.wake) - this.startedAt; }
  check() { if (!this.running) throw new StopSignal(); }
  /** let the page breathe */
  async tick() { this.check(); await this.interrupts(); await nap(0); this.check(); this.burst = performance.now() + BURST; }
  async wait(ms) {
    this.check();
    const now = performance.now();
    this.wake = (this.wake < now - 25 ? now : this.wake) + clamp(num(ms), 0, 4294967295);
    if (ms >= 0.4) this.onSync();
    for (;;) {
      const left = this.wake - performance.now();
      if (left <= 3) break;                                                         // shorter than the browser can wait for: made up for at the next delay
      await nap(Math.min(left, this.isrs.size ? 5 : 20));                           // small slices, so Stop works at once
      this.check(); await this.interrupts(); this.burst = performance.now() + BURST;
    }
    if (performance.now() > this.burst) await this.tick();
  }
  async interrupts() {
    if (!this.isrs.size || this.busy) return;
    this.busy = true;
    try {
      for (const [p, i] of this.isrs) {
        const v = this.level(p), was = i.was; i.was = v;
        if (v !== was && (i.mode === 1 || (i.mode === 2 && !v) || (i.mode === 3 && v))) await i.fn();
      }
    } finally { this.busy = false; }
  }

  // ---------------------------------------------------------------- Serial
  print(text) {
    const lines = (this.text + text).replace(/\r/g, '').split('\n'); this.text = lines.pop();
    for (const l of lines) this.serial.push({ text: l });
    if (this.serial.length > 400) this.serial.splice(0, this.serial.length - 400);
    this.telling ??= setTimeout(() => this.tell(), 30);
  }
  tell() { clearTimeout(this.telling); this.telling = null; this.onSerial?.(this.text ? [...this.serial, { text: this.text, pending: true }] : this.serial.slice()); }
  /** text typed into the serial monitor */
  receive(text) { this.inbox += text; }

  // ---------------------------------------------------------------- running
  stop() { this.running = false; }
  async run(source) {
    const { factory } = compileSketch(source, this.boardType);                       // a mistake in the sketch is thrown, with its line
    const H = makeHost(this);
    this.running = true;
    this.startedAt = performance.now(); this.wake = this.startedAt; this.burst = this.startedAt + BURST;
    for (const p of this.pins) this.modes[p] = 'X';
    this.onModeChange(this.boardId, { ...this.modes }, {});
    this.onSerial?.([]); this.onScreen?.(this.boardId, null);
    this.onStatus?.('running');
    try {
      const { setup, loop } = await factory(H);
      this.check();
      if (setup) await setup();
      while (loop) { await loop(); if (H.due()) await this.tick(); }
      // no loop(): the board keeps its pins as setup() left them
      this.running = false; this.tell(); this.onStatus?.('done');
    } catch (e) {
      if (e instanceof StopSignal) return;
      this.running = false;
      const err = new SketchError(e?.message ?? String(e), H.line);
      this.note(`The sketch stopped. ${err.message}`); this.tell();
      this.onStatus?.('error', err);
    }
  }
}

// ================================================================ what the compiled sketch can call
function makeHost(rt) {
  const cs = s => (s == null ? '' : typeof s === 'string' ? s : Array.isArray(s) ? codes(s, 0) : s.a ? codes(s.a, s.i) : String(s));
  const codes = (a, i) => { if (typeof a === 'string') return a.slice(i); let out = ''; for (; i < a.length && a[i]; i++) out += String.fromCharCode(a[i] & 255); return out; };
  const slot = (o, i) => (o?.a ? [o.a, o.i + i] : [o, i]);
  const write = (buf, text) => { for (let i = 0; i <= text.length; i++) { const [a, k] = slot(buf, i); if (!a || typeof a === 'string') return buf; if (Array.isArray(a) && k >= a.length) break; a[k] = i < text.length ? text.charCodeAt(i) : 0; } return buf; };
  const real = (v, d = 2) => (Number.isNaN(v) ? 'nan' : !Number.isFinite(v) ? 'inf' : Math.abs(v) > 4294967040 ? 'ovf' : v.toFixed(clamp(num(d, 2), 0, 10)));
  const base = (v, b, bits = 32) => (b === 10 ? String(Math.trunc(v)) : (v < 0 ? v + 2 ** bits : v).toString(b === 0 ? 10 : b).toUpperCase());
  const any = v => (typeof v === 'number' ? (Number.isInteger(v) ? String(v) : real(v)) : cs(v));
  const is = re => c => (re.test(String.fromCharCode(c)) ? 1 : 0);
  const cmp = (a, b) => (a === b ? 0 : a < b ? -1 : 1);
  const chCase = up => c => { const s = String.fromCharCode(c); return (up ? s.toUpperCase() : s.toLowerCase()).charCodeAt(0); };
  const P = p => rt.pinName(p);
  const inputPin = p => { const n = P(p); return rt.has(n) ? n : null; };
  let bits = 10; const ledc = {}, hums = new Set();      // hums: pins busy with analogWrite

  const H = {
    line: 0,
    due: () => performance.now() > rt.burst || !rt.running,
    tick: () => rt.tick(),
    // ---- values
    cs, real, base, any,
    num: v => (typeof v === 'number' ? v : typeof v === 'string' ? parseFloat(v) || 0 : v ? 1 : 0),
    div: (a, b) => (b === 0 ? -1 : Math.trunc(a / b)), mod: (a, b) => (b === 0 ? a : a % b),
    chr: (s, i) => { const [a, k] = slot(s, i); return a == null ? 0 : typeof a === 'string' ? a.charCodeAt(k) || 0 : a[k] ?? 0; },
    put: (s, i, v) => { const [a, k] = slot(s, i); if (a && typeof a !== 'string') a[k] = v; return v; },
    setAt: (s, i, c) => (i < 0 || i >= s.length ? s : s.slice(0, i) + String.fromCharCode(c) + s.slice(i + 1)),
    cut: (s, i, n) => s.slice(0, i) + s.slice(i + n),
    array: (n, make) => { if (!(n >= 0 && n < 1e6)) throw new Error(`an array cannot have ${n} items`); return Array.from({ length: n }, make); },
    fill: (a, n, make) => { while (a.length < n) a.push(make()); return a; },
    chars: (s, n) => { const a = Array.from(s, c => c.charCodeAt(0) & 255); a.push(0); while (n && a.length < n) a.push(0); return a; },
    item: (a, i) => a?.[i] ?? (() => { throw new Error(`there is no item ${i} in an array of ${a?.length ?? 0} (counting starts at 0)`); })(),
    len: a => a?.length ?? 0,
    copy: v => (Array.isArray(v) ? v.map(H.copy) : typeof v?.copy === 'function' ? v.copy() : v),
    ptr: (a, i) => (a?.a ? { a: a.a, i: a.i + i } : { a, i }),
    box: b => ({ i: 0, a: { get 0() { return b.v; }, set 0(v) { b.v = v; } } }),
    format(fmt, ...args) {
      return cs(fmt).replace(/%([-+0 #]*)(\*|\d*)(?:\.(\d+))?(?:hh|h|ll|l|z)?([diuxXobcsfeg%])/g, (_, flags, w, prec, k) => {
        if (k === '%') return '%';
        const width = w === '*' ? args.shift() : +w || 0, a = args.shift();
        let s = k === 's' ? cs(a) : k === 'c' ? String.fromCharCode(a) : 'fg'.includes(k) ? num(a).toFixed(prec ?? 2) : k === 'e' ? num(a).toExponential(+(prec ?? 2)) : k === 'x' ? base(num(a), 16).toLowerCase() : k === 'X' ? base(num(a), 16) : k === 'o' ? base(num(a), 8) : k === 'b' ? base(num(a), 2) : k === 'u' ? base(num(a), 0) : String(Math.trunc(num(a)));
        if (k === 's' && prec) s = s.slice(0, +prec);
        if (flags.includes('+') && 'dif'.includes(k) && a >= 0) s = '+' + s;
        if (flags.includes('-')) return s.padEnd(width);
        return flags.includes('0') && k !== 's' ? (/^[-+]/.test(s) ? s[0] + s.slice(1).padStart(width - 1, '0') : s.padStart(width, '0')) : s.padStart(width);
      });
    },
    async call(o, name, args) {
      if (o == null) throw new Error(`${name}() was used on something that does not exist`);
      if (typeof o[name] !== 'function') throw new Error(`${o.kind ?? 'this'} has no ${name}() in this simulator`);
      return (await o[name](...args)) ?? 0;
    },

    // ---- pins
    pinMode(pin, mode) {
      const p = P(pin), high = rt.modes[p] === 'H' || rt.modes[p] === 'P';
      if (mode === 1) { if (!rt.out.has(p)) { rt.out.add(p); rt.set(p, high ? 'H' : 'L'); } } else { rt.out.delete(p); rt.set(p, mode === 2 ? 'P' : 'X'); }
    },
    digitalWrite(pin, v) {
      const p = P(pin);
      if (hums.delete(p)) rt.onTone?.(p, null);
      if (rt.out.has(p)) { rt.set(p, v ? 'H' : 'L'); return; }
      // a pin that is still an input: HIGH only switches its weak pull-up on, as on the real board
      if (v && rt.modes[p] !== 'P' && rt.pins.includes(p)) rt.note(`Pin ${p.toUpperCase().replace('D', '')} is not an output yet. Add pinMode(${p.toUpperCase().replace('D', '')}, OUTPUT); to setup().`, `out ${p}`);
      rt.set(p, v ? 'P' : 'X');
    },
    digitalRead: pin => { const p = inputPin(pin); return p ? rt.level(p) : 0; },
    analogRead: pin => { const p = rt.pinName(pin, true); return Math.round(clamp(rt.volts(p) / 5, 0, 1) * (2 ** bits - 1)); },
    analogReadResolution: b => { bits = clamp(num(b, 10), 1, 16); }, analogReference() { },
    analogWrite(pin, v) {
      const p = P(pin), n = Math.round(clamp(num(v), 0, 255)), hum = n > 0 && n < 255;
      if (hum !== hums.has(p)) { if (hum) hums.add(p); else hums.delete(p); rt.onTone?.(p, hum ? 490 : null); }      // PWM is a fast blink: a speaker hums with it
      rt.drive(pin, 'H', n);
    },
    tone(pin, f, ms) { const id = (H.tones = (H.tones ?? 0) + 1); rt.onTone?.(P(pin), num(f)); rt.drive(pin, 'H'); if (ms) setTimeout(() => { if (rt.running && H.tones === id) { rt.onTone?.(P(pin), null); rt.drive(pin, 'L'); } }, ms); },
    noTone: pin => { H.tones = (H.tones ?? 0) + 1; rt.onTone?.(P(pin), null); rt.drive(pin, 'L'); },
    shiftOut(data, clk, order, v) { for (let i = 0; i < 8; i++) { H.digitalWrite(data, (v >> (order ? 7 - i : i)) & 1); H.digitalWrite(clk, 1); H.digitalWrite(clk, 0); } },
    shiftIn(data, clk, order) { let v = 0; for (let i = 0; i < 8; i++) { H.digitalWrite(clk, 1); v |= H.digitalRead(data) << (order ? 7 - i : i); H.digitalWrite(clk, 0); } return v; },
    /** the echo of an ultrasonic sensor on this pin is worked out from its distance; any other pulse is timed as it happens */
    async pulseIn(pin, level, timeout = 1e6) {
      const p = inputPin(pin); if (!p) return 0;
      rt.onSync();
      const s = rt.attached(p, ['hcsr04', 'us100']).find(x => x.pin === 'echo');
      if (s) { const us = echo(s.part); await rt.wait(Math.min(us, timeout) / 1000); return level && us <= timeout ? us : 0; }
      const end = rt.now() + Math.min(num(timeout, 1e6), 3e6) / 1000, until = async v => { while (rt.level(p) !== v) { if (rt.now() > end) return false; await rt.tick(); } return true; }, want = level ? 1 : 0;
      if (!(await until(1 - want)) || !(await until(want))) return 0;
      const from = performance.now(); return (await until(1 - want)) ? Math.round((performance.now() - from) * 1000) : 0;
    },
    digitalPinToInterrupt: p => 100 + Math.round(p),
    attachInterrupt(n, fn, mode) { const p = P(n >= 100 ? n - 100 : ['arduino', 'nano', 'm2560'].includes(rt.boardType) ? n + 2 : n); if (rt.has(p)) rt.isrs.set(p, { fn, mode, was: rt.level(p) }); },
    detachInterrupt(n) { rt.isrs.delete(P(n >= 100 ? n - 100 : n + 2)); },
    interrupts() { rt.busy = false; }, noInterrupts() { rt.busy = true; }, sei() { rt.busy = false; }, cli() { rt.busy = true; },
    ledcSetup(ch, f, b) { (ledc[ch] ??= { pins: [] }).bits = b; }, ledcAttachPin(pin, ch) { (ledc[ch] ??= { pins: [] }).pins.push(pin); }, ledcAttach(pin, f, b) { ledc[pin] = { pins: [pin], bits: b }; },
    ledcWrite(ch, v) { const c = ledc[ch] ?? { pins: [] }; for (const pin of c.pins) H.analogWrite(pin, v / (2 ** (c.bits ?? 8) - 1) * 255); },

    // ---- time and numbers
    delay: ms => rt.wait(ms), delayMicroseconds: us => rt.wait(us / 1000), yield: () => rt.tick(),
    millis: () => Math.floor(rt.now()), micros: () => Math.floor(rt.now() * 1000),
    map: (x, a, b, c, d) => { [x, a, b, c, d] = [x, a, b, c, d].map(v => Math.trunc(num(v))); return a === b ? c : Math.trunc((x - a) * (d - c) / (b - a)) + c; },
    constrain: (x, a, b) => (x < a ? a : x > b ? b : x), sq: x => x * x,
    random(a, b) { rt.seed = (rt.seed * 1664525 + 1013904223) >>> 0; const r = rt.seed / 4294967296; return b === undefined ? Math.floor(r * Math.max(0, a)) : a >= b ? a : a + Math.floor(r * (b - a)); },
    rand: () => H.random(32768), randomSeed(s) { rt.seed = ((num(s) * 2654435761) >>> 0) || 1; }, srand: s => H.randomSeed(s),
    sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan, atan2: Math.atan2, sqrt: Math.sqrt, cbrt: Math.cbrt, pow: Math.pow, exp: Math.exp, log: Math.log, log10: Math.log10, log2: Math.log2, hypot: Math.hypot, fabs: Math.abs,
    fmod: (a, b) => a % b, floor: Math.floor, ceil: Math.ceil, trunc: Math.trunc, round: x => (x < 0 ? -Math.round(-x) : Math.round(x)), lround: x => H.round(x), radians: d => d * Math.PI / 180, degrees: r => r * 180 / Math.PI,
    isnan: x => (Number.isNaN(Number(x)) ? 1 : 0), isinf: x => (Math.abs(x) === Infinity ? 1 : 0),
    bit: b => 1 << b, bitRead: (x, b) => (x >> b) & 1, bitSet: (x, b) => x | (1 << b), bitClear: (x, b) => x & ~(1 << b), bitToggle: (x, b) => x ^ (1 << b), bitWrite: (x, b, v) => (v ? x | (1 << b) : x & ~(1 << b)), lowByte: x => x & 255, highByte: x => (x >> 8) & 255, makeWord: (h, l) => (l === undefined ? h & 65535 : (h << 8) | l),

    // ---- characters and text
    isDigit: is(/\d/), isdigit: is(/\d/), isAlpha: is(/[a-z]/i), isalpha: is(/[a-z]/i), isAlphaNumeric: is(/[a-z\d]/i), isalnum: is(/[a-z\d]/i), isSpace: is(/\s/), isspace: is(/\s/), isWhitespace: is(/[ \t]/), isUpperCase: is(/[A-Z]/), isupper: is(/[A-Z]/), isLowerCase: is(/[a-z]/), islower: is(/[a-z]/), isPunct: is(/[!-/:-@[-`{-~]/),
    toupper: chCase(true), toUpperCase: chCase(true), tolower: chCase(false), toLowerCase: chCase(false),
    strlen: s => cs(s).length, strcmp: (a, b) => cmp(cs(a), cs(b)), strncmp: (a, b, n) => cmp(cs(a).slice(0, n), cs(b).slice(0, n)), strcasecmp: (a, b) => cmp(cs(a).toLowerCase(), cs(b).toLowerCase()),
    strcpy: (d, s) => write(d, cs(s)), strncpy: (d, s, n) => write(d, n === undefined ? cs(s) : cs(s).slice(0, n - 1)), strcat: (d, s) => write(d, cs(d) + cs(s)), strncat: (d, s, n) => write(d, cs(d) + cs(s).slice(0, n)),
    strstr: (a, b) => { const i = cs(a).indexOf(cs(b)); return i < 0 ? null : cs(a).slice(i); }, strchr: (a, c) => { const i = cs(a).indexOf(String.fromCharCode(c)); return i < 0 ? null : cs(a).slice(i); },
    atoi: s => parseInt(cs(s), 10) || 0, atol: s => parseInt(cs(s), 10) || 0, atof: s => parseFloat(cs(s)) || 0,
    itoa: (v, b, r = 10) => write(b, base(v, r).toLowerCase()), ltoa: (v, b, r = 10) => write(b, base(v, r).toLowerCase()), utoa: (v, b, r = 10) => write(b, base(v, r).toLowerCase()), dtostrf: (v, w, p, b) => write(b, w < 0 ? v.toFixed(p).padEnd(-w) : v.toFixed(p).padStart(w)),
    sprintf: (b, f, ...a) => { const s = H.format(f, ...a); write(b, s); return s.length; }, snprintf: (b, n, f, ...a) => { const s = H.format(f, ...a); write(b, s.slice(0, n - 1)); return s.length; },
    memset: (a, v, n) => { const f = l => { for (let i = 0; i < l.length; i++) if (Array.isArray(l[i])) f(l[i]); else if (n-- > 0) l[i] = v; }; if (Array.isArray(a)) f(a); },
    makeKeymap: k => k, pgm_read_byte: p => (p?.a ? p.a[p.i] : p), pgm_read_word: p => (p?.a ? p.a[p.i] : p),
  };
  H.pulseInLong = H.pulseIn; H.sprintf_P = H.sprintf; H.snprintf_P = H.snprintf;

  // ---------------------------------------------------------------- Serial
  const serial = {
    kind: 'Serial', begin() { }, end() { }, flush() { }, setTimeout(ms) { this.limit = ms; }, limit: 1000,
    print: s => { rt.print(s); return s.length; }, println: s => { rt.print(s + '\n'); return s.length + 2; },
    write: (v, n) => { rt.print(typeof v === 'number' ? String.fromCharCode(v) : cs(v).slice(0, n)); return 1; },
    available: () => rt.inbox.length, peek: () => (rt.inbox ? rt.inbox.charCodeAt(0) : -1), availableForWrite: () => 63,
    read: () => { if (!rt.inbox) return -1; const c = rt.inbox.charCodeAt(0); rt.inbox = rt.inbox.slice(1); return c; },
    /** take what matches, waiting up to the time limit for more */
    async take(re, done) { const end = rt.now() + this.limit; for (;;) { const m = re.exec(rt.inbox); if ((m && done(m)) || rt.now() > end) { const t = m?.[0] ?? ''; rt.inbox = rt.inbox.slice(t.length); return m ?? ['']; } await rt.tick(); } },
    parseInt: async () => parseInt((await serial.take(/^[^\d-]*(-?\d+)?/, m => m[1] && m[0].length < rt.inbox.length))[1], 10) || 0,
    parseFloat: async () => parseFloat((await serial.take(/^[^\d-]*(-?\d*\.?\d+)?/, m => m[1] && m[0].length < rt.inbox.length))[1]) || 0,
    readString: async () => (await serial.take(/^[^]*/, () => false))[0],
    readStringUntil: async c => { const e = String.fromCharCode(c), end = rt.now() + serial.limit; while (!rt.inbox.includes(e) && rt.now() < end) await rt.tick(); const i = rt.inbox.indexOf(e), t = i < 0 ? rt.inbox : rt.inbox.slice(0, i); rt.inbox = rt.inbox.slice(i < 0 ? t.length : i + 1); return t; },
  };
  H.Serial = serial; H.Serial1 = serial;
  H.Wire = { kind: 'Wire', begin() { }, setClock() { }, beginTransmission() { }, endTransmission: () => 0, write: () => 1, requestFrom: () => 0, available: () => 0, read: () => -1, setSDA() { }, setSCL() { } };

  // ---------------------------------------------------------------- libraries
  const powered = p => p.reading?.powered !== false;
  const echo = part => (powered(part) ? Math.round(num(part.seen ?? part.props.distance, 50) * 58.2) : 0);
  const near = (pin, types) => { rt.onSync(); return rt.attached(P(pin), types).map(x => x.part).find(powered); };
  const F = c => c * 9 / 5 + 32;
  /** a clock module of this type, set to the time in its panel */
  const clock = type => {
    const from = rt.now(), when = () => { const p = near(18, [type]), [h, m, s] = String(p?.props.time ?? '12:00').split(':').map(Number); const d = new Date(); if (p) d.setHours(h || 0, m || 0, (s || 0) + Math.floor((rt.now() - from) / 1000)); return d; };
    const time = d => ({ kind: 'DateTime', year: () => d.getFullYear(), month: () => d.getMonth() + 1, day: () => d.getDate(), hour: () => d.getHours(), minute: () => d.getMinutes(), second: () => d.getSeconds(), dayOfTheWeek: () => d.getDay(), twelveHour: () => d.getHours() % 12 || 12, isPM: () => (d.getHours() > 11 ? 1 : 0), unixtime: () => Math.floor(d / 1000) });
    return { begin: () => (near(18, [type]) ? 1 : 0), now: () => time(when()), adjust() { }, lostPower: () => 0, isrunning: () => 1, getTemperature: () => 25 };
  };
  const devices = {
    Servo() {
      let pin = null, angle = 90;
      const s = {
        attach(p) { pin = p; s.write(angle); return 1; }, detach() { pin = null; }, attached: () => (pin == null ? 0 : 1),
        // the servo in the simulator follows the average voltage on its signal pin: 0 V is 0 degrees, 5 V is 180
        write(a) { if (a > 200) a = (a - 544) / (2400 - 544) * 180; angle = clamp(num(a), 0, 180); if (pin != null) rt.drive(pin, 'H', Math.round(angle / 180 * 255)); },
        writeMicroseconds(us) { s.write(clamp((us - 544) / (2400 - 544) * 180, 0, 180)); }, read: () => Math.round(angle), readMicroseconds: () => Math.round(544 + angle / 180 * 1856),
      };
      return s;
    },
    DHT(pin, type) {
      const find = () => near(pin, ['dht11', 'dht22']), temp = f => { const p = find(); return p ? (f ? F(num(p.props.temp, 24)) : num(p.props.temp, 24)) : NaN; };
      const miss = () => { if (!find()) rt.note(`No powered DHT sensor is wired to pin ${pin}.`, `dht ${pin}`); };
      return { begin() { }, readTemperature(f) { miss(); return temp(f); }, readHumidity() { miss(); return num(find()?.props.humidity ?? NaN, NaN); }, read: () => (find() ? 1 : 0), convertCtoF: F, convertFtoC: f => (f - 32) * 5 / 9, computeHeatIndex: (t, h, f = 1) => { const x = f ? t : F(t), i = 0.5 * (x + 61 + (x - 68) * 1.2 + h * 0.094), r = i < 80 ? i : -42.379 + 2.04901523 * x + 10.14333127 * h - .22475541 * x * h - .00683783 * x * x - .05481717 * h * h + .00122874 * x * x * h + .00085282 * x * h * h - .00000199 * x * x * h * h; return f ? r : (r - 32) * 5 / 9; } };
    },
    OneWire: pin => ({ pin }),
    DallasTemperature(wire) {
      const t = () => { const p = near(wire?.pin ?? 0, ['ds18b20', 'ds18b20_probe']); if (!p) rt.note(`No powered DS18B20 is wired to pin ${wire?.pin}.`, 'ds18'); return p ? num(p.props.temp, 25) : -127; };
      return { begin() { }, requestTemperatures() { }, setResolution() { }, setWaitForConversion() { }, getDeviceCount: () => (t() === -127 ? 0 : 1), getAddress: () => 1, getTempCByIndex: t, getTempFByIndex: () => F(t()), getTempC: t, getTempF: () => F(t()) };
    },
    NewPing(trig, pin, max = 500) { const us = () => { rt.onSync(); const s = rt.attached(P(pin), ['hcsr04', 'us100']).find(x => x.pin === 'echo'), u = s ? echo(s.part) : 0; return u / 57 > max ? 0 : u; }; return { ping: us, ping_cm: () => Math.round(us() / 58.2), ping_in: () => Math.round(us() / 148), ping_median: us, convert_cm: u => Math.round(u / 58.2), convert_in: u => Math.round(u / 148) }; },
    Stepper(steps, ...pins) {
      let rpm = 60, at = 0; for (const p of pins) rt.drive(p, 'L');
      // coils are used in their own order, or behind a driver in the order of the pins, so both usual ways of listing the pins turn the shaft
      const order = () => { const o = pins.map(p => [p, rt.attached(P(p), ['stepper'])[0]?.pin]); return o.every(x => x[1]) ? o.sort((a, b) => (a[1] < b[1] ? -1 : 1)).map(x => x[0]) : [...pins].sort((a, b) => a - b); };
      return {
        setSpeed(r) { rpm = Math.max(0.01, num(r, 60)); },
        async step(n) { const list = order(), dir = n < 0 ? 3 : 1; for (let i = Math.abs(n); i > 0; i--) { at = (at + dir) % 4; list.forEach((p, k) => rt.drive(p, k === at || k === (at + 1) % 4 ? 'H' : 'L')); await rt.wait(60000 / steps / rpm); } },
      };
    },
    Adafruit_NeoPixel(count = 1, pin = 6) {
      let px = Array(count).fill(0), level = 255;
      return {
        begin() { rt.drive(pin, 'L'); }, show() { rt.onSync(); for (const { part } of rt.attached(P(pin), ['neopixel', 'ws2812'])) rt.onPixels?.(part, px.map(c => [16, 8, 0].map(s => ((c >> s) & 255) * level / 255))); },
        clear() { px.fill(0); }, setBrightness(b) { level = b & 255; }, getBrightness: () => level, numPixels: () => count, updateLength(n) { count = n; px = Array(n).fill(0); }, setPin(p) { pin = p; },
        setPixelColor(i, r, g, b) { if (i >= 0 && i < count) px[i] = g === undefined ? r & 0xffffff : ((r & 255) << 16) | ((g & 255) << 8) | (b & 255); }, getPixelColor: i => px[i] ?? 0,
        fill(c = 0, from = 0, n = 0) { for (let i = from; i < (n ? Math.min(count, from + n) : count); i++) px[i] = c & 0xffffff; },
        Color: (r, g, b) => (((r & 255) << 16) | ((g & 255) << 8) | (b & 255)) >>> 0, gamma32: c => c,
        ColorHSV(h, s = 255, v = 255) { const f = n => { const k = (n + h / 65536 * 6) % 6; return Math.round(v * (1 - s / 255 * Math.max(0, Math.min(k, 4 - k, 1)))); }; return (f(5) << 16) | (f(3) << 8) | f(1); },
      };
    },
    Keypad(keys, rowPins, colPins, rows, cols) {
      let down = -1, last = -1e9; const list = p => (Array.isArray(p) ? p : p?.a ?? []), R = list(rowPins).slice(0, rows), C = list(colPins).slice(0, cols), key = i => { const k = keys?.a ?? keys, row = k?.[Math.floor(i / cols)]; return Array.isArray(row) ? row[i % cols] : k?.[i] ?? 0; };
      let ready = false;
      const scan = () => {
        if (rt.now() - last < 15) return down; last = rt.now();
        if (!ready) { ready = true; for (const p of R) H.pinMode(p, 2); for (const p of C) rt.drive(p, 'L'); }
        const r = R.findIndex(p => !H.digitalRead(p)); if (r < 0) return -1;
        let c = 0; for (; c < cols - 1; c++) { for (let k = 0; k < cols; k++) rt.drive(C[k], k === c ? 'L' : 'H'); if (!H.digitalRead(R[r])) break; }
        for (const p of C) rt.drive(p, 'L');
        return r * cols + c;
      };
      const k = { getKey() { const n = scan(), was = down; down = n; return n >= 0 && n !== was ? key(n) : 0; }, async waitForKey() { for (;;) { const c = k.getKey(); if (c) return c; await rt.wait(10); } }, isPressed: c => (scan() >= 0 && key(down) === c ? 1 : 0), getState: () => (down < 0 ? 0 : 1), setDebounceTime() { }, setHoldTime() { } };
      return k;
    },
    SoftwareSerial: () => ({ ...serial, listen() { }, isListening: () => 1 }),
    TwoWire: () => H.Wire, HardwareSerial: () => serial,
    RTC_DS3231: () => clock('ds3231'), RTC_PCF8523: () => ({ ...clock('rtc_pcf8523'), initialized: () => 1, start() { } }),
    DateTime: () => ({}),
    Adafruit_BMP280() { const p = () => near(18, ['bmp280']), pa = () => num(p()?.props.pressure, 1013) * 100; return { begin: () => (p() ? 1 : 0), setSampling() { }, readTemperature: () => (p() ? 22 : NaN), readPressure: () => (p() ? pa() : NaN), readAltitude: (sea = 1013.25) => 44330 * (1 - (pa() / 100 / sea) ** 0.1903) }; },
    // (rs, e, d4…d7), or with rw after rs, or with all eight data pins
    LiquidCrystal(...p) {
      const n = p.length, [rs, e] = n === 7 || n === 11 ? [p[0], p[2]] : p, data = p.slice(n > 7 ? -8 : -4), wired = { rs, e };
      data.forEach((pin, i) => { wired['d' + (i + 8 - data.length)] = pin; });
      for (const k in wired) { rt.drive(wired[k], 'L'); wired[k] = P(wired[k]); }
      return screen(false, 16, 2, wired);
    },
    LiquidCrystal_I2C: (_, cols = 16, rows = 2) => screen(false, cols, rows),
    Adafruit_SSD1306: (w = 128, h = 64) => screen(true, w, h), Adafruit_SH1106: (w = 128, h = 64) => screen(true, w, h),
  };
  H.device = (kind, args) => { const d = devices[kind](...args); d.kind ??= kind; return d; };

  /** a text screen (LCD), or an OLED on which shapes can be drawn too */
  function screen(oled, W, H1, wired = null) {
    let rows = [], x = 0, y = 0, size = 1, due = false, ops = [], drawn = false, fg = 1, back = null, px = 0, py = 0;
    // several prints in a row reach the screen together
    const send = () => { if (due) return; due = true; setTimeout(() => { due = false; if (rt.running) rt.onScreen?.(rt.boardId, Array.from(rows, r => (r ?? '').trimEnd()), drawn ? ops.slice() : null, wired); }, 15); };
    const put = text => {
      for (const ch of text) {
        if (ch === '\r') continue;
        if (ch === '\n') { y++; x = 0; px = 0; py += 8 * size; continue; }
        if (oled || x < 40) rows[y] = (rows[y] ?? '').padEnd(x).slice(0, x) + (ch < ' ' ? '▪' : ch) + (rows[y] ?? '').slice(x + 1);
        if (oled) ops.push(['text', px, py, ch, size, fg, back]);
        x++; px += 6 * size;
      }
      if (!oled) send();                                                            // an OLED shows its picture only at display()
    };
    const wipe = () => { rows = []; ops = []; drawn = false; x = y = px = py = 0; };
    const shape = kind => (...a) => { drawn = true; ops.push([kind, ...a]); };
    const s = {
      begin: () => 1, init() { }, backlight() { }, noBacklight() { }, setBacklight() { }, cursor() { }, noCursor() { }, blink() { }, noBlink() { }, noDisplay() { rt.onScreen?.(rt.boardId, [''], null, wired); }, createChar() { }, setContrast() { }, dim() { }, invertDisplay() { }, setTextWrap() { }, cp437() { }, setRotation() { }, setFont() { }, startscrollright() { }, startscrollleft() { }, stopscroll() { }, autoscroll() { }, noAutoscroll() { }, leftToRight() { },
      scrollDisplayLeft() { rows = Array.from(rows, r => (r ?? '').slice(1)); send(); }, scrollDisplayRight() { rows = Array.from(rows, r => ' ' + (r ?? '')); send(); },
      setTextColor(c, b) { fg = c; back = b ?? null; }, clear() { wipe(); send(); }, clearDisplay() { wipe(); }, display() { send(); }, width: () => W, height: () => H1,
      setTextSize(n) { size = Math.max(1, num(n, 1)); }, home() { x = y = px = py = 0; },
      setCursor(cx, cy) { px = num(cx); py = num(cy); x = Math.max(0, Math.floor(px / (oled ? 6 * size : 1))); y = clamp(Math.floor(py / (oled ? 8 * size : 1)), 0, 7); }, getCursorX: () => px, getCursorY: () => py,
      print: t => { put(t); return t.length; }, println: t => { put(t + '\n'); return t.length; }, write: v => { put(typeof v === 'number' ? String.fromCharCode(v) : cs(v)); return 1; },
      drawFastHLine: (a, b, w, c) => s.drawLine(a, b, a + w - 1, b, c), drawFastVLine: (a, b, h, c) => s.drawLine(a, b, a, b + h - 1, c), fillScreen: c => s.fillRect(0, 0, W, H1, c),
      drawBitmap(a, b, map, w, h, c) { drawn = true; const line = Math.ceil(w / 8); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if ((H.chr(map, j * line + (i >> 3)) >> (7 - (i & 7))) & 1) ops.push(['drawPixel', a + i, b + j, c]); },
    };
    for (const k of ['drawPixel', 'drawLine', 'drawRect', 'fillRect', 'drawRoundRect', 'fillRoundRect', 'drawCircle', 'fillCircle', 'drawTriangle', 'fillTriangle']) s[k] = shape(k);
    return s;
  }
  return H;
}

/** Serial output as plain text lines (the pending line included). */
export function serialLines(items) { return (items ?? []).map(i => i.text).join('\n'); }
