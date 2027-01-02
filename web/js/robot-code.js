// How the robot writes Arduino code. Two things go in:
//
//   readHow(text)            what the sentence says about how it should behave: how often, how fast, for how long, which words, which limit
//   io                       what is wired to which pin: from the circuit the robot just made, or read from one that is on the bench (main.js)
//
// and sketchFor(wish, io, S) gives back the sketch. Like robot-builder.js it works from fixed rules, in this browser.

const WORDS = { once: 1, one: 1, une: 1, un: 1, twice: 2, two: 2, deux: 2, three: 3, trois: 3, four: 4, quatre: 4, five: 5, cinq: 5, six: 6, seven: 7, sept: 7, eight: 8, huit: 8, nine: 9, neuf: 9, ten: 10, dix: 10, 一: 1, 两: 2, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };
const N = `(\\d+(?:[.,]\\d+)?|${Object.keys(WORDS).filter(w => !/once|twice/.test(w)).join('|')}|half an?|an?)`;
const SECOND = '(milliseconds?|ms|seconds?|secondes?|secs?|s|minutes?|mins?|毫秒|秒|分钟?)(?![a-z])';
const number = w => (w == null ? NaN : /^half/.test(w) ? 0.5 : /^an?$/.test(w) ? 1 : WORDS[w] ?? +w.replace(',', '.'));
/** "2", "seconds" -> 2000; never shorter than a screen can show, never longer than ten minutes */
const millis = (n, unit) => Math.round(Math.min(600000, Math.max(20, number(n) * (/^m(s|illi)|^毫/.test(unit) ? 1 : /^m|^分/.test(unit) ? 60000 : 1000))));
const COLOR = /\b(red|green|blue|yellow|white|orange|purple|violet|pink|cyan)\b/g;

