// A small Arduino sketch runner for the simulator.
//
// It understands the C/C++ subset used by beginner sketches (setup/loop, variables,
// if/for/while, user functions, arrays, Serial, pinMode, digitalWrite/Read,
// analogRead/Write, delay, millis ...), turns it into async JavaScript and runs it
// against a board in the current circuit.

const TYPES = new Set([
  'void', 'int', 'long', 'short', 'float', 'double', 'bool', 'boolean', 'byte', 'char',
  'String', 'uint8_t', 'int8_t', 'uint16_t', 'int16_t', 'uint32_t', 'int32_t', 'size_t', 'word',
]);
const MODIFIERS = new Set(['const', 'static', 'volatile', 'unsigned', 'signed', 'register', 'auto']);
const KEYWORDS = new Set(['if', 'else', 'for', 'while', 'do', 'return', 'break', 'continue', 'true', 'false']);
// Names the generated sketch expects as local bindings (destructured from the host object).
const LIB_NAMES = [
  'HIGH', 'LOW', 'INPUT', 'OUTPUT', 'INPUT_PULLUP', 'LED_BUILTIN', 'A0', 'A1', 'A2', 'A3', 'A4', 'A5',
  'DEC', 'HEX', 'OCT', 'BIN', 'PI', 'TWO_PI', 'HALF_PI', 'DEG_TO_RAD', 'RAD_TO_DEG',
  'pinMode', 'digitalWrite', 'digitalRead', 'analogRead', 'analogWrite', 'millis', 'micros', 'tone', 'noTone',
  'map', 'constrain', 'min', 'max', 'abs', 'sq', 'sqrt', 'pow', 'round', 'floor', 'ceil', 'random', 'randomSeed',
  'bitRead', 'bitSet', 'bitClear', 'bitWrite', 'lowByte', 'highByte', 'Serial', '__sizeof',
  'int', 'float', 'byte', 'char', 'String', 'boolean',
];

class SketchError extends Error {
  constructor(message, line) {
    super(line ? `Line ${line}: ${message}` : message);
    this.name = 'SketchError';
    this.line = line;
  }
}

