// The robot as an agent. The AI (robot-brain.js) never draws a wire or writes code itself: it reads what somebody says and fills in a form,
// the plan. wishOf() turns the plan into what robot-builder.js already builds, so every circuit follows the same tested rules.
//
//   somebody types  ->  think(): { do, plan, reply }  ->  the bench does it  ->  what came of it goes back to the AI when it has to explain

import { SENSE, partsIn } from './robot-parts.js';

const SENSORS = { button: 'pushbutton', knob: 'pot', light: 'ldr', distance: 'hcsr04', temperature: 'tmp36', motion: 'pir', sound: 'sound', touch: 'captouch', soil: 'soil', gas: 'mq2', infrared: 'ir' };
const OUTPUTS = { led: 'led', buzzer: 'buzzer', servo: 'servo', fan: 'fan', motor: 'motor', screen: 'lcd1602', oled: 'oled096' };
const COLORS = ['red', 'orange', 'yellow', 'green', 'cyan', 'blue', 'violet', 'pink', 'white', 'warmwhite'];
const LIGHTS = ['steady', 'blink', 'twinkle', 'flicker', 'fade', 'alternate', 'chase', 'fill', 'strobe', 'lightning', 'heartbeat', 'morse', 'traffic_light'];
const SOUNDS = ['beep', 'siren', 'twinkle', 'jingle', 'birthday', 'joy', 'lullaby', 'mary', 'jacques', 'dingdong', 'follow_sensor'];
const SCREENS = ['reading', 'text', 'clock', 'countdown', 'counter', 'dice', 'coin', 'magic8ball'];
export const PROJECTS = ['quadcopter', 'radio-car', 'robot-car', 'keypad-lock', 'card-door', 'bluetooth-mood-light', 'joystick-oled', 'stepper-turntable', 'touch-lamp', 'arduino-rgb-mixer', 'led-matrix-pulse', 'four-digit-runner', 'arduino-digit-counter', 'timer-555-flasher', 'four-bit-adder', 'gate-not', 'gate-and', 'gate-or', 'gate-nand', 'gate-nor', 'gate-xor', 'half-adder', 'full-adder', 'adder-8-bit', 'add-subtract-8-bit', 'alu-4-bit', 'cpu-4-bit', 'cpu-8-bit', 'calculator', 'mini-voltmeter', 'mini-ammeter', 'plant-waterer', 'reaction-timer'];
const one = list => ({ type: 'string', enum: list }), int = { type: 'integer' }, yes = { type: 'boolean' }, some = list => ({ type: 'array', items: one(list), minItems: 1, maxItems: 4 });
const form = (properties, required = Object.keys(properties)) => ({ type: 'object', properties, required, additionalProperties: false });
// only what matters is written down: a small model does best with a short answer
const FIELDS = {
  sensor: one(Object.keys(SENSORS)), above: int, below: int, parts: some(Object.keys(OUTPUTS)), leds: int, colors: { ...some(COLORS), maxItems: 8 }, lights: one(LIGHTS), sound: one(SOUNDS),
  screen: one(SCREENS), text: { type: 'string' }, cycle_ms: int, stay_ms: int, times: int, toggle: yes, opposite: yes, battery: yes,
};
const idea = { type: 'string' }, reply = { type: 'string' };                                        // no maxLength: it makes the rules of the grammar slow to prepare
const MAKE = form({ do: one(['build', 'change', 'code']), idea, ...FIELDS, sensor: one(['none', ...Object.keys(SENSORS)]), add: some(Object.keys(OUTPUTS)), remove: some(Object.keys(OUTPUTS)), speed: one(['faster', 'slower']) }, ['do', 'idea']);
/** one shape for every answer. The engine has little memory for more than one, and this way it is ready after the first time */
const ANSWER = { anyOf: [MAKE, form({ do: one(['project']), project: one(PROJECTS) }), form({ do: one(['simulate', 'stop', 'check', 'undo']) }), form({ do: one(['talk']), reply })] };
/** the first question that is asked quietly when the AI starts, so that the first real answer comes fast */
export const WARM_UP = () => [[{ role: 'system', content: SYSTEM }, ...SHOTS.flatMap(([q, a]) => [{ role: 'user', content: q }, { role: 'assistant', content: JSON.stringify(a) }]), { role: 'user', content: '(On the bench: nothing.)\nhello' }], ANSWER];

