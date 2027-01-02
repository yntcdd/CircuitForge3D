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
import { SENSE, STANDIN, SKETCH, IN_PROJECT, LOW_VOLT, kitFor, moduleNets, partsIn, without } from './robot-parts.js';
import { INFO } from './parts-catalog.js';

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
/** what a sensor is like: one of the eleven above, or any other in the catalogue */
const inputOf = k => INPUTS[k] ?? SENSE[k];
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
// "an AND gate made with transistors": the gallery has each gate without a chip
const BY_HAND = /transistors?\b|晶体管|三极管/i, GATES = [['gate-nand', /\bnand\b|与非/], ['gate-nor', /\bnor\b|或非/], ['gate-xor', /\bxor\b|异或/], ['half-adder', /\badd(er|s|ing)?\b|additionn|加法/], ['gate-not', /\bnot gate|\binvert(er)?\b|inverseur|非门/], ['gate-or', /\bor gate|porte (ou|or)\b|或门/], ['gate-and', /\b(and|logic) gates?|\bgates?\b|portes?\b|门/]];
/** the machines that count: adders and subtractors of 1 to 8 bits, arithmetic units, processors and the calculator */
function counting(text) {
  const s = ` ${text.toLowerCase().normalize('NFC')} `, n = +(s.match(/\b([1-8])[ -]?bits?\b|([1-8]) ?位/)?.slice(1).find(Boolean) ?? { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8 }[s.match(/\b(one|two|three|four|five|six|seven|eight)[ -]bits?\b/)?.[1]] ?? 0);
  if (/\bcalculat(or|rice)|计算器/.test(s)) return 'calculator';
  if (/\bcpu\b|\bprocess(or|eur)\b|breadboard computer|处理器/.test(s)) return n > 4 ? 'cpu-8-bit' : 'cpu-4-bit';
  if (/\balu\b|arithmetic (and )?logic|运算器/.test(s)) return n > 4 ? 'alu-8-bit' : n === 1 ? 'alu-1-bit' : 'alu-4-bit';
  const minus = /subtract|soustra|减法/.test(s), plus = /\badder\b|\badd(s|ing)?\b|addition|加法/.test(s), full = /\bfull\b|complet|全[加减]/.test(s);
  if (!minus && !(plus && (n || full || /\bhalf\b|demi|半加/.test(s)))) return null;
  if (n > 1) return minus ? `add-subtract-${n}-bit` : n === 4 && !BY_HAND.test(s) ? null : `adder-${n}-bit`;
  return minus ? (full ? 'full-subtractor' : plus && !/\bhalf\b|demi/.test(s) ? 'add-subtract-4-bit' : 'half-subtractor') : full ? 'full-adder' : 'half-adder';
}
const gateOf = text => counting(text) ?? (BY_HAND.test(text) ? GATES.find(([, say]) => say.test(text.toLowerCase().normalize('NFC')))?.[0] : null);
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
let measure = () => null;
/** how the page tells the size of a part: type -> { pins: { name: [x, z] }, box: [x0, z0, x1, z1], plugs }. plugs: it can stand in a breadboard */
export const learnShapes = fn => { measure = fn; };
const known = new Map();
/** the legs and the size of any part. fits: 'row' (one row of legs), 'cross' (over the middle gap) or '' (it stands beside the breadboard) */
function shapeOf(type) {
  if (known.has(type)) return known.get(type);
  const m = measure(type) ?? { pins: SHAPES[type]?.pins ?? {}, box: [-2, -2, 2, 2], plugs: !!SHAPES[type] }, at = Object.values(m.pins), xs = at.map(a => a[0]), zs = at.map(a => a[1]), left = Math.min(...xs), near = Math.max(...zs), far = Math.min(...zs), [x0, z0, x1, z1] = m.box;
  const straight = at.length && m.plugs && xs.every(x => Math.abs(x - left - Math.round(x - left)) < 0.02), body = [Math.ceil(Math.max(0, left - x0 - 0.6)), Math.ceil(Math.max(0, x1 - Math.max(...xs) - 0.6))];
  const fits = !straight ? '' : near - far < 0.1 ? (x1 - x0 <= 12 && Math.min(-z0, z1) <= 3.4 && Math.max(-z0, z1) <= 6 ? 'row' : '') : far < 0 && near > 0 && Math.max(-z0, z1) < 5.6 && Object.values(ROW_Z).some(z => Math.abs(z - near) < 0.1) ? 'cross' : '';
  const s = { pins: m.pins, box: m.box, fits, body, span: Math.round(Math.max(...xs) - left) + 1, near, turn: z1 > -z0 };
  known.set(type, s);
  return s;
}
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
    const pins = Object.entries((SHAPES[type] ?? shapeOf(type)).pins).map(([n, at]) => [n, turned(at, rot)]), x0 = Math.min(...pins.map(p => p[1][0])), z0 = Math.max(...pins.map(p => p[1][1]));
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
  const power = (leg, plus) => wire(end(leg), inRail((leg.half === 'near' ? 'N' : 'F') + (plus ? 'p' : 'n'), leg.col ? leg.col - 30.5 : parts.find(p => p.id === leg[0]).x), plus ? RED : BLACK);
  // ---- any part of the catalogue: in the breadboard when it fits there, otherwise beside it
  const side = { left: (wide ? -31 : -16) - 4, right: (wide ? 31 : 16) + 4 };
  /** on the table, next to what stands there already */
  function stand(type, props = {}, where = 'left') {
    const [x0, z0, x1, z1] = shapeOf(type).box, x = where === 'left' ? side.left - x1 : side.right - x0, p = add(type, Math.round(x), Math.round(-(z0 + z1) / 2), 0, props);
    if (where === 'left') side.left = p.x + x0 - 3; else side.right = p.x + x1 + 3;
    return { part: p, at: pin => [p.id, pin] };
  }
  function put(type, props = {}, half = 'far') {
    const s = shapeOf(type);
    if (!s.fits) return stand(type, props);
    let p;
    if (s.fits === 'cross') { next.near = next.far = Math.max(next.near, next.far); p = plug(type, room('near', s.span + s.body[0] + s.body[1]) + s.body[0], Object.keys(ROW_Z).find(k => Math.abs(ROW_Z[k] - s.near) < 0.1), { props }); next.near = next.far = Math.max(next.near, next.far); }
    else { const rot = (half === 'far') === s.turn ? 2 : 0, body = rot ? [...s.body].reverse() : s.body; p = plug(type, room(half, s.span + body[0] + body[1]) + body[0], half === 'far' ? 'h' : 'c', { rot, props }); }
    return p.full ? p : { part: p.part, at: pin => p.legs[pin] };
  }
  return {
    parts, wires, add, plug, put, stand, room, end, wire, power, inRail,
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
  if (wish.demo && !kitFor(wish.demo, t => Object.keys(shapeOf(t).pins))?.from) return { state: { version: 3, parts: [{ id: 1, type: wish.demo, x: 0, z: 0, rot: 0, props: {} }], wires: [] }, tip: '', types: [wish.demo] };
  if (wish.demo) wish = { leds: 0, ...wish };
  const least = wish.traffic || !wish.leds ? wish.leds : Math.max(1, Math.min(wish.leds, 3));       // as many as fit; main.js says so when that is fewer than asked
  for (let leds = wish.leds; leds >= least; leds--) {
    for (const wide of [false, true]) { const made = wish.demo ? withKit(wish.demo, bench(layout, wide)) : (wish.plain ? withBattery : withArduino)({ ...wish, leds }, bench(layout, wide)); if (made) return made; }
  }
  return null;
}
const done = (b, tip) => ({ state: { version: 3, parts: b.parts, wires: b.wires }, tip, types: b.parts.map(p => p.type) });
/** an LED with its resistor: the current comes in at `from` and leaves at the − rail */
function light(b, color, ohms = 330) {
  const l = lamp(b, color, ohms);
  if (!l) return null;
  b.power(l.to, false);
  return l.from;
}
function lamp(b, color, ohms) {
  const col = b.room('near', 6), r = b.plug('resistor', col, 'd', { props: { ohms } }), l = b.plug('led', col + 4, 'b', { rot: 2, props: { color } });
  return r.full || l.full ? null : { from: r.legs.p1, to: l.legs.cathode };
}
/** the resistor that lets about 10 mA through an LED at this many volts */
const ohmsAt = volts => [47, 100, 150, 220, 330, 470, 680, 1000, 2200].find(r => r >= (volts - 2) * 95) ?? 2200;
const VOLTS_ONLY = new Set(['supply', 'usbpd']);

