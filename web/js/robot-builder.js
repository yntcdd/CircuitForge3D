// The robot builder: a sentence like "a button that lights three red LEDs" becomes a whole circuit: the parts, their places on a breadboard,
// the wires and the Arduino code. It works from the words alone, in this browser: nothing is sent anywhere, so it also works offline.
//
//   understand(text) -> { input, outputs, how, ... }     what was asked for
//   projectFor(text, wish) -> id                    a finished project from the gallery that fits better, such as a car or a keypad lock
//   compose(wish, layout) -> state                  the circuit, in the same form as a saved file
//
// main.js puts the circuit on the bench, tidies its wires and lets the robot (robot.js) build it.

import { reordered } from './schematic/geom.js';
import { readHow, sketchFor } from './robot-code.js';
import { explain, ANYTHING } from './robot-words.js';

const RED = '#e53935', BLACK = '#222222', SIGNALS = ['#f0b400', '#2e9e44', '#1e6fd9', '#ff7f00', '#8e44ad', '#0aa5a5', '#9c6b30'];
const ROW_Z = { a: 5.5, b: 4.5, c: 3.5, d: 2.5, e: 1.5, f: -1.5, g: -2.5, h: -3.5, i: -4.5, j: -5.5 };

// ================================================================ the words it knows, in English, French and Chinese
const COLORS = { red: /\bred\b|\brouges?\b|红/, green: /\bgreen\b|\bverte?s?\b|绿/, blue: /\bblue\b|\bbleue?s?\b|蓝/, yellow: /\byellow\b|\bamber\b|\bjaunes?\b|黄/, white: /\bwhite\b|\bblanc(he)?s?\b|白/, orange: /\borange\b|橙/, violet: /\bpurple\b|\bviolett?e?s?\b|紫/, pink: /\bpink\b|\broses?\b|粉/, cyan: /\bcyan\b|\bturquoise\b|\bteal\b|青/ };
const NUMBERS = [[/\b(two|deux|a pair of)\b|两|二/, 2], [/\b(three|trois)\b|三/, 3], [/\b(four|quatre)\b|四/, 4], [/\b(five|cinq)\b|五/, 5], [/\b(six)\b|六/, 6], [/\b(seven|sept)\b|七/, 7], [/\b(eight|huit)\b|八/, 8], [/\b(nine|neuf)\b|九/, 9], [/\b(ten|dix)\b|十/, 10], [/\b(a dozen|twelve|douze(aine)?)\b/, 12], [/\b(twenty|vingt)\b/, 20], [/\b(many|lots of|a bunch of|plein de)\b|很多/, 8]];