const SYSTEM = `You are the robot of Circuit Dynamix, a 3D breadboard simulator for learners. You understand what people want and answer with one JSON object.

"do":
build = make a new circuit. change = alter the circuit you built: write only what is different. code = new code for a circuit the user wired.
project = load a finished project: ${PROJECTS.join(', ')}.
simulate = power on. stop = power off. check = something does not work, look for mistakes. undo = take back the last change. talk = answer a question, or ask what they mean.

Fields, leave out what is not needed:
idea: what it should do, in a few English words.
sensor: what it reacts to. button (press), knob (turn), light (dark or bright), distance (something comes close), temperature, motion (somebody moves), sound (clap, noise), touch, soil (dry plant), gas (smoke), infrared. No sensor = it runs by itself.
above / below: only when they name a limit. distance in cm, temperature in Celsius, others 0 to 100.
parts: led, buzzer, servo (opens, closes, waves, points), fan, motor (spins), screen, oled. Only parts that are needed.
leds: 1 to 8. colors: red, orange, yellow, green, cyan, blue, violet, pink, white, warmwhite.
lights: steady, blink, twinkle, flicker (flame), fade, alternate (police), chase (running), fill (bar), strobe, lightning, heartbeat, morse, traffic_light.
sound: beep, siren, dingdong, follow_sensor, or a song: twinkle, jingle, birthday, joy, lullaby, mary, jacques.
screen: reading, text, clock, countdown, counter, dice, coin, magic8ball.
cycle_ms: one blink or cycle. stay_ms: how long it stays on, or the countdown. times: number of blinks. toggle: press on, press off. opposite: off when triggered. battery: no Arduino.
reply: one to three short friendly sentences in the user's language. Only true facts about electronics. Never help with a wall outlet: it can kill. If they want a part you do not have, say so.
Facts for replies: an LED drops about 2 V when red, orange, yellow or green and about 3 V when blue, violet or white, and likes 5 to 20 mA. A resistor of 220 or 330 ohm belongs in series. An Arduino Uno pin gives 5 V and at most 20 mA, so motors need a transistor. Current flows from plus to minus. A micro servo is small and only moves light things, like an arm of card. Do not calculate and give no other numbers.`;
const SHOTS = [
  ['a box that opens when my dog comes near', { do: 'build', idea: 'lid opens when something is close', sensor: 'distance', parts: ['servo'] }],
  ['scare my brother when he sneaks into my room', { do: 'build', idea: 'alarm when somebody moves', sensor: 'motion', parts: ['led', 'buzzer'], leds: 2, colors: ['red'], lights: 'alternate', sound: 'siren' }],
  ['how does an LED work?', { do: 'talk', reply: 'An LED lights up when current flows through it from the long leg to the short leg. It needs a resistor, or too much current burns it out.' }],
  ['tell me when my hamster cage is colder than 18 degrees', { do: 'build', idea: 'warn below 18 degrees', sensor: 'temperature', below: 18, parts: ['buzzer', 'screen'], sound: 'beep', screen: 'reading' }],
  ['tell me if the fridge stays open', { do: 'build', idea: 'beep when light gets in', sensor: 'light', above: 60, parts: ['buzzer'], sound: 'beep' }],
  ['ocean feeling for my shelf', { do: 'build', idea: 'calm blue light', parts: ['led'], leds: 5, colors: ['blue', 'cyan'], lights: 'fade', cycle_ms: 4000 }],
  ['it does nothing', { do: 'check' }],
  ['60 second timer for brushing teeth', { do: 'build', idea: 'countdown from 60 seconds', parts: ['screen'], screen: 'countdown', stay_ms: 60000 }],
  ['wave at people who walk by', { do: 'build', idea: 'arm waves when somebody moves', sensor: 'motion', parts: ['servo'] }],
];
const CHANGES = [
  ['slower please', { do: 'change', idea: 'slower', speed: 'slower' }],
  ['green instead, and with a beep', { do: 'change', idea: 'green LEDs and a beep', colors: ['green'], add: ['buzzer'], sound: 'beep' }],
  ['only when I press something', { do: 'change', idea: 'start with a button', sensor: 'button' }],
  ['no light', { do: 'change', idea: 'without LEDs', remove: ['led'] }],
];

