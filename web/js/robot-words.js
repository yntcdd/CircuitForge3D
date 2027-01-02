// The ideas behind a sentence. robot-builder.js knows parts ("LED", "buzzer"); this file knows things people ask for ("christmas lights",
// "a candle", "a police car") and says them again in parts, with the colors, the pattern of light and the song that go with them.
//
//   explain("play jingle bells")  ->  { text: "play  song ", song: 'jingle' }
//
// It also mends spelling: "chrismas" is read as "christmas". Words between quotes are left alone, because a screen has to show them.

import { readHow } from './robot-code.js';

const IDEAS = [];
/** say: what is written; to: the same in words that robot-builder.js knows; has: leds, colors, pattern, song, siren, pick, pitch */
const idea = (say, to, has = {}) => IDEAS.push({ say: new RegExp(say.source, 'g'), to, ...has });

// ---------------------------------------------------------------- songs; first, so that "jingle bells" is no bell and "little star" no star
idea(/twinkle,? twinkle( little stars?)?/, 'song', { song: 'twinkle' });
idea(/jingle bells?|(christmas|xmas|holiday) (songs?|music|carols?|tune|melody)|(chanson|musique) de noël|vive le vent|圣诞(歌|音乐)/, 'song', { song: 'jingle' });
idea(/(happy )?birthday (songs?|music|tune|melody)|(play|sing)s? happy birthday|(chanson|musique) d'anniversaire|生日(歌|快乐歌)/, 'song', { song: 'birthday' });
idea(/ode to joy|beethoven|hymne à la joie|欢乐颂/, 'song', { song: 'joy' });
idea(/lullaby|(good ?night|sleep|bedtime) (songs?|music)|berceuse|摇篮曲/, 'song', { song: 'lullaby' });
idea(/mary had a little lamb|nursery rhyme/, 'song', { song: 'mary' });
idea(/fr[eè]re jacques|are you sleeping|两只老虎/, 'song', { song: 'jacques' });
idea(/ding[ -]?dong|叮咚/, 'song', { song: 'dingdong' });
idea(/music ?box|jukebox|ice cream truck|bo[iî]te à musique|八音盒/, 'song', { song: 'twinkle' });

// ---------------------------------------------------------------- lights with a pattern
const FESTIVE = ['red', 'green', 'yellow', 'blue'], PARTY = ['pink', 'blue', 'green', 'violet', 'orange', 'yellow'], EMERGENCY = ['red', 'blue'], FLAME = ['orange', 'yellow', 'red'];
idea(/((christmas|xmas|x-mas|holiday|festive|hanukkah|diwali)('s)?[ -]?)(trees?|lights?|leds?|lamps?|decorations?|garlands?|wreaths?|stars?)( (lights?|leds?))?|\b(christmas|xmas|santa( claus)?|rudolph|hanukkah|menorah|diwali)\b|(lumières?|guirlandes?|sapins?|arbre)( lumineuses?)? de noël|\bnoël\b|\bguirlandes?\b|圣诞(节|树|灯|彩灯)*|彩灯/, 'leds', { leds: 8, colors: FESTIVE, pattern: 'twinkle', tune: 'jingle' });
idea(/(fairy|string|twinkle|twinkling|sparkling|starry) (lights?|leds?)|lights? strings?|\b(starry|night) ?sky\b|\bstars\b|\bgalaxy\b|\bconstellations?\b|\bfirefl(y|ies)\b|\bsnow(flakes?|ing)?\b|ciel étoilé|\bétoiles\b|\blucioles?\b|星星|星空|萤火虫/, 'leds', { leds: 6, colors: ['warmwhite', 'white', 'yellow'], pattern: 'twinkle' });
idea(/(disco|party|dance ?floor|dance|club|rave|concert|stage|carnival|dj)[ -]?(lights?|leds?|lamps?|balls?)|\b(disco|rave|nightclub|dance ?floor|carnival)\b|\b(a|for (a|my)) party\b|boule à facettes|\bfête\b|迪斯科|派对/, 'leds', { leds: 6, colors: PARTY, pattern: 'twinkle', tune: 'joy' });
idea(/\bfireworks?\b|feux? d'artifice|烟花/, 'leds', { leds: 7, colors: PARTY, pattern: 'twinkle' });
idea(/(police|cop|emergency|ambulance|sheriff|patrol)[ -]?(cars?|lights?|leds?|sirens?|vans?)|\b(police|ambulance|cops?)\b|警(车|灯|察)|救护车/, 'leds', { leds: 4, colors: EMERGENCY, pattern: 'alternate', siren: true });
idea(/fire ?(truck|engine)s?( lights?)?|camion de pompiers?|消防车/, 'leds', { leds: 4, colors: ['red', 'white'], pattern: 'alternate', siren: true });
idea(/(rail(road|way)|train|level)[ -]?crossing( lights?| signals?)?|passage à niveau|铁路道口/, 'leds', { leds: 2, colors: ['red'], pattern: 'alternate' });
idea(/(hazard|warning|construction|road ?work)[ -]?(lights?|leds?|lamps?|beacons?)|(turn|turning) (signals?|indicators?)|\bclignotants?\b|转向灯/, 'leds', { leds: 2, colors: ['orange'], pattern: 'strobe', period: 800 });
idea(/(airplane|aeroplane|plane|aircraft|runway|landing)[ -]?(lights?|leds?|strobes?)|\bufos?\b|flying saucers?|\bspace ?ships?\b|\balien( ship)?s?\b|\bvaisseau spatial\b|飞碟|飞船/, 'leds', { leds: 6, colors: ['green', 'white', 'red'], pattern: 'chase' });
idea(/(birthday )?cakes?( with)?( \S+)? candles?|birthday cakes?|gâteau d'anniversaire|生日蛋糕/, 'leds', { leds: 5, colors: ['warmwhite', 'yellow', 'orange'], pattern: 'flicker', tune: 'birthday' });
idea(/\bbirthdays?( party| lights?)?\b|\banniversaire\b|生日/, 'leds', { leds: 6, colors: PARTY, pattern: 'twinkle', tune: 'birthday' });
idea(/\b(camp ?|bon)?fires?( ?places?)\b|\b(camp ?|bon)fires?\b|\bflames? (lamp|light|effect)s?|\blava( lamps?)?\b|\bvolcano(es)?\b|feu de camp|\bcheminée\b|篝火|火山/, 'leds', { leds: 5, colors: FLAME, pattern: 'flicker' });
idea(/\bcandles?( ?lights?)?\b|\bcandlelight\b|\bbougies?\b|蜡烛/, 'led', { colors: ['warmwhite'], pattern: 'flicker' });
idea(/\b(halloween|jack[ -]?o['’]?[ -]?lanterns?|pumpkins?|haunted house|ghosts?|spooky|monster)( \S*lights?| pumpkins?| house)?\b|\bcitrouille\b|\bfantômes?\b|万圣节|南瓜灯/, 'leds', { leds: 3, colors: ['orange', 'orange', 'violet'], pattern: 'flicker' });
idea(/\blightning\b|\bthunder( ?storms?)?\b|\bstorms?\b|\béclairs?\b|\borage\b|闪电|雷/, 'leds', { leds: 3, colors: ['coolwhite', 'white'], pattern: 'lightning' });
idea(/\bheart ?beats?\b|\bbeating heart\b|\b(love )?hearts?\b|\bvalentines?('s)?( day)?\b|\bpulse (rate|monitor)\b|\b(battement de )?cœur\b|\bcoeur\b|爱心|心跳|情人节/, 'leds', { leds: 2, colors: ['red', 'pink'], pattern: 'heartbeat' });
idea(/\blight ?houses?\b|\bbeacons?\b|\bphares?\b|灯塔/, 'led', { colors: ['white'], pattern: 'fade' });
idea(/\bstrobe( lights?)?\b|\bstroboscope\b|频闪/, 'led', { colors: ['white'], pattern: 'strobe' });
idea(/\bmorse( code)?\b( (for|of|that))?|\bs\.?o\.?s\b|摩斯(密码|电码)?/, 'led', { pattern: 'morse' });
idea(/(loading|progress|battery|power|level) ?(bar|level|indicator|gauge)s?|\bequali[sz]er\b|barre de progression|进度条/, 'leds', { leds: 6, colors: ['green'], pattern: 'fill' });
idea(/(rocket|space) ?(ship )?launch(es|er)?|\brockets?\b|\bfusées?\b|火箭/, 'countdown from 10 on a screen and a red led');
idea(/\blasers?( beams?| pointers?)?\b|激光/, 'led', { colors: ['red'] });
idea(/\b(sun(rise)?|moon|lava|mood|ambient|relaxing|sleep)[ -]?(lights?|lamps?)\b|\bnorthern lights\b|\baurora\b|氛围灯/, 'leds', { leds: 3, colors: ['violet', 'pink', 'blue'], pattern: 'fade' });
idea(/\bknight ?rider\b|\bkitt\b|\bcylon\b|\blarson scanner\b|\bsnake lights?\b|跑马灯|流水灯/, 'leds', { leds: 6, colors: ['red'], pattern: 'chase' });

// ---------------------------------------------------------------- lamps
idea(/\b(street|porch|garden|outdoor|outside|hallway|path|camping|patio) ?(lights?|lamps?|lanterns?)\b|\bdusk to dawn\b|\blampadaires?\b|\bréverbères?\b|路灯|夜灯/, 'night light', { colors: ['warmwhite'] });
idea(/\bflash ?lights?\b|\btorch(es)?\b|\bhead ?lamps?\b|\blampe de poche\b|手电筒?/, 'button that switches on and off an led', { colors: ['white'] });
idea(/\b(desk|table|bedside|bedroom|reading|kitchen|room|ceiling|study) ?(lights?|lamps?)\b|\blight switch(es)?\b|\blampe de (bureau|chevet)\b|台灯/, 'button that toggles an led', { colors: ['warmwhite'], unless: /\b(when|if|dark|night|motion|clap|sound|button|knob|sensor|touch|dim)/ });
idea(/\b(bike|bicycle|rear|tail|brake) ?lights?\b|\bfeu de vélo\b|自行车灯/, 'led', { colors: ['red'], pattern: 'strobe', period: 500 });

// ---------------------------------------------------------------- alarms and sensors
idea(/\b(fire|smoke|gas|carbon monoxide|co) ?(alarms?|detectors?|sensors?|warnings?)\b|\bdétecteur de fumée\b|\balarme incendie\b|(火灾|烟雾)(报警器?|警报器?)/, 'smoke alarm buzzer and a red led', { siren: true });
idea(/\b(burglar|intruder|thief|home|house|room|bedroom|door|security|cookie|locker)[ -]?(alarms?|security|systems?|guards?)( systems?)?\b|\bsecurity\b|\bbooby ?traps?\b|\balarme (de maison|antivol)\b|防盗(报警器?)?/, 'motion alarm buzzer and a red led', { siren: true });
idea(/\b(parking|reverse|reversing|backup|back-up) ?(sensors?|alarms?|assist(ant)?|aid|help(er)?)\b|\bradar de recul\b|倒车雷达/, 'distance buzzer and 4 leds', { colors: ['green', 'yellow', 'red'] });
idea(/\b(rain|flood|leak|water level) ?(alarms?|detectors?|sensors?|warnings?)\b/, 'moisture alarm buzzer wetter than 50');
idea(/\b(wakes? (me|us|you|him|her|them)( up)?|wake[ -]?up)( (light|alarm))?( (every|in the) morning)?\b|\bsunrise alarm( clock)?\b|\balarm clock\b|\bréveil\b|\broosters?\b|闹钟|叫醒我?/, 'buzzer song when it is brighter than 60', { song: 'joy' });
idea(/\b(when|once|if|after)( it| the sun| the room)? (gets|is|becomes|comes|turns|goes) (bright|light|up)(er)?( outside)?\b|\bat (sunrise|dawn)\b|\bin the morning\b|天亮/, 'when it is brighter than 60');
idea(/\b(when|if|whenever|once)( \S+){1,2} (door|drawer|box|fridge|window|lid|cupboard|closet|chest)s? (is |gets )?(left )?open(s|ed)?\b/, 'when the distance is more than 15');
idea(/\b(is|gets|becomes|too|goes|when|if)( it is| it's)? wet\b/, 'is wetter than 60');
idea(/\b(is|gets|it's|too|when|if|becomes|outside)( it is| it's| it gets)?( too| very)? cold\b(?! ?er)|\b(il )?fait froid\b/, 'is colder than 15');
idea(/\b(blow|blows|blowing)( it| them)? out\b/, 'turns off when there is a loud sound');
idea(/\b(fridge|refrigerator|freezer) ?(alarms?|monitors?)\b/, 'alarm buzzer and a screen when it gets hotter than 8');
idea(/\b(clapper|clap[ -]?(switch|lights?|lamps?|on)( clap off)?( lights?)?)\b/, 'led that toggles when I clap', { colors: ['warmwhite'] });
idea(/\b(noise|sound|volume|loudness|decibel|applause|music|vu)[ -]?(level )?(meters?|levels?|lights?|visuali[sz]ers?|monitors?)\b|\bmusic reactive\b/, 'loud sound sensor with 6 leds', { colors: ['green', 'green', 'yellow', 'yellow', 'red', 'red'] });
idea(/\b(makes?|making) (a |an |some |any |lots of )?(loud |funny |big |little )*(noises?|sounds?)\b|\bfaire du bruit\b|发出声音/, 'beep');
idea(/\b(air ?condition(er|ing)|ac unit|cooling system|climatiseur|thermostat)s?\b|恒温器?/, 'fan and a screen when it gets hotter than 25');
idea(/\b(weather (station|monitor|forecast)|fever (check|test|detect)\w*|(fish ?tank|aquarium|pool|bath|tea|coffee|soup|milk|bottle|hot tub) ?(temperature|monitor|thermometer|checker)?s?)\b|\bstation météo\b|天气站|气象站/, 'temperature on a screen', { unless: /\bled|\blight|\bbuzz|\bbeep/ });
idea(/\bgreen ?houses?\b|\bserre\b|温室/, 'fan when it gets hotter than 30');

// ---------------------------------------------------------------- things that move
idea(/\b(automatic|smart|self[ -]?opening|touchless|magic)? ?(trash|garbage|rubbish|waste|recycling) ?(cans?|bins?|lids?)?\b|\bdustbins?\b|\bpoubelles?\b|垃圾桶/, 'servo lid when something is closer than 15 cm');
idea(/\b(hand )?(saniti[sz]er|soap)( dispensers?)?\b|洗手液/, 'servo when a hand is closer than 10 cm');
idea(/\b(cat|dog|pet|fish|bird|hamster|candy|treat|snack|food|cookie|chocolate|sweets?)[ -]?(feeders?|dispensers?|machines?)\b|\bvending machines?\b|\bdistributeur( de \S+)?\b|喂食器?|糖果机/, 'servo when I press a button');
idea(/\b(automatic|automated|sliding|smart|supermarket) (doors?|gates?)\b|\bporte automatique\b|自动门/, 'servo door when something is closer than 20 cm');
idea(/\b(garage doors?|elevators?|lifts?|draw ?bridges?|bridges?|cranes?|catapults?|parking (gate|barrier)s?|toll (gate|booth)s?)\b|\b(ascenseur|pont-levis|grue)\b|电梯|吊桥|起重机/, 'servo when I press a button', { unless: /\b(when|if|sensor|knob|motion|close)/, or: 'servo' });
idea(/\brobot(ic)?[ -]?(arms?|hands?|claws?)\b|\bbras (de )?robot(ique)?\b|机械(手|臂)/, 'servo that follows a knob', { unless: /\b(when|if|button|sensor|motion|close)/, or: 'servo' });
idea(/\b(windshield |windscreen )?wipers?\b|\bessuie-glaces?\b|雨刷/, 'servo', { period: 1400 });
idea(/\b(wav(e|es|ing) (hello|hi|goodbye|bye|a flag|flags?|its (hand|arm))|wag(s|ging)?( (its|the|a))? tail|flap(s|ping)?( (its|the))? wings?)\b|挥手/, 'servo', { period: 700 });
idea(/\bmetronomes?\b|\bmétronome\b|节拍器/, 'led and a buzzer', { period: 500 });
idea(/\b(wind ?mills?|wind turbines?|pin ?wheels?|helicopters?|propell[eo]rs?|airplanes?|aeroplanes?)\b|\b(moulin à vent|éolienne|hélicoptère)s?\b|风车|直升机/, 'fan that stays on');
idea(/\b(merry[ -]go[ -]rounds?|carousels?|ferris wheels?|roundabouts?)\b|\b(manège|grande roue)\b|旋转木马|摩天轮/, 'motor that stays on and leds', { leds: 4, colors: PARTY, pattern: 'chase' });
idea(/\b(washing machines?|dryers?|blenders?|mixers?|drills?|conveyor( belts?)?|tooth ?brush(es)?|massagers?|fidget spinners?)\b|\b(machine à laver|mixeur)\b|洗衣机|搅拌机/, 'motor when I press a button', { unless: /\b(when|if|sensor|knob|motion|stays)/, or: 'motor' });

// ---------------------------------------------------------------- games, clocks and signs
idea(/\b(flip a coin|coin[ -]?(flip|toss)(per|er|ing)?|heads or tails)\b|pile ou face|抛硬币/, 'dice', { pick: ['Coin', 'Heads', 'Tails'] });
idea(/\b(magic (8|eight)[ -]?ball|fortune ?tell(er|ing)|yes or no|decision mak(er|ing)|crystal ball)\b|\bvoyante\b|占卜/, 'dice', { pick: ['Answer', 'Yes', 'No', 'Maybe', 'Ask again'] });
idea(/\b(rock[, -]+paper[, -]+(and )?scissors)\b|pierre[, -]+papier[, -]+ciseaux|石头剪刀布/, 'dice', { pick: ['I choose', 'Rock', 'Paper', 'Scissors'] });
idea(/\b(lottery|lucky numbers?|random numbers?|number picker|spin the (wheel|bottle)|name picker)\b|\bloterie\b|抽奖|随机数/, 'dice');
idea(/\b(pomodoro|study) ?(timers?)?\b|番茄钟/, 'countdown from 10 minutes');
idea(/\b(new year'?s?( eve)?|nouvel an)( countdown)?\b|\bcountdown to new year'?s?( eve)?\b|(新年|跨年)(倒计时)?/, 'countdown from 10 and leds', { leds: 4, colors: PARTY, pattern: 'twinkle' });
idea(/\b(quiz|game ?show|trivia|contest|wrong answer) ?(show )?(buzzers?|buttons?)?\b|抢答器/, 'button that beeps and lights a red led');
idea(/\b(score ?boards?|score ?keepers?|scores?|tally|lap counter|step counter|push ?up counter)\b|计分(器|板)/, 'counter');
idea(/\bopen signs?\b/, 'screen that says "WE ARE OPEN"');
idea(/\b(welcome|greeting) (signs?|mats?|messages?|screens?)\b/, 'screen that says "Welcome!"');
idea(/\b(name ?(tags?|plates?|badges?|signs?))\b/, 'screen that says "My name is ..."');
idea(/^\W*(say )?(hello|hi|hey|bonjour|salut|你好)( world| there| robot)?\W*$/, 'screen that says "Hello!"');
idea(/\btheremins?\b|特雷门琴?/, 'buzzer and a distance sensor', { pitch: true });
idea(/\b(pianos?|keyboards?|guitars?|violins?|flutes?|trumpets?|organs?|synth(esi[sz]er)?s?|(musical )?instruments?)\b|钢琴|吉他|乐器/, 'buzzer with a knob');

// ================================================================ patterns that are named by themselves
const PATTERNS = [['twinkle', /\btwinkl|\bsparkl|\bshimmer|\bglitter|\bat random|\brandomly|\bscintill|闪烁不定|随机/], ['flicker', /\bflicker|\bvacill|摇曳/], ['alternate', /\balternat|\btake turns|\bback and forth|\bwig-?wag|\bside to side|\bà tour de rôle|交替|轮流/],
  ['chase', /\bchas(e|er|es|ing)\b|\bone after|\bone by one|\bin (a )?sequence|\brunning (lights?|leds?)|\bin a wave|\bl'un après l'autre|流水|依次/], ['fill', /\bfill(s|ing)? up|\bcount up with lights/], ['strobe', /\bstrob/], ['fade', /\bfad(e|es|ing)\b|\bbreath|\bpuls(e|es|ing)\b|\bfondu|呼吸|渐/]];

// ================================================================ spelling
// the words worth mending: a mistake in any other word does not change the circuit
const KNOWN = `christmas halloween birthday valentine lights light night candle fireworks police ambulance disco party traffic lightning heartbeat lighthouse strobe morse flashlight lantern twinkle sparkle flicker alternate
button press potentiometer knob temperature thermometer moisture plant smoke sound microphone motion movement burglar intruder distance ultrasonic sensor photoresistor brightness darkness touch infrared obstacle
buzzer alarm siren doorbell melody music speaker servo motor propeller display screen blink flash battery arduino drone quadcopter robot remote controlled joystick keypad bluetooth rainbow
green yellow white orange purple violet seconds second minutes minute milliseconds times twice three hotter colder warmer closer farther brighter darker louder higher lower
countdown counter clock stopwatch timer thermostat weather windmill helicopter elevator carousel piano guitar theremin dispenser feeder metronome garage security parking`.split(/\s+/);
// real words that are one letter away from one of those
const FINE = new Set(`close controller controllers policy brighten brightens brightest darkest ambiance thief whistle right might sight fight tight eight lights nights plants plane planet plans plate parts pants there these those their where while whole write quite click clicks clack cluck block flask clash slash flush fresh
start starts stars state stays stand second seconds sends senses sense round bound found pound south mound mouth month house mouse horse noise nose dress depress prefer bottom bottle butter battle cattle settle
great greet greed queen grown mellow fellow robots rebut roast sounds founds seven level lever liver river never serve served serves service motors rotor tutor actor mover times timed tines tiles tides lime limes dime dimes time
hotel heater later water waiter weather whether leather feather feeds needed feeling party parties parted patty pasty pretty pointed lower power tower towel flower flowers slower louder loader higher lighter
clocks clocked cloak cluck color colors colour counted country counters count counts mounted double trouble closed closes closet chosen closer loser lose three threw throw tree trees touch tough couch torch teach touches
screens scream screw scree green screened buzzes buzzers brush blinks blank blind drink flashes flesh fleas fast last display displays replay presses pressed tight lamps lights sensors blinking flashing candles bandle handle
white whites write yellow orange oranges arrange purple people couple supple peoples drones prone alone throne remove removed promote remotes smoked smokes spoke spoken stroke strokes strobes distant instance temperatures
turns turned burns motions notion lotion emotion action option touching alarms alert already charms warmer farmer warmed farther father further darker marker darken danced parking barking marking working packing packed
garages garbage average guitars pianos clock's light's plant's button's minuted minutes minutes' minus timers tamer timing tiger tired counting hunter winter twine twins twist`.split(/\s+/));
/** the same word, with one letter wrong, missing, too many or two swapped; a long word may have two mistakes */
function near(a, b, most) {
  if (Math.abs(a.length - b.length) > most) return false;
  let two = [], one = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(one[j] + 1, row[j - 1] + 1, one[j - 1] + (a[i - 1] !== b[j - 1]));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], two[j - 2] + 1);
    }
    two = one; one = row;
  }
  return one[b.length] <= most;
}
const mended = new Map();
export function mend(word) {
  if (word.length < 5 || !/^[a-z]+$/.test(word) || FINE.has(word) || KNOWN.includes(word)) return word;
  if (!mended.has(word)) {
    const stem = word.replace(/(ing|ed|er|es|s)$/, '');
    mended.set(word, KNOWN.includes(stem) || KNOWN.includes(`${stem}e`) ? word : KNOWN.find(k => k[0] === word[0] && near(word, k, 1)) ?? KNOWN.find(k => k[0] === word[0] && k.length > 7 && word.length > 6 && near(word, k, 2)) ?? word);
  }
  return mended.get(word);
}

// ================================================================
/** the sentence in words the robot knows, and what goes with its ideas: { text, leds, colors, pattern, song, siren, pick, pitch, period, tune } */
export function explain(text) {
  const raw = String(text).normalize('NFC').replace(/’/g, "'").replace(/\bdoor bell/gi, 'doorbell'), out = {}, kept = [], put = s => ` \u0001${kept.push(s) - 1}\u0001 `;
  let s = raw.replace(/["“«][^"”»]*["”»]/g, put);                                     // words for a screen stay as they are
  const words = kept.length ? null : readHow(raw).text;
  if (words && s.includes(words)) s = s.replace(words, () => put(words));
  s = s.toLowerCase().replace(/[a-z]+/g, mend);
  for (const i of IDEAS) {
    s = s.replace(i.say, found => {
      const rest = s.replace(found, ' ');
      if (i.unless?.test(rest)) { if (!i.or) return found; return put(i.or); }
      for (const k of ['leds', 'colors', 'pattern', 'song', 'siren', 'pick', 'pitch', 'period', 'tune']) out[k] ??= i[k];
      out.idea = true;
      return put(i.to);
    });
  }
  out.pattern = PATTERNS.find(([, say]) => say.test(s))?.[0] ?? out.pattern;            // "christmas lights that fade": what is said wins
  out.siren ??= /\bsirens?\b|\bsirène|警笛/.test(s) || undefined;
  out.text = s.replace(/\u0001(\d+)\u0001/g, (_, n) => kept[n]).trim();
  return out;
}
/** "surprise me": any idea will do */
export const ANYTHING = /\bsurprise\b|\bsomething (cool|fun|nice|random|awesome|easy|simple|new|interesting)\b|\banything\b|\bwhatever\b|\brandom (circuit|project|thing|idea)\b|\bi('m| am) bored\b|\bi don'?t know\b|\bidk\b|\bsurprends|随便|惊喜/i;