/** what it can sense with. read: the code that fills `value`; when: the test for "something is happening"; max: the largest value */
const INPUTS = {
  hcsr04: { say: /ultraso|distance|\bparking\b|how (far|close)|\b(closer|nearer|farther|further) than|hc-?sr04|超声|距离|\b(comes?|gets?|is|are|stands?|goes|too) (near|close)\b|\bnearby\b|\bapproach|\bproximity|\b(my|a|your) hand\b|\bwave (at|my|your)\b|\bproche\b|靠近|接近/, name: 'Distance', unit: ' cm', max: 100, when: 'value < 20', tip: 'Select the distance sensor and move something closer than 20 cm.' },
  tmp36: { say: /temperature|thermomet|\bhot(ter)?\b|\bheat|\bwarm|\bcold(er)?\b|\bcooler than|\bchaud|\bchaleur|\btmp ?36\b|温度|热|\bfever|\bboil(s|ing)\b|\bfreez(es|ing)\b|\bweather\b|\bcelsius|\bfahrenheit|\boven\b|\bsummer\b|\bfroid|冷|天气/, name: 'Temp', unit: ' C', max: 50, when: 'value > 30', tip: 'Select the temperature sensor and make it warmer than 30 °C.' },
  soil: { say: /\bsoil\b|moisture|\bplants?\b|\bdry\b|humidité du sol|\bplantes?\b|土壤|植物|\bthirsty\b|\bgarden|\bflowers?\b|\bwetter|\bhumid(ity)?\b|\bjardin|\bfleurs?\b|花园|湿度/, name: 'Soil', unit: '%', max: 100, when: 'value < 35', tip: 'Select the soil sensor and make the soil drier than 35 %.' },
  mq2: { say: /\bgas\b|\bsmoke\b|\bmq-?2\b|\bgaz\b|\bfumée|气体|烟|\bsmok(e|es|ing)\b|\bfarts?\b|\bstinks?\b|\bstinky\b|\bsmells?\b|\bfumes\b|\bair quality|空气/, name: 'Gas', unit: '%', max: 100, when: 'value > 50', tip: 'Select the gas sensor and raise the gas above 50 %.' },
  sound: { say: /\bsound (sensor|level|meter)|\bloud|\bquieter|\bclap|\bnoise|microphone|\bbruit\b|噪音|声音传感|麦克风|\bbarks?\b|\bbarking\b|\bcr(y|ies|ying)\b|\bshouts?\b|\bscreams?\b|\bwhistles?\b|\bsnor(e|es|ing)\b|\b(my|a|your|the) voice\b|\b(talks?|talking|yells?|yelling)\b|\bsnap (my |your )?fingers|\bapplau|(?<!\b(i|we|can|could|to) )\bhears?\b|\bknocks?\b|\baboie|\bsiffle|\bpleure|拍手|哭|叫|吵/, name: 'Sound', unit: '%', max: 100, when: 'value > 70', tip: 'Select the sound sensor and make it louder than 70 %.' },
  pir: { say: /\bmotion|\bpir\b|\bmovement|\bburglar|\bintruder|someone (moves|walks|comes)|\bmouvement|运动|人体|\bthie(f|ves)\b|\bsteals?\b|\bstealing\b|\brobbers?\b|\bsneak|\bintrus|\bspy\b|\b(something|anything|someone|somebody|anyone|anybody|people|a person|cat|dog|animal|visitor|guest|mom|dad|mum|brother|sister|teacher|he|she) (moves?|walks?|comes?|enters?|passes|goes|is (here|there|in|at)|steals?|arrives?)|\b(enters?|walks? (in|by|past)|comes? (in|home))\b|\bvoleur|\bquelqu'un|小偷|有人|移动/, name: 'Motion', when: 'digitalRead(SENSOR) == HIGH', tip: 'Select the motion sensor and make something move.' },
  captouch: { say: /\btouch|\btactile|\btoucher|触摸|\btap(s|ped|ping)?\b|\bpet(ting)? (it|the|my)\b|\bhugs?\b|\bpokes?\b|\btickles?\b|\bmy finger\b/, name: 'Touch', when: 'digitalRead(SENSOR) == HIGH', tip: 'Press Simulate, then hold the touch sensor.' },
  ir: { say: /\bobstacle|\binfrared|\binfrarouge|红外|障碍/, name: 'Wall', when: 'digitalRead(SENSOR) == LOW', tip: 'Select the infrared sensor and put something in front of it.' },
  ldr: { say: /\bdark|\bbrighter than|\bnight ?-?light|\bphotoresist|\bldr\b|light sensor|\bbrightness\b|\bdaylight|\bnuit\b|\bsombre|capteur de lumière|光敏|光线|天黑|夜灯|\bat night\b|\bnight ?time|\bnight ?fall|\bsun ?set|\bsundown|\bevening|\bbright(er)?\b(?! (red|green|blue|white|yellow|led|light))|\blight level|\bshadow|\bblack ?outs?\b|\ble soir\b|晚上|夜里/, name: 'Light', unit: '%', max: 100, when: 'value < 40', tip: 'Select the photoresistor and make the room darker.' },
  pot: { say: /\bwhen i (turn|twist|rotate)\b(?! (it|them|the \w+) o)|\bpotentiomet|\bknob|\bdial\b|\bdimmer|\bdimm|\bpot\b|\bturn(ing)? a\b|\bbouton rotatif|\bvariateur|旋钮|电位器|调光|\bsliders?\b|\bvolume\b|\badjust|\b(controls?|changes?|sets?) (the |its |how )?(speed|brightness|pitch|fast|bright)|\bturn(s|ed)? (it |them )?(up|down)\b|\bspeed control|\bmolette|\bréglable|调节|音量|滑块/, name: 'Knob', unit: '%', max: 100, when: 'value > 50', tip: 'Select the potentiometer and turn it.' },
  pushbutton: { say: /\bbuttons?\b|\bpress|\bdoorbell|\bpush\b|\bbouton|\bpoussoir|\bsonnette|按钮|按键|门铃|\bclick(s|ed)?\b|\bi (hit|tap)\b|\barcade\b|\btrigger(s|ed)?\b|\bon demand\b|\bappuie/, name: 'Button', when: 'digitalRead(BUTTON) == LOW', tip: 'Press Simulate, then hold the button.' },
};
const OUTPUTS = {
  traffic: /traffic|stop ?light|feux? (de circulation|tricolore)|红绿灯|交通灯/,
  lcd1602: /\blcd\b|\bdisplay|\bscreen\b|\bécran|\bshows?\b|\baffich|显示|屏/,
  oled096: /\boled\b/,
  servo: /\bservo|\bgate\b|\bbarrier|\bdoor\b(?!bell)|\bbarrière|\bporte\b|舵机|闸门/,
  fan: /\bfans?\b|\bventilat|风扇/,
  motor: /\bmotors?\b|\bmoteur|\bpumps?\b|\bpompe|电机|马达|水泵/,
  buzzer: /\bbuzz|\bbeep|\balarm|\bsiren|\bhorn\b|\bdoorbell|\bbell\b|\btone\b|\bmelod|\bmusic|\bspeaker|\bsonnerie|\balarme|\bsonnette|\bbip\b|蜂鸣|警报|铃|报警/,
  led: /\bleds?\b|\blights?\b(?! (sensor|level))|\blamps?\b|\bblink|\bflash|\blampes?\b|\blumières?\b(?! ambiante)|\bclignot|\bnight ?-?light|\bchas(e|er|ing)\b|\bknight rider|灯|闪/,
};
// softer words, which only count when nothing of that kind was named outright
const SOFT = {
  buzzer: /\brings?\b|\bringing\b|\bchimes?\b|\bsings?\b|\bsinging\b|\bhonks?\b|\balerts?\b|\bwarns?\b|\bnotif(y|ies)\b|\bsonne\b|\bklaxon|\bchante|响|唱/,
  led: /\bbulbs?\b|\bglow|\bshines?\b|\bshining\b|\blanterns?\b|\bneon\b|\billuminat|\bbright(er)? (red|green|blue|white|yellow)|\bbrille|\bampoules?\b|发光/,
  servo: /\blids?\b|\blevers?\b|\barms?\b|\bflaps?\b|\bflags?\b|\bwags?\b|\bswings?\b|\bopens\b|\bopen (it|a|the|my)\b|\bcloses\b|\bdoors\b|\bwindows?\b|\bblinds\b|\bcurtains?\b|\bclaws?\b|\bgrippers?\b|\btail\b|\bouvre|\bcouvercle|\bdrapeau|盖子|手臂|旗|开门/,
  fan: /\bblows?\b|\bblowing\b|\bbreeze\b|\bcools? (me|it|us|my|the|down)\b|\bcooling\b|\bhélice|空调|螺旋桨/,
  motor: /\bspins?\b|\bspinning\b|\bspinner|\brotat|\bwheels?\b|\bvibrat|\bengines?\b|\btourne|旋转|转动/,
  lcd1602: /\btells? me\b|\bwrites?\b|\bprints?\b|\bmessages?\b|\bsigns?\b|\bmonitors?\b|\bmeasures?\b|\bmeasuring\b|\bécrit|\bmesure|测量/,
};
// parts it knows by name but cannot build with yet: it says so instead of leaving them out in silence
const OTHERS = { Relay: /\brelays?\b|\brelais\b|继电器/, Joystick: /joystick|摇杆/, Keypad: /keypad|键盘/, 'Stepper motor': /stepper|步进/, RFID: /\brfid\b/, Bluetooth: /bluetooth|蓝牙/, 'RGB LED': /\brgb\b/, 'RGB LED strip': /neopixel|ws2812/, '7-segment display': /7.?seg|seven.?seg|数码管/, 'Flame sensor': /\bflames?\b|\bfire\b|火焰/, 'Rain sensor': /\brain\b|\bpluie\b|雨/, GPS: /\bgps\b/, Solenoid: /solenoid/, Camera: /\bcamera\b|摄像/, 'Wi-Fi': /wi-?fi/ };

/** what a sentence asks for, or null when it names nothing that can light up, move, sound or be read */
export function understand(text) {
  const idea = explain(text), said = idea.text;
  let s = ` ${said.toLowerCase()} `.replace(/servo[ -]?(motor|moteur)/g, 'servo');
  const how = readHow(said), left = Object.keys(OTHERS).filter(k => OTHERS[k].test(s));
  if (how.text) s = s.replace(how.text.toLowerCase(), ' ');
  for (const k of left) s = s.replace(new RegExp(OTHERS[k].source, 'g'), ' ');
  how.period ??= idea.period;
  if (idea.song) how.tune = true;
  const warm = /\bwarm white\b|\bblanc chaud\b|暖白/.test(s);
  if (warm) s = s.replace(/\b(warm white|blanc chaud)\b|暖白/g, ' ');
  const colors = [...(warm ? ['warmwhite'] : []), ...Object.keys(COLORS).filter(c => COLORS[c].test(s))];
  let input = Object.keys(INPUTS).find(k => INPUTS[k].say.test(s)) ?? null;
  const has = k => OUTPUTS[k].test(s), traffic = has('traffic'), outputs = [];
  const plain = /\b(without|no|sans) (an? |any |une? )?(arduino|code|board|computer|carte)|\bbatter(y|ies)\b|\bpile\b|不用(编程|代码|arduino)|电池/.test(s) && (!input || input === 'pushbutton');
  const oled = has('oled096'), hard = ['servo', 'fan', 'motor'].some(has), soft = k => !has(k) && SOFT[k].test(s);
  const works = k => (['servo', 'fan', 'motor'].includes(k) ? has(k) || (!hard && ['servo', 'fan', 'motor'].find(soft) === k) : has(k) || soft(k));
  const show = oled || has('lcd1602');
  if (works('led') || traffic || colors.length || (idea.pattern && !['buzzer', 'servo', 'fan', 'motor'].some(works))) outputs.push('led');
  for (const k of ['buzzer', 'servo', 'fan', 'motor']) if (works(k) && !(k === 'motor' && works('fan'))) outputs.push(k);
  if (show || (!outputs.length && soft('lcd1602'))) outputs.push(oled ? 'oled096' : 'lcd1602');
  const named = outputs.length;                                                      // how many things it was told to work
  if (how.tune && !outputs.includes('buzzer')) outputs.push('buzzer');
  if ((how.dice || (how.count && !outputs.includes('led'))) && !input) input = 'pushbutton';
  const morse = idea.pattern === 'morse';                                            // its words are blinked, not shown
  if (((how.text && !morse) || how.clock || how.down || how.dice || (how.count && !outputs.includes('led'))) && !outputs.some(o => /lcd|oled/.test(o)) && !plain) outputs.push('lcd1602');
  if (!input && !outputs.length) return null;
  if (!outputs.length) outputs.push(INPUTS[input].max && input !== 'pot' ? 'lcd1602' : 'led');           // only a sensor was named: show what it says
  // how many LEDs: "3 red LEDs", "three LEDs", "a red and a green LED"
  let leds = 0, asked = 0;
  if (outputs.includes('led')) {
    const digit = s.match(/(?<!\d|from )(\d+)\s*(?:个|盏|颗)?\s*(?:[a-zé]+\s+){0,2}(?:leds?\b|lights?\b|lamps?\b|灯)/), word = NUMBERS.find(([re]) => re.test(s));
    asked = digit ? +digit[1] : word && new RegExp(`(?:${word[0].source})[^,.]{0,14}?(?:\\bleds?\\b|\\blights\\b|\\blamps\\b|\\blampes\\b|灯)`).test(s) ? word[1] : 0;
    leds = traffic ? 3 : asked || (idea.leds ? Math.max(idea.leds, colors.length) : 0) || (/chas(e|er|ing)|knight rider/.test(s) ? 6 : /\bleds\b|\blights\b/.test(s) && colors.length < 2 && !/\b(a|an|one|une?) [a-z]* ?led/.test(s) ? 3 : 1);
    leds = Math.max(1, colors.length, Math.min(8, leds));
  }
  return {
    input, outputs, leds, asked, told: colors.length > 0, traffic, plain, left, how, named, said, pattern: traffic ? undefined : idea.pattern, song: idea.song ?? idea.tune, siren: idea.siren, pick: idea.pick, pitch: idea.pitch,
    morse: morse ? how.text || 'SOS' : undefined,
    colors: traffic ? ['red', 'yellow', 'green'] : colors.length ? colors : idea.colors ? idea.colors : leds > 1 ? ['red', 'yellow', 'green', 'blue'] : ['red'],
    fade: /\bfad(e|es|ing)|\bbreath|\bpulse|\bfondu|呼吸|渐/.test(s), chase: /chas(e|er|ing)|knight rider|one after|流水/.test(s) || leds > 3,
    toggle: /\btoggle|\bon and off|\bswitch(es)? (it )?on|\bbascul|切换|开关/.test(s) && input && !INPUTS[input].max,
  };
}

// what it cannot put together by itself but the gallery has a tested project for. sure: the word alone settles it; the others only count
// when the sentence names nothing that the robot can build with
const PROJECTS = [
  ['quadcopter', /\bdrones?\b|quad ?copter|\bquadri|无人机/, true], ['radio-car', /(remote|radio|\brc\b|télécommand).{0,20}\b(car|voiture)|\b(car|voiture)\b.{0,30}(remote|radio|télécommand)|遥控车/, true],
  ['keypad-lock', /key ?pad|\bclavier\b|(code|combination|password) (door )?lock|键盘|密码锁/, true], ['card-door', /\brfid\b|\b(key ?)?card (door|lock|reader)|刷卡/, true], ['bluetooth-mood-light', /bluetooth|蓝牙/, true],
  ['joystick-oled', /joystick|摇杆/, true], ['stepper-turntable', /stepper|turntable|pas à pas|步进/, true], ['touch-lamp', /neopixel|ws2812|\b(led|light) strips?\b|\brainbow|灯带/, true],
  ['arduino-rgb-mixer', /\brgb\b|(changes?|mix(es|ing)?|cycles?) (through )?(its |the )?colou?rs?/, true], ['led-matrix-pulse', /matrix|点阵/, true], ['four-digit-runner', /(4|four).{0,3}digit/, true], ['arduino-digit-counter', /7.?seg|seven.?seg|sept segments|数码管/, true],
  ['timer-555-flasher', /\b555\b/, true], ['four-bit-adder', /\badder\b|adding machine|加法器/, true], ['mini-voltmeter', /volt ?met|电压表/, true], ['mini-ammeter', /\bam(p|per|pere)? ?-?meter|电流表/, true],
  ['plant-waterer', /water(s|ing)? (the |my |a )?(plant|flower)|plant water|arros|浇花|浇水/, true], ['reaction-timer', /\breaction\b|\bgames?\b|\bjeu\b|游戏/],
  ['robot-car', /\bcars?\b|\brobots?\b|\brover|\bvehicle|\bvoiture|小车|机器人/], ['keypad-lock', /\block\b|\bserrure|锁/],
];
/** the gallery project that fits the sentence better than what the robot can put together itself, or null */
export function projectFor(text, wish) {
  const s = ` ${(wish?.said ?? explain(text).text).toLowerCase().normalize('NFC')} `.replace(/["“«][^"”»]*["”»]/g, ' ');
  return PROJECTS.find(([, say, sure]) => say.test(s) && (sure || !wish?.named))?.[0] ?? null;
}

// ================================================================ the circuit
// the legs of each part from its middle, in holes, at rot 0; wide: how many columns its body covers; back: it lies better turned half round
export const SHAPES = {
  pushbutton: { pins: { '1a': [-1, 1.5], '1b': [-1, -1.5], '2a': [1, 1.5], '2b': [1, -1.5] }, wide: 4 }, pot: { pins: { end1: [-1, 1], wiper: [0, 1], end2: [1, 1] }, wide: 5 }, ldr: { pins: { p1: [-1, 0], p2: [1, 0] }, wide: 3 },
  resistor: { pins: { p1: [-2, 0], p2: [2, 0] }, wide: 5 }, led: { pins: { anode: [0.5, 0], cathode: [-0.5, 0] }, wide: 3 }, tmp36: { pins: { vcc: [-1, 0], out: [0, 0], gnd: [1, 0] }, wide: 4 },
  pir: { pins: { vcc: [-1, 0], out: [0, 0], gnd: [1, 0] }, wide: 6 }, hcsr04: { pins: { vcc: [-1.5, 0], trig: [-0.5, 0], echo: [0.5, 0], gnd: [1.5, 0] }, wide: 10 }, soil: { pins: { vcc: [-1, 0], gnd: [0, 0], out: [1, 0] }, wide: 6, back: true },
  sound: { pins: { vcc: [-1, 0], gnd: [0, 0], out: [1, 0] }, wide: 6 }, captouch: { pins: { vcc: [-1, 0], gnd: [0, 0], out: [1, 0] }, wide: 6 }, ir: { pins: { vcc: [-1, 0], gnd: [0, 0], out: [1, 0] }, wide: 6 },
  mq2: { pins: { vcc: [-2, 0], gnd: [-1, 0], do: [0, 0], ao: [1, 0] }, wide: 7 }, buzzer: { pins: { pos: [1.5, 0], neg: [-1.5, 0] }, wide: 6 }, abuzzer: { pins: { pos: [1.5, 0], neg: [-1.5, 0] }, wide: 6 },
  lcd1602: { pins: { vcc: [-1.5, 0], gnd: [-0.5, 0], sda: [0.5, 0], scl: [1.5, 0] }, wide: 10 }, oled096: { pins: { vcc: [-1.5, 0], gnd: [-0.5, 0], sda: [0.5, 0], scl: [1.5, 0] }, wide: 6 },
  mosfet: { pins: { g: [0, 0], d: [1, 0], s: [-1, 0] }, wide: 4 }, diode: { pins: { anode: [-2, 0], cathode: [2, 0] }, wide: 5 }, switch: { pins: { left: [-1, 0], common: [0, 0], right: [1, 0] }, wide: 4 },
};
const round = v => +v.toFixed(3), turned = ([x, z], rot) => (rot === 2 ? [-x, -z] : [x, z]);

/** a breadboard that hands out places from left to right, in its near and its far half */
function bench(layout, wide) {
  const first = wide ? 1 : 16, last = wide ? 60 : 45, parts = [], wires = [], used = new Set(), next = { near: first + 1, far: first + 1 };
  let id = 1;
  const board = id++;
  parts.push({ id: board, type: wide ? 'breadboard' : 'halfboard', x: 0, z: 0, rot: 0, props: {} });
  const hole = key => ({ kind: 'hole', board, hole: key });
  const add = (type, x, z, rot = 0, props = {}) => { const p = { id: id++, type, x: round(x), z: round(z), rot, props: reordered(type) ? { ...props, pinout: 2 } : props }; parts.push(p); return p; };      // 2: with its legs in the order of the real part
  /** put a part in, its leftmost leg in this column; gives back which strip each leg is in */
  function plug(type, col, row, { rot = 0, props = {} } = {}) {
    const pins = Object.entries(SHAPES[type].pins).map(([n, at]) => [n, turned(at, rot)]), x0 = Math.min(...pins.map(p => p[1][0])), z0 = Math.max(...pins.map(p => p[1][1]));
    const p = add(type, col - 30.5 - x0, ROW_Z[row] - z0, rot, props), legs = {};
    for (const [n, [x, z]] of pins) { const c = Math.round(p.x + x + 30.5), r = Object.keys(ROW_Z).find(k => Math.abs(ROW_Z[k] - p.z - z) < 0.1); if (c < first || c > last || !r) return { full: true }; used.add(`${r}${c}`); legs[n] = { col: c, half: 'abcde'.includes(r) ? 'near' : 'far' }; }
    return { part: p, legs };
  }
  /** columns of its own for a part */
  const room = (half, n) => { const c = next[half]; next[half] += n + 1; return c; };
  /** an open hole in a strip */
  const inStrip = ({ col, half }) => { const key = [...(half === 'near' ? 'abcde' : 'jihgf')].map(r => `${r}${col}`).find(k => !used.has(k)); used.add(key); return hole(key); };
  const rails = layout.holes.filter(h => /^[FN][pn]\d/.test(h.key) && (wide || Math.abs(h.x) < 14.6));
  const inRail = (rail, x) => { const h = rails.filter(h => h.key.startsWith(rail) && !used.has(h.key)).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0]; used.add(h.key); railed.add(rail); return hole(h.key); };
  const railed = new Set(), end = e => (e.col ? inStrip(e) : { kind: 'pin', part: e[0], pin: e[1] });
  const wire = (a, b, color) => { wires.push({ id: 1000 + wires.length, a, b, color, joints: [] }); };
  const power = (leg, plus) => wire(inStrip(leg), inRail((leg.half === 'near' ? 'N' : 'F') + (plus ? 'p' : 'n'), leg.col - 30.5), plus ? RED : BLACK);
  return {
    parts, wires, add, plug, room, end, wire, power, inRail,
    right: wide ? 31 : 16, left: wide ? -31 : -16,
    full: () => next.near > last + 2 || next.far > last + 2,
    /** where a part's columns end, so that both halves stay clear of a part that lies across the middle */
    level() { next.near = next.far = Math.max(next.near, next.far); },
    /** the supply on the far rails, and a pair of wires to the near ones when something there needs them */
    supply(pos, neg, x) {
      if (railed.has('Fp') || railed.has('Np')) wire(pos, inRail('Fp', x), RED);        // LEDs on pins need no 5 V
      if (railed.has('Fn') || railed.has('Nn')) wire(neg, inRail('Fn', x), BLACK);
      const edge = (last - 30.5) - 0.5;
      if (railed.has('Np')) wire(inRail('Fp', edge), inRail('Np', edge), RED);
      if (railed.has('Nn')) wire(inRail('Fn', edge), inRail('Nn', edge), BLACK);
    },
  };
}

/** builds what was understood: { state, tip, parts: [types] } */
export function compose(wish, layout) {
  const least = wish.traffic || !wish.leds ? wish.leds : Math.max(1, Math.min(wish.leds, 3));       // as many as fit; main.js says so when that is fewer than asked
  for (let leds = wish.leds; leds >= least; leds--) {
    for (const wide of [false, true]) { const made = (wish.plain ? withBattery : withArduino)({ ...wish, leds }, bench(layout, wide)); if (made) return made; }
  }
  return null;
}
const done = (b, tip) => ({ state: { version: 3, parts: b.parts, wires: b.wires }, tip, types: b.parts.map(p => p.type) });
/** an LED with its resistor: the current comes in at `from` and leaves at the − rail */
function light(b, color, ohms = 330) {
  const col = b.room('near', 6), r = b.plug('resistor', col, 'd', { props: { ohms } }), l = b.plug('led', col + 4, 'b', { rot: 2, props: { color } });
  if (r.full || l.full) return null;
  b.power(l.legs.cathode, false);
  return r.legs.p1;
}

/** no computer: a 9 V battery, a switch or a button, and what it turns on */
function withBattery(wish, b) {
  const pressed = wish.input === 'pushbutton', type = pressed ? 'pushbutton' : 'switch', cut = b.plug(type, b.room('near', SHAPES[type].wide), pressed ? 'e' : 'c', { props: pressed ? {} : { slide: 'right' } });
  if (cut.full) return null;
  b.level();
  const [from, to] = pressed ? [cut.legs['1a'], cut.legs['2a']] : [cut.legs.common, cut.legs.right], outs = wish.outputs.filter(o => o === 'led' || o === 'buzzer');
  if (!outs.length) outs.push('led');
  b.power(from, true);
  const feed = leg => b.wire(b.end(to), b.end(leg), SIGNALS[0]);
  // one strip has room for four wires: more LEDs are fed one from the other
  let last = null;
  const chain = leg => { b.wire(b.end(last ?? to), b.end(leg), SIGNALS[0]); last = leg; };
  for (let i = 0; i < (outs.includes('led') ? wish.leds : 0); i++) { const leg = light(b, wish.colors[i % wish.colors.length], 470); if (!leg) return null; chain(leg); }
  if (outs.includes('buzzer')) { const z = b.plug('abuzzer', b.room('far', 6) + 1, 'h', { rot: 2 }); if (z.full) return null; feed(z.legs.pos); b.power(z.legs.neg, false); }
  if (b.full()) return null;
  const bat = b.add('battery', b.left - 8, 0);
  b.supply({ kind: 'pin', part: bat.id, pin: 'pos' }, { kind: 'pin', part: bat.id, pin: 'neg' }, b.left);
  return done(b, pressed ? 'Press Simulate, then hold the button.' : 'Click the switch to turn it off and on.');
}

/** an Arduino Uno that reads one thing and works the others. io: what ends up on which pin, for the code */
function withArduino(wish, b) {
  const { input, outputs } = wish, uno = b.add('arduino', 0, -24, 2), S = INPUTS[input], pin = n => ({ kind: 'pin', part: uno.id, pin: n }), io = { leds: [] };
  let n = 0;
  const signal = (leg, p) => { b.wire(b.end(leg), pin(p), SIGNALS[n++ % SIGNALS.length]); return p; };

  // ---- what it reads
  if (input) {
    const shape = SHAPES[input], far = b.room('far', shape.wide), inset = Math.floor((shape.wide - (input === 'mq2' ? 4 : ['hcsr04'].includes(input) ? 4 : 3)) / 2);
    if (input === 'pushbutton') {
      const p = b.plug('pushbutton', far, 'e'); if (p.full) return null;
      b.level(); io.button = signal(p.legs['1b'], 'd2'); b.power(p.legs['2b'], false);
    } else if (input === 'ldr') {
      const p = b.plug('ldr', far, 'h'), r = b.plug('resistor', b.room('far', 3) - 2, 'g', { props: { ohms: 10000 } }); if (p.full || r.full) return null;
      b.power(p.legs.p1, true); io.sensor = signal(p.legs.p2, 'a0'); b.power(r.legs.p2, false);
    } else {
      const p = b.plug(input, far + inset, input === 'pot' ? 'g' : input === 'soil' ? 'g' : 'h', { rot: shape.back ? 2 : 0 }); if (p.full) return null;
      const L = p.legs;
      b.power(L.vcc ?? L.end2, true); b.power(L.gnd ?? L.end1, false);
      if (input === 'hcsr04') { io.trig = signal(L.trig, 'd12'); io.echo = signal(L.echo, 'd13'); } else io.sensor = signal(L.ao ?? L.out ?? L.wiper, S.max ? 'a0' : 'd2');
    }
  }

  // ---- what it works
  const type = outputs.find(o => o === 'lcd1602' || o === 'oled096');
  if (type) {
    const w = SHAPES[type].wide, s = b.plug(type, b.room('far', w) + (w - 4) / 2, 'h'); if (s.full) return null;
    b.power(s.legs.vcc, true); b.power(s.legs.gnd, false); signal(s.legs.sda, 'a4'); signal(s.legs.scl, 'a5');
    io.screen = type === 'lcd1602' ? 'lcd' : 'oled';
  }
  const pwm = !wish.traffic && wish.leds === 1 && (input === 'pot' || (!input && wish.fade));      // a pin that can dim it
  const taken = new Set([io.sensor, io.button, io.trig, io.echo, outputs.includes('buzzer') && 'd11', outputs.includes('servo') && 'd9', ['fan', 'motor'].some(o => outputs.includes(o)) && 'd10']);
  let free = ['d3', 'd4', 'd5', 'd6', 'd7', 'd8', 'd9', 'd10', 'd11', 'd12', 'd13', 'a1', 'a2', 'a3'].filter(p => !taken.has(p));
  if (wish.leds > 1 || !pwm) if (['flicker', 'fade'].includes(wish.pattern)) {          // pins that can dim; a servo and tone() each take two of them
    const dim = ['d3', 'd5', 'd6', 'd9', 'd10', 'd11'].filter(p => free.includes(p) && !(outputs.includes('servo') && /9|10/.test(p)) && !(outputs.includes('buzzer') && /^d(3|11)$/.test(p)));
    if (!wish.asked && wish.leds > dim.length) return null;
    free = [...dim, ...free.filter(p => !dim.includes(p))];
  }
  if (wish.leds > free.length) return null;
  for (let i = 0; i < wish.leds; i++) { const color = wish.colors[i % wish.colors.length], leg = light(b, color); if (!leg) return null; io.leds.push({ pin: signal(leg, pwm ? 'd9' : free[i]), color }); }
  if (outputs.includes('buzzer')) {
    const z = b.plug('buzzer', b.room('near', 6) + 1, 'c', { rot: 2 }); if (z.full) return null;
    io.buzzer = signal(z.legs.pos, 'd11'); b.power(z.legs.neg, false);
  }
  const mover = ['fan', 'motor'].find(o => outputs.includes(o));
  if (mover) {                                                                       // a pin is too weak for a motor: a MOSFET switches it, and a diode catches its kick
    const m = b.plug('mosfet', b.room('near', 4), 'c'), d = b.plug('diode', b.room('near', 6), 'c'); if (m.full || d.full) return null;
    const M = b.add(mover, b.right + 7, mover === 'fan' ? 4 : -3), leg = p => ({ kind: 'pin', part: M.id, pin: p });
    io.motor = signal(m.legs.g, 'd10'); b.power(m.legs.s, false); b.wire(b.end(m.legs.d), b.end(d.legs.anode), SIGNALS[3]); b.power(d.legs.cathode, true);
    b.wire(b.end(d.legs.cathode), leg('pos'), RED); b.wire(b.end(d.legs.anode), leg('neg'), SIGNALS[3]);
  }
  if (outputs.includes('servo')) {
    const V = b.add('servo', b.right + (mover ? 22 : 10), 5), leg = p => ({ kind: 'pin', part: V.id, pin: p }), x = b.right - 4;
    b.wire(leg('vcc'), b.inRail('Np', x), RED); b.wire(leg('gnd'), b.inRail('Nn', x), BLACK); b.wire(leg('sig'), pin('d9'), SIGNALS[n++ % SIGNALS.length]); io.servo = 'd9';
  }
  if (b.full()) return null;
  b.supply(pin('5v'), pin('gnd'), 0);
  uno.props = { modes: {}, sketch: sketchFor(wish, io, S) };
  return done(b, tipFor(wish) ?? 'Press Simulate to start it.');
}
/** how to try it. With a limit of its own the usual tip would name the wrong number */
const tipFor = ({ input, how }) => (how?.limit && INPUTS[input]?.max ? 'Select the sensor, change its value and watch what happens.' : INPUTS[input]?.tip);

/**
 * code for a circuit that is on the bench. found: what is wired to the board, as sketchFor() wants it, with sensors: { kind: { its pins } }
 * gives { sketch, tip }, or { missing: [names] } when the sentence asks for something that is not wired to the board
 */
export function codeFor(text, found) {
  const idea = explain(text.trim()), said = idea.text, w = (said && understand(text)) || { input: null, outputs: [], colors: [], how: { ...readHow(said), tune: !!idea.song || readHow(said).tune }, named: 0 }, how = w.how;
  const have = Object.keys(found.sensors), works = [found.leds.length && 'led', found.buzzer && 'buzzer', found.motor && 'motor', found.servo && 'servo', found.screen && 'screen'].filter(Boolean);
  const sentence = said.toLowerCase(), asks = Object.keys(INPUTS).find(k => INPUTS[k].say.test(` ${sentence} `)) ?? null;
  const want = [...new Set(Object.keys(OUTPUTS).filter(k => OUTPUTS[k].test(` ${sentence.replace(/servo[ -]?motor/g, 'servo')} `)).map(k => ({ traffic: 'led', lcd1602: 'screen', oled096: 'screen', fan: 'motor' }[k] ?? k)))];
  const missing = [asks && !have.includes(asks) && INPUTS[asks].name, ...want.filter(o => !works.includes(o)).map(o => ({ led: 'LED', buzzer: 'Buzzer', motor: 'Motor', servo: 'Servo', screen: 'Screen' }[o]))].filter(Boolean);
  if (how.tune && !found.buzzer && !missing.includes('Buzzer')) missing.push('Buzzer');
  if (missing.length) return { missing };
  // nothing said about a sensor: it is used when the sentence is empty, or says that something should depend on something
  const input = asks ?? (!said || /\b(when|if|while|until|quand|si)\b|当|如果/.test(sentence) || how.limit || how.dice ? have[0] ?? null : null);
  const use = k => !want.length || want.includes(k) || (k === 'screen' && (how.text || how.count || how.clock || how.down || how.dice)) || (k === 'buzzer' && how.tune);
  const only = [...new Set(w.colors ?? [])], chosen = found.leds.filter(l => only.includes(l.color)), named = /\b(red|green|blue|yellow|white|orange|purple|violet|pink|cyan|rouge|verte?|bleue?|jaune|blanc)/.test(sentence) && chosen.length;
  const io = { ...found, ...found.sensors[input], leds: use('led') ? (named ? chosen : found.leds) : [] };
  for (const k of ['buzzer', 'motor', 'servo', 'screen']) if (!use(k)) io[k] = null;
  const wish = { input, how, pattern: idea.pattern, song: idea.song ?? idea.tune, siren: idea.siren, pick: idea.pick, pitch: idea.pitch, morse: idea.pattern === 'morse' ? how.text || 'SOS' : undefined, traffic: /traffic|stop ?light|feux/.test(sentence) && io.leds.length === 3, fade: w.fade || /\bfad|\bbreath|\bpulse/.test(sentence), chase: /chas(e|er|ing)|knight rider|one after/.test(sentence), toggle: !!input && !INPUTS[input].max && /\btoggle|\bon and off|\beach press|\bevery press/.test(sentence) };
  // a traffic light is red, yellow, green, in whatever order it was wired
  if (wish.traffic && ['red', 'yellow', 'green'].every(c => io.leds.some(l => l.color === c))) io.leds = ['red', 'yellow', 'green'].map(c => io.leds.find(l => l.color === c));
  return { sketch: sketchFor(wish, io, INPUTS[input]), tip: tipFor(wish) ?? 'Change the sentence and try again, or change the code yourself.' };
}
/** the same for a wish that is already understood, as the AI gives it */
export function codeOf(wish, found) {
  const o = k => wish.outputs.some(x => ({ fan: 'motor', lcd1602: 'screen', oled096: 'screen' }[x] ?? x) === k), io = { ...found, ...found.sensors[wish.input], leds: o('led') ? found.leds : [] };
  const missing = [wish.input && !found.sensors[wish.input] && INPUTS[wish.input].name, o('led') && !found.leds.length && 'LED', o('buzzer') && !found.buzzer && 'Buzzer', o('motor') && !found.motor && 'Motor', o('servo') && !found.servo && 'Servo', o('screen') && !found.screen && 'Screen'].filter(Boolean);
  if (missing.length) return { missing };
  for (const k of ['buzzer', 'motor', 'servo', 'screen']) if (!o(k)) io[k] = null;
  return { sketch: sketchFor({ ...wish, traffic: wish.traffic && io.leds.length === 3 }, io, INPUTS[wish.input]), tip: tipFor(wish) ?? 'Press Simulate to start it.' };
}
/** what the rules make of a sentence: { project } or { wish, sure }. sure: it names something from robot-words.js, or asks in words that leave nothing open */
export function rules(text) {
  const wish = understand(text), project = projectFor(text, wish), known = explain(text), short = text.trim().split(/\s+/).length;
  if (project) return { project: PROJECTS.find(([id, say, sure]) => id === project && sure && say.test(` ${known.text.toLowerCase()} `)) || short <= 3 ? project : null, wish: null };
  return { wish, sure: !!wish && known.idea && short <= 7 };
}

/** a few things to try, shown as buttons */
export const IDEAS = ['Christmas lights', 'Police car with a siren', 'Candle', 'Traffic light', 'Blink a red LED 3 times, then wait 2 seconds', 'Play a song when I press a button', 'Night light that turns on in the dark', 'Fan that starts when it gets hotter than 25 degrees', 'Screen that says "Hello!"', 'Distance alarm with 4 LEDs and a buzzer', 'Servo that follows a knob', 'Dice with a button and a screen', 'Three LEDs with a battery, no code', 'Remote-controlled car', 'Drone'];

/** a sentence for somebody who has none: "surprise me" */
export const surprise = text => (ANYTHING.test(text) ? IDEAS[Math.floor(Math.random() * IDEAS.length)] : text);