/** a small model likes to fill in more than it was asked for. What the parts do not need goes, and so do numbers and habits nobody spoke of */
const NUMBER = /\d|\b(one|two|three|four|five|six|seven|eight|nine|ten|once|twice|half|a (second|minute)|un|une|deux|trois|quatre|cinq|dix)\b|[一二两三四五六七八九十半]/i;
function pruned(a, said) {
  const p = Object.fromEntries(Object.entries(a).filter(([k]) => k in FIELDS)), parts = p.parts, drop = (...keys) => { for (const k of keys) delete p[k]; };
  if (parts) {
    if (!parts.includes('led')) drop('leds', 'colors', 'lights');
    if (!parts.includes('buzzer')) drop('sound');
    if (!parts.includes('screen') && !parts.includes('oled')) drop('screen', 'text');
  }
  if (!NUMBER.test(said)) drop('above', 'below', 'times', 'stay_ms');
  if (!/batter|\bpile\b|without (an )?arduino|no arduino|sans arduino|电池/i.test(said)) drop('battery');
  if (!/toggle|switch|again|on and off|press|bascul|appu|开关|切换|按/i.test(said)) drop('toggle');
  if (!/\boff\b|stop|unless|until|éteint|éteins|arrêt|关|停/i.test(said)) drop('opposite');
  return p;
}
const SOUND = /sound|noise|song|music|beep|buzz|siren|alarm|loud|ring|bell|play|\bson\b|bruit|musique|chanson|声|音|响|歌/i, SHOW = /tell|show|screen|display|measur|read|how (hot|cold|far|much|many|loud)|number|affich|écran|显示|屏/i;
/** words that leave nothing open win from what the AI made of them: w is the wish of the rules for the same sentence */
function grounded(p, w, said, change) {
  if (p.sound && change && !SOUND.test(said)) delete p.sound;
  if ((p.screen ?? 'reading') === 'reading' && !SHOW.test(said) && (change || p.parts?.some(o => !/screen|oled/.test(o)))) { delete p.screen; if (p.parts) p.parts = p.parts.filter(o => o !== 'screen'); }
  if (!w) return p;
  const q = planOf(w);
  if (change && q.sensor) p.anew = true;                                             // "only when it is dark" also ends an older "brighter than 60"
  if (q.sensor) { if (p.sensor !== q.sensor) { delete p.above; delete p.below; } p.sensor = q.sensor; }
  if (q.above != null || q.below != null) { delete p.above; delete p.below; if (q.above != null) p.above = q.above; else p.below = q.below; }
  const lit = change || p.parts?.includes('led');
  if (w.told && lit) { const both = (p.colors ?? []).filter(c => q.colors?.includes(c)); p.colors = both.length ? both : q.colors; }
  if (w.asked && lit) p.leds = Math.min(8, w.asked);
  if (w.pattern && lit && !p.lights) p.lights = w.pattern;
  if (w.real && Object.keys(w.real).length) { p.real = w.real; if (!change) p.parts = [...new Set([...(p.parts ?? []), ...q.parts])]; }       // a part named from the catalogue
  if (w.song && !p.sound && (change ? w.outputs.includes('buzzer') : p.parts?.includes('buzzer'))) p.sound = w.song;
  return p;
}
/** wall power kills: this is not left to the AI */
const WALL = /\bwall ?(outlet|socket|power|plug)|\bmains\b|\b(110|115|120|220|230|240) ?v(olts?)?\b|\bpower outlet|prise (murale|de courant|électrique)|\bsecteur\b|插座|市电|220伏/i;
const PLAIN = { sensor: 'none', parts: [], leds: 0, colors: [], lights: 'none', sound: 'none', screen: 'none', text: '', cycle_ms: 0, stay_ms: 0, times: 0, toggle: false, opposite: false, battery: false }, plan = p => ({ ...PLAIN, ...p });
/** the plan that is on the bench with a change worked in */
export function changed(was, c) {
  const p = { ...was }, had = new Set(p.parts ?? []), has = o => had.has(o);
  for (const k of Object.keys(FIELDS)) if (k !== 'parts' && c[k] != null) p[k] = c[k];
  if (c.sensor && (c.sensor !== was.sensor || c.anew)) { for (const k of ['above', 'below']) if (c[k] == null) delete p[k]; }
  if (c.above != null) delete p.below; else if (c.below != null) delete p.above;
  if (c.sensor && (c.sensor !== was.sensor || c.anew)) p.real = { ...was.real, pushbutton: undefined, pot: undefined, hcsr04: undefined };
  if (c.real) p.real = { ...p.real, ...c.real };
  for (const o of c.add ?? []) had.add(o);
  if (c.lights || (c.leds > 0 && !has('led'))) had.add('led');
  if (c.sound) had.add('buzzer');
  if (c.screen && !has('oled')) had.add('screen');
  if ((c.add ?? []).includes('led') && !(c.leds > 0)) p.leds = (was.parts ?? []).includes('led') ? Math.min(8, (was.leds || 1) + 1) : 1;
  for (const o of c.remove ?? []) {
    had.delete(o);
    if (o === 'led') { p.leds = 0; p.colors = []; delete p.lights; }
    if (o === 'buzzer') delete p.sound;
    if (o === 'screen' || o === 'oled') { delete p.screen; delete p.text; }
  }
  if (c.speed && !c.cycle_ms) p.cycle_ms = Math.round((was.cycle_ms || USUAL[was.lights] || 1000) * (c.speed === 'faster' ? 0.4 : 2.5));
  p.parts = [...had];
  return p;
}
/** how long one cycle of each pattern takes when nobody says (robot-code.js) */
const USUAL = { twinkle: 480, flicker: 560, fade: 3000, alternate: 600, chase: 700, fill: 1800, strobe: 400, heartbeat: 1000 };

