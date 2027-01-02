// Turns an Arduino sketch (the part of C++ that sketches use) into JavaScript that behaves the same: whole numbers have the
// size they have on the board and wrap around, 7 / 2 is 3, a char is a character and a static variable keeps its value.
// arduino.js runs the result; H in the generated code is what it offers (pins, time, Serial, libraries).

export class SketchError extends Error {
  constructor(message, line) { super(line ? `Line ${line}: ${message}` : message); this.name = 'SketchError'; this.line = line; }
}

// ================================================================ types
const int = (b, u = false, more = {}) => ({ k: 'i', b, u, ...more });
const F = { k: 'f' }, S = { k: 's' }, C = { k: 'c' }, X = { k: 'x' }, VOID = { k: 'v' }, BOOL = int(8, true, { bool: true }), CHAR = int(8, false, { ch: true });
const I16 = int(16), I32 = int(32), U32 = int(32, true), U8 = int(8, true);
const NAMED = {
  void: VOID, float: F, double: F, bool: BOOL, boolean: BOOL, byte: U8, char: CHAR, String: S, uint8_t: U8, int8_t: int(8), uint16_t: int(16, true), int16_t: I16,
  uint32_t: U32, int32_t: I32, uint64_t: int(64, true), int64_t: int(64), size_t: int(16, true), word: int(16, true), time_t: U32,
};
const MODS = new Set(['const', 'static', 'volatile', 'register', 'constexpr', 'inline', 'extern', 'PROGMEM', 'IRAM_ATTR', 'ICACHE_RAM_ATTR', 'mutable', 'virtual']);
export const LIBRARIES = new Set(['Servo', 'LiquidCrystal', 'LiquidCrystal_I2C', 'Adafruit_SSD1306', 'Adafruit_SH1106', 'DHT', 'Stepper', 'Adafruit_NeoPixel', 'Keypad', 'NewPing', 'OneWire', 'DallasTemperature', 'SoftwareSerial', 'TwoWire', 'HardwareSerial', 'RTC_DS3231', 'RTC_PCF8523', 'DateTime', 'Adafruit_BMP280']);
const LIB_VALUE = { getTempC: F, getTempF: F, readPressure: F, readAltitude: F, getTemperature: F, unixtime: U32, getKey: CHAR, waitForKey: CHAR, readTemperature: F, readHumidity: F, computeHeatIndex: F, convertCtoF: F, convertFtoC: F, getTempCByIndex: F, getTempFByIndex: F, parseFloat: F, readString: S, readStringUntil: S, isnan: BOOL, attached: BOOL, begin: BOOL, Color: U32, ColorHSV: U32, gamma32: U32, getPixelColor: U32, ping: U32, ping_cm: U32, ping_median: U32 };

const K = (js, t = I16) => ({ js: String(js), t });
const CONSTS = {
  HIGH: K(1), LOW: K(0), INPUT: K(0), OUTPUT: K(1), INPUT_PULLUP: K(2), INPUT_PULLDOWN: K(3), LED_BUILTIN: K(13), CHANGE: K(1), FALLING: K(2), RISING: K(3), LSBFIRST: K(0), MSBFIRST: K(1),
  DEC: K(10), HEX: K(16), OCT: K(8), BIN: K(2), PI: K(Math.PI, F), TWO_PI: K(Math.PI * 2, F), HALF_PI: K(Math.PI / 2, F), M_PI: K(Math.PI, F), DEG_TO_RAD: K(Math.PI / 180, F), RAD_TO_DEG: K(180 / Math.PI, F), EULER: K(Math.E, F), NAN: K('NaN', F), INFINITY: K('Infinity', F),
  NULL: K('null', X), nullptr: K('null', X), INT16_MAX: K(32767), INT32_MAX: K(2147483647, I32), UINT32_MAX: K(4294967295, U32), LONG_MAX: K(2147483647, I32), ULONG_MAX: K(4294967295, U32),
  SSD1306_SWITCHCAPVCC: K(2), SSD1306_WHITE: K(1), SSD1306_BLACK: K(0), SSD1306_INVERSE: K(2), WHITE: K(1), BLACK: K(0), SERIAL_8N1: K(6), DHT11: K(11), DHT12: K(12), DHT22: K(22), DHT21: K(21), AM2302: K(22),
  NEO_GRB: K(82), NEO_RGB: K(6), NEO_RGBW: K(24), NEO_GRBW: K(210), NEO_KHZ800: K(0), NEO_KHZ400: K(256), NO_KEY: K(0, CHAR), DEVICE_DISCONNECTED_C: K(-127), Serial: K('H.Serial', X), Serial1: K('H.Serial1', X), Wire: K('H.Wire', X), SPI: K('H.Wire', X),
};
for (let i = 0; i < 6; i++) CONSTS['A' + i] = K(14 + i);
for (let i = 0; i < 14; i++) CONSTS['D' + i] = K(i);

// built-in functions: what they give back, and whether they take time
const FN = {
  pinMode: [VOID], digitalWrite: [VOID], digitalRead: [I16], analogRead: [I16], analogWrite: [VOID], analogReference: [VOID], analogReadResolution: [VOID], tone: [VOID], noTone: [VOID], millis: [U32], micros: [U32],
  delay: [VOID, 1], delayMicroseconds: [VOID, 1], pulseIn: [U32, 1], pulseInLong: [U32, 1], shiftOut: [VOID], shiftIn: [U8], yield: [VOID, 1], attachInterrupt: [VOID], detachInterrupt: [VOID], digitalPinToInterrupt: [I16], interrupts: [VOID], noInterrupts: [VOID], sei: [VOID], cli: [VOID],
  map: [I32], random: [I32], randomSeed: [VOID], srand: [VOID], rand: [I16], sin: [F], cos: [F], tan: [F], asin: [F], acos: [F], atan: [F], atan2: [F], sqrt: [F], cbrt: [F], pow: [F], exp: [F], log: [F], log10: [F], log2: [F], fabs: [F], fmod: [F], floor: [F], ceil: [F], trunc: [F], hypot: [F], radians: [F], degrees: [F], round: [I32], lround: [I32],
  isnan: [BOOL], isinf: [BOOL], isDigit: [BOOL], isdigit: [BOOL], isAlpha: [BOOL], isalpha: [BOOL], isAlphaNumeric: [BOOL], isalnum: [BOOL], isSpace: [BOOL], isspace: [BOOL], isWhitespace: [BOOL], isUpperCase: [BOOL], isupper: [BOOL], isLowerCase: [BOOL], islower: [BOOL], isPunct: [BOOL], toupper: [CHAR], tolower: [CHAR], toUpperCase: [CHAR], toLowerCase: [CHAR],
  bit: [I32], bitRead: [I16], lowByte: [U8], highByte: [U8], makeWord: [int(16, true)], strlen: [int(16, true)], strcmp: [I16], strncmp: [I16], strcasecmp: [I16], strcpy: [C], strncpy: [C], strcat: [C], strncat: [C], strstr: [C], strchr: [C], atoi: [I16], atol: [I32], atof: [F], itoa: [C], ltoa: [C], utoa: [C], dtostrf: [C], sprintf: [I16], snprintf: [I16], sprintf_P: [I16], snprintf_P: [I16], memset: [VOID], makeKeymap: [X],
  pgm_read_byte: [U8], pgm_read_word: [I16], ledcSetup: [VOID], ledcAttachPin: [VOID], ledcAttach: [VOID], ledcWrite: [VOID],
};