/** no computer: a 9 V battery, a switch or a button, and what it turns on */
function withBattery(wish, b) {
  const real = wish.real ?? {}, pressed = wish.input === 'pushbutton', own = pressed && real.pushbutton, type = own || (pressed ? 'pushbutton' : 'switch'), cut = own ? b.put(type) : b.plug(type, b.room('near', SHAPES[type].wide), pressed ? 'e' : 'c', { props: pressed ? {} : { slide: 'right' } });
  if (cut.full) return null;
  b.level();
  const cell = real.battery ? STANDIN[real.battery] : null, ohms = cell ? ohmsAt(cell.volts) : 470;
  const [from, to] = own ? [cut.at(STANDIN[own].pins.gnd), cut.at(STANDIN[own].pins.in)] : pressed ? [cut.legs['1a'], cut.legs['2a']] : [cut.legs.common, cut.legs.right], outs = wish.outputs.filter(o => o === 'led' || o === 'buzzer');
  if (!outs.length) outs.push('led');
  b.power(from, true);
  if (own) { const { idle, twin } = STANDIN[own]; if (idle) b.power(cut.at(idle), false); for (const [leg, as] of Object.entries(twin ?? {})) if (as === 'in') b.wire(b.end(cut.at(leg)), b.end(to), SIGNALS[0]); else b.power(cut.at(leg), true); }
  const feed = leg => b.wire(b.end(to), b.end(leg), SIGNALS[0]);
  // one strip has room for four wires: more LEDs are fed one from the other
  let last = null;
  const chain = leg => { b.wire(b.end(last ?? to), b.end(leg), SIGNALS[0]); last = leg; };
  for (let i = 0; i < (outs.includes('led') ? wish.leds : 0); i++) { const leg = light(b, wish.colors[i % wish.colors.length], ohms); if (!leg) return null; chain(leg); }
  if (outs.includes('buzzer')) { const z = b.plug('abuzzer', b.room('far', 6) + 1, 'h', { rot: 2 }); if (z.full) return null; feed(z.legs.pos); b.power(z.legs.neg, false); }
  if (b.full()) return null;
  const bat = cell ? b.stand(real.battery, VOLTS_ONLY.has(real.battery) ? { volts: cell.volts } : {}).part : b.add('battery', b.left - 8, 0), pole = k => ({ kind: 'pin', part: bat.id, pin: cell?.pins[k] ?? k });
  b.supply(pole('pos'), pole('neg'), b.left);
  return done(b, own ? CHANGE_IT : pressed ? 'Press Simulate, then hold the button.' : 'Click the switch to turn it off and on.');
}