// ------------------------------------------------------------------ preprocessor + lexer
function preprocess(src) {
  const defines = [];
  const lines = String(src ?? '').replace(/\r\n?/g, '\n').split('\n');
  const out = lines.map(line => {
    const m = /^\s*#\s*define\s+([A-Za-z_]\w*)\s+(.+?)\s*\/\/.*$/.exec(line) || /^\s*#\s*define\s+([A-Za-z_]\w*)\s+(.+)$/.exec(line);
    if (m) { defines.push(`const ${m[1]} = ${m[2].trim()};`); return ''; }
    if (/^\s*#\s*define\s+([A-Za-z_]\w*)\s*$/.test(line)) { defines.push(`const ${line.trim().split(/\s+/).pop()} = 1;`); return ''; }
    if (/^\s*#\s*(include|pragma|line)\b/.test(line)) return '';
    return line;
  });
  return defines.join('\n') + '\n' + out.join('\n');
}

function tokenize(src) {
  const s = preprocess(src);
  const toks = [];
  let i = 0, line = 1;
  const push = (type, val, ln = line) => toks.push({ type, val, line: ln });
  while (i < s.length) {
    const c = s[i];
    if (c === '\n') { line++; i++; continue; }
    if (c === ' ' || c === '\t' || c === '\r') { i++; continue; }
    if (c === '/' && s[i + 1] === '/') { while (i < s.length && s[i] !== '\n') i++; continue; }
    if (c === '/' && s[i + 1] === '*') {
      const st = line; i += 2;
      while (i < s.length && !(s[i] === '*' && s[i + 1] === '/')) { if (s[i] === '\n') line++; i++; }
      if (i >= s.length) throw new SketchError('unterminated /* comment', st);
      i += 2; continue;
    }
    if (c === '"' || c === "'") {
      const quote = c, st = line; i++;
      let raw = '';
      while (i < s.length && s[i] !== quote) {
        if (s[i] === '\n') throw new SketchError('unterminated string', st);
        if (s[i] === '\\') {
          i++; const e = s[i++];
          raw += e === 'n' ? '\n' : e === 't' ? '\t' : e === 'r' ? '\r' : e === '0' ? '\0' : e === '\\' ? '\\' : e === '"' ? '"' : e === "'" ? "'" : e ?? '';
        } else raw += s[i++];
      }
      if (i >= s.length) throw new SketchError('unterminated string', st);
      i++;
      push(quote === '"' ? 'str' : 'char', raw, st);
      continue;
    }
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(s[i + 1] ?? ''))) {
      const m = /^(0[xX][0-9a-fA-F]+|0[bB][01]+|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)([uUlLfF]*)/.exec(s.slice(i));
      if (!m) throw new SketchError('bad number', line);
      i += m[0].length; push('num', m[1], line); continue;
    }
    if (/[A-Za-z_$]/.test(c)) {
      const m = /^[A-Za-z_$][\w$]*/.exec(s.slice(i));
      i += m[0].length; push('id', m[0], line); continue;
    }
    const three = s.slice(i, i + 3);
    const two = s.slice(i, i + 2);
    if (['<<=', '>>='].includes(three)) { push('op', three); i += 3; continue; }
    if (['==', '!=', '<=', '>=', '&&', '||', '++', '--', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<', '>>'].includes(two)) {
      push('op', two); i += 2; continue;
    }
    if ('+-*/%<>!~&|^?:=;,.(){}[]'.includes(c)) { push('op', c); i++; continue; }
    throw new SketchError(`unexpected character '${c}'`, line);
  }
  push('eof', '', line);
  return toks;
}

// ------------------------------------------------------------------ parser
class Parser {
  constructor(tokens) { this.t = tokens; this.i = 0; this.functions = new Map(); }
  peak(k = 0) { return this.t[Math.min(this.i + k, this.t.length - 1)]; }
  at(v) { const t = this.peak(); return (t.type === 'op' || t.type === 'id') && t.val === v; }
  take() { return this.t[this.i++]; }
  eat(v) { if (this.at(v)) { this.i++; return true; } return false; }
  expect(v) { if (!this.eat(v)) throw new SketchError(`expected '${v}' but found '${this.peak().val || this.peak().type}'`, this.peak().line); }
  expectId() { const t = this.peak(); if (t.type !== 'id') throw new SketchError(`expected a name but found '${t.val || t.type}'`, t.line); this.i++; return t; }
  err(msg, tok = this.peak()) { throw new SketchError(msg, tok.line); }

  typeSpec() {
    let saw = false, isConst = false, isUnsigned = false, base = '';
    for (;;) {
      const t = this.peak();
      if (t.type !== 'id') break;
      if (t.val === 'const') { isConst = true; saw = true; this.i++; continue; }
      if (t.val === 'static' || t.val === 'volatile' || t.val === 'register' || t.val === 'auto') { saw = true; this.i++; continue; }
      if (t.val === 'unsigned') { isUnsigned = true; saw = true; this.i++; continue; }
      if (t.val === 'signed') { saw = true; this.i++; continue; }
      if (TYPES.has(t.val)) { base = t.val; saw = true; this.i++; continue; }
      break;
    }
    if (!saw) return null;
    // pointer stars are accepted and ignored (beginner sketches don't dereference)
    while (this.at('*')) this.i++;
    return { type: base || 'int', isConst, isUnsigned };
  }

  parseProgram() {
    const globals = [];
    while (this.peak().type !== 'eof') {
      if (this.eat(';')) continue;
      const spec = this.typeSpec();
      if (!spec) this.err(`unexpected '${this.peak().val}' at the top level`);
      const nameTok = this.expectId();
      if (this.at('(')) {
        this.i++; // (
        const params = [];
        if (!this.at(')')) {
          do {
            if (this.at(')')) break;
            const ps = this.typeSpec();
            if (!ps) this.err('expected a parameter type');
            const pn = this.expectId().val;
            while (this.at('[')) { this.take(); if (!this.at(']')) { this.takeExpr(); } this.expect(']'); }
            params.push(pn);
          } while (this.eat(','));
        }
        this.expect(')');
        this.functions.set(nameTok.val, { name: nameTok.val, params, async: true });
        const body = this.parseBlock();
        globals.push({ kind: 'func', name: nameTok.val, params, body, ret: spec.type });
      } else {
        const decl = this.finishVarDecl(spec, nameTok.val);
        globals.push({ kind: 'var', decl, top: true });
        while (this.eat(',')) {
          const nt = this.expectId();
          globals.push({ kind: 'var', decl: this.finishVarDecl(spec, nt.val), top: true });
        }
        this.expect(';');
      }
    }
    return { kind: 'program', globals };
  }

  finishVarDecl(spec, name) {
    let isArray = false, size = null;
    if (this.eat('[')) {
      isArray = true;
      if (!this.at(']')) size = this.parseExpr();
      this.expect(']');
    }
    let init = null;
    if (this.eat('=')) {
      if (this.at('{')) {
        this.i++; const items = [];
        if (!this.at('}')) { do { if (this.at('}')) break; items.push(this.parseExpr()); } while (this.eat(',')); }
        this.expect('}');
        init = { kind: 'array', items };
      } else init = this.parseAssign();
    }
    return { kind: isArray ? 'arrayvar' : 'var', name, type: spec.type, isConst: spec.isConst, size, init };
  }

  parseBlock() {
    this.expect('{');
    const body = [];
    while (!this.at('}')) {
      if (this.peak().type === 'eof') this.err('missing } to close this block');
      body.push(this.parseStatement());
    }
    this.expect('}');
    return { kind: 'block', body };
  }

  parseStatement() {
    const t = this.peak();
    if (this.at('{')) return this.parseBlock();
    if (this.eat(';')) return { kind: 'empty' };
    if (t.type === 'id') {
      if (t.val === 'if') {
        this.i++; this.expect('('); const cond = this.parseExpr(); this.expect(')');
        const cons = this.parseStatement();
        let alt = null;
        if (this.at('else')) { this.i++; alt = this.parseStatement(); }
        return { kind: 'if', cond, cons, alt };
      }
      if (t.val === 'while') {
        this.i++; this.expect('('); const cond = this.parseExpr(); this.expect(')');
        return { kind: 'while', cond, body: this.parseStatement() };
      }
      if (t.val === 'do') {
        this.i++; const body = this.parseStatement(); this.expect('while'); this.expect('('); const cond = this.parseExpr(); this.expect(')'); this.eat(';');
        return { kind: 'do', body, cond };
      }
      if (t.val === 'for') {
        this.i++; this.expect('(');
        let init = null;
        if (!this.eat(';')) {
          const spec = this.typeSpec();
          if (spec) {
            const nt = this.expectId();
            init = { kind: 'vardecl', spec, decls: [this.finishVarDecl(spec, nt.val)] };
            while (this.eat(',')) { const n2 = this.expectId(); init.decls.push(this.finishVarDecl(spec, n2.val)); }
          } else {
            init = { kind: 'expr', expr: this.parseExpr() };
          }
          this.expect(';');
        }
        const cond = this.at(';') ? null : this.parseExpr(); this.expect(';');
        const post = this.at(')') ? null : this.parseExpr(); this.expect(')');
        const body = this.parseStatement();
        return { kind: 'for', init, cond, post, body };
      }
      if (t.val === 'return') {
        this.i++;
        if (this.eat(';')) return { kind: 'return', expr: null };
        const expr = this.parseExpr(); this.expect(';');
        return { kind: 'return', expr };
      }
      if (t.val === 'break') { this.i++; this.expect(';'); return { kind: 'break' }; }
      if (t.val === 'continue') { this.i++; this.expect(';'); return { kind: 'continue' }; }
      // local variable declaration? (peek past const/type tokens to make sure it is not an expression)
      const save = this.i;
      const spec = this.typeSpec();
      if (spec && this.peak().type === 'id' && !KEYWORDS.has(this.peak().val)) {
        const nt = this.expectId();
        const decls = [this.finishVarDecl(spec, nt.val)];
        while (this.eat(',')) { const n2 = this.expectId(); decls.push(this.finishVarDecl(spec, n2.val)); }
        this.expect(';');
        return { kind: 'vardecl', spec, decls };
      }
      this.i = save;
    }
    const expr = this.parseExpr();
    this.expect(';');
    return { kind: 'expr', expr };
  }

  // expression precedence
  parseExpr() { return this.parseAssign(); }
  parseAssign() {
    const left = this.parseTernary();
    const t = this.peak();
    if (t.type === 'op' && ['=', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<=', '>>='].includes(t.val)) {
      this.i++; const right = this.parseAssign();
      return { kind: 'assign', op: t.val, left, right };
    }
    return left;
  }
  parseTernary() {
    const c = this.parseBinary(0);
    if (this.eat('?')) { const a = this.parseAssign(); this.expect(':'); const b = this.parseAssign(); return { kind: 'ternary', c, a, b }; }
    return c;
  }
  parseBinary(level) {
    const OPS = [['||'], ['&&'], ['|'], ['^'], ['&'], ['==', '!='], ['<', '<=', '>', '>='], ['<<', '>>'], ['+', '-'], ['*', '/', '%']];
    if (level >= OPS.length) return this.parseUnary();
    let left = this.parseBinary(level + 1);
    for (;;) {
      const t = this.peak();
      if (t.type === 'op' && OPS[level].includes(t.val)) {
        this.i++; const right = this.parseBinary(level + 1);
        left = { kind: 'binary', op: t.val, left, right };
      } else return left;
    }
  }
  parseUnary() {
    const t = this.peak();
    if (t.type === 'op' && ['!', '~', '-', '+', '++', '--'].includes(t.val)) {
      this.i++; return { kind: 'unary', op: t.val, arg: this.parseUnary() };
    }
    if (this.at('(')) {
      const save = this.i;
      this.i++;
      const spec = this.typeSpec();
      if (spec && this.at(')')) {
        this.i++;
        return { kind: 'unary', op: 'cast', arg: this.parseUnary(), cast: spec.type };
      }
      this.i = save;
    }
    if (t.type === 'id' && (t.val === 'sizeof')) { this.i++; const arg = this.parseUnary(); return { kind: 'unary', op: 'sizeof', arg }; }
    return this.parsePostfix();
  }
  parsePostfix() {
    let e = this.parsePrimary();
    for (;;) {
      if (this.eat('(')) {
        const args = [];
        if (!this.at(')')) { do { if (this.at(')')) break; args.push(this.parseAssign()); } while (this.eat(',')); }
        this.expect(')');
        e = { kind: 'call', callee: e, args };
      } else if (this.eat('[')) {
        const index = this.parseExpr(); this.expect(']'); e = { kind: 'index', object: e, index };
      } else if (this.eat('.')) {
        const prop = this.expectId().val; e = { kind: 'member', object: e, prop };
      } else if (this.at('++') || this.at('--')) {
        const op = this.take().val; e = { kind: 'postfix', op, arg: e };
      } else break;
    }
    return e;
  }
  parsePrimary() {
    const t = this.peak();
    if (t.type === 'num') { this.i++; return { kind: 'num', value: Number(t.val) }; }
    if (t.type === 'str' || t.type === 'char') { this.i++; return { kind: 'str', value: t.val }; }
    if (t.type === 'id') {
      if (t.val === 'true' || t.val === 'false') { this.i++; return { kind: 'bool', value: t.val === 'true' }; }
      if (t.val === 'new') { this.i++; return this.parsePostfix(); }
      this.i++;
      return { kind: 'id', name: t.val, line: t.line };
    }
    if (this.eat('(')) { const e = this.parseExpr(); this.expect(')'); return { kind: 'paren', e }; }
    this.err(`unexpected '${t.val || t.type}' in expression`);
  }
  takeExpr() { return this.parseExpr(); }
}

// ------------------------------------------------------------------ code generation
function jsString(s) { return JSON.stringify(String(s)); }

function generate(program, functions) {
  const out = [];
  const callName = e => e?.kind === 'id' ? e.name : e?.kind === 'member' ? `.${e.prop}` : null;

  function expr(e) {
    switch (e.kind) {
      case 'num': return String(e.value);
      case 'str': return jsString(e.value);
      case 'bool': return e.value ? 'true' : 'false';
      case 'id': return e.name;
      case 'paren': return `(${expr(e.e)})`;
      case 'array': return `[${e.items.map(expr).join(', ')}]`;
      case 'member': return `${expr(e.object)}.${e.prop}`;
      case 'index': return `${expr(e.object)}[${expr(e.index)}]`;
      case 'ternary': return `((${expr(e.c)}) ? (${expr(e.a)}) : (${expr(e.b)}))`;
      case 'assign': {
        const l = e.left;
        if (l.kind === 'id' || l.kind === 'member' || l.kind === 'index') return `(${expr(l)} ${e.op} ${expr(e.right)})`;
        throw new SketchError('cannot assign to that expression', e.line);
      }
      case 'unary':
        if (e.op === 'cast') return `(${expr(e.arg)})`;
        if (e.op === 'sizeof') return `__sizeof(${expr(e.arg)})`;
        if (e.op === '++' || e.op === '--') return `(${e.op}${expr(e.arg)})`;
        return `(${e.op}${expr(e.arg)})`;
      case 'postfix': return `(${expr(e.arg)}${e.op})`;
      case 'binary': {
        let op = e.op;
        if (op === '==') op = '===';
        if (op === '!=') op = '!==';
        return `(${expr(e.left)} ${op} ${expr(e.right)})`;
      }
      case 'call': {
        const c = e.callee;
        const args = e.args.map(expr).join(', ');
        if (c.kind === 'id') {
          if (c.name === 'delay') return `await __host.delay(${args})`;
          if (c.name === 'delayMicroseconds') return `await __host.delay((${args}) / 1000)`;
          if (functions.has(c.name)) return `(await ${c.name}(${args}))`;
          return `${c.name}(${args})`;
        }
        return `${expr(c)}(${args})`;
      }
      default: throw new SketchError(`unsupported expression ${e.kind}`, e.line);
    }
  }

  function decl(d) {
    const init = d.init ? ` = ${expr(d.init)}` : '';
    if (d.kind === 'arrayvar') return `let ${d.name}${init || ' = []'}`;
    return `let ${d.name}${init}`;
  }

  function stmt(s, indent = '  ') {
    switch (s.kind) {
      case 'empty': return '';
      case 'block': return `${indent}{\n${s.body.map(x => stmt(x, indent + '  ')).filter(Boolean).join('\n')}\n${indent}}`;
      case 'expr': return `${indent}${expr(s.expr)};`;
      case 'vardecl': return s.decls.map(d => `${indent}${decl(d)};`).join('\n');
      case 'if': return `${indent}if (${expr(s.cond)}) ${inline(s.cons, indent)}${s.alt ? ` else ${inline(s.alt, indent)}` : ''}`;
      case 'while': return `${indent}while (${expr(s.cond)}) {\n${indent}  await __host.tick();\n${stmt(s.body, indent + '  ') || `${indent}  ;`}\n${indent}}`;
      case 'do': return `${indent}do {\n${indent}  await __host.tick();\n${stmt(s.body, indent + '  ') || `${indent}  ;`}\n${indent}} while (${expr(s.cond)});`;
      case 'for': {
        let init = '';
        if (s.init?.kind === 'vardecl') {
          init = 'let ' + s.init.decls.map(d => `${d.name}${d.init ? ' = ' + expr(d.init) : d.kind === 'arrayvar' ? ' = []' : ' = 0'}`).join(', ');
        } else if (s.init?.kind === 'expr') init = expr(s.init.expr);
        const cond = s.cond ? expr(s.cond) : '';
        const post = s.post ? expr(s.post) : '';
        return `${indent}for (${init}; ${cond}; ${post}) {\n${indent}  await __host.tick();\n${stmt(s.body, indent + '  ') || `${indent}  ;`}\n${indent}}`;
      }
      case 'return': return `${indent}return${s.expr ? ' ' + expr(s.expr) : ''};`;
      case 'break': return `${indent}break;`;
      case 'continue': return `${indent}continue;`;
      default: throw new SketchError(`unsupported statement ${s.kind}`, s.line);
    }
  }
  function inline(s, indent) {
    if (s.kind === 'block') return stmt(s, indent).trimStart();
    return `{\n${stmt(s, indent + '  ') || `${indent}  ;`}\n${indent}}`;
  }

  for (const g of program.globals) {
    if (g.kind === 'func') {
      out.push(`async function ${g.name}(${g.params.join(', ')}) ${stmt(g.body, '  ')}`);
    } else {
      const d = g.decl;
      out.push(`${d.isConst ? 'const' : 'let'} ${d.name}${d.init ? ' = ' + expr(d.init) : d.kind === 'arrayvar' ? ' = []' : ' = 0'};`);
    }
  }
  out.push(`return async function(__running) {
    if (typeof setup === 'function') await setup();
    if (typeof loop === 'function') {
      while (__running()) {
        await loop();
        await __host.tick();
      }
    }
  };`);
  return out.join('\n');
}

/** Parse and compile Arduino source into an async runner function factory. */
export function compileSketch(source) {
  const tokens = tokenize(source);
  const parser = new Parser(tokens);
  const program = parser.parseProgram();
  if (!parser.functions.has('setup') && !parser.functions.has('loop')) {
    throw new SketchError('Add a setup() or loop() function so the board has something to run.');
  }
  const body = `const { ${LIB_NAMES.join(', ')} } = __host;\n` + generate(program, parser.functions);
  // Build an async function that receives the host API and returns the sketch runner.
  const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
  let factory;
  try {
    factory = new AsyncFunction('__host', body);
  } catch (e) {
    throw new SketchError(`could not compile sketch (${e.message})`);
  }
  return { factory, functions: [...parser.functions.keys()], globals: program.globals.filter(g => g.kind === 'var').map(g => g.decl.name) };
}

// ------------------------------------------------------------------ runtime
const DEFAULT_INPUTS = () => ({});

export class ArduinoRuntime {
  constructor({ boardId, boardType, pins, getPinVoltage, onModeChange, onSerial, onStatus }) {
    this.boardId = boardId;
    this.boardType = boardType;
    this.pins = pins;
    this.getPinVoltage = getPinVoltage;
    this.onModeChange = onModeChange;
    this.onSerial = onSerial;
    this.onStatus = onStatus;
    this.modes = {};
    this.pwm = {};
    this.running = false;
    this.startedAt = 0;
    this.serial = [];
    this.runner = null;
    this.runToken = 0;
    this.randomSeed = 1;
    this.lastRead = {};
  }
  alive() { return this.running; }
  startClock() { this.startedAt = performance.now(); }
  millis() { return Math.max(0, Math.round(performance.now() - this.startedAt)); }
  stop() { this.running = false; this.runToken++; }
  resetPins() {
    this.modes = {}; this.pwm = {};
    for (const pin of this.pins) this.modes[pin] = 'X';
    this.onModeChange(this.boardId, { ...this.modes }, {});
  }
  pinName(pin, analog = false) {
    if (typeof pin === 'string') {
      const s = pin.toLowerCase();
      if (this.pins.includes(s)) return s;
      if (s === 'led_builtin') return 'd13';
      return s;
    }
    const n = Number(pin);
    if (analog && n >= 14 && n <= 19) return `a${n - 14}`;
    if (!analog && n >= 14 && n <= 19) return `a${n - 14}`;
    if (Number.isFinite(n)) return `d${Math.round(n)}`;
    return String(pin);
  }
  setMode(pin, mode, pwm = undefined) {
    const p = this.pinName(pin);
    if (!this.pins.includes(p)) { this.print(`! pin ${pin} does not exist on this board`, true); return; }
    this.modes[p] = mode;
    if (pwm === undefined) delete this.pwm[p]; else this.pwm[p] = pwm;
    this.onModeChange(this.boardId, { ...this.modes }, { ...this.pwm });
  }
  print(text, err = false) {
    const line = String(text);
    this.serial.push({ text: line, err });
    if (this.serial.length > 400) this.serial.shift();
    this.onSerial?.(this.serial.slice());
  }
  readVoltage(pin) {
    const p = this.pinName(pin);
    const mode = this.modes[p];
    if (mode === 'H') return 5 * ((this.pwm[p] ?? 255) / 255);
    if (mode === 'L') return 0.15;
    // inputs (floating or INPUT_PULLUP) are read from the solved circuit
    const v = Number(this.getPinVoltage(this.boardId, p));
    return Number.isFinite(v) ? v : 0;
  }
  makeHost() {
    const self = this;
    return {
      delay: async ms => {
        const n = Math.max(0, Math.min(60000, Number(ms) || 0));
        const token = self.runToken;
        const end = performance.now() + n;
        // wait in small slices so Stop responds immediately
        for (;;) {
          if (!self.running || token !== self.runToken) throw new __StopSignal();
          const left = end - performance.now();
          if (left <= 0) break;
          await new Promise(r => setTimeout(r, Math.min(left, 20)));
        }
      },
      tick: async () => {
        if (!self.running) throw new __StopSignal();
        await new Promise(r => setTimeout(r, 0));
      },
    };
  }
  async run(source) {
    this.stop();
    const { factory } = compileSketch(source); // throws SketchError with a readable message
    this.serial = [];
    this._line = '';
    this.onSerial?.([]);
    this.randomSeed = 1;
    this.running = true;
    this.runToken++;
    this.startClock();
    this.resetPins();
    const host = this.makeHost();
    const lib = makeArduinoLib(this);
    let runner;
    try {
      runner = await factory.call(null, { ...host, ...lib, Serial: lib.Serial });
    } catch (e) {
      this.running = false;
      this.onStatus?.('error', e);
      throw e;
    }
    this.runner = runner;
    this.onStatus?.('running');
    try {
      await runner(() => this.running);
    } catch (e) {
      if (!(e instanceof __StopSignal) && e?.name !== 'StopSignal') {
        this.running = false;
        this.print(`Error: ${e?.message ?? String(e)}`, true);
        this.onStatus?.('error', e);
        return;
      }
    }
    if (this.running) { this.running = false; this.onStatus?.('done'); }
  }
}

class __StopSignal extends Error { constructor() { super('stopped'); this.name = 'StopSignal'; } }

function makeArduinoLib(rt) {
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const num = (v, d = 0) => { const n = Number(v); return Number.isFinite(n) ? n : d; };
  const pinName = p => rt.pinName(p);
  const serialText = (v, fmt) => {
    if (typeof v === 'string') return v;
    if (typeof v === 'boolean') return v ? '1' : '0';
    if (typeof v === 'number') {
      if (fmt === 'HEX') return (Math.round(v) >>> 0).toString(16).toUpperCase();
      if (fmt === 'BIN') return (Math.round(v) >>> 0).toString(2);
      if (fmt === 'OCT') return (Math.round(v) >>> 0).toString(8);
      if (fmt === 'DEC') return String(Math.round(v));
      if (!Number.isInteger(v)) return String(+v.toFixed(2));
      return String(v);
    }
    return String(v);
  };
  const Serial = {
    begin() {},
    print(v = '', fmt) { rt.print(serialText(v, fmt)); },
    println(v = '', fmt) { rt.print(serialText(v, fmt) + '\n'); },
    write(v) { rt.print(typeof v === 'number' ? String.fromCharCode(v) : String(v)); },
  };
  // Keep a line buffer so print() + println() assemble complete serial lines.
  rt._line = '';
  rt.print = text => {
    const parts = String(text).split('\n');
    for (let i = 0; i < parts.length; i++) {
      if (i > 0) { rt.serial.push({ text: rt._line, err: false }); rt._line = ''; }
      rt._line += parts[i];
    }
    if (rt.serial.length > 400) rt.serial.shift();
    rt.onSerial?.(rt.serial.concat(rt._line ? [{ text: rt._line, err: false, pending: true }] : []).slice(-400));
  };
  const lib = {
    HIGH: 1, LOW: 0, INPUT: 0, OUTPUT: 1, INPUT_PULLUP: 2, LED_BUILTIN: 13,
    A0: 'a0', A1: 'a1', A2: 'a2', A3: 'a3', A4: 'a4', A5: 'a5',
    DEC: 10, HEX: 16, OCT: 8, BIN: 2,
    PI: Math.PI, TWO_PI: Math.PI * 2, HALF_PI: Math.PI / 2, DEG_TO_RAD: Math.PI / 180, RAD_TO_DEG: 180 / Math.PI,
    pinMode(pin, mode) {
      const n = num(mode, 1);
      if (n === 1) rt.setMode(pin, 'L');            // OUTPUT starts LOW
      else if (n === 2) rt.setMode(pin, 'P');       // INPUT_PULLUP
      else rt.setMode(pin, 'X');                    // INPUT / floating
    },
    digitalWrite(pin, value) { rt.setMode(pin, value ? 'H' : 'L'); },
    digitalRead(pin) { return rt.readVoltage(pin) > 2.5 ? 1 : 0; },
    analogRead(pin) { return Math.round(clamp(rt.readVoltage(pin) / 5, 0, 1) * 1023); },
    analogWrite(pin, value) {
      const d = Math.round(clamp(num(value), 0, 255));
      rt.setMode(pin, 'H', d);
    },
    millis: () => rt.millis(),
    micros: () => rt.millis() * 1000,
    tone(pin, freq, duration) {
      rt.setMode(pin, 'H');
      if (duration && Number.isFinite(Number(duration))) {
        // non-blocking turn-off on the current run
        const token = rt.runToken;
        setTimeout(() => { if (rt.running && rt.runToken === token) rt.setMode(pin, 'L'); }, Math.max(0, Number(duration)));
      }
    },
    noTone(pin) { rt.setMode(pin, 'L'); },
    map: (x, inMin, inMax, outMin, outMax) => {
      if (inMax === inMin) return outMin;
      return Math.round((x - inMin) * (outMax - outMin) / (inMax - inMin) + outMin);
    },
    constrain: (x, a, b) => Math.min(Math.max(x, a), b),
    min: (a, b) => Math.min(a, b), max: (a, b) => Math.max(a, b),
    abs: Math.abs, sq: x => x * x, sqrt: Math.sqrt, pow: Math.pow, round: Math.round, floor: Math.floor, ceil: Math.ceil,
    random: (a, b) => {
      rt.randomSeed = (rt.randomSeed * 1664525 + 1013904223) >>> 0;
      const r = rt.randomSeed / 4294967296;
      if (b === undefined) return Math.floor(r * Math.max(0, a));
      return a + Math.floor(r * (b - a));
    },
    randomSeed: s => { rt.randomSeed = (Number(s) >>> 0) || 1; },
    bitRead: (x, b) => (x >> b) & 1,
    bitSet: (x, b) => x | (1 << b),
    bitClear: (x, b) => x & ~(1 << b),
    bitWrite: (x, b, v) => v ? (x | (1 << b)) : (x & ~(1 << b)),
    lowByte: x => x & 255, highByte: x => (x >> 8) & 255,
    int: x => Math.trunc(Number(x) || 0), float: x => Number(x) || 0, byte: x => (Number(x) || 0) & 255,
    char: x => typeof x === 'number' ? String.fromCharCode(x) : String(x)[0] ?? '', String: x => String(x), boolean: x => !!x,
    __sizeof: x => Array.isArray(x) ? x.length : (typeof x === 'string' ? x.length : 1),
  };
  lib.Serial = Serial;
  return lib;
}

/** Serial output as plain text lines (the pending line included). */
export function serialLines(items) {
  return (items ?? []).map(i => i.text).join('\n');
}