// ================================================================ reading the text
const OPS = ['<<=', '>>=', '...', '==', '!=', '<=', '>=', '&&', '||', '++', '--', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<', '>>', '->', '::', ...'+-*/%<>!~&|^?:=;,.(){}[]'];
const ESC = { n: '\n', t: '\t', r: '\r', 0: '\0', a: '\x07', b: '\b', f: '\f', v: '\v' };

function lex(src) {
  const s = src.replace(/\r\n?/g, '\n').replace(/\\\n/g, ' '), out = []; let i = 0, line = 1, fresh = true;
  const push = (type, val, more) => { out.push({ type, val, line, fresh, ...more }); fresh = false; };
  while (i < s.length) {
    const c = s[i];
    if (c === '\n') { line++; i++; fresh = true; continue; }
    if (/\s|\uFEFF/.test(c)) { i++; continue; }
    if (c === '/' && s[i + 1] === '/') { while (i < s.length && s[i] !== '\n') i++; continue; }
    if (c === '/' && s[i + 1] === '*') {
      const from = line, end = s.indexOf('*/', i + 2); if (end < 0) throw new SketchError('this /* comment is never closed with */', from);
      for (; i < end + 2; i++) if (s[i] === '\n') line++;
      continue;
    }
    if (c === '#' && fresh) {                                                        // a # line, up to its end or a comment
      let e = s.indexOf('\n', i); if (e < 0) e = s.length;
      push('hash', s.slice(i + 1, e).replace(/\/\*.*?\*\//g, ' ').replace(/^((?:[^"/]|"(?:[^"\\]|\\.)*"|\/(?!\/))*)\/\/.*$/, '$1').trim()); i = e; continue;
    }
    if (c === '"' || c === "'") {
      let raw = ''; i++;
      while (s[i] !== c) {
        if (i >= s.length || s[i] === '\n') throw new SketchError(c === '"' ? 'this text is missing its closing "' : "this character is missing its closing '", line);
        if (s[i] === '\\') {
          i++; const h = /^x([0-9a-fA-F]{1,2})/.exec(s.slice(i, i + 3)), o = /^[0-7]{1,3}/.exec(s.slice(i, i + 3));
          if (h) { raw += String.fromCharCode(parseInt(h[1], 16)); i += h[0].length; } else if (o) { raw += String.fromCharCode(parseInt(o[0], 8)); i += o[0].length; } else { raw += ESC[s[i]] ?? s[i]; i++; }
        } else raw += s[i++];
      }
      i++; push(c === '"' ? 'str' : 'chr', raw); continue;
    }
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(s[i + 1] ?? ''))) {
      const m = /^(0[xX][0-9a-fA-F']+|0[bB][01']+|(?:\d[\d']*\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)([uUlLfF]*)/.exec(s.slice(i, i + 80));
      push('num', m[1].replace(/'/g, ''), { suffix: m[2].toLowerCase() }); i += m[0].length; continue;
    }
    if (/[A-Za-z_$]/.test(c)) { const m = /^[\w$]+/.exec(s.slice(i, i + 200)); push('id', m[0]); i += m[0].length; continue; }
    const op = OPS.find(o => s.startsWith(o, i));
    if (!op) throw new SketchError(`unexpected character '${c}'`, line);
    push('op', op); i += op.length;
  }
  return out;
}

/** #define, #if and #include */
function preprocess(toks, boardType) {
  const macros = new Map(), out = [], skip = [];
  const small = ['arduino', 'm2560', 'nano', 'leonardo'].includes(boardType);
  const flag = n => macros.set(n, { body: lex('1') });
  ['ARDUINO', small ? '__AVR__' : null, boardType === 'esp32' ? 'ESP32' : null, boardType === 'esp8266' ? 'ESP8266' : null, boardType === 'pico' ? 'ARDUINO_ARCH_RP2040' : null].filter(Boolean).forEach(flag);
  function expand(list, busy = new Set()) {
    const res = [];
    for (let i = 0; i < list.length; i++) {
      const t = list[i], m = t.type === 'id' && !busy.has(t.val) ? macros.get(t.val) : null;
      if (!m) { res.push(t); continue; }
      let body = m.body;
      if (m.params) {
        if (list[i + 1]?.val !== '(' || list[i + 1].type !== 'op') { res.push(t); continue; }
        const args = [[]]; let depth = 0, j = i + 1;
        for (; j < list.length; j++) {
          const a = list[j], op = a.type === 'op' ? a.val : '';
          if ('([{'.includes(op) && op) { if (depth++) args.at(-1).push(a); continue; }
          if (')]}'.includes(op) && op) { if (--depth === 0) break; args.at(-1).push(a); continue; }
          if (op === ',' && depth === 1) { args.push([]); continue; }
          args.at(-1).push(a);
        }
        i = j;
        body = body.flatMap(b => { const k = b.type === 'id' ? m.params.indexOf(b.val) : -1; return k < 0 ? [b] : (args[k] ?? []); });
      }
      res.push(...expand(body.map(b => ({ ...b, line: t.line })), new Set([...busy, t.val])));
    }
    return res;
  }
  const test = (text, line) => {
    const l = lex(text.replace(/defined\s*\(?\s*(\w+)\s*\)?/g, (_, n) => (macros.has(n) ? '1' : '0'))), js = expand(l).map(t => (t.type === 'num' ? t.val : t.type === 'op' ? t.val : '0')).join(' ');
    if (!/^[\d\sxa-fA-F.()!&|<>=+\-*/%?:~^]*$/.test(js)) return false;
    try { return !!Function(`return (${js || 0})`)(); } catch { throw new SketchError('this #if cannot be worked out', line); }
  };
  let run = [];
  const flush = () => { if (run.length) out.push(...expand(run)); run = []; };
  for (const t of toks) {
    if (t.type !== 'hash') { if (skip.every(s => s.on)) run.push(t); continue; }
    flush();
    const [, word, rest] = /^\s*(\w*)\s*([\s\S]*)$/.exec(t.val), live = skip.every(s => s.on);
    if (word === 'ifdef' || word === 'ifndef') { const on = macros.has(rest.trim()) === (word === 'ifdef'); skip.push({ on, was: on }); }
    else if (word === 'if') { const on = live && test(rest, t.line); skip.push({ on, was: on }); }
    else if (word === 'elif' || word === 'else') { const s = skip.at(-1); if (!s) throw new SketchError(`#${word} without an #if`, t.line); s.on = !s.was && (word === 'else' || test(rest, t.line)); s.was ||= s.on; }
    else if (word === 'endif') { if (!skip.pop()) throw new SketchError('#endif without an #if', t.line); }
    else if (live && word === 'define') {
      const m = /^(\w+)(\(([^)]*)\))?\s*([\s\S]*)$/.exec(rest); if (!m) throw new SketchError('this #define has no name', t.line);
      if (/;\s*$/.test(m[4]) && !m[2]) m[4] = m[4].replace(/;\s*$/, '');             // a common slip that would otherwise be reported somewhere else
      macros.set(m[1], { params: m[2] ? m[3].split(',').map(p => p.trim()).filter(Boolean) : null, body: lex(m[4]) });
    } else if (live && word === 'undef') macros.delete(rest.trim());
    else if (live && word === 'error') throw new SketchError(rest || '#error', t.line);
  }
  flush();
  if (skip.length) throw new SketchError('an #if is never closed with #endif', toks.at(-1)?.line);
  out.push({ type: 'eof', val: '', line: toks.at(-1)?.line ?? 1 });
  return out;
}

// ================================================================ parser
class Parser {
  constructor(toks, wide) { this.t = toks; this.i = 0; this.types = new Map(Object.entries(NAMED)); this.INT = wide ? I32 : I16; if (wide) this.types.set('size_t', U32); for (const l of LIBRARIES) this.types.set(l, { k: 'x', lib: l }); this.types.set('DeviceAddress', X); }
  get tok() { return this.t[this.i]; }
  look(k) { return this.t[Math.min(this.i + k, this.t.length - 1)]; }
  at(v, k = 0) { const t = this.look(k); return (t.type === 'op' || t.type === 'id') && t.val === v; }
  eat(v) { if (this.at(v)) { this.i++; return true; } return false; }
  err(msg, t = this.tok) { throw new SketchError(msg, t.line); }
  said(t = this.tok) { return t.type === 'eof' ? 'the end of the sketch' : t.type === 'str' ? `"${t.val}"` : `'${t.val}'`; }
  need(v) {
    if (this.eat(v)) return;
    if (v === ';') { const before = this.t[this.i - 1]; throw new SketchError(`a ; is missing after '${before.val}'`, before.line); }
    this.err(`expected '${v}' but found ${this.said()}`);
  }
  name() { const t = this.tok; if (t.type !== 'id') this.err(`expected a name but found ${this.said()}`); this.i++; return t.val; }

  isType(k = 0) {
    const t = this.look(k); if (t.type !== 'id') return false;
    return MODS.has(t.val) || this.types.has(t.val) || ['unsigned', 'signed', 'int', 'long', 'short', 'auto', 'struct', 'enum', 'class'].includes(t.val);
  }
  /** the type before a name, without its stars: { t, isStatic, isConst } or null */
  spec() {
    let u = null, long = 0, short = false, base = null, isStatic = false, isConst = false, auto = false; const from = this.i;
    for (;;) {
      const t = this.tok; if (t.type !== 'id') break;
      if (MODS.has(t.val)) { isStatic ||= t.val === 'static'; isConst ||= t.val === 'const' || t.val === 'constexpr'; this.i++; continue; }
      if (t.val === 'unsigned' || t.val === 'signed') { u = t.val === 'unsigned'; this.i++; continue; }
      if (t.val === 'long') { long++; this.i++; continue; }
      if (t.val === 'short') { short = true; this.i++; continue; }
      if (t.val === 'int') { base = this.INT; this.i++; continue; }
      if (t.val === 'auto' && !base) { auto = true; this.i++; continue; }
      if ((t.val === 'struct' || t.val === 'class' || t.val === 'enum') && !base) { this.i++; continue; }
      if (!base && !long && !short && !auto && this.types.has(t.val)) { if (u != null && t.val !== 'char') break; base = this.types.get(t.val); this.i++; while (this.at('::') && this.look(1).type === 'id') this.i += 2; continue; }
      if (base === null && long && t.val === 'double') { base = F; this.i++; continue; }
      break;
    }
    if (!base && u == null && !long && !short && !auto) { this.i = from; return null; }
    let t = base;
    if (t === F) t = F; else if (long > 1) t = int(64, !!u); else if (long) t = int(32, !!u); else if (short) t = int(16, !!u); else if (base === CHAR && u != null) t = int(8, u); else if (!base && u != null) t = int(this.INT.b, u); else if (base === this.INT && u) t = int(this.INT.b, true);
    return { t: auto && !base ? null : t, isStatic, isConst };
  }
  stars(t) { while (this.at('*') || this.at('const')) { if (this.tok.val === '*') t = t === CHAR || t === VOID ? C : { k: 'p', to: t }; this.i++; } return t; }

  program() {
    const items = [];
    while (this.tok.type !== 'eof') items.push(...this.top());
    return items;
  }
  top() {
    if (this.eat(';')) return [];
    if (this.at('typedef')) { this.i++; const made = this.def(); const s = made.length && this.tok.type !== 'op' ? { t: this.types.get(made[0].name) } : made.length ? { t: this.types.get(made[0].name) } : this.spec(); if (!s) this.err('expected a type'); const t = this.stars(s.t); this.types.set(this.name(), t); this.need(';'); return made; }
    if (this.at('using')) { while (!this.eat(';')) this.i++; return []; }
    if (this.at('template')) this.err('templates are not available in this simulator');
    const made = this.def();
    if (made.length) { if (this.eat(';')) return made; const s = { t: this.types.get(made[0].name) }; made.push(this.vars(s, true)); return made; }
    return [this.declaration(true)];
  }
  /** struct, class and enum with a body */
  def() {
    let k = 0; while (MODS.has(this.look(k).val)) k++;
    const word = this.look(k).val; if (!['struct', 'class', 'enum'].includes(word) || this.look(k).type !== 'id') return [];
    let j = k + 1; if (word === 'enum' && (this.at('class', j) || this.at('struct', j))) j++;
    if (this.look(j).type === 'id') j++;
    if (this.at(':', j)) { if (word !== 'enum') this.err('a class that builds on another class is not available in this simulator', this.look(j)); while (!this.at('{', j)) j++; }
    if (!this.at('{', j)) { if (this.at(';', j) && word !== 'enum') { this.types.set(this.look(k + 1).val, this.types.get(this.look(k + 1).val) ?? { k: 'o', name: this.look(k + 1).val }); this.i += j; } return []; }
    const named = this.look(k + 1).type === 'id' && !this.at('class', k + 1) ? this.look(k + 1).val : this.look(k + 2).type === 'id' ? this.look(k + 2).val : `Unnamed${this.i}`, line = this.tok.line;
    this.i += j; this.need('{');
    if (word === 'enum') {
      const list = []; this.types.set(named, this.INT);
      while (!this.eat('}')) { const n = this.name(); list.push({ name: n, value: this.eat('=') ? this.ternary() : null }); if (!this.eat(',') && !this.at('}')) this.need('}'); }
      return [{ kind: 'enum', name: named, list, line }];
    }
    const t = this.types.get(named)?.k === 'o' ? this.types.get(named) : { k: 'o', name: named }, out = { kind: 'class', name: named, fields: [], methods: [], line };
    this.types.set(named, t);
    while (!this.eat('}')) {
      if (this.eat(';')) continue;
      if ((this.at('public') || this.at('private') || this.at('protected')) && this.at(':', 1)) { this.i += 2; continue; }
      if (this.eat('~')) this.err('destructors are not available in this simulator');
      if (this.at('explicit')) this.i++;
      if (this.at(named) && this.at('(', 1)) { const at = this.tok.line; this.i++; out.methods.push(this.func({ t: VOID }, named, at, true)); continue; }
      const inner = this.def(); if (inner.length) { (out.inner ??= []).push(...inner); if (this.eat(';')) continue; out.fields.push(this.vars({ t: this.types.get(inner[0].name) }, true)); continue; }
      const d = this.declaration(true); if (d.kind === 'func') out.methods.push(d); else out.fields.push(d);
    }
    return [out];
  }
  declaration(top) {
    const line = this.tok.line, s = this.spec();
    if (!s) {
      const t = this.tok, next = this.look(1);
      if (t.type === 'id' && next.type === 'id') this.err(`'${t.val}' is not a type or library this simulator knows`);
      if (t.type === 'id' && ['if', 'for', 'while', 'switch', 'return'].includes(t.val) || (t.type === 'id' && (this.at('(', 1) || this.at('=', 1) || this.at('.', 1)))) this.err(`'${t.val}' has to be inside a function such as setup() or loop()`);
      if (this.at('}')) this.err('there is one } too many');
      this.err(`unexpected ${this.said()}`);
    }
    if (top && s.t !== null) {                                                        // a function, a method written outside its class, or variables
      const save = this.i, t = this.stars(s.t); this.eat('&');
      if (this.tok.type === 'id' && this.at('::', 1)) { const cls = this.name(); this.i++; const f = this.func({ ...s, t }, this.name(), line); return { ...f, cls }; }
      if (this.tok.type === 'id' && this.at('(', 1) && (this.at(')', 2) || this.isType(2)) && !(this.types.has(this.look(2).val) && this.at('(', 3))) return this.func({ ...s, t }, this.name(), line);
      if (s.t?.k === 'o' && this.at('::')) { this.i++; const n = this.name(); return { ...this.func({ t: VOID }, n, line, true), cls: s.t.name }; }
      this.i = save;
    }
    return this.vars(s, top);
  }
  func(s, name, line, ctor = false) {
    this.need('('); const params = [];
    while (!this.eat(')')) {
      if (this.at('void') && this.at(')', 1)) { this.i++; continue; }
      const ps = this.spec(); if (!ps) this.err(`expected a type but found ${this.said()}`);
      let t = this.stars(ps.t ?? X), ref = this.eat('&'), pn = '';
      if (this.eat('(')) { this.need('*'); pn = this.name(); this.need(')'); this.need('('); while (!this.eat(')')) this.i++; t = X; }      // a pointer to a function
      else if (this.tok.type === 'id') pn = this.name();
      if (this.at('[')) { const dims = this.dims(); for (const n of dims.reverse()) t = { k: 'a', of: t, n }; }
      params.push({ t, ref, name: pn, def: this.eat('=') ? this.assign() : null });
      if (!this.eat(',') && !this.at(')')) this.need(')');
    }
    while (this.at('const') || this.at('override')) this.i++;
    const inits = [];
    if (this.eat(':')) do { const f = this.name(), brace = this.eat('{'); if (!brace) this.need('('); const e = this.at(')') || this.at('}') ? null : this.assign(); this.need(brace ? '}' : ')'); inits.push({ f, e }); } while (this.eat(','));
    if (this.eat(';')) return { kind: 'func', proto: true, name, ret: s.t, params, line, ctor };
    return { kind: 'func', name, ret: s.t, params, inits, body: this.block(), line, ctor };
  }
  dims() { const d = []; while (this.eat('[')) { d.push(this.at(']') ? null : this.expr()); this.need(']'); } return d; }
  vars(s, top) {
    const line = this.tok.line, list = [];
    do {
      let t = s.t && this.stars(s.t); const ref = this.eat('&'), at = this.tok, name = this.name(), d = { name, ref, line: at.line };
      for (const n of this.dims().reverse()) t = { k: 'a', of: t, n };
      if (this.eat(':')) this.ternary();                                             // the width of a bit field
      if (this.eat('=')) d.init = this.at('{') ? this.braces() : this.assign();
      else if (this.at('{')) d.init = this.braces();
      else if (this.eat('(')) { d.args = []; while (!this.eat(')')) { d.args.push(this.assign()); if (!this.eat(',') && !this.at(')')) this.need(')'); } }
      d.t = t; list.push(d);
    } while (this.eat(','));
    this.need(';');
    return { kind: 'vars', list, isStatic: s.isStatic, isConst: s.isConst, line, top };
  }
  braces() { const line = this.tok.line, items = []; this.need('{'); while (!this.eat('}')) { items.push(this.at('{') ? this.braces() : this.assign()); if (!this.eat(',') && !this.at('}')) this.need('}'); } return { kind: 'list', items, line }; }

  block() {
    const open = this.tok; this.need('{'); const body = [];
    while (!this.eat('}')) { if (this.tok.type === 'eof') this.err("this { is never closed with }", open); body.push(this.statement()); }
    return { kind: 'block', body, line: open.line };
  }
  statement() { const line = this.tok.line, s = this.statement1(); s.line ??= line; return s; }
  statement1() {
    if (this.at('{')) return this.block();
    if (this.eat(';')) return { kind: 'empty' };
    const t = this.tok, w = t.type === 'id' ? t.val : '';
    const cond = () => { this.need('('); const e = this.expr(); this.need(')'); return e; };
    if (w === 'if') { this.i++; const c = cond(), a = this.statement(); return { kind: 'if', c, a, b: this.eat('else') ? this.statement() : null }; }
    if (w === 'else') this.err("this else has no if (is there a ; after the if?)");
    if (w === 'while') { this.i++; return { kind: 'while', c: cond(), body: this.statement() }; }
    if (w === 'do') { this.i++; const body = this.statement(); this.need('while'); const c = cond(); this.need(';'); return { kind: 'do', body, c }; }
    if (w === 'for') {
      this.i++; this.need('('); let init = null;
      if (this.isType()) {
        const save = this.i, s = this.spec(), ref = this.eat('&');
        if (this.tok.type === 'id' && this.at(':', 1)) { const name = this.name(); this.i++; const over = this.expr(); this.need(')'); return { kind: 'each', t: s.t, ref, name, over, body: this.statement() }; }
        this.i = save; init = this.vars(this.spec());
      } else if (!this.eat(';')) { init = { kind: 'expr', e: this.expr() }; this.need(';'); }
      const c = this.at(';') ? null : this.expr(); this.need(';');
      const post = this.at(')') ? null : this.expr(); this.need(')');
      return { kind: 'for', init, c, post, body: this.statement() };
    }
    if (w === 'switch') {
      this.i++; const on = cond(), items = []; this.need('{');
      while (!this.eat('}')) {
        if (this.tok.type === 'eof') this.err('this switch is never closed with }', t);
        if (this.eat('case')) { items.push({ kind: 'case', e: this.ternary() }); this.need(':'); } else if (this.at('default') && this.at(':', 1)) { this.i += 2; items.push({ kind: 'case', e: null }); } else items.push(this.statement());
      }
      return { kind: 'switch', on, items };
    }
    if (w === 'return') { this.i++; const e = this.at(';') ? null : this.expr(); this.need(';'); return { kind: 'return', e }; }
    if (w === 'break' || w === 'continue') { this.i++; this.need(';'); return { kind: w }; }
    if (w === 'goto') this.err('goto is not available in this simulator');
    if (w === 'delete') { this.i++; if (this.eat('[')) this.need(']'); this.expr(); this.need(';'); return { kind: 'empty' }; }
    const made = this.def(); if (made.length) { if (this.eat(';')) return { kind: 'made', made }; return { kind: 'made', made, vars: this.vars({ t: this.types.get(made[0].name) }) }; }
    // a declaration unless it is a cast such as int(x), or a call such as String(5).length()
    if (this.isType() && !(this.at('(', 1) && !MODS.has(w)) && !this.at('.', 1)) return this.vars(this.spec());
    if (t.type === 'id' && this.look(1).type === 'id' && !['new', 'sizeof'].includes(w)) this.err(`'${w}' is not a type or library this simulator knows`);
    const e = this.expr(); this.need(';');
    return { kind: 'expr', e };
  }

  expr() { let e = this.assign(); while (this.at(',')) { const line = this.tok.line; this.i++; e = { kind: 'comma', a: e, b: this.assign(), line }; } return e; }
  assign() {
    const a = this.ternary(), t = this.tok;
    if (t.type === 'op' && ['=', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<=', '>>='].includes(t.val)) { this.i++; return { kind: 'assign', op: t.val.slice(0, -1), a, b: this.at('{') ? this.braces() : this.assign(), line: t.line }; }
    return a;
  }
  ternary() { const c = this.binary(0); if (!this.at('?')) return c; const line = this.tok.line; this.i++; const a = this.assign(); this.need(':'); return { kind: 'cond', c, a, b: this.assign(), line }; }
  binary(level) {
    const L = [['||'], ['&&'], ['|'], ['^'], ['&'], ['==', '!='], ['<', '<=', '>', '>='], ['<<', '>>'], ['+', '-'], ['*', '/', '%']];
    if (level === L.length) return this.unary();
    let a = this.binary(level + 1);
    while (this.tok.type === 'op' && L[level].includes(this.tok.val)) { const t = this.tok; this.i++; a = { kind: 'bin', op: t.val, a, b: this.binary(level + 1), line: t.line }; }
    return a;
  }
  unary() {
    const t = this.tok, line = t.line;
    if (t.type === 'op' && ['!', '~', '-', '+', '++', '--', '&', '*'].includes(t.val)) { this.i++; return { kind: 'un', op: t.val, a: this.unary(), line }; }
    if (this.at('(') && this.isType(1)) {
      const save = this.i; this.i++; const s = this.spec(), ty = s && this.stars(s.t ?? X);
      if (s && this.eat(')')) return { kind: 'cast', t: ty, a: this.unary(), line };
      this.i = save;
    }
    if (this.eat('sizeof')) { if (this.at('(') && this.isType(1)) { this.i++; const s = this.spec(), ty = this.stars(s.t); this.need(')'); return { kind: 'size', t: ty, line }; } return { kind: 'size', a: this.unary(), line }; }
    if (this.eat('new')) { const s = this.spec(); if (!s) this.err('expected a type after new'); if (this.eat('[')) { const n = this.expr(); this.need(']'); return { kind: 'make', t: { k: 'a', of: s.t, n }, args: [], line }; } return { kind: 'make', t: s.t, args: this.eat('(') ? this.args() : [], ptr: true, line }; }
    return this.postfix(this.primary());
  }
  args() { const l = []; while (!this.eat(')')) { l.push(this.at('{') ? this.braces() : this.assign()); if (!this.eat(',') && !this.at(')')) this.need(')'); } return l; }
  postfix(e) {
    for (;;) {
      const line = this.tok.line;
      if (this.eat('(')) e = { kind: 'call', f: e, args: this.args(), line };
      else if (this.eat('[')) { const i = this.expr(); this.need(']'); e = { kind: 'at', a: e, i, line }; }
      else if (this.at('.') || this.at('->')) { this.i++; e = { kind: 'dot', a: e, name: this.name(), line }; }
      else if (this.at('++') || this.at('--')) { e = { kind: 'post', op: this.tok.val, a: e, line }; this.i++; }
      else return e;
    }
  }
  primary() {
    const t = this.tok, line = t.line;
    if (t.type === 'num') {
      this.i++; const hex = /^0[xXbB]/.test(t.val), real = !hex && (/[.eE]/.test(t.val) || t.suffix.includes('f'));
      return { kind: 'num', v: !hex && !real && /^0\d+$/.test(t.val) ? parseInt(t.val, 8) : Number(t.val), real, hex, suffix: t.suffix, line };
    }
    if (t.type === 'str') { let v = ''; while (this.tok.type === 'str') { v += this.tok.val; this.i++; } return { kind: 'str', v, line }; }
    if (t.type === 'chr') { this.i++; return { kind: 'chr', v: t.val.charCodeAt(0) || 0, line }; }
    if (this.eat('(')) { const e = this.expr(); this.need(')'); return { kind: 'paren', a: e, line }; }
    if (t.type === 'id') {
      if (['static_cast', 'reinterpret_cast', 'const_cast'].includes(t.val)) { this.i++; this.need('<'); const s = this.spec(), ty = this.stars(s.t); this.need('>'); this.need('('); const a = this.expr(); this.need(')'); return { kind: 'cast', t: ty, a, line }; }
      if (this.isType() && !MODS.has(t.val)) {
        const s = this.spec();
        if (this.eat('::')) return { kind: 'id', name: this.name(), line };
        if (this.eat('(')) return { kind: 'make', t: s.t, args: this.args(), line };
        if (this.at('{')) return { kind: 'make', t: s.t, list: this.braces(), args: [], line };
        if (this.t[this.i - 2]?.val === '::') return { kind: 'id', name: this.t[this.i - 1].val, line };     // Color::RED
        this.err(`expected ( after ${this.t[this.i - 1].val}`);
      }
      this.i++;
      return { kind: 'id', name: t.val, line };
    }
    this.err(`unexpected ${this.said()}`);
  }
}

// ================================================================ writing the JavaScript
const LIMIT = t => (t.bool ? [0, 1] : t.u ? [0, 2 ** t.b - 1] : [-(2 ** (t.b - 1)), 2 ** (t.b - 1) - 1]);
const wrap = (t, js) => (t.bool ? `(${js}?1:0)` : t.b === 64 ? `Math.trunc(${js})` : t.b === 32 ? (t.u ? `((${js})>>>0)` : `((${js})|0)`) : t.u ? `((${js})&${2 ** t.b - 1})` : `((${js})<<${32 - t.b}>>${32 - t.b})`);
const isText = t => t.k === 's' || t.k === 'c' || (t.k === 'a' && t.of === CHAR);
const scalar = t => t.k === 'i' || t.k === 'f';
const same = (a, b) => a.k === b.k && a.b === b.b && a.u === b.u && !a.bool === !b.bool;
const plain = js => !/\+\+|--|await|[^=!<>]=[^=]|\(/.test(js);

class Writer {
  constructor(items, INT) {
    this.INT = INT; this.items = items; this.scopes = [new Map()]; this.fns = new Map(); this.classes = new Map(); this.temps = 0; this.uses = 0; this.statics = []; this.cls = null; this.ret = null;
  }
  err(m, n) { throw new SketchError(m, n?.line); }
  find(name) { for (let i = this.scopes.length - 1; i >= 0; i--) { const v = this.scopes[i].get(name); if (v) return v; } return null; }
  set(name, v) { this.scopes.at(-1).set(name, v); return v; }
  temp() { return `_t${this.temps++}`; }
  inner(f) { this.scopes.push(new Map()); try { return f(); } finally { this.scopes.pop(); } }
  typeName(t) { return t.k === 'i' ? (t.bool ? 'bool' : t.ch ? 'char' : 'a number') : t.k === 'f' ? 'a number' : t.k === 's' ? 'a String' : t.k === 'c' ? 'text' : t.k === 'a' ? 'an array' : t.k === 'o' ? t.name : t.k === 'v' ? 'nothing' : 'an object'; }

  // ---- values
  zero(t, n) {
    if (!t) this.err('auto needs a value', n);
    if (scalar(t)) return '0';
    if (t.k === 's') return '""';
    if (t.k === 'a') return t.n ? `H.array(${this.num(t.n).js},()=>${this.zero(t.of, n)})` : '[]';
    if (t.k === 'o') return `new ${this.klass(t, n).js}()`;
    if (t.k === 'x' && t.lib) return `H.device(${JSON.stringify(t.lib)},[])`;
    return t.k === 'c' ? '""' : 'null';
  }
  klass(t, n) { return this.classes.get(t.name) ?? this.err(`${t.name} is used before it is described`, n); }
  num(n) { const e = this.ex(n); if (!scalar(e.t) && e.t.k !== 'x') this.err(`expected a number but this is ${this.typeName(e.t)}`, n); return e; }
  str(e) { return e.t.k === 's' ? e.js : isText(e.t) ? `H.cs(${e.js})` : this.text(e); }
  /** what print shows for a value */
  text(e, fmt) {
    const t = e.t;
    if (t.k === 'f') return `H.real(${e.js},${fmt ? fmt.js : 2})`;
    if (t.k === 'i') return t.ch && !fmt ? `String.fromCharCode(${e.js}&255)` : fmt ? `H.base(${e.js},${fmt.js})` : `String(+(${e.js}))`;
    if (isText(t)) return t.k === 's' ? e.js : `H.cs(${e.js})`;
    if (t.k === 'v') return '""';
    return `H.any(${e.js})`;
  }
  /** a value made fit for a variable of type t */
  to(t, e, n) {
    const s = e.t;
    if (s.k === 'v') this.err('this function gives nothing back, so it cannot be used as a value', n);
    if (t.k === 'i') {
      if (s.k === 'i') { const [a, b] = LIMIT(s), [c, d] = LIMIT(t); return s.bool && !t.bool ? `+(${e.js})` : t.bool ? (s.bool ? e.js : wrap(t, e.js)) : a >= c && b <= d ? e.js : wrap(t, e.js); }
      if (s.k === 'f') return wrap(t, e.js);
      if (s.k === 'x') return e.js === 'null' ? '0' : t.bool ? `(${e.js}?1:0)` : wrap(t, `H.num(${e.js})`);
      if (t.bool && (s.k === 'p' || s.k === 'c')) return `(${e.js}!=null?1:0)`;
      this.err(`${this.typeName(s)} cannot be stored in a number`, n);
    }
    if (t.k === 'f') { if (scalar(s)) return e.js; if (s.k === 'x') return `H.num(${e.js})`; this.err(`${this.typeName(s)} cannot be stored in a number`, n); }
    if (t.k === 's') return this.str(e);
    if (t.k === 'c') { if (isText(s) || s.k === 'x' || s.k === 'p' || s.k === 'a') return e.js; this.err(`${this.typeName(s)} is not text`, n); }
    if (t.k === 'p') {
      if (s.k === 'x' || s.k === 'p') return e.js;
      if (s.k === 'a') return t.to.k === 'o' ? `${e.js}[0]` : `H.ptr(${e.js},0)`;
      if (s.k === 'o') return e.js;
      if (s.k === 'i' && e.js === '0') return 'null';
      this.err(`${this.typeName(s)} is not a pointer`, n);
    }
    if (t.k === 'a') { if (s.k === 'p') return `${e.js}.a`; if (t.of === CHAR && isText(s)) return s.k === 'a' ? e.js : `H.chars(${e.js})`; return e.js; }
    if (t.k === 'o') { if (s.k === 'o' && s.name === t.name) return e.own ? e.js : `${e.js}.copy()`; if (s.k === 'x') return e.js; const c = this.klass(t, n); if (c.ctors.length) return `(await new ${c.js}().init(${this.pass(this.pick(c.ctors, [e], t.name, n), [e], n)}))`; this.err(`${this.typeName(s)} is not a ${t.name}`, n); }
    return e.js;
  }
  /** a { list } made into a t */
  list(t, l) {
    if (t.k === 'a') {
      if (t.of === CHAR && l.items.length === 1 && l.items[0].kind === 'str') return this.init(t, l.items[0], l);
      const js = `[${l.items.map(x => this.init(t.of, x, l)).join(',')}]`;
      return t.n ? `H.fill(${js},${this.num(t.n).js},()=>${this.zero(t.of, l)})` : js;
    }
    if (t.k === 'o') {
      const c = this.klass(t, l);
      if (c.ctors.length) { const args = l.items.map(x => (x.kind === 'list' ? this.err('this list is too deep', x) : this.ex(x))); return `(await new ${c.js}().init(${this.pass(this.pick(c.ctors, args, t.name, l), args, l)}))`; }
      if (l.items.length > c.fields.length) this.err(`${t.name} has only ${c.fields.length} fields`, l);
      return `Object.assign(new ${c.js}(),{${l.items.map((x, i) => `${c.fields[i].js}:${this.init(c.fields[i].t, x, l)}`).join(',')}})`;
    }
    if (t.k === 'x' && t.lib) return `H.device(${JSON.stringify(t.lib)},[${l.items.map(x => this.ex(x).js).join(',')}])`;
    if (!l.items.length) return this.zero(t, l);
    return this.init(t, l.items[0], l);
  }
  init(t, n) {
    if (n.kind === 'list') return this.list(t, n);
    const e = this.ex(n);
    if (t.k === 'a' && t.of === CHAR && isText(e.t)) return `H.chars(${e.t.k === 's' ? e.js : `H.cs(${e.js})`}${t.n ? ',' + this.num(t.n).js : ''})`;
    if (t.k === 'a' && e.t.k !== 'a') this.err('an array needs its values in { }', n);
    return this.to(t, e, n);
  }

  // ---- expressions: { js, t, lv (can be assigned to), own (a fresh object) }
  arith(a, b) {
    if (a.k === 'f' || b.k === 'f') return F;
    const up = t => (t.k !== 'i' ? I32 : t.b < this.INT.b || t.bool ? this.INT : t), x = up(a), y = up(b), bits = Math.max(x.b, y.b);
    return int(bits, (x.u && x.b === bits) || (y.u && y.b === bits));
  }
  math(op, a, b, n) {
    const bad = [a, b].find(e => !scalar(e.t) && e.t.k !== 'x');
    if (bad) this.err(`${op} does not work on ${this.typeName(bad.t)}`, n);
    if (op === '<<' || op === '>>') {
      const t = this.arith(a.t, this.INT), x = t.k === 'f' ? this.err(`${op} needs whole numbers`, n) : this.to(t, a, n);
      return { t, js: op === '<<' ? wrap(t, `(${x})<<(${b.js})`) : t.u ? `((${x})>>>(${b.js}))` : `((${x})>>(${b.js}))` };
    }
    const t = this.arith(a.t, b.t), x = this.to(t, a, n), y = this.to(t, b, n);
    if (t.k === 'f') { if ('%&|^'.includes(op)) this.err(`${op} needs whole numbers`, n); return { t, js: `(${x}${op}${y.startsWith('-') || y.startsWith('+') ? ` (${y})` : y})` }; }
    if (op === '/') return { t, js: wrap(t, `H.div(${x},${y})`) };
    if (op === '%') return { t, js: `H.mod(${x},${y})` };
    if (op === '*') return { t, js: t.b === 32 ? wrap(t, `Math.imul(${x},${y})`) : wrap(t, `${x}*${y}`) };
    return { t, js: wrap(t, `(${x})${op}(${y})`) };
  }
  binop(op, a, b, n) {
    if (op === '+' && (a.t.k === 's' || b.t.k === 's')) return { t: S, js: `(${this.str(a)}+${this.str(b)})` };
    if ((op === '+' || op === '-') && a.t.k === 'p' && scalar(b.t)) return { t: a.t, js: `H.ptr(${a.js}.a,${a.js}.i${op}(${b.js}))` };
    if ((op === '+' || op === '-') && a.t.k === 'a' && !isText(a.t) && scalar(b.t)) return { t: { k: 'p', to: a.t.of }, js: `H.ptr(${a.js},${op}(${b.js}))` };
    if (op === '+' && isText(a.t) && scalar(b.t)) return { t: C, js: `H.cs(${a.js}).slice(${b.js})` };
    if (op === '-' && a.t.k === 'p' && b.t.k === 'p') return { t: this.INT, js: `(${a.js}.i-${b.js}.i)` };
    if (['==', '!=', '<', '>', '<=', '>='].includes(op)) {
      if (a.t.k === 's' || b.t.k === 's') return { t: BOOL, js: `(${this.str(a)}${op}${this.str(b)})` };
      if (scalar(a.t) && scalar(b.t)) {
        const t = this.arith(a.t, b.t), mixed = t.k === 'i' && t.u && !(a.t.u && b.t.u);
        return { t: BOOL, js: `((${mixed ? this.to(t, a, n) : a.js})${op}(${mixed ? this.to(t, b, n) : b.js}))` };
      }
      if (isText(a.t) && isText(b.t)) this.err('two texts are compared with strcmp(), or by making one of them a String', n);
      return { t: BOOL, js: `(${a.js}${op}${b.js})` };
    }
    if (op === '&&' || op === '||') return { t: BOOL, js: `(${this.yes(a)}${op}${this.yes(b)}?1:0)` };
    return this.math(op, a, b, n);
  }
  yes(e, n) { if (e.t.k === 'v') this.err('this function gives nothing back, so it cannot be tested', n); return e.t.k === 's' ? `(${e.js}!=="")` : `(${e.js})`; }
  isNull(n) { return n.kind === 'id' && ['NULL', 'nullptr'].includes(n.name); }
  assignTo(n, make) {
    const strip = x => (x.kind === 'paren' ? strip(x.a) : x), node = strip(n);
    if (node.kind === 'at') {
      const o = this.ex(node.a), i = this.num(node.i);
      if (o.t.k === 's') return this.assignTo(node.a, () => ({ js: `H.setAt(${o.js},${i.js},${this.to(CHAR, make({ js: `H.chr(${o.js},${i.js})`, t: CHAR }), n)})`, t: S, raw: true }));
      if (o.t.k === 'c' || o.t.k === 'x') return { js: `H.put(${o.js},${i.js},${make({ js: `H.chr(${o.js},${i.js})`, t: CHAR }).js})`, t: CHAR };
      const t = o.t.k === 'a' ? o.t.of : o.t.k === 'p' ? o.t.to : this.err('[ ] works on arrays and text', n);
      if (plain(o.js.replace(/\bH\.\w+\(/g, '')) && plain(i.js)) { const l = o.t.k === 'p' ? `${o.js}.a[${o.js}.i+(${i.js})]` : `${o.js}[${i.js}]`; return { js: `(${l}=${this.to(t, make({ js: scalar(t) ? `(${l}??0)` : l, t }), n)})`, t }; }
      const a = this.temp(), k = this.temp(), l = `${a}[${k}]`;
      return { js: `(${a}=${o.js}${o.t.k === 'p' ? '.a' : ''},${k}=${o.t.k === 'p' ? `${o.js}.i+` : ''}(${i.js}),${l}=${this.to(t, make({ js: scalar(t) ? `(${l}??0)` : l, t }), n)})`, t };
    }
    const l = this.ex(node);
    if (!l.lv) this.err('this cannot be given a new value', n);
    if (l.isConst) this.err(`${node.name ?? 'this'} is const, so it cannot be changed`, n);
    if (l.t.k === 'a') this.err('a whole array cannot be given a new value at once', n);
    return { js: `(${l.js}=${this.to(l.t, make(l), n)})`, t: l.t };
  }
  bound(n) {                                                                         // a scalar handed over by reference: something to read it from and write it to
    const l = this.ex(n); if (l.ref) return l.ref;
    const v = this.temp();
    return `{get v(){return ${l.js}},set v(${v}){${n.kind === 'at' ? this.assignTo(n, () => ({ js: v, t: X, raw: true })).js : `${l.js}=${v}`}}}`;
  }
  pick(list, args, name, n) {
    const ok = list.filter(f => args.length <= f.params.length && f.params.slice(args.length).every(p => p.def));
    if (!ok.length) this.err(`${name}() needs ${list[0].params.length} ${list[0].params.length === 1 ? 'value' : 'values'} but got ${args.length}`, n);
    const score = f => f.params.reduce((s, p, i) => s + (!args[i] ? 0 : same(p.t, args[i].t) ? 0 : isText(p.t) === isText(args[i].t) && scalar(p.t) === scalar(args[i].t) ? 1 : 9), 0);
    return ok.reduce((a, b) => (score(b) < score(a) ? b : a));
  }
  pass(f, args, n, nodes) {
    return f.params.map((p, i) => {
      if (!args[i]) return this.init(p.t, p.def);
      if (p.ref && (scalar(p.t) || p.t.k === 's' || p.t.k === 'c')) return args[i].lv && nodes ? this.bound(nodes[i]) : `{v:${this.to(p.t, args[i], n)}}`;
      if (p.ref) return args[i].js;
      return this.to(p.t, args[i], n);
    }).join(',');
  }
  ex(n) { const e = this.ex1(n); return e; }
  ex1(n) {
    switch (n.kind) {
      case 'num': {
        if (n.real) return { js: String(n.v), t: F };
        const u = n.suffix.includes('u'), l = n.suffix.includes('l'), fits = t => n.v <= LIMIT(t)[1];
        const t = [l ? null : int(this.INT.b, u), !l && n.hex ? int(this.INT.b, true) : null, int(32, u), n.hex ? U32 : null, int(64)].filter(Boolean).find(fits) ?? int(64);
        return { js: String(n.v), t };
      }
      case 'str': return { js: JSON.stringify(n.v), t: C };
      case 'chr': return { js: String(n.v), t: CHAR };
      case 'paren': { const e = this.ex(n.a); return { ...e, js: /^[\w$.]+$/.test(e.js) ? e.js : `(${e.js})` }; }
      case 'list': this.err('a { } list cannot be used here', n); break;
      case 'comma': { const a = this.ex(n.a), b = this.ex(n.b); return { js: `(${a.js},${b.js})`, t: b.t }; }
      case 'id': return this.id(n);
      case 'cond': {
        const c = this.ex(n.c), a = this.ex(n.a), b = this.ex(n.b);
        const t = scalar(a.t) && scalar(b.t) ? (same(a.t, b.t) && a.t.ch === b.t.ch ? a.t : this.arith(a.t, b.t)) : a.t.k === 'v' ? VOID : isText(a.t) || isText(b.t) ? (a.t.k === 's' || b.t.k === 's' ? S : C) : a.t;
        return { t, js: `(${this.yes(c, n)}?${t.k === 'v' ? a.js : this.to(t, a, n)}:${t.k === 'v' ? b.js : this.to(t, b, n)})` };
      }
      case 'assign': {
        if (n.b.kind === 'list') { const l = this.ex(n.a); return { js: `(${l.js}=${this.list(l.t, n.b)})`, t: l.t }; }
        const b = this.ex(n.b);
        return this.assignTo(n.a, l => (l.raw || !n.op ? b : this.binop(n.op, l, b, n)));
      }
      case 'post': case 'un': return this.unary(n);
      case 'cast': { const a = this.ex(n.a); return n.t.k === 'v' ? { js: a.js, t: VOID } : { t: n.t, js: n.t.k === 'p' || n.t.k === 'x' ? a.js : this.to(n.t, a, n) }; }
      case 'size': return this.size(n);
      case 'bin': {
        if (['==', '!='].includes(n.op) && (this.isNull(n.a) || this.isNull(n.b))) return { t: BOOL, js: `(${this.ex(n.a).js}${n.op}${this.ex(n.b).js})` };
        return this.binop(n.op, this.ex(n.a), this.ex(n.b), n);
      }
      case 'make': return this.make(n);
      case 'at': {
        const o = this.ex(n.a), i = this.num(n.i);
        if (o.t.k === 's' || o.t.k === 'c' || o.t === X) return { js: `H.chr(${o.js},${i.js})`, t: CHAR, lv: true };
        if (o.t.k === 'p') { const t = o.t.to; return { js: t.k === 'o' ? (i.js === '0' ? o.js : this.err('use an array of objects instead of a pointer here', n)) : `(${o.js}.a[${o.js}.i+(${i.js})]??0)`, t, lv: true }; }
        if (o.t.k !== 'a') this.err(`[ ] works on arrays and text, but this is ${this.typeName(o.t)}`, n);
        const js = `${o.js}[${i.js}]`; return { js: scalar(o.t.of) ? `(${js}??0)` : o.t.of.k === 'o' || o.t.of.k === 'a' ? `H.item(${o.js},${i.js})` : js, t: o.t.of, lv: true };
      }
      case 'dot': {
        const o = this.ex(n.a), t = o.t.k === 'p' ? o.t.to : o.t;
        if (t.k !== 'o') this.err(`${this.typeName(t)} has no '${n.name}'`, n);
        const f = this.klass(t, n).fields.find(x => x.name === n.name); if (!f) this.err(`${t.name} has no '${n.name}'`, n);
        return { js: `${o.js}.${f.js}`, t: f.t, lv: true };
      }
      case 'call': return this.call(n);
      default: this.err('this is not available in the simulator', n);
    }
  }
  id(n) {
    const v = this.find(n.name); if (v) return v.fn ? { js: v.js, t: X } : { js: v.js, t: v.t, lv: !v.fixed, isConst: v.isConst, ref: v.box };
    if (this.fns.has(n.name)) return { js: this.fns.get(n.name)[0].js, t: X };
    if (n.name === 'true' || n.name === 'false') return { js: n.name === 'true' ? '1' : '0', t: BOOL };
    if (n.name === 'this' && this.cls) return { js: 'this', t: { k: 'p', to: this.cls.t } };
    if (CONSTS[n.name]) return CONSTS[n.name];
    if (/^B[01]{1,8}$/.test(n.name)) return { js: String(parseInt(n.name.slice(1), 2)), t: this.INT };
    if (FN[n.name]) return { js: `H.${n.name}`, t: X };
    const near = [...this.scopes.flatMap(s => [...s.keys()]), ...this.fns.keys(), ...Object.keys(CONSTS), ...Object.keys(FN)].find(k => k.toLowerCase() === n.name.toLowerCase());
    this.err(`'${n.name}' has not been declared${near ? ` (did you mean ${near}?)` : ''}`, n);
  }
  unary(n) {
    const op = n.op;
    if (op === '++' || op === '--') {
      const one = { js: '1', t: this.INT }, step = l => (l.raw ? one : this.binop(op[0], l, one, n));
      if (n.kind === 'un' || n.drop) return this.assignTo(n.a, step);
      const old = this.temp(); let t = null;
      const w = this.assignTo(n.a, l => { t = l.t; return step({ js: `(${old}=${l.js})`, t: l.t }); });
      return { js: `(${w.js},${old})`, t: t ?? w.t };
    }
    if (op === '&') {
      const a = this.ex(n.a); if (['a', 'o', 'x', 'p'].includes(a.t.k)) return { js: a.js, t: a.t.k === 'o' ? { k: 'p', to: a.t } : a.t };
      const inner = n.a.kind === 'paren' ? n.a.a : n.a;
      if (inner.kind === 'at') { const o = this.ex(inner.a); if (o.t.k === 'a') return { js: `H.ptr(${o.js},${this.num(inner.i).js})`, t: { k: 'p', to: a.t } }; }
      if (!a.lv) this.err('& needs a variable', n);
      return { js: `H.box(${this.bound(n.a)})`, t: { k: 'p', to: a.t } };
    }
    const a = this.ex(n.a);
    if (op === '*') {
      if (a.t.k === 'p') return a.t.to.k === 'o' ? { js: a.js, t: a.t.to, lv: true } : { js: `${a.js}.a[${a.js}.i]`, t: a.t.to, lv: true };
      if (a.t.k === 'a') return { js: `${a.js}[0]`, t: a.t.of, lv: true };
      if (a.t.k === 'c') return { js: `H.chr(${a.js},0)`, t: CHAR };
      this.err('* needs a pointer', n);
    }
    if (op === '!') return { js: `(${this.yes(a, n)}?0:1)`, t: BOOL };
    if (!scalar(a.t) && a.t.k !== 'x') this.err(`${op} does not work on ${this.typeName(a.t)}`, n);
    const t = this.arith(a.t, this.INT);
    if (op === '+') return { js: a.js, t };
    if (op === '~') return { js: wrap(t, `~(${a.js})`), t };
    return /^\d[\w.]*$/.test(a.js) ? { js: `(-${a.js})`, t: t.u ? t : t } : { js: t.k === 'f' ? `(-(${a.js}))` : wrap(t, `-(${a.js})`), t };
  }
  size(n) {
    const of = (t, js) => {
      if (t.k === 'i') return String(t.b / 8); if (t.k === 'f') return '4'; if (t.k === 's') return '6';
      if (t.k === 'a') return `(${js ? `H.len(${js})` : this.num(t.n).js}*${of(t.of, js ? `${js}[0]` : null)})`;
      if (t.k === 'o') return `(${this.klass(t, n).fields.map(f => of(f.t, js ? `${js}.${f.js}` : null)).join('+') || 1})`;
      return this.INT.b === 32 ? '4' : '2';
    };
    if (n.t) return { js: of(n.t, null), t: int(this.INT.b, true) };
    const e = this.ex(n.a); return { js: n.a.kind === 'str' || n.a.a?.kind === 'str' ? `(${e.js}.length+1)` : of(e.t, e.js), t: int(this.INT.b, true) };
  }
  make(n) {
    const t = n.t; if (!t) this.err('auto needs a value', n);
    if (n.list) return { js: this.list(t, n.list), t, own: true };
    if (t.k === 'a') return { js: this.zero(t, n), t: t.of.k === 'o' ? t : { k: 'a', of: t.of, n: t.n }, own: true };
    if (t.k === 'x' && t.lib) return { js: `H.device(${JSON.stringify(t.lib)},[${n.args.map(a => this.ex(a).js).join(',')}])`, t };
    if (t.k === 'o') {
      const c = this.klass(t, n); let js = `new ${c.js}()`;
      if (c.ctors.length) { const args = n.args.map(a => this.ex(a)); js = `(await ${js}.init(${this.pass(this.pick(c.ctors, args, t.name, n), args, n, n.args)}))`; } else if (n.args.length) js = this.list(t, { kind: 'list', items: n.args, line: n.line });
      return { js, t: n.ptr ? { k: 'p', to: t } : t, own: true };
    }
    if (!n.args.length) return { js: this.zero(t, n), t };
    const a = this.ex(n.args[0]);
    if (t.k === 's') return { js: this.text(a, n.args[1] ? this.num(n.args[1]) : null), t };
    if (n.ptr) return { js: `H.ptr([${this.to(t, a, n)}],0)`, t: { k: 'p', to: t } };
    return { js: this.to(t, a, n), t };
  }
  call(n) {
    const f = n.f.kind === 'paren' ? n.f.a : n.f;
    if (f.kind === 'dot') return this.method(n, f);
    if (f.kind !== 'id') this.err('this cannot be called', n);
    const local = this.find(f.name), args = () => n.args.map(a => this.ex(a));
    if (this.cls?.methods.has(f.name) && !local) { const a = args(), m = this.pick(this.cls.methods.get(f.name), a, f.name, n); return { js: `(await this.${m.js}(${this.pass(m, a, n, n.args)}))`, t: m.ret, own: true }; }
    if (this.fns.has(f.name) && !local) { const a = args(), m = this.pick(this.fns.get(f.name), a, f.name, n); return { js: `(await ${m.js}(${this.pass(m, a, n, n.args)}))`, t: m.ret, own: true }; }
    if (local) { if (local.t?.k !== 'x') this.err(`'${f.name}' is not a function`, n); return { js: `(await ${local.js}(${args().map(a => a.js).join(',')}))`, t: X }; }
    const need = k => { if (n.args.length < k) this.err(`${f.name}() needs ${k} ${k === 1 ? 'value' : 'values'} but got ${n.args.length}`, n); };
    if (f.name === 'F' || f.name === 'PSTR') { need(1); return this.ex(n.args[0]); }
    if (['min', 'max', 'abs', 'constrain', 'sq'].includes(f.name)) {
      need({ min: 2, max: 2, abs: 1, sq: 1, constrain: 3 }[f.name]);
      const a = n.args.map(x => this.num(x)), t = a.reduce((t, x) => this.arith(t, x.t), a[0].t), js = a.map(x => this.to(t, x, n)).join(',');
      return { t, js: f.name === 'abs' ? (t.k === 'f' ? `Math.abs(${js})` : wrap(t, `Math.abs(${js})`)) : f.name === 'sq' ? (t.k === 'f' ? `H.sq(${js})` : wrap(t, `H.sq(${js})`)) : f.name === 'constrain' ? `H.constrain(${js})` : `Math.${f.name}(${js})` };
    }
    if (['bitSet', 'bitClear', 'bitWrite', 'bitToggle'].includes(f.name)) { need(f.name === 'bitWrite' ? 3 : 2); const a = args(); return this.assignTo(n.args[0], l => ({ t: I32, js: `H.${f.name}(${l.js},${a.slice(1).map(x => x.js).join(',')})` })); }
    const fn = FN[f.name];
    if (!fn) { this.id(f); this.err(`'${f.name}' is not a function`, n); }
    const min = { pinMode: 2, digitalWrite: 2, digitalRead: 1, analogRead: 1, analogWrite: 2, delay: 1, delayMicroseconds: 1, map: 5, tone: 2, noTone: 1, pulseIn: 2, shiftOut: 4, attachInterrupt: 3, pow: 2, random: 1 }[f.name] ?? 0;
    need(min);
    const list = args().map((a, i) => { if (a.t.k === 'v') this.err('this function gives nothing back, so it cannot be used as a value', n.args[i]); return f.name.startsWith('is') && a.t.k === 'x' ? `H.num(${a.js})` : a.t.k === 'x' && /^(map|round|sin|cos|sqrt|pow)$/.test(f.name) ? `H.num(${a.js})` : ['pinMode', 'digitalWrite', 'analogWrite', 'delay', 'map'].includes(f.name) && isText(a.t) ? this.err(`${f.name}() needs numbers, not text`, n.args[i]) : a.js; }).join(',');
    return { js: fn[1] ? `(await H.${f.name}(${list}))` : `H.${f.name}(${list})`, t: fn[0] };
  }
  method(n, f) {
    const o = this.ex(f.a), t = o.t.k === 'p' ? o.t.to : o.t, name = f.name;
    if (t.k === 'o') {
      const m = this.klass(t, n).methods.get(name), a = n.args.map(x => this.ex(x)); if (!m) this.err(`${t.name} has no ${name}()`, n);
      const g = this.pick(m, a, name, n); return { js: `(await ${o.js}.${g.js}(${this.pass(g, a, n, n.args)}))`, t: g.ret, own: true };
    }
    if (isText(t)) return this.string(n, f, o);
    if (t.k !== 'x') this.err(`${this.typeName(t)} has no ${name}()`, n);
    const a = n.args.map(x => (x.kind === 'list' ? { js: `[${x.items.map(i => this.ex(i).js).join(',')}]`, t: X } : this.ex(x)));
    let js;
    if (name === 'print' || name === 'println') { if (a[0]?.t.k === 'v') this.err('this function gives nothing back, so there is nothing to print', n); js = a.length ? this.text(a[0], a[1] && scalar(a[0].t) ? a[1] : null) : '""'; }
    else if (name === 'printf') js = `H.format(${a.map((x, i) => (i ? this.arg(x) : this.str(x))).join(',')})`;
    else js = a.map(x => (isText(x.t) && x.t.k !== 's' && x.t.k !== 'a' ? `H.cs(${x.js})` : x.js)).join(',');
    if (name === 'printf') return { js: `(await H.call(${o.js},"print",[${js}]))`, t: this.INT };
    return { js: `(await H.call(${o.js},${JSON.stringify(name)},[${js}]))`, t: name === 'read' && t.lib === 'DHT' ? X : LIB_VALUE[name] ?? (name === 'peek' || name === 'read' || name === 'available' || name === 'write' ? this.INT : ['print', 'println', 'attach', 'setCursor', 'clear', 'display', 'init', 'backlight'].includes(name) ? this.INT : I32) };
  }
  arg(x) { return isText(x.t) ? this.str(x) : x.js; }
  string(n, f, o) {
    const a = n.args.map(x => this.ex(x)), s = o.t.k === 's' ? o.js : `H.cs(${o.js})`, w = i => (a[i] ? (scalar(a[i].t) && a[i].t.ch ? `String.fromCharCode(${a[i].js})` : this.str(a[i])) : '""'), k = i => a[i]?.js ?? 'undefined';
    const give = { length: [`${s}.length`, int(this.INT.b, true)], charAt: [`H.chr(${s},${k(0)})`, CHAR], indexOf: [`${s}.indexOf(${w(0)},${a[1] ? k(1) : 0})`, this.INT], lastIndexOf: [`${s}.lastIndexOf(${w(0)}${a[1] ? ',' + k(1) : ''})`, this.INT], substring: [`${s}.substring(${k(0)}${a[1] ? ',' + k(1) : ''})`, S], toInt: [`(parseInt(${s},10)||0)`, I32], toFloat: [`(parseFloat(${s})||0)`, F], toDouble: [`(parseFloat(${s})||0)`, F], equals: [`(${s}===${w(0)})`, BOOL], equalsIgnoreCase: [`(${s}.toLowerCase()===${w(0)}.toLowerCase())`, BOOL], startsWith: [`${s}.startsWith(${w(0)})`, BOOL], endsWith: [`${s}.endsWith(${w(0)})`, BOOL], c_str: [s, C], isEmpty: [`(${s}==="")`, BOOL], compareTo: [`H.strcmp(${s},${w(0)})`, this.INT], reserve: ['1', BOOL], toCharArray: [`H.strncpy(${k(0)},${s},${k(1)})`, VOID] };
    if (give[f.name]) return { js: give[f.name][0], t: give[f.name][1] };
    const change = { concat: `${s}+${a[0] ? this.text(a[0]) : '""'}`, trim: `${s}.trim()`, toUpperCase: `${s}.toUpperCase()`, toLowerCase: `${s}.toLowerCase()`, replace: `${s}.split(${w(0)}).join(${w(1)})`, remove: `H.cut(${s},${k(0)},${a[1] ? k(1) : 1e9})`, setCharAt: `H.setAt(${s},${k(0)},${k(1)})` };
    if (change[f.name]) { const e = this.assignTo(f.a, () => ({ js: change[f.name], t: S })); return { js: e.js, t: f.name === 'concat' ? BOOL : VOID }; }
    this.err(`a String has no ${f.name}()`, n);
  }

  // ---- statements
  many(list) { return list.map(s => this.st(s)).join('\n'); }
  body(s) { return this.inner(() => (s.kind === 'block' ? this.many(s.body) : this.st(s))); }
  drop(n) { if (n.kind === 'comma') return `${this.drop(n.a)},${this.drop(n.b)}`; return this.ex(n.kind === 'post' ? { ...n, drop: true } : n).js; }
  st(s) {
    const at = s.line && !['block', 'empty', 'vars', 'case', 'break', 'continue', 'made'].includes(s.kind) ? `H.line=${s.line};` : '';
    switch (s.kind) {
      case 'empty': return ';';
      case 'block': return `{${this.body(s)}}`;
      case 'expr': return `${at}${this.drop(s.e)};`;
      case 'vars': return this.vars(s);
      case 'made': { this.describe(s.made); return s.vars ? this.vars(s.vars) : ''; }
      case 'if': return `${at}if(${this.yes(this.ex(s.c), s)}){${this.body(s.a)}}${s.b ? `else{${this.body(s.b)}}` : ''}`;
      case 'while': return `${at}while(${this.yes(this.ex(s.c), s)}){if(H.due())await H.tick();${this.body(s.body)}}`;
      case 'do': return `${at}do{if(H.due())await H.tick();${this.body(s.body)}}while(${this.yes(this.ex(s.c), s)});`;
      case 'for': return this.inner(() => { const init = s.init ? this.st(s.init) : ''; return `${at}{${init}for(;${s.c ? this.yes(this.ex(s.c), s) : ''};${s.post ? this.drop(s.post) : ''}){if(H.due())await H.tick();${this.body(s.body)}}}`; });
      case 'each': return this.inner(() => {
        const o = this.ex(s.over), k = `_i${this.uses++}`, t = s.t ?? (o.t.k === 'a' ? o.t.of : CHAR); if (o.t.k !== 'a' && !isText(o.t)) this.err('this for needs an array', s);
        const it = o.t.k === 'a' ? `${o.js}[${k}]` : `H.chr(${o.js},${k})`, js = `$${s.name}`; this.set(s.name, { js: s.ref ? it : js, t });
        return `${at}for(let ${k}=0;${k}<H.len(${o.js});${k}++){if(H.due())await H.tick();${s.ref ? '' : `let ${js}=${it};`}${this.body(s.body)}}`;
      });
      case 'switch': return this.inner(() => `${at}switch(${this.num(s.on).js}){${s.items.map(x => (x.kind === 'case' ? (x.e ? `case ${this.num(x.e).js}:` : 'default:') : this.st(x))).join('\n')}}`);
      case 'return': {
        if (s.e && this.ret.k === 'v') { const e = this.ex(s.e); if (e.t.k !== 'v') this.err('a void function cannot give a value back', s); return `${at}${e.js};return;`; }
        if (!s.e && this.ret.k !== 'v') this.err('this return needs a value', s);
        return `${at}return ${s.e ? this.to(this.ret, this.ex(s.e), s) : ''};`;
      }
      case 'break': case 'continue': return `${s.kind};`;
      default: this.err('this is not available in the simulator', s);
    }
  }
  vars(s) {
    const top = s.top, out = [];
    for (const d of s.list) {
      if (this.scopes.at(-1).has(d.name)) this.err(`'${d.name}' is declared twice`, d);
      let t = d.t, value; const js = `$${d.name}${s.isStatic && !top ? `_${this.uses++}` : ''}`;
      if (!t) { const e = d.init ? this.ex(d.init) : this.err('auto needs a value', d); t = e.t; }
      if (t.k === 'v') this.err(`'${d.name}' cannot be void`, d);
      if (d.ref && d.init) { const e = this.ex(d.init); this.set(d.name, { js: e.js, t }); continue; }                 // another name for the same thing
      if (t.k === 'a' && !t.n && !d.init) this.err(`the array '${d.name}' needs a size, such as ${d.name}[4]`, d);
      if (d.args && t.k === 'x' && t.lib) value = `H.device(${JSON.stringify(t.lib)},[${d.args.map(a => this.ex(a).js).join(',')}])`;
      else if (d.args) value = t.k === 'o' ? this.make({ t, args: d.args, line: d.line }).js : this.init(t, d.args[0] ?? this.err('a value is missing here', d));
      else if (d.init) value = this.init(t, d.init);
      else { const c = t.k === 'o' ? this.klass(t, d) : null; value = c?.ctors.length ? `(await new ${c.js}().init(${this.pass(this.pick(c.ctors, [], t.name, d), [], d)}))` : this.zero(t, d); }
      const line = `H.line=${d.line};`;
      this.set(d.name, { js, t, isConst: s.isConst && t.k !== 'p' && t.k !== 'c' && t.k !== 'x' });
      if (s.isStatic && !top) { this.statics.push(`let ${js},${js}_on=false;`); out.push(`if(!${js}_on){${js}_on=true;${line}${js}=${value};}`); } else out.push(`${top ? '' : 'let '}${js}=${value};`.replace(/^/, top ? line : ''));
    }
    return out.join('');
  }

  // ---- functions and classes
  sign(f, js) { return { ...f, js, params: f.params }; }
  func(f, head) {
    return this.inner(() => {
      const names = f.params.map((p, i) => { const js = `$${p.name || `_${i}`}`, boxed = p.ref && (scalar(p.t) || p.t.k === 's' || p.t.k === 'c'); if (p.name) this.set(p.name, { js: boxed ? `${js}.v` : js, t: p.t, box: boxed ? js : null }); return js; });
      this.ret = f.ret;
      const first = (f.inits ?? []).map(({ f: name, e }) => { const v = this.cls?.fields.find(x => x.name === name); if (!v) this.err(`${this.cls?.name} has no '${name}'`, f); return `this.${v.js}=${e ? this.init(v.t, e) : this.zero(v.t, f)};`; }).join('');
      const js = `${head}(${names.join(',')}){if(H.due())await H.tick();${first}${this.many(f.body.body)}\n${f.ctor ? 'return this;' : f.ret.k === 'v' ? '' : `return ${this.zero(f.ret, f)};`}}`;
      return js;
    });
  }
  describe(items) {
    for (const g of items) {
      if (g.kind === 'enum') { let last = null; for (const { name, value } of g.list) { const js = `$${name}`, v = value ? this.num(value).js : last == null ? '0' : `${last}+1`; this.head.push(`const ${js}=${v};`); last = js; this.set(name, { js, t: this.INT, fixed: true, isConst: true }); } }
      if (g.kind === 'class') {
        if (g.inner) this.describe(g.inner);
        const c = { name: g.name, js: `C_${g.name}`, t: { k: 'o', name: g.name }, fields: [], methods: new Map(), ctors: [], ast: g };
        this.classes.set(g.name, c);
        for (const v of g.fields) for (const d of v.list) c.fields.push({ name: d.name, js: `$${d.name}`, t: d.t, init: d.init });
        for (const m of [...g.methods, ...this.items.filter(i => i.kind === 'func' && i.cls === g.name)]) this.enlist(m.ctor ? c.ctors : c.methods, m, m.ctor ? 'init' : `$${m.name}`);
        const inClass = f => this.inner(() => { const was = this.cls; this.cls = c; for (const v of c.fields) this.set(v.name, { js: `this.${v.js}`, t: v.t }); try { return f(); } finally { this.cls = was; } });
        this.later.push(() => {
          const fields = inClass(() => c.fields.map(v => `${v.js}=${v.init ? this.init(v.t, v.init) : this.zero(v.t, g)};`).join(''));
          const fns = inClass(() => [...c.ctors, ...[...c.methods.values()].flat()].map(m => { if (!m.body) this.err(`${g.name}::${m.name}() is announced but never written`, m); return this.func(m, `async ${m.js}`); }).join('\n'));
          return `class ${c.js}{${fields}\n${c.ctors.length && !fns.includes('async init(') ? '' : ''}${fns}\ncopy(){const o=new ${c.js}();${c.fields.map(v => `o.${v.js}=H.copy(this.${v.js});`).join('')}return o;}}`;
        });
      }
    }
  }
  enlist(where, f, js) {
    const list = Array.isArray(where) ? where : where.get(f.name) ?? where.set(f.name, []).get(f.name);
    const key = p => p.map(x => `${x.t.k}${x.t.b ?? ''}${x.t.name ?? ''}`).join(), twin = list.find(g => key(g.params) === key(f.params));
    if (twin) { if (twin.body && f.body) this.err(`${f.name}() is written twice`, f); const defs = twin.params.map(p => p.def); if (f.body) { Object.assign(twin, f, { js: twin.js }); } twin.params = twin.params.map((p, i) => ({ ...p, def: p.def ?? defs[i] })); return; }
    list.push({ ...f, js: list.length ? `${js}_${list.length}` : js });
  }
  write() {
    this.head = []; this.later = [];
    for (const g of this.items) if (g.kind === 'func' && !g.cls) this.enlist(this.fns, g, `$${g.name}`);
    this.describe(this.items.filter(i => i.kind === 'enum' || i.kind === 'class'));
    // global variables are known everywhere below the place they are written; a function may use any of them
    const vars = this.items.filter(i => i.kind === 'vars'), names = vars.flatMap(v => v.list.map(d => `$${d.name}`)), start = vars.map(v => this.vars(v)).join('\n');
    const classes = this.later.map(f => f()).join('\n');
    const fns = [...this.fns.values()].flat().map(f => { if (!f.body) { if (!f.called) return `async function ${f.js}(){throw new Error(${JSON.stringify(`${f.name}() is announced but never written`)});}`; } return this.func(f, `async function ${f.js}`); }).join('\n');
    const temps = Array.from({ length: this.temps }, (_, i) => `_t${i}`), g = n => this.fns.get(n)?.find(f => f.body)?.js ?? 'null';
    return `"use strict";${temps.length ? `let ${temps.join(',')};` : ''}${names.length ? `let ${names.join(',')};` : ''}${this.head.join('')}\n${this.statics.join('')}\n${classes}\n${fns}\n${start}\nreturn {setup:${g('setup')},loop:${g('loop')}};`;
  }
}

/** Turn a sketch into a function that takes H and gives back { setup, loop }. Mistakes are thrown as SketchError, with the line. */
export function compileSketch(source, boardType = 'arduino') {
  const wide = ['esp32', 'esp8266', 'pico'].includes(boardType), parser = new Parser(preprocess(lex(String(source ?? '')), boardType), wide), items = parser.program();
  const js = new Writer(items, wide ? I32 : I16);
  const code = js.write();
  if (![...js.fns.keys()].some(n => n === 'setup' || n === 'loop')) throw new SketchError('Add a setup() or loop() function so the board has something to run.');
  const AsyncFunction = Object.getPrototypeOf(async function () { }).constructor;
  try { return { factory: new AsyncFunction('H', code), code }; } catch (e) { throw new SketchError(`this sketch uses something the simulator cannot run (${e.message})`); }
}