/** an Arduino Uno that reads one thing and works the others. io: what ends up on which pin, for the code */
function withArduino(wish, b) {
  const { input, outputs } = wish, real = wish.real ?? {}, uno = b.add(real.arduino ?? 'arduino', 0, -24, 2), S = inputOf(input), pin = n => ({ kind: 'pin', part: uno.id, pin: n }), io = { leds: [] };
  let n = 0;
  const signal = (leg, p) => { b.wire(b.end(leg), pin(p), SIGNALS[n++ % SIGNALS.length]); return p; }, extra = [];
  const join = (leg, net) => { if (net === '+' || net === '-') b.power(leg, net === '+'); else if (net === '+3') b.wire(b.end(leg), pin('3v3'), RED); else extra.push(signal(leg, net)); };

  // ---- what it reads
  if (SENSE[input]) {
    const p = b.put(input); if (p.full) return null;
    const busy = ['buzzer', 'servo', 'fan', 'motor'].some(o => outputs.includes(o)), to = S.max && !S.digital ? 'a0' : 'd2';
    if (S.top) {
      const r = b.put('resistor', { ohms: S.ohms }); if (r.full) return null;
      b.power(p.at(S.top), true); io.sensor = signal(p.at(S.pin), to); b.wire(b.end(p.at(S.pin)), b.end(r.at('p1')), SIGNALS[1]); b.power(r.at('p2'), false);
    } else {
      const nets = { ...moduleNets(input, Object.keys(shapeOf(input).pins)), ...S.also }, cell = S.cell ? b.stand(S.cell) : null;
      if (!S.bus) { delete nets[S.pin]; io.sensor = signal(p.at(S.pin), to); }
      for (const [leg, net] of Object.entries(nets)) {
        if (/^d(9|1\d)$/.test(net) && busy) continue;                                       // those pins are needed for something else: the sensor tells enough with its own pin
        if (cell && net === '+') b.wire(b.end(p.at(leg)), b.end(cell.at('pos')), RED); else join(p.at(leg), net);
      }
      if (cell) b.power(cell.at('neg'), false);
    }
  } else if (real[input]) {
    const p = b.put(real[input]), { pins: at, idle, twin } = STANDIN[real[input]]; if (p.full) return null;
    if (input === 'pushbutton') { io.button = signal(p.at(at.in), 'd2'); b.power(p.at(at.gnd), false); }
    else if (input === 'pot') { b.power(p.at(at.end2), true); b.power(p.at(at.end1), false); io.sensor = signal(p.at(at.wiper), 'a0'); }
    else { b.power(p.at('vcc'), true); b.power(p.at('gnd'), false); io.trig = signal(p.at('trig'), 'd12'); io.echo = signal(p.at('echo'), 'd13'); }
    if (idle) b.power(p.at(idle), true);
    for (const [leg, as] of Object.entries(twin ?? {})) { if (as === 'a1') extra.push(signal(p.at(leg), 'a1')); else if (as === 'in') b.wire(b.end(p.at(leg)), b.end(p.at(at.in)), SIGNALS[0]); else b.power(p.at(leg), as === 'end2'); }
  } else if (input) {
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
  if (type && real[type]) {
    const s = b.put(real[type]); if (s.full) return null;
    b.power(s.at('vcc'), true); b.power(s.at('gnd'), false); signal(s.at('sda'), 'a4'); signal(s.at('scl'), 'a5');
    io.screen = type === 'lcd1602' ? 'lcd' : 'oled'; io.low = real[type] === 'oled128x32';
  } else if (type) {
    const w = SHAPES[type].wide, s = b.plug(type, b.room('far', w) + (w - 4) / 2, 'h'); if (s.full) return null;
    b.power(s.legs.vcc, true); b.power(s.legs.gnd, false); signal(s.legs.sda, 'a4'); signal(s.legs.scl, 'a5');
    io.screen = type === 'lcd1602' ? 'lcd' : 'oled';
  }
  const pwm = !wish.traffic && wish.leds === 1 && (input === 'pot' || (!input && wish.fade));      // a pin that can dim it
  const taken = new Set([io.sensor, io.button, io.trig, io.echo, outputs.includes('buzzer') && 'd11', outputs.includes('servo') && 'd9', ['fan', 'motor'].some(o => outputs.includes(o)) && 'd10', ...(real.motor === 'motor_encoder' ? ['d7', 'd8'] : []), ...extra]);
  let free = ['d3', 'd4', 'd5', 'd6', 'd7', 'd8', 'd9', 'd10', 'd11', 'd12', 'd13', 'a1', 'a2', 'a3'].filter(p => !taken.has(p));
  if (wish.leds > 1 || !pwm) if (['flicker', 'fade'].includes(wish.pattern)) {          // pins that can dim; a servo and tone() each take two of them
    const dim = ['d3', 'd5', 'd6', 'd9', 'd10', 'd11'].filter(p => free.includes(p) && !(outputs.includes('servo') && /9|10/.test(p)) && !(outputs.includes('buzzer') && /^d(3|11)$/.test(p)));
    if (!wish.asked && wish.leds > dim.length) return null;
    free = [...dim, ...free.filter(p => !dim.includes(p))];
  }
  if (wish.leds > free.length) return null;
  for (let i = 0; i < wish.leds; i++) { const color = wish.colors[i % wish.colors.length], leg = light(b, color); if (!leg) return null; io.leds.push({ pin: signal(leg, pwm ? 'd9' : free[i]), color }); }
  if (outputs.includes('buzzer') && real.buzzer) {
    const z = b.put(real.buzzer); if (z.full) return null;
    let from = z.at('pos');
    if (real.buzzer === 'speaker') { const r = b.put('resistor', { ohms: 100 }); if (r.full) return null; b.wire(b.end(from), b.end(r.at('p1')), SIGNALS[2]); from = r.at('p2'); }        // a speaker alone takes more than a pin can give
    io.buzzer = signal(from, 'd11'); b.power(z.at('neg'), false);
  } else if (outputs.includes('buzzer')) {
    const z = b.plug('buzzer', b.room('near', 6) + 1, 'c', { rot: 2 }); if (z.full) return null;
    io.buzzer = signal(z.legs.pos, 'd11'); b.power(z.legs.neg, false);
  }
  const mover = ['fan', 'motor'].find(o => outputs.includes(o));
  if (mover) {                                                                       // a pin is too weak for a motor: a MOSFET switches it, and a diode catches its kick
    const gate = STANDIN[real[mover]]?.gate, big = gate && b.put(gate, {}, 'near'), m = big ? (big.full ? big : { legs: { g: big.at('g'), d: big.at('d'), s: big.at('s') } }) : b.plug('mosfet', b.room('near', 4), 'c'), d = b.plug('diode', b.room('near', 6), 'c'); if (m.full || d.full) return null;
    const own = real[mover], is = own && STANDIN[own], M = own ? b.stand(own, {}, 'right').part : b.add(mover, b.right + 7, mover === 'fan' ? 4 : -3), leg = p => ({ kind: 'pin', part: M.id, pin: is?.pins[p] ?? p });
    io.motor = signal(m.legs.g, 'd10'); b.power(m.legs.s, false); b.wire(b.end(m.legs.d), b.end(d.legs.anode), SIGNALS[3]);
    if (is?.volts > 5) { const v = is.volts === 12 ? b.stand('sla12', {}, 'right') : b.stand('supply', { volts: is.volts }, 'right'); b.wire(b.end(v.at('pos')), b.end(d.legs.cathode), RED); b.power(v.at('neg'), false); } else b.power(d.legs.cathode, true);       // more than the Arduino gives: a supply of its own
    if (own === 'motor_encoder') { b.power([M.id, 'vcc'], true); b.power([M.id, 'gnd'], false); for (const [leg, to] of [['a', 'd7'], ['b', 'd8']]) signal([M.id, leg], to); }
    b.wire(b.end(d.legs.cathode), leg('pos'), RED); b.wire(b.end(d.legs.anode), leg('neg'), SIGNALS[3]);
  }
  if (outputs.includes('servo')) {
    const V = real.servo || real[mover] ? b.stand(real.servo ?? 'servo', {}, 'right').part : b.add('servo', b.right + (mover ? 22 : 10), 5), leg = p => ({ kind: 'pin', part: V.id, pin: p }), x = b.right - 4;
    b.wire(leg('vcc'), b.inRail('Np', x), RED); b.wire(leg('gnd'), b.inRail('Nn', x), BLACK); b.wire(leg('sig'), pin('d9'), SIGNALS[n++ % SIGNALS.length]); io.servo = 'd9';
  }
  if (b.full()) return null;
  b.supply(pin('5v'), pin('gnd'), 0);
  uno.props = { modes: {}, sketch: sketchFor(wish, io, S) };
  return done(b, tipFor(wish) ?? 'Press Simulate to start it.');
}
/** how to try it. With a limit of its own the usual tip would name the wrong number */
const CHANGE_IT = 'Click the part to change it, and watch what happens.', MOVE_IT = 'Select the sensor, change its value and watch what happens.';
const tipFor = ({ input, how, real }) => (real?.pushbutton && input === 'pushbutton' ? CHANGE_IT : SENSE[input] || (how?.limit && INPUTS[input]?.max) ? MOVE_IT : INPUTS[input]?.tip);

/** the small circuit that shows one part at work (robot-parts.js says which legs are joined) */
function withKit(type, b) {
  const kit = kitFor(type, t => Object.keys(shapeOf(t).pins)), nets = new Map(), uno = kit.from === 'uno' ? b.add('arduino', 0, -24, 2) : null, colors = ['red', 'green', 'yellow', 'blue'], volts = uno ? 5 : kit.from, ohms = ohmsAt(volts);
  const on = (net, e) => { if (!nets.has(net)) nets.set(net, []); nets.get(net).push(e); };
  let lit = 0, n = 0, flips = 0, tip = kit.module ? 'Select the part to see and change what it measures.' : 'Press Simulate to start it.';
  for (const { type: kind, nets: legs, help, args } of kit.items) {
    if (kind) {
      const p = b.put(kind, kind === 'flightcontroller' ? { throttle: 50 } : {}); if (p.full) return null;
      for (const [leg, net] of Object.entries(legs)) on(net, p.at(leg));
    } else if (help === 'sw' || help === 'pot') {
      const p = help === 'sw' ? b.plug('switch', b.room('near', 4), 'c', { props: { slide: args[1] === 'off' ? 'left' : 'right' } }) : b.plug('pot', b.room('far', 5), 'g'); if (p.full) return null;
      on('-', p.legs.left ?? p.legs.end1); on(help === 'pot' && args[1] || '+', p.legs.right ?? p.legs.end2); on(args[0], p.legs.common ?? p.legs.wiper);
      tip = help === 'sw' ? (++flips > 1 ? 'Click the switches and watch the light.' : 'Click the switch to turn it off and on.') : INPUTS.pot.tip;
    } else if (help === 'r') { const r = b.put('resistor', { ohms: +args[2] }); if (r.full) return null; on(args[0], r.at('p1')); on(args[1], r.at('p2')); }
    else { const l = lamp(b, colors[lit++ % 4], ohms); if (!l) return null; on(help === 'sink' ? '+' : args[0], l.from); on(help === 'sink' ? args[0] : args[1] ?? '-', l.to); }
  }
  if (kit.second) { const v = b.stand('supply', { volts: kit.second }); on('V', v.at('pos')); on('-', v.at('neg')); }
  const from = uno ? null : b.stand('supply', { volts });
  for (const [net, ends] of nets) {
    if (net === '+' || net === '-') { for (const e of ends) b.power(e, net === '+'); continue; }
    const color = SIGNALS[n++ % SIGNALS.length], pin = net === '+3' ? '3v3' : /^[ad]\d+$/.test(net) ? net : null;
    if (pin) b.wire(b.end(ends[0]), { kind: 'pin', part: uno.id, pin }, pin === '3v3' ? RED : color);
    for (let i = 1; i < ends.length; i++) b.wire(b.end(ends[i - 1]), b.end(ends[i]), color);
  }
  if (b.full()) return null;
  if (uno) { b.supply({ kind: 'pin', part: uno.id, pin: '5v' }, { kind: 'pin', part: uno.id, pin: 'gnd' }, 0); uno.props = { modes: {}, sketch: (SKETCH[type] ?? [`// ${INFO[type].name.replace(/[^\x20-\x7e]/g, '')}: it has power, and its data lines are wired.`, '// The code here cannot read this part. Select it to see and change its values.', 'void setup() {', '}', '', 'void loop() {', '}']).join('\n') }; }
  else b.supply(b.end(from.at('pos')), b.end(from.at('neg')), b.left);
  return done(b, tip);
}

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
  const wish = { input, how, pattern: idea.pattern, song: idea.song ?? idea.tune, siren: idea.siren, pick: idea.pick, pitch: idea.pitch, morse: idea.pattern === 'morse' ? how.text || 'SOS' : undefined, traffic: /traffic|stop ?light|feux/.test(sentence) && io.leds.length === 3, fade: w.fade || /\bfad|\bbreath|\bpulse/.test(sentence), chase: /chas(e|er|ing)|knight rider|one after/.test(sentence), toggle: !!input && !inputOf(input).max && /\btoggle|\bon and off|\beach press|\bevery press/.test(sentence) };
  // a traffic light is red, yellow, green, in whatever order it was wired
  if (wish.traffic && ['red', 'yellow', 'green'].every(c => io.leds.some(l => l.color === c))) io.leds = ['red', 'yellow', 'green'].map(c => io.leds.find(l => l.color === c));
  return { sketch: sketchFor(wish, io, inputOf(input)), tip: tipFor(wish) ?? 'Change the sentence and try again, or change the code yourself.' };
}
/** the same for a wish that is already understood, as the AI gives it */
export function codeOf(wish, found) {
  const o = k => wish.outputs.some(x => ({ fan: 'motor', lcd1602: 'screen', oled096: 'screen' }[x] ?? x) === k), io = { ...found, ...found.sensors[wish.input], leds: o('led') ? found.leds : [] };
  const missing = [wish.input && !found.sensors[wish.input] && inputOf(wish.input).name, o('led') && !found.leds.length && 'LED', o('buzzer') && !found.buzzer && 'Buzzer', o('motor') && !found.motor && 'Motor', o('servo') && !found.servo && 'Servo', o('screen') && !found.screen && 'Screen'].filter(Boolean);
  if (missing.length) return { missing };
  for (const k of ['buzzer', 'motor', 'servo', 'screen']) if (!o(k)) io[k] = null;
  return { sketch: sketchFor({ ...wish, traffic: wish.traffic && io.leds.length === 3 }, io, inputOf(wish.input)), tip: tipFor(wish) ?? 'Press Simulate to start it.' };
}
// the parts that the rules above already know by many names; the others are looked up in robot-parts.js
const BASIC = new Set([...Object.keys(INPUTS), 'servo', 'fan', 'motor', 'buzzer', 'led', 'lcd1602', 'oled096', 'arduino', 'breadboard', 'wire', 'cable']);
/** parts that are named in passing ("an LED with a resistor and a battery"): they only count when the sentence names nothing else */
const PASSING = new Set(['resistor', 'capacitor', 'diode', 'npn', 'battery', 'jumpers', 'halfboard', 'miniboard', 'regulator', 'crystal']);
/** what the rules make of a sentence: { project } or { wish, sure }. sure: it names something from robot-words.js, or asks in words that leave nothing open */
export function rules(text) {
  const gate = gateOf(text);
  if (gate) return { project: gate, wish: null };
  const words = readHow(text).text, all = partsIn(words ? text.replace(words, x => '"'.repeat(x.length)) : text), found = all.filter(x => !BASIC.has(x.type)), strong = found.filter(x => !PASSING.has(x.type)), named = strong.length ? strong : understand(text) ? [] : found;
  if (named.length) return withParts(text, named);
  // only the name of a part that the rules know under other words: "Arduino Uno", "jumper wire", "tactile button"
  const bare = all.length && !understand(text) && !projectFor(text, null) && without(text, all).split(/\s+/).length <= 2 ? all[0].type : null;
  if (bare) return { wish: understand({ arduino: 'blink a red led' }[bare] ?? (INPUTS[bare] ? 'button' : 'a red led with a battery')), sure: true };
  const wish = understand(text), project = projectFor(text, wish), known = explain(text), short = text.trim().split(/\s+/).length;
  if (project) return { project: PROJECTS.find(([id, say, sure]) => id === project && sure && say.test(` ${known.text.toLowerCase()} `)) || short <= 3 ? project : null, wish: null };
  return { wish, sure: !!wish && known.idea && short <= 7 };
}
/** the same for a sentence that names parts from the whole catalogue: they take the place of what the rules would use */
function withParts(text, named) {
  const types = [...new Set(named.map(x => x.type))], rest = without(text, named) + (named.some(x => x.type !== 'siren' && /alarm/i.test(text.slice(x.from, x.to))) ? ' alarm' : ''), plainly = understand(rest), project = projectFor(rest, plainly), works = !!plainly?.named;
  if (project && (!types.some(t => SENSE[t] || STANDIN[t]) || PROJECTS.some(([id, , sure]) => id === project && sure) || types.some(t => IN_PROJECT[t] === project))) return { project, wish: null };
  const how = readHow(rest), wish = { input: null, outputs: [], leds: 0, asked: 0, traffic: false, how, left: [], named: 0, said: rest, colors: ['red'], fade: false, chase: false, toggle: false, ...(plainly ?? {}), real: {} }, over = [];
  if (!works) { wish.outputs = []; wish.leds = 0; }
  const own = types.find(t => !SENSE[t] && !STANDIN[t]), use = types.filter(t => SENSE[t] || STANDIN[t]), only = types.length === 1 && !works ? types[0] : null;
  if (only && IN_PROJECT[only]) return { project: IN_PROJECT[only], wish: null };
  if (own && !use.length) return IN_PROJECT[own] ? { project: IN_PROJECT[own], wish: null } : { wish: { ...wish, demo: own, outputs: [], left: types.filter(t => t !== own).map(t => INFO[t].name), alone: works }, sure: true };
  let sensed = false;
  for (const t of use) {
    const as = STANDIN[t]?.as;
    if (SENSE[t] || ['pushbutton', 'pot', 'hcsr04'].includes(as)) { if (sensed) { over.push(t); continue; } sensed = true; wish.input = SENSE[t] ? t : as; if (as) wish.real[as] = t; }
    else if (as === 'battery') { wish.real.battery = t; wish.plain = true; }
    else { wish.real[as] = t; if (as !== 'arduino' && !wish.outputs.includes(as)) { if (as === 'motor') wish.outputs = wish.outputs.filter(o => o !== 'fan'); wish.outputs.push(as); } }
  }
  if (types.includes('bulb') && !/\bleds?\b/i.test(rest)) { wish.outputs = wish.outputs.filter(o => o !== 'led'); wish.leds = 0; }       // "a light bulb that glows" asks for no LED
  if (!wish.outputs.length) wish.outputs.push(inputOf(wish.input)?.max && wish.input !== 'pot' && !wish.plain ? 'lcd1602' : 'led');
  if (wish.outputs.includes('led')) wish.leds ||= 1;
  if (wish.plain && ((wish.input && wish.input !== 'pushbutton') || wish.outputs.some(o => o !== 'led' && o !== 'buzzer'))) { wish.plain = false; if (wish.real.battery) over.push(wish.real.battery); delete wish.real.battery; }
  if (only && STANDIN[only]?.as === 'arduino') wish.how.blink = true;
  wish.named = wish.outputs.length; wish.parts = types;
  wish.left = [...wish.left, ...types.filter(t => !SENSE[t] && !STANDIN[t]), ...over].map(t => INFO[t]?.name ?? t);
  return { wish, sure: text.trim().split(/\s+/).length <= 12 };
}
/** a few things to try, shown as buttons */
export const IDEAS = ['Christmas lights', 'Police car with a siren', 'Candle', 'Traffic light', 'Blink a red LED 3 times, then wait 2 seconds', 'Play a song when I press a button', 'Night light that turns on in the dark', 'Fan that starts when it gets hotter than 25 degrees', 'Screen that says "Hello!"', 'Distance alarm with 4 LEDs and a buzzer', 'Servo that follows a knob', 'Dice with a button and a screen', 'Three LEDs with a battery, no code', 'Remote-controlled car', 'Drone'];

/** a sentence for somebody who has none: "surprise me" */
export const surprise = text => (ANYTHING.test(text) ? IDEAS[Math.floor(Math.random() * IDEAS.length)] : text);