// ================================================================ from a plan to a wish of robot-builder.js
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, Math.round(Number(v) || 0)));
/** words for a screen go into the code between quotes: only plain letters, no quotes or backslashes */
const words = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7e]/g, '').replace(/["\\]/g, '').trim().slice(0, 32);
export function wishOf(raw) {
  const p = plan(raw && typeof raw === 'object' ? raw : {}), list = v => (Array.isArray(v) ? v : []), how = {}, traffic = p.lights === 'traffic_light', text = words(p.text);
  let input = SENSORS[p.sensor] ?? (Object.hasOwn(SENSE, p.sensor ?? '') ? p.sensor : null);
  const outputs = [...new Set(list(p.parts).map(k => OUTPUTS[k]).filter(Boolean))], need = o => { if (!outputs.includes(o)) outputs.push(o); };
  const song = SOUNDS.slice(2, 10).includes(p.sound) ? p.sound : undefined, level = ['pot', 'ldr', 'hcsr04', 'tmp36', 'sound', 'soil', 'mq2'].includes(input) || !!SENSE[input]?.max;
  const shows = SCREENS.includes(p.screen) && p.screen !== 'reading' && !(p.screen === 'text' && !text) ? p.screen : null;
  if (LIGHTS.includes(p.lights) || p.leds > 0) need('led');
  if (SOUNDS.includes(p.sound)) need('buzzer');
  if ((shows || (p.screen === 'reading' && input)) && !outputs.some(o => /lcd|oled/.test(o))) need('lcd1602');
  if (['dice', 'coin', 'magic8ball', 'counter'].includes(shows) && !input) input = 'pushbutton';
  if (input && !outputs.length) need(level && input !== 'pot' ? 'lcd1602' : 'led');
  if (!outputs.length) return null;
  const leds = !outputs.includes('led') ? 0 : traffic ? 3 : clamp(p.leds || list(p.colors).length || 1, 1, 8), colors = list(p.colors).filter(c => COLORS.includes(c));
  if (p.cycle_ms > 0) how.period = clamp(p.cycle_ms, 40, 600000);
  if (p.times > 0) how.times = clamp(p.times, 1, 50);
  if (p.stay_ms > 0) { if (shows === 'countdown') how.from = clamp(p.stay_ms, 1000, 3600000); else how.hold = clamp(p.stay_ms, 20, 600000); }
  if (level && input !== 'pot') { if (p.above != null) how.limit = `value > ${clamp(p.above, 0, 400)}`; else if (p.below != null) how.limit = `value < ${clamp(p.below, 0, 400)}`; }
  if (p.lights === 'blink') how.blink = true;
  if (p.lights === 'steady' && !input) how.steady = true;
  if (p.opposite === true && input) how.invert = true;
  if (song) how.tune = true;
  if (shows === 'text' || (p.lights === 'morse' && text)) how.text = text;
  if (shows === 'clock') how.clock = true; if (shows === 'countdown') how.down = true; if (shows === 'counter') how.count = true;
  if (['dice', 'coin', 'magic8ball'].includes(shows)) how.dice = true;
  const morse = p.lights === 'morse', pattern = ['none', 'steady', 'blink', 'traffic_light'].includes(p.lights) ? undefined : LIGHTS.includes(p.lights) ? p.lights : undefined;
  return {
    input, outputs, leds, asked: 0, traffic, how, left: [], real: Object.fromEntries(Object.entries(p.real ?? {}).filter(([, v]) => v)), named: outputs.length, said: '', pattern, song, siren: p.sound === 'siren' || undefined, pitch: p.sound === 'follow_sensor' || undefined,
    plain: p.battery === true && (!input || input === 'pushbutton') && outputs.every(o => o === 'led' || o === 'buzzer'),
    pick: { coin: ['Coin', 'Heads', 'Tails'], magic8ball: ['Answer', 'Yes', 'No', 'Maybe', 'Ask again'] }[shows], morse: morse ? text || 'SOS' : undefined,
    colors: traffic ? ['red', 'yellow', 'green'] : colors.length ? colors : leds > 1 ? ['red', 'yellow', 'green', 'blue'] : ['red'], fade: p.lights === 'fade', chase: false, toggle: p.toggle === true && !!input && !level,
  };
}

/** the other way round, so that a circuit the rules made can be changed in words too */
export function planOf(w) {
  const back = (map, v) => Object.keys(map).find(k => map[k] === v), h = w.how, limit = /value ([<>]) (\d+)/.exec(h.limit ?? '');
  const p = {
    sensor: back(SENSORS, w.input) ?? w.input ?? undefined, real: w.real && Object.values(w.real).some(Boolean) ? w.real : undefined, parts: w.outputs.map(o => back(OUTPUTS, o)), leds: w.leds, colors: w.leds ? [...new Set(w.colors)].filter(c => COLORS.includes(c)) : [],
    lights: w.traffic ? 'traffic_light' : w.pattern ?? (h.blink ? 'blink' : h.steady ? 'steady' : undefined), sound: w.siren && w.outputs.includes('buzzer') ? 'siren' : h.tune ? w.song ?? 'twinkle' : w.pitch ? 'follow_sensor' : undefined,
    screen: w.pick ? (w.pick[0] === 'Coin' ? 'coin' : w.pick[0] === 'Answer' ? 'magic8ball' : 'dice') : h.dice ? 'dice' : h.text && !w.morse ? 'text' : h.clock ? 'clock' : h.down ? 'countdown' : h.count ? 'counter' : undefined,
    text: h.text, cycle_ms: h.period, stay_ms: h.down ? h.from : h.hold, times: h.times, toggle: w.toggle || undefined, opposite: h.invert || undefined, battery: w.plain || undefined,
    ...(limit ? { [limit[1] === '>' ? 'above' : 'below']: +limit[2] } : {}),
  };
  return Object.fromEntries(Object.entries(p).filter(([, v]) => v != null && v !== 0 && !(Array.isArray(v) && !v.length)));
}

// ================================================================ the conversation
const TWEAKS = /\b(it|its|them|that|this|instead|too(?=\W*$|,| and\b)|also|as well|add|remove|without|with(?=out)|change|faster|slower|quicker|more|less|fewer|only|no|another|longer|shorter|now|make the|plus|moins|ajoute|enlève|aussi|change|seulement|vite|lent)\b|更|快|慢|加|去掉|换|改|只|也/i;
const ASKS = /\?|？|^\s*(why|how|what|which|who|is|are|do|does|can|could|should|explain|tell me (why|how|what|about)|pourquoi|comment|qu'|quel|est-ce)\b|为什么|什么|怎么|吗/i;
/**
 * think(messages, schema): the AI, or null for the rules alone. rules(text): { project } or { wish, sure }, what robot-builder.js makes of it by itself.
 * bench: what it can do on the table, each giving back { ok, note }, with a note for the AI:
 *   look(): what is there; mine(): the key of a circuit it built that is still there as it was, or 0; theirs(): is there a board somebody wired;
 *   build(wish, instead), code(wish), project(id), simulate(on), check(), undo()
 * ask(text) gives { do, ok, note, reply }: reply only when the AI has something to say, for the rest the page tells what was built
 */
const ORDERS = [['help', /^(help|aide|帮助)\W*$|what (else )?can (you|i) (do|build|make|say|ask)|que (sais|peux)-tu faire|你(能|会)(做|干)什么/i], ['undo', /^(undo|take (it|that) back|go back|annule|撤销)\b/i], ['stop', /^(stop|turn (it |the power )?off|power off|arrête|éteins|停止?)\W*$/i], ['simulate', /^(simulate|start|run|turn (it |the power )?on|power on|go|try it|démarre|simule|开始|运行)( it)?\W*$/i],
  ['check', /(does(n'?t| not)|is(n'?t| not)|won'?t|not) (work|light|turn|spin|beep|move|do)|nothing happens|does nothing|\bbroken\b|what'?s wrong|find (the |my )?(mistakes?|problems?|errors?)|\bdebug\b|check (it|my|the)|ne (marche|fonctionne) pas|不(工作|亮|动)|坏了/i]];
/** a change in plain words, without the AI: faster, another color, one part more or less */
function byRules(all, rules) {
  const sum = {};
  for (const part of all.split(/[,;，。]|\b(?:and|but|et|mais)\b/).filter(x => x.trim())) for (const [k, v] of Object.entries(clause(part, rules(part).wish) ?? {})) sum[k] = Array.isArray(v) && sum[k] ? [...sum[k], ...v] : v;
  return Object.keys(sum).length ? sum : null;
}
function clause(said, w) {
  const c = {}, q = w ? planOf(w) : {}, less = /\b(remove|without|no|delete|take away|sans|enlève)\b|去掉|不要/i.test(said);
  if (/\b(fast|faster|quicker|plus vite)\b|快/i.test(said)) c.speed = 'faster'; else if (/\b(slow|slower|lent|plus lentement)\b|慢/i.test(said)) c.speed = 'slower';
  if (w) {
    if (less) { if (w.named) c.remove = q.parts; else if (q.sensor) c.sensor = 'none'; } else {
      if (q.sensor) { c.sensor = q.sensor; c.anew = true; }
      const named = w.outputs.filter(o => o !== 'led' || /\b(leds?|lights?|lamps?|lumières?)\b|灯/i.test(said)).map(o => Object.keys(OUTPUTS).find(k => OUTPUTS[k] === o));
      if (named.length && /\b(add|also|too|and|with|plus|another|ajoute|aussi|avec)\b|加|也/i.test(said)) c.add = named;
      if (q.real) c.real = q.real;
      if (w.told) c.colors = q.colors;
      if (w.asked) c.leds = Math.min(8, w.asked);
      if (w.pattern) c.lights = w.pattern;
      if (q.sound) c.sound = q.sound;
      for (const k of ['above', 'below']) if (q[k] != null) c[k] = q[k];
    }
  }
  return Object.keys(c).length ? c : null;
}
const LESS = /\b(no|not|without|remove|delete|take|only|just|instead|lose|stop|don'?t|off|less|fewer|replace|swap|sans|enlève|seulement|plus de)\b|去掉|不要|只|换/i, LOUDER = /\b(make it |be )?(a (bit|little) |much |even )?louder\b(?= please|,| and |\W*$)/i;
/** a question about one part: the facts of the parts list answer it, better than a small AI can */
const ABOUT = /^\s*(what('?s| is| are| does| do)\b|explain\b|tell me (more )?about\b|describe\b|how (do|does|can|should|to|would)\b.*\b(use|wire|connect|work|works|hook|attach|plug|need)\b|(do|can) you (know|have|use)\b|have you (got )?|what.{0,20}\b(for|do)\W*$|(c'est|qu'est[- ]ce) |à quoi sert|comment (utiliser|brancher|connecter|marche|fonctionne)|connais-tu)|什么是|是什么|怎么(用|接|连)|有什么用|做什么/i;
const PARTS = /\b(what|which|how many|list|all)\b.{0,20}\b(parts|components)\b|quel(le)?s (pièces|composants)|(哪些|多少).{0,4}(零件|元件)/i;
/** a question about the world, not a request */
const WONDER = /^\s*(why|who|how (many|much|do|does|did|is|are|can|big|strong|far|long|fast)|what (is|are|does|do|happens)|is|are|does|do|did|can (a|an|the|my|it)|could (a|an|the|it)|pourquoi|combien|est-ce que)\b|为什么|多少/i, MAKE_IT = /\b(make|build|create|want|need|show|tell|wire|construi|fai[st]|veux)\b|做|搭|想要/i;
/** how somebody starts to speak of something new */
const NEW = /^\s*((something|anything) |(a|an|un|une) (?!(bit|little|few|lot|peu))[\w-]+ (that|for|to|which|when|where|who|with|qui|pour)\b|(tell|warn|remind|help|scare|wake) (me|my|us)\b|help my\b|my (?!(mind|circuit|led|light|code))\w+ (wants?|needs?)\b|i (want|need|would like|'d like) (something|(a|an) [\w-]+ (that|for|to|which|when)|my \w+ to)\b|quelque chose|un truc)/i;
const WHEN = /^(no,? |but |and )*(only |just )?(when|if|while|at night|in the dark|quand|seulement|当|只)(?!.*[,，])/i;
export function createAgent({ think, rules, bench }) {
  let past = [], onBench = null;
  const plans = new Map();                                                           // what each circuit on the bench was built from
  const keep = (text, a) => { past.push({ role: 'user', content: text.slice(0, 200) }, { role: 'assistant', content: JSON.stringify(a).slice(0, 400) }); past = past.slice(-4); };
  const put = (wish, p, instead, fresh = false) => { const r = bench.build(wish, instead); if (r.ok) plans.set(r.key, onBench = p); return { do: instead && !fresh ? 'change' : 'build', ...r, wish }; };
  const same = p => JSON.stringify(planOf(wishOf(p))) === JSON.stringify(planOf(wishOf(onBench)));
  const load = id => { const r = bench.project(id); if (r.ok) onBench = null; return { do: 'project', ...r }; };
  async function ask(text) {
    const said = text.trim().slice(0, 400), ai = think();
    onBench = plans.get(bench.mine()) ?? null;
    if (WALL.test(said)) return { do: 'wall', ok: false };
    const mine = !!onBench, plain = said.replace(LOUDER, ' ').trim(), known = (plain && rules(plain)) || {}, question = ASKS.test(said);
    const afresh = /\b(chang(e|ed|ing) my mind|something (else|different)|start over|forget (it|that)|new (one|circuit|project)|build|autre chose)\b|重新|新的/i.test(said) || (NEW.test(said) && !/\b(too|also|as well|instead|aussi)\W*$/i.test(said)), tweak = mine && !afresh && TWEAKS.test(said);
    const over = afresh && /my mind|start over|forget (it|that)|instead|重新/i.test(said);               // then its last circuit makes room for the new one
    const order = ORDERS.find(([, say]) => say.test(said))?.[0];
    if (order === 'help') return { do: order, ok: true };
    const about = (ABOUT.test(said) || /^.{1,40}[?？]\s*$/.test(said)) && !/\b(when|if|why|burn|too|my|blink|faster)\b/i.test(said) ? partsIn(said) : [];
    if (about.length) return { do: 'about', ok: true, types: [...new Set(about.map(x => x.type))].filter((x, _, all) => all.length < 2 || !/^(wire|cable|breadboard|arduino)$/.test(x)).slice(0, 2) };
    if (PARTS.test(said) && !/\b(build|make|with|circuit)\b/i.test(said)) return { do: 'parts', ok: true };
    if (order === 'undo') { onBench = null; return { do: order, ...bench.undo() }; }
    if (order === 'simulate' || order === 'stop') return { do: order, ...bench.simulate(order === 'simulate') };
    if (order === 'check' && !ai) return { do: order, ...bench.check() };
    if (!ai && mine && !afresh && (TWEAKS.test(said) || known.wish?.named === 0)) { const c = byRules(plain, rules); if (c) { const p = changed(onBench, c), wish = wishOf(p); if (wish) return same(p) ? { do: 'same', ok: true } : put(wish, p, true); } }
    // what the rules know by heart needs no thinking
    if (known.project && !question && !tweak) return load(known.project);
    if (known.wish && !question && (!ai || known.wish.demo || (known.sure && (!mine || afresh)))) { const p = known.wish.demo ? null : planOf(known.wish), r = put(known.wish, p, over, over); keep(said, { do: 'build', ...p }); return r; }
    if (!ai) return { do: question ? 'ask' : 'lost', ok: false };

    const now = `On the bench: ${bench.look()}.${mine && !afresh ? ` You built it: ${JSON.stringify(onBench)}` : ''}`, user = q => ({ role: 'user', content: q }), robot = a => ({ role: 'assistant', content: JSON.stringify(a) });
    const messages = [{ role: 'system', content: SYSTEM }, ...[...SHOTS, ...(mine ? CHANGES : [])].flatMap(([q, a]) => [user(q), robot(a)]), ...past, user(`(${now})\n${said}`)];
    const a = await ai(messages, ANSWER);
    if (!a) return null;
    // a small model thinks it lacks a part that the parts list has
    if (a.do === 'talk' && known.wish?.parts && !question) { const p = planOf(known.wish), r = put(known.wish, p, false); keep(said, { do: 'build', ...p }); return r; }
    // what makes no sense now becomes what does: a small model mixes these up
    if (a.do === 'change' && (!mine || afresh)) { a.do = 'build'; a.parts ??= a.add; } else if (a.do === 'build' && tweak) { a.do = 'change'; a.add ??= a.parts; }
    if (a.do === 'code' && !bench.theirs()) a.do = mine && !afresh ? 'change' : 'build';
    if (a.do === 'change' && WHEN.test(said) && !known.wish?.named) { delete a.add; delete a.remove; }                     // "only when someone walks by" asks for no new part
    if (a.do === 'change') {
      if (!LESS.test(said)) delete a.remove;
      if (known.wish?.told && !onBench.parts?.includes('led') && !a.remove?.includes('led')) a.add = [...new Set([...(a.add ?? []), 'led'])];      // a color needs a light
      if (a.add && !SHOW.test(said)) a.add = a.add.filter(o => !/screen|oled/.test(o));
    }
    // what is said plainly is done as it was said
    const sure = a.do === 'change' ? byRules(plain, rules) : null;
    if (sure) {
      a.add = [...new Set([...(a.add ?? []).filter(o => !sure.remove?.includes(o)), ...(sure.add ?? [])])];
      a.remove = [...new Set([...(a.remove ?? []).filter(o => !sure.add?.includes(o)), ...(sure.remove ?? [])])];
      if (sure.speed) a.speed = sure.speed;
      if (sure.sensor === 'none') a.sensor = 'none';
      for (const o of sure.remove ?? []) for (const k of { led: ['leds', 'colors', 'lights'], buzzer: ['sound'], screen: ['screen', 'text'], oled: ['screen', 'text'] }[o] ?? []) delete a[k];
    }
    /** what came of it, told by the AI in its own words */
    const explain = async note => (await ai([...messages, robot({ do: a.do }), user(`You found: ${note}\nExplain this to me and say what to do next. Use only these facts. Answer with "talk" in the language of: "${said}"`)], ANSWER))?.reply ?? '';
    let r;
    if ((question && ['simulate', 'stop', 'undo'].includes(a.do)) || (WONDER.test(said) && !MAKE_IT.test(said) && ['build', 'change', 'code', 'project'].includes(a.do))) { a.do = 'talk'; a.reply = (await ai([...messages, robot({ do: 'talk' }), user(`That was a question. Answer it in one or two sentences with "talk" in its own language: "${said}"`)], ANSWER))?.reply ?? ''; if (!a.reply) return { do: 'lost', ok: false }; }
    if (a.do === 'build' || a.do === 'change' || a.do === 'code') {
      const clean = grounded(pruned(a, said), known.wish, said, a.do === 'change'), p = a.do === 'change' ? changed(onBench, { ...clean, add: a.add, remove: a.remove, speed: a.speed, ...(sure?.sensor === 'none' ? { sensor: 'none' } : {}) }) : clean, wish = wishOf(p);
      if (!wish) r = { do: 'lost', ok: false };
      else if (a.do === 'change' && same(p)) r = { do: 'same', ok: true };
      else if (a.do === 'code') r = { do: 'code', ...bench.code(wish), wish };
      else r = put(wish, p, a.do === 'change' || over, over);
    } else if (a.do === 'project') r = load(a.project);
    else if (a.do === 'simulate' || a.do === 'stop') r = { do: a.do, ...bench.simulate(a.do === 'simulate') };
    else if (a.do === 'undo') { r = { do: 'undo', ...bench.undo() }; onBench = null; }
    else if (a.do === 'check') { r = { do: 'check', ...bench.check() }; if (!r.ok) r.reply = await explain(r.note); }
    else r = { do: 'talk', ok: true, reply: String(a.reply ?? '').trim() };
    keep(said, { ...a, ...(r.reply ? { reply: r.reply } : {}) });
    return { ...r, plan: onBench };
  }
  return { ask };
}