export function readHow(text) {
  // the first quote mark after a number means inches: 1.3" screen
  const raw = ` ${String(text).normalize('NFC').replace(/^([^"“«]*\d)["”]/, '$1 inch')} `, how = {};
  // what a screen should say comes first, so that its words are not taken for orders
  const quote = raw.match(/["“«]\s*([^"”»]{1,64}?)\s*["”»]|(?<![\p{L}\d])'([^']{1,64})'(?![\p{L}])/u)
    ?? raw.match(/\b(?:says?|saying|(?:shows?|displays?|prints?|writes?) the (?:words?|text|message)|qui dit|écrit)\s+(.{1,64}?)(?=\s+(?:when|if|while|on (?:the |a |an )?(?:lcd|oled|screen|display)|quand)\b|[.!?]?\s*$)/i);
  if (quote) how.text = (quote[1] ?? quote[2]).replace(/[^\x20-\x7e]/g, '').replace(/["\\]/g, '').trim().slice(0, 32);
  const s = (quote ? raw.replace(quote[0], ' ') : raw).toLowerCase(), find = re => s.match(new RegExp(re));

  let m = find(`${N}\\s*(?:times|fois|次)`), count = m ? number(m[1]) : /\btwice\b/.test(s) ? 2 : /\bonce\b/.test(s) ? 1 : 0;
  const rate = find(`(?:\\b(?:every|each|per|a|par|chaque)\\b|每)\\s*(?:${N}\\s*)?(?:other\\s*)?${SECOND}`), often = find(/(\d+)\s*hz\b/);
  if (often) how.period = Math.max(40, Math.round(1000 / +often[1]));
  else if (rate && count) { how.period = Math.max(40, Math.round(millis(rate[1] ?? 'a', rate[2]) / count)); count = 0; }      // three times a second
  else if (rate) how.period = millis(rate[1] ?? 'a', rate[2]);
  else if (/\b(fast|faster|quick(ly|er)?|rapid(ly|e)?|vite)\b|快/.test(s)) how.period = 250;
  else if (/\b(slow|slower|slowly|lente?(ment)?)\b|慢/.test(s)) how.period = 2000;
  if (count) how.times = Math.min(50, Math.max(1, Math.round(count)));

  const on = find(`\\bon (?:for )?${N}\\s*${SECOND}`), off = find(`\\boff (?:for )?${N}\\s*${SECOND}`), wait = find(`(?:\\b(?:wait|pause|then)\\b|等)[^,.]{0,12}?${N}\\s*${SECOND}`);
  const hold = on ?? find(`(?:\\b(?:for|during|pendant)\\b)\\s*${N}\\s*${SECOND}`) ?? find(`${N}\\s*${SECOND}\\s*(?:after|later|long|后)`);
  if (off) how.off = millis(off[1], off[2]);
  if (wait && !off) how.wait = millis(wait[1], wait[2]);
  if (hold) how.hold = millis(hold[1], hold[2]);

  // "the red LED blinks slowly and the green one fast": each color has a speed of its own
  const each = {};
  for (const bit of s.split(/\band\b|,|;|\bwhile\b|\bet\b/)) {
    const c = bit.match(COLOR), fast = /\b(fast|quick)/.test(bit), slow = /\bslow/.test(bit), every = bit.match(new RegExp(`every\\s*(?:${N}\\s*)?${SECOND}`));
    if (c?.length === 1 && (fast || slow || every)) each[c[0] === 'purple' ? 'violet' : c[0]] = every ? millis(every[1] ?? 'a', every[2]) : fast ? 250 : 2000;
  }
  if (new Set(Object.values(each)).size > 1) how.each = each;

  // "hotter than 25", "closer than 10 cm", "below 30"
  const less = find(`\\b(?:below|under|less than|lower than|closer than|nearer than|colder than|cooler than|darker than|quieter than|drier than|within|moins de)\\s*(\\d+)`), more = find(`\\b(?:wetter than|above|over|more than|higher than|hotter than|warmer than|farther than|further than|brighter than|louder than|greater than|plus de)\\s*(\\d+)`);
  if (less) how.limit = `value < ${less[1]}`; else if (more) how.limit = `value > ${more[1]}`;

  how.blink = /\bblink|\bflash|\bclignot|闪/.test(s);
  how.invert = /\b(turns?|switch(es)?|goes|go|shuts?|stays?) (it |them |the [a-z ]{1,20})?off (when|while|if)\b|\b(turn|switch|shut)s? off .{1,30}?(when|while|if)\b|\boff (when|while|if)\b|\bstops? (when|while|if)\b|\bunless\b/.test(s);
  how.tune = /\bsongs?\b|\bmelod|\btunes?\b|\bmusic|\bchanson|\bmélodie|\bmusique|音乐|歌|旋律/.test(s);
  how.steady = /\b(stays?|always|just|simply|keep|kept) (it )?on\b|\bturns? (it )?on\b|\ballume\b|常亮/.test(s);
  how.dice = /\bdice\b|\bdie\b|\brandom number|\bdés?\b à|骰子/.test(s);
  how.down = /count ?-?down|\bcountdown|\btimer\b|compte à rebours|倒计时/.test(s);
  how.clock = !how.down && /\bclock\b|\bstopwatch|\bchrono|\bhorloge|时钟|秒表/.test(s);
  how.count = !how.down && /\bcount(s|er|ing)?\b|\bhow many\b|\bcompte(ur|r)?\b|计数/.test(s);
  const from = how.down && (find(`(?:from|de|从)\\s*${N}(?:\\s*${SECOND})?`) ?? find(`${N}[- ]?${SECOND}`));
  if (from) how.from = millis(from[1], from[2] ?? 's');
  const angle = find(/(\d+)\s*(?:°|degrees?|degrés?|度)/);
  if (angle && !/\bhot|temperature|warm|\bcold|\bcool|celsius/.test(s)) how.angle = Math.min(180, +angle[1]);
  // does it say anything at all about what should happen? Then a sentence without parts still makes sense for a circuit that is there
  how.any = ['blink', 'tune', 'steady', 'dice', 'down', 'clock', 'count', 'invert'].some(k => how[k]) || ['text', 'period', 'times', 'hold', 'off', 'angle', 'limit'].some(k => how[k] != null) || /\bfad|\bbreath|\bpulse|\bchas|\bturn|\bspin|\bsweep|\bbeep|\blight/.test(s);
  return how;
}

const num = pin => (/^a\d/.test(pin) ? pin.toUpperCase() : pin.replace(/^d/, ''));
const PWM = new Set(['d3', 'd5', 'd6', 'd9', 'd10', 'd11']);
// each song: its name, how long one beat lasts, its notes, and how many beats each of them gets
const PITCH = { G3: 196, A3: 220, B3: 247, C: 262, D: 294, E: 330, F: 349, G: 392, A: 440, B: 494, C5: 523, D5: 587, E5: 659, F5: 698, G5: 784 };
export const SONGS = {
  twinkle: ['Twinkle, twinkle', 300, 'C C G G A A G F F E E D D C', '1 1 1 1 1 1 2 1 1 1 1 1 1 2'],
  jingle: ['Jingle Bells', 130, 'E E E E E E E G C D E F F F F F E E E E D D E D G', '2 2 4 2 2 4 2 2 3 1 8 2 2 3 1 2 2 2 1 1 2 2 2 4 4'],
  birthday: ['Happy Birthday', 190, 'G G A G C5 B G G A G D5 C5 G G G5 E5 C5 B A F5 F5 E5 C5 D5 C5', '1 1 2 2 2 4 1 1 2 2 2 4 1 1 2 2 2 2 4 1 1 2 2 2 4'],
  joy: ['Ode to Joy', 180, 'E E F G G F E D C C D E E D D', '2 2 2 2 2 2 2 2 2 2 2 2 3 1 4'],
  lullaby: ['Lullaby', 230, 'E E G E E G E G C5 B A A G', '1 1 4 1 1 4 1 1 2 3 1 2 4'],
  mary: ['Mary Had a Little Lamb', 160, 'E D C D E E E D D D E G G', '2 2 2 2 2 2 4 2 2 4 2 2 4'],
  jacques: ['Frere Jacques', 170, 'C D E C C D E C E F G E F G', '2 2 2 2 2 2 2 2 2 2 4 2 2 4'],
  dingdong: ['Ding, dong', 250, 'E5 C5', '2 3'],
};
// Morse: . is short, - is long
const MORSE = { a: '.-', b: '-...', c: '-.-.', d: '-..', e: '.', f: '..-.', g: '--.', h: '....', i: '..', j: '.---', k: '-.-', l: '.-..', m: '--', n: '-.', o: '---', p: '.--.', q: '--.-', r: '.-.', s: '...', t: '-', u: '..-', v: '...-', w: '.--', x: '-..-', y: '-.--', z: '--..', 0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.' };
/** a word as a row of moments: x is on, _ is off */
const morse = text => `${text.toLowerCase().slice(0, 12).split(' ').map(w => [...w].map(c => MORSE[c]).filter(Boolean).map(c => [...c].map(k => (k === '-' ? 'xxx' : 'x')).join('_')).join('___')).filter(Boolean).join('_______')}_______`;

/** the lines that show a pattern; on: the name of the variable that must be true, or ''. beat: when a buzzer beeps along; step: how long to wait after them */
function patternOf({ pattern, morse: words }, leds, period, on) {
  const one = leds.length === 1, low = leds.every(l => l.low), H = low ? 'LOW' : 'HIGH', L = low ? 'HIGH' : 'LOW', dim = !low && leds.every(l => PWM.has(l.pin)), T = period;
  const at = one ? 'LED' : 'LEDS[i]', all = line => (one ? line : `for (int i = 0; i < COUNT; i++) ${line}`), when = x => all(`digitalWrite(${at}, ${on ? `${on} && (${x})` : x} ? ${H} : ${L});`), level = x => all(`analogWrite(${at}, ${on ? `${on} ? ${x} : 0` : x});`);
  const made = (lines, step = 20, more = {}) => ({ top: [], lines, step, ...more });
  switch (one && ['alternate', 'chase', 'fill'].includes(pattern) ? 'strobe' : pattern) {
    case 'twinkle': {
      if (one) return made(['// it sparkles: now and then it is off for a moment', when('random(4) > 0')], 120);
      const line = `digitalWrite(LEDS[random(COUNT)], random(3) ? ${H} : ${L});`;
      return made(on ? ['// they twinkle: one of them, chosen at random, changes', `if (${on}) ${line}`, `else ${all(`digitalWrite(LEDS[i], ${L});`)}`] : ['// they twinkle: one of them, chosen at random, changes', line], T ? Math.max(20, Math.round(T / 8)) : 60);
    }
    case 'flicker': return made(['// it flickers like a flame', dim ? level('random(50, 256)') : when('random(6) > 0')], 70);
    case 'fade': { const t = T ?? 3000, h = Math.round(t / 2); return dim ? made([`int glow = map(abs((int)(millis() % ${t}) - ${h}), 0, ${h}, 0, 255);       // up and down again`, level('glow')]) : made([when(`millis() % ${t} < ${h}`)]); }
    case 'alternate': return made(['// they take turns', when(`(millis() / ${T ? Math.max(50, Math.round(T / 2)) : 300} + i) % 2 == 0`)]);
    case 'chase': return made(['// one after another', when(`millis() / ${T ? Math.max(30, Math.round(T / leds.length)) : 120} % COUNT == i`)]);
    case 'fill': return made(['// one more at a time, until all of them are on', when(`millis() / ${T ? Math.max(40, Math.round(T / leds.length)) : 300} % (COUNT + 2) > i`)]);
    case 'strobe': { const t = T ?? 400; return made([when(`millis() % ${t} < ${Math.round(t / 2)}`)], 20, { beat: `millis() % ${t} < ${Math.round(t / 2)}` }); }
    case 'lightning': return made(['bool flash = random(100) < 8;       // a short flash, now and then', when('flash')], 50, { beat: 'flash' });
    case 'heartbeat': { const t = T ?? 1000; return made([`int beat = millis() % ${t};`, 'bool thump = beat < 120 || (beat > 250 && beat < 370);       // two beats, then a rest', when('thump')], 20, { beat: 'thump' }); }
    case 'morse': { const code = morse(words ?? 'SOS'); return made([`bool dot = CODE[millis() / 200 % ${code.length}] == 'x';`, when('dot')], 20, { top: [`// "${words ?? 'SOS'}" in Morse code: x is on and _ is off, 200 milliseconds each`, `const char CODE[] = "${code}";`], beat: 'dot' }); }
    default: return null;
  }
}

/**
 * wish: from understand(), with wish.how; S: the sensor, from INPUTS, or undefined
 * io: { button, high, sensor, flip, trig, echo, leds: [{ pin, low, color }], buzzer, motor, servo, screen: 'lcd' | 'oled' }; high: the button gives HIGH when pressed; flip: more light means a lower reading; low: the LED lights when its pin is LOW
 */
export function sketchFor(wish, io, S) {
  const { input } = wish, how = wish.how ?? {}, inc = [], top = [], fn = [], setup = [], read = [], act = [], idle = [], late = [];
  const level = !!S?.max, knob = input === 'pot', leds = io.leds ?? [], P = how.period ?? 1000;

  // ================================================================ what it reads
  if (input === 'pushbutton') {
    top.push(`const int BUTTON = ${num(io.button)};`);
    setup.push(io.high ? 'pinMode(BUTTON, INPUT);' : 'pinMode(BUTTON, INPUT_PULLUP);      // LOW while the button is held');
  } else if (input === 'hcsr04') {
    top.push(`const int TRIG = ${num(io.trig)};`, `const int ECHO = ${num(io.echo)};`); setup.push('pinMode(TRIG, OUTPUT);', 'pinMode(ECHO, INPUT);');
    read.push('digitalWrite(TRIG, HIGH);', 'delayMicroseconds(10);', 'digitalWrite(TRIG, LOW);', 'int value = pulseIn(ECHO, HIGH) / 58;       // centimetres');
  } else if (input) {
    if (io.sensor) top.push(`const int SENSOR = ${num(io.sensor)};`);
    if (S.code) { inc.push(...S.code.inc.map(x => `#include <${x}>`)); top.push(...S.code.top); setup.push(...S.code.start); read.push(...S.code.take); }
    else if (S.take) read.push(S.take);
    else if (S.raw) read.push(`int value = constrain(map(analogRead(SENSOR), ${S.raw[0]}, ${S.raw[1]}, 0, 100), 0, 100);       // 0 to 100 %`);
    else if (!level) setup.push('pinMode(SENSOR, INPUT);');
    else if (input === 'tmp36') read.push('int value = (analogRead(SENSOR) * 5.0 / 1023 - 0.5) * 100;   // degrees Celsius');
    else { const scale = `constrain(map(analogRead(SENSOR), ${{ pot: '0, 1023', mq2: '20, 920', ldr: '0, 614' }[input] ?? '0, 675'}, 0, 100), 0, 100)`; read.push(`int value = ${io.flip ? `100 - ${scale}` : scale};`); }
  }
  let when = S && (input === 'pushbutton' ? `digitalRead(BUTTON) == ${io.high ? 'HIGH' : 'LOW'}` : level && how.limit ? how.limit : S.when);
  const edge = S && (wish.toggle || how.count || how.dice || (how.times && !knob));           // it does something once, at the start of a press
  if (edge) {
    top.push('bool before = false;');
    if (wish.toggle) top.push('bool on = false;');
    read.push(`bool now = ${when};`, 'bool started = now && !before;       // true only at the start of each press', 'before = now;');
    if (wish.toggle) read.push('if (started) on = !on;'); else read.push('bool on = now;');
  } else if (S && !knob) read.push(`bool on = ${when};`);
  if (S && how.hold && !knob && !wish.toggle) {
    top.push('unsigned long until = 0;');
    read.push(`if (on) until = millis() + ${how.hold};       // stay on this long, in milliseconds`, 'on = millis() < until;');
  }
  if (S && how.invert && !knob) read.push('on = !on;       // the other way round');
  // ================================================================ a pattern of light: each line says what the LEDs do right now, so that other things can go on
  const pat = wish.pattern && leds.length && !wish.traffic && !knob && !how.times && !how.count ? patternOf(wish, leds, how.period, S ? 'on' : '') : null;
  if (pat) { top.push(...pat.top); }
  const blink = S && !knob && how.blink && !how.times && !pat;
  if (blink) read.push(`bool lit = on && millis() % ${P} < ${Math.round(P / 2)};`);
  const on = blink ? 'lit' : 'on';
  // the things that are switched on and off together, for blinking a number of times
  const all = { on: [], off: [] }, rest = { on: [], off: [] };       // rest: those with nothing of their own to do when there is no sensor

  // ================================================================ a screen
  const screen = io.screen, sings = !!(io.buzzer && how.tune);
  if (screen) {
    const lcd = screen === 'lcd', d = lcd ? 'lcd' : 'display', wide = lcd ? 16 : 10;
    inc.push('#include <Wire.h>', ...(lcd ? ['#include <LiquidCrystal_I2C.h>'] : ['#include <Adafruit_GFX.h>', '#include <Adafruit_SSD1306.h>']));
    top.unshift(lcd ? 'LiquidCrystal_I2C lcd(0x27, 16, 2);' : `Adafruit_SSD1306 display(128, ${io.low ? 32 : 64}, &Wire, -1);`);
    setup.push(...(lcd ? ['lcd.init();', 'lcd.backlight();'] : ['display.begin(SSD1306_SWITCHCAPVCC, 0x3C);', 'display.setTextSize(2);', 'display.setTextColor(SSD1306_WHITE);']));
    const clear = lcd ? ['lcd.clear();'] : ['display.clearDisplay();', 'display.setCursor(0, 0);'], show = lcd ? [] : ['display.display();'], line2 = lcd ? 'lcd.setCursor(0, 1);' : `display.setCursor(0, ${io.low ? 16 : 24});`, put = x => `${d}.print(${x});`;
    /** words on one or two lines, broken between words */
    const words = t => { if (t.length <= wide) return [put(`"${t}"`)]; const cut = t.lastIndexOf(' ', wide), at = cut > 0 ? cut : wide; return [put(`"${t.slice(0, at)}"`), line2, put(`"${t.slice(at).trim().slice(0, wide)}"`)]; };
    if (wish.pick && S) {
      const [name, ...of] = wish.pick;
      top.push(`const char* CHOICES[] = {${of.map(x => `"${x}"`).join(', ')}};`, 'int number = -1;       // nothing chosen yet'); setup.push('randomSeed(analogRead(A3));');
      act.push(`if (started) number = random(${of.length});`, ...clear, put(`"${name}:"`), line2, `if (number < 0) ${put('"Press!"')}`, `else ${put('CHOICES[number]')}`, ...show);
    } else if (how.dice && S) { top.push('int number = 0;'); setup.push('randomSeed(analogRead(A3));'); act.push('if (started) number = random(1, 7);       // 1 to 6', ...clear, put('"Dice:"'), line2, put('number'), ...show); }
    else if (how.count && S) { top.push('int count = 0;'); act.push('if (started) count++;', ...clear, put(`"${S.name}:"`), line2, put('count'), ...show); }
    else if (how.text && S && !level) act.push(...clear, 'if (on) {', ...words(how.text).map(l => `  ${l}`), '}', ...show);
    else if (S) act.push(...clear, ...(level ? [put(`"${S.name}: "`), put('value'), put(`"${S.unit}"`), line2] : [put(`"${S.name}"`), line2]), ...(how.text ? [`if (on) ${put(`"${how.text.slice(0, wide)}"`)}`] : knob ? [] : [put('on ? "ON" : "off"')]), ...show);
    if (how.text) idle.push(...clear, ...words(how.text), ...show);
    else if (how.clock) idle.push('unsigned long seconds = millis() / 1000;       // since it was switched on', ...clear, put('"Time:"'), line2, put('seconds / 3600'), put('":"'), put('seconds / 60 % 60 / 10'), put('seconds / 60 % 10'), put('":"'), put('seconds % 60 / 10'), put('seconds % 10'), ...show);
    else if (how.down) idle.push(`long left = ${Math.round((how.from ?? how.hold ?? how.period ?? 10000) / 1000)} - (long)(millis() / 1000);`, ...clear, put('"Countdown:"'), line2, 'if (left > 0) ' + put('left'), 'else ' + put('"Time is up!"'), ...show);
    else idle.push(...clear, put('"Seconds:"'), line2, put('millis() / 1000'), ...show);
  }

  // ================================================================ LEDs
  if (leds.length) {
    const low = leds.every(l => l.low), HIGH = low ? 'LOW' : 'HIGH', LOW = low ? 'HIGH' : 'LOW', one = leds.length === 1, pwm = one && !low && PWM.has(leds[0].pin) && (knob || (!S && wish.fade));
    const set = (v, i = 'i') => (one ? `digitalWrite(LED, ${v});` : `digitalWrite(LEDS[${i}], ${v});`), every = v => (one ? set(v) : `for (int i = 0; i < COUNT; i++) ${set(v)}`);
    if (one) { top.push(`const int LED = ${num(leds[0].pin)};${low ? '       // lights up when the pin is LOW' : ''}`); setup.push('pinMode(LED, OUTPUT);'); }
    else { top.push(`const int LEDS[] = {${leds.map(l => num(l.pin)).join(', ')}};${leds.every(l => l.color) ? `       // ${leds.map(l => l.color).join(', ')}` : ''}`, `const int COUNT = ${leds.length};`); setup.push('for (int i = 0; i < COUNT; i++) pinMode(LEDS[i], OUTPUT);'); }
    all.on.push(every(HIGH)); all.off.push(every(LOW));
    const before = idle.length;
    const lamp = (i, ms) => [set(HIGH, i), `delay(${ms});`, set(LOW, i)], traffic = wish.traffic && leds.length === 3;
    // with something to read
    if (pat && S) { if (!sings) act.push(...pat.lines); }
    else if (pwm) act.push('analogWrite(LED, map(value, 0, 100, 0, 255));');
    else if (traffic && S && !knob) act.push(`${set('on ? LOW : HIGH', 2)}    // green until something happens`, 'if (on) {', ...[...lamp(1, 1000), ...lamp(0, 3000)].map(l => `  ${l}`), '}');
    else if (how.times && S && !knob) { /* see below: everything blinks together */ }
    else if (how.count && S && !one) { if (!screen) top.push('int count = 0;'), act.push('if (started) count = (count + 1) % (COUNT + 1);'); act.push('// one more LED for every press', every(`count > i ? ${HIGH} : ${LOW}`)); }
    else if (one || !level || how.limit || blink) act.push(every(`${on} ? ${HIGH} : ${LOW}`));
    else act.push(input === 'hcsr04' ? '// the closer it is, the more LEDs are lit' : '// the more it reads, the more LEDs are lit', every(input === 'hcsr04' ? `(${S.max} - value) * COUNT / ${S.max} >= i ? ${HIGH} : ${LOW}` : `value * COUNT / ${S.max} > i ? ${HIGH} : ${LOW}`));
    // and without
    const named = how.each && leds.some(l => how.each[l.color]);
    if (pat) { if (!sings) idle.push(...pat.lines); }
    else if (traffic) idle.push('// green, then yellow, then red', ...lamp(2, 3000), ...lamp(1, 1000), ...lamp(0, 3000));
    else if (pwm) { const wait = Math.max(3, Math.round(P / 102 * 1.5)); idle.push(`for (int b = 0; b <= 255; b += 5) { analogWrite(LED, b); delay(${wait}); }`, `for (int b = 255; b >= 0; b -= 5) { analogWrite(LED, b); delay(${wait}); }`); }
    else if (named && !one) { top.push(`const int PERIODS[] = {${leds.map(l => how.each[l.color] ?? P).join(', ')}};       // how long one blink of each takes`); idle.push(every(`millis() % PERIODS[i] < PERIODS[i] / 2 ? ${HIGH} : ${LOW}`)); late.push('delay(10);'); }
    else if (wish.chase && !one) idle.push('for (int i = 0; i < COUNT; i++) {', `  ${set(HIGH)}`, `  delay(${how.period ? Math.max(30, Math.round(P / leds.length)) : 120});`, `  ${set(LOW)}`, '}');
    else if (how.steady && !how.blink && !how.hold && !how.off && !how.times) idle.push(every(HIGH));
    if (idle.length === before && !pat) { rest.on.push(every(HIGH)); rest.off.push(every(LOW)); }
  }

  // ================================================================ a buzzer
  if (io.buzzer) {
    top.push(`const int BUZZER = ${num(io.buzzer)};`); setup.push('pinMode(BUZZER, OUTPUT);');
    if (sings) {
      const [name, beat, notes, beats] = SONGS[wish.song] ?? SONGS.twinkle, n = notes.split(' ').length, many = leds.length > 1;
      top.push(`// ${name}: each note in hertz, and how many beats it lasts`, `const int NOTES[] = {${notes.split(' ').map(k => PITCH[k]).join(', ')}};`, `const int BEATS[] = {${beats.split(' ').join(', ')}};`);
      fn.push('void playTune() {', `  for (int i = 0; i < ${n}; i++) {`, '    tone(BUZZER, NOTES[i]);',
        ...(pat ? [many ? '    for (int k = 0; k < COUNT; k++) digitalWrite(LEDS[k], (i + k) % 3 == 0 ? HIGH : LOW);       // the lights dance to it' : '    digitalWrite(LED, i % 2 == 0 ? HIGH : LOW);       // the light dances to it'] : []),
        `    delay(${beat} * BEATS[i]);`, '    noTone(BUZZER);', '    delay(40);', '  }', '}', '');
      act.push('if (on) playTune();', ...(pat ? pat.lines : []));
      if (pat) idle.push('playTune();', `for (int n = 0; n < ${Math.round(4000 / pat.step)}; n++) {       // then only the lights, for 4 seconds`, ...pat.lines.map(l => `  ${l}`), `  delay(${pat.step});`, '}'); else idle.push('playTune();', `delay(${how.wait ?? 2000});`);
    } else if (wish.pitch && level) {
      act.push(`if (value < ${S.max}) tone(BUZZER, map(value, 0, ${S.max}, 200, 1200));       // the pitch follows what it reads`, 'else noTone(BUZZER);');
    } else if ((wish.siren || pat) && !how.times && !knob) {
      const say = wish.siren ? 'tone(BUZZER, millis() / 400 % 2 ? 600 : 900);' : 'tone(BUZZER, 880);', gate = [S && 'on', !wish.siren && (pat.beat ?? (!S && 'millis() / 500 % 2'))].filter(Boolean).join(' && ');
      const lines = [gate ? `if (${gate}) ${say}` : say, ...(gate ? ['else noTone(BUZZER);'] : [])];
      act.push(...lines); idle.push(...lines); if (!pat) late.push('delay(20);');
    } else {
      for (const g of [all, rest]) { g.on.push('tone(BUZZER, 880);'); g.off.push('noTone(BUZZER);'); }
      if (knob) act.push('tone(BUZZER, map(value, 0, 100, 200, 2000));');
      else if (!how.times) act.push(`if (${on}) tone(BUZZER, 880);`, 'else noTone(BUZZER);');
    }
  }

  // ================================================================ things that move
  if (io.motor) {
    top.push(`const int MOTOR = ${num(io.motor)};`); setup.push('pinMode(MOTOR, OUTPUT);');
    act.push(knob && PWM.has(io.motor) ? 'analogWrite(MOTOR, map(value, 0, 100, 0, 255));' : 'digitalWrite(MOTOR, on ? HIGH : LOW);');
    idle.push(...(pat || (how.steady && !how.hold && !how.off) ? ['digitalWrite(MOTOR, HIGH);'] : ['digitalWrite(MOTOR, HIGH);', `delay(${how.hold ?? 2000});`, 'digitalWrite(MOTOR, LOW);', `delay(${how.off ?? how.wait ?? 2000});`]));
  }
  if (io.servo) {
    inc.unshift('#include <Servo.h>'); top.unshift('Servo arm;'); setup.push(`arm.attach(${num(io.servo)});`);
    act.push(knob ? 'arm.write(map(value, 0, 100, 0, 180));' : `arm.write(on ? ${how.angle ?? 120} : ${how.angle != null ? 0 : 20});`);
    if (pat && how.angle == null) idle.push(`arm.write(millis() / ${Math.round(P / 2)} % 2 ? 160 : 20);`);
    else idle.push(...(how.angle != null && !how.period ? [`arm.write(${how.angle});`, 'delay(200);'] : ['arm.write(20);', `delay(${Math.round(P / (how.period ? 2 : 1))});`, `arm.write(${how.angle ?? 160});`, `delay(${Math.round(P / (how.period ? 2 : 1))});`]));
  }

  // ================================================================ everything that only goes on and off blinks or beeps together
  if (pat && !sings) late.push(`delay(${screen ? 100 : pat.step});`);
  const [a, b] = [how.hold ?? Math.round(P / 2), how.off ?? Math.round(P / 2)];
  const blinks = n => [`for (int n = 0; n < ${n}; n++) {`, ...[...all.on, `delay(${Math.round(P / (how.period ? 2 : 4))});`, ...all.off, `delay(${Math.round(P / (how.period ? 2 : 4))});`].map(l => `  ${l}`), '}'];
  if (how.times && all.on.length) {
    if (S && !knob) act.push('if (started) {', ...blinks(how.times).map(l => `  ${l}`), '}');
    else if (!S) { for (let i = idle.length; i--;) if (/LED|BUZZER/.test(idle[i])) idle.splice(i, 1); idle.push(...blinks(how.times), `delay(${how.wait ?? how.off ?? 1500});`); }
  } else if (rest.on.length) idle.push(...rest.on, `delay(${a});`, ...rest.off, `delay(${b});`);

  const step = pat ? (screen ? 100 : pat.step) : 0, slow = screen ? 200 : 30, body = S ? [...read, '', ...act, `delay(${pat ? step : blink || (wish.siren && io.buzzer) ? 20 : slow});`] : [...idle, ...late, ...(idle.some(l => /delay\(|playTune/.test(l)) || late.length ? [] : [`delay(${slow});`])], tab = l => (l ? `  ${l}` : '');
  return ['// Written by the robot. Change it as you like.', ...inc, ...(inc.length ? [''] : []), ...top, '', ...fn, 'void setup() {', ...setup.map(tab), '}', '', 'void loop() {', ...body.map(tab), '}', ''].join('\n');
}
