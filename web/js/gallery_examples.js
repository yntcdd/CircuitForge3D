// Built-in example circuits shown in the public gallery: the projects of tools/gallery, Arduino boards and a 555 timer. They live in
// the app itself, so anyone can open, simulate, edit and copy them even when
// the cloud is offline. Every Arduino example carries a real sketch in the board's
// props: opening it from the gallery launches the sketch editor and runs it.

import { PROJECTS, EXAMPLE_WIRES } from './gallery_projects.js';

const RED = '#e53935', DARK = '#222222', GREEN = '#2e9e44', BLUE = '#1e6fd9', ORANGE = '#ff7f00';

// breadboard row z positions (board is centred on the origin, rotation 0)
const ROW_Z = { a: 5.5, b: 4.5, c: 3.5, d: 2.5, e: 1.5, f: -1.5, g: -2.5, h: -3.5, i: -4.5, j: -5.5 };
// pin offsets on a part before rotation, in breadboard grid units
const PIN_OFFSETS = {
  resistor: { p1: [-2, 0], p2: [2, 0] },
  led: { anode: [0.5, 0], cathode: [-0.5, 0] },
  capacitor: { pos: [0.5, 0], neg: [-0.5, 0] },
  pushbutton: { '1a': [-1, 1.5], '1b': [-1, -1.5], '2a': [1, 1.5], '2b': [1, -1.5] },
  pot: { end1: [-1, 1], wiper: [0, 1], end2: [1, 1] },
  buzzer: { pos: [1.5, 0], neg: [-1.5, 0] },
  ldr: { p1: [-1, 0], p2: [1, 0] },
  thermistor: { p1: [-1, 0], p2: [1, 0] },
  pir: { vcc: [-1, 0], out: [0, 0], gnd: [1, 0] },
  rgbled: { r: [0.5, 0], g: [-1.5, 0], b: [1.5, 0], k: [-0.5, 0] },
  sevenseg: { a: [1, -3.5] },
};
const rotOffset = ([x, z], rot) => {
  const r = ((rot % 4) + 4) % 4;
  return r === 0 ? [x, z] : r === 1 ? [z, -x] : r === 2 ? [-x, -z] : [-z, x];
};
/** place a legged part so its first pin lands in the hole at column/row (1-based column) */
function mount(id, type, col, row, rot = 0, props = {}) {
  const offsets = PIN_OFFSETS[type];
  const first = Object.keys(offsets)[0];
  const [px, pz] = rotOffset(offsets[first], rot);
  const hx = col - 30.5, hz = ROW_Z[row];
  return { id, type, x: +(hx - px).toFixed(3), z: +(hz - pz).toFixed(3), rot, props };
}
/** resolve a part pin on the breadboard (board id 1) to its hole key; off-board pins stay pins */
function makeState({ base = 'breadboard', board = null, boardProps = {}, parts, wires }) {
  const allParts = [
    { id: 1, type: base, x: 0, z: 0, rot: 0, props: {} },
    ...(board ? [{ id: 2, ...board, props: { modes: {}, ...boardProps } }] : []),
    ...parts,
  ];
  const byId = new Map(allParts.map(p => [p.id, p]));
  // a wire end is [part, pin], or the name of a breadboard hole: 'j12', or 'Fp13' / 'Fn13' on the + / − rail
  const endpoint = end => {
    if (typeof end === 'string') return { kind: 'hole', board: 1, hole: end };
    const [partId, pin] = end;
    const p = byId.get(partId);
    const offsets = p && PIN_OFFSETS[p.type];
    if (!offsets) return { kind: 'pin', part: partId, pin };
    const [ox, oz] = rotOffset(offsets[pin], p.rot);
    const x = p.x + ox, z = p.z + oz;
    const col = Math.round(x + 30.5);
    const row = Object.entries(ROW_Z).find(([, zz]) => Math.abs(zz - z) < 0.01)?.[0];
    if (!row || col < 1 || col > 60) throw new Error(`Gallery example: ${partId}.${pin} is not seated in a breadboard hole`);
    return { kind: 'hole', board: 1, hole: `${row}${col}` };
  };
  return {
    version: 3,
    parts: allParts,
    wires: wires.map((w, i) => ({
      id: 10 + i,
      a: endpoint(w.a), b: endpoint(w.b), color: w.color,
      ...(w.joints ? { joints: w.joints } : {}),
    })),
  };
}

const SKETCH_BLINK = `// Blink the LED on D13 once a second.
const int LED = 13;

void setup() {
  pinMode(LED, OUTPUT);
}

void loop() {
  digitalWrite(LED, HIGH);   // LED on
  delay(500);
  digitalWrite(LED, LOW);    // LED off
  delay(500);
}
`;

const SKETCH_BUTTON = `// Hold the button to light the LED on D13.
const int BUTTON = 2;
const int LED = 13;

void setup() {
  pinMode(LED, OUTPUT);
  pinMode(BUTTON, INPUT_PULLUP);
  Serial.begin(9600);
  Serial.println("Press the button to light D13");
}

void loop() {
  if (digitalRead(BUTTON) == LOW) {
    digitalWrite(LED, HIGH);
    Serial.println("Button pressed - LED on");
    while (digitalRead(BUTTON) == LOW) {
      delay(30);
    }
    digitalWrite(LED, LOW);
    Serial.println("Released - LED off");
  }
  delay(20);
}
`;

const SKETCH_POT = `// Turn the potentiometer on A0 into a PWM dimmer on D9.
const int POT = A0;
const int LED = 9;

void setup() {
  pinMode(LED, OUTPUT);
  Serial.begin(9600);
  Serial.println("Turn the knob to dim the LED");
}

void loop() {
  int value = analogRead(POT);              // 0..1023
  int duty = map(value, 0, 1023, 0, 255);
  analogWrite(LED, duty);
  Serial.print("A0 = ");
  Serial.print(value);
  Serial.print("   PWM = ");
  Serial.println(duty);
  delay(150);
}
`;

const SKETCH_TRAFFIC = `// Red on D12, green on D13: a slow two-light traffic signal.
const int RED = 12;
const int GREEN = 13;

void setup() {
  pinMode(RED, OUTPUT);
  pinMode(GREEN, OUTPUT);
}

void loop() {
  digitalWrite(RED, HIGH);
  digitalWrite(GREEN, LOW);
  delay(1200);
  digitalWrite(RED, LOW);
  digitalWrite(GREEN, HIGH);
  delay(1200);
}
`;

const SKETCH_BUZZER = `// Beep a two-note alarm on a piezo buzzer wired to D8.
const int BUZZER = 8;

void setup() {
  pinMode(BUZZER, OUTPUT);
}

void loop() {
  tone(BUZZER, 880, 160);
  delay(220);
  noTone(BUZZER);
  delay(450);
  tone(BUZZER, 660, 160);
  delay(220);
  noTone(BUZZER);
  delay(650);
}
`;

const SKETCH_FADE = `// Fade an LED on PWM pin D9 up and down.
const int LED = 9;
int brightness = 0;
int step = 5;

void setup() {
  pinMode(LED, OUTPUT);
}

void loop() {
  analogWrite(LED, brightness);
  brightness += step;
  if (brightness <= 0 || brightness >= 255) {
    step = -step;
  }
  delay(25);
}
`;

const SKETCH_CHASER = `// Light five LEDs one after another, there and back.
const int FIRST = 3;
const int LAST = 7;
const int WAIT = 120;   // make this smaller to go faster

void setup() {
  for (int pin = FIRST; pin <= LAST; pin++) {
    pinMode(pin, OUTPUT);
  }
}

void flash(int pin) {
  digitalWrite(pin, HIGH);
  delay(WAIT);
  digitalWrite(pin, LOW);
}

void loop() {
  for (int pin = FIRST; pin <= LAST; pin++) {
    flash(pin);
  }
  for (int pin = LAST - 1; pin > FIRST; pin--) {
    flash(pin);
  }
}
`;

const SKETCH_NIGHT = `// Turn the LED on D9 on when the room gets dark.
const int SENSOR = A0;
const int LED = 9;
const int DARK = 300;   // below this reading counts as dark

void setup() {
  pinMode(LED, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int light = analogRead(SENSOR);   // brighter room, bigger number
  if (light < DARK) {
    digitalWrite(LED, HIGH);
  } else {
    digitalWrite(LED, LOW);
  }
  Serial.print("Light = ");
  Serial.println(light);
  delay(200);
}
`;

const SKETCH_TEMP = `// Blue LED while it is normal, red LED when it gets hot.
const int SENSOR = A0;
const int BLUE = 9;
const int RED = 10;
const int HOT = 600;    // about 35 degrees C with this thermistor

void setup() {
  pinMode(BLUE, OUTPUT);
  pinMode(RED, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int heat = analogRead(SENSOR);    // hotter, bigger number
  if (heat > HOT) {
    digitalWrite(RED, HIGH);
    digitalWrite(BLUE, LOW);
  } else {
    digitalWrite(RED, LOW);
    digitalWrite(BLUE, HIGH);
  }
  Serial.print("Reading = ");
  Serial.println(heat);
  delay(200);
}
`;

const SKETCH_MOTION = `// Flash and beep while the motion sensor sees something.
const int SENSOR = 2;
const int BUZZER = 8;
const int LED = 13;

void setup() {
  pinMode(SENSOR, INPUT);
  pinMode(BUZZER, OUTPUT);
  pinMode(LED, OUTPUT);
}

void loop() {
  if (digitalRead(SENSOR) == HIGH) {
    digitalWrite(LED, HIGH);
    tone(BUZZER, 880);
    delay(200);
    digitalWrite(LED, LOW);
    noTone(BUZZER);
    delay(200);
  }
  delay(20);
}
`;

const SKETCH_RGB = `// Mix red, green and blue light into new colours.
const int RED = 9;
const int GREEN = 10;
const int BLUE = 11;

void setup() {
  pinMode(RED, OUTPUT);
  pinMode(GREEN, OUTPUT);
  pinMode(BLUE, OUTPUT);
}

void show(int r, int g, int b) {
  analogWrite(RED, r);      // 0 is off, 255 is full
  analogWrite(GREEN, g);
  analogWrite(BLUE, b);
  delay(700);
}

void loop() {
  show(255, 0, 0);          // red
  show(255, 255, 0);        // yellow
  show(0, 255, 0);          // green
  show(0, 255, 255);        // cyan
  show(0, 0, 255);          // blue
  show(255, 0, 255);        // magenta
  show(255, 255, 255);      // white
}
`;

const SKETCH_DIGITS = `// Count from 0 to 9 on a 7-segment display.
// Segments a to g are on pins 2 to 8.
const int FIRST_PIN = 2;

// one number per digit: bit 0 is segment a, bit 6 is segment g
const int DIGITS[] = { 63, 6, 91, 79, 102, 109, 125, 7, 127, 111 };

void setup() {
  for (int i = 0; i < 7; i++) {
    pinMode(FIRST_PIN + i, OUTPUT);
  }
}

void show(int digit) {
  for (int i = 0; i < 7; i++) {
    digitalWrite(FIRST_PIN + i, bitRead(DIGITS[digit], i));
  }
}

void loop() {
  for (int digit = 0; digit <= 9; digit++) {
    show(digit);
    delay(800);
  }
}
`;

const BUILT_AT = Date.UTC(2026, 11, 19, 18, 0, 0), ADDED_AT = Date.UTC(2026, 11, 25, 0, 0, 0);

function entry({ id, title, brief, description, category, arduino, state, publishedAt }) {
  return {
    id, title, brief, description, category,
    ownerId: 'circuitdynamix-examples',
    ownerName: 'Circuit Dynamix team',
    builtin: true,
    arduino,
    published: true,
    likeCount: 0,
    lastLikedAt: 0,
    createdAt: publishedAt,
    updatedAt: publishedAt,
    publishedAt,
    partCount: state.parts.length,
    wireCount: state.wires.length,
    state,
  };
}
function example({ id, title, description, category, base, board, boardProps, parts, wires, publishedAt }) {
  const state = makeState({ base, board, boardProps, parts, wires });
  // the builder tidies the wires of the Arduino examples; it asks for the plain ones by setting RAW_EXAMPLES
  if (EXAMPLE_WIRES[id] && !globalThis.RAW_EXAMPLES) state.wires = EXAMPLE_WIRES[id];
  return entry({ id, title, description, category, arduino: !!board, state, publishedAt });
}

/** the wires of the first circuit of the home page: its colors, and the routes that page gives them (y: just above the board) */
const flat = (...points) => points.map(([x, z]) => ({ x, y: 3.7, z }));
const WIRES_HOME = [
  { a: [2, 'pos'], b: 'j44', color: '#c9301f' },
  { a: [2, 'neg'], b: 'Fn44', color: '#26282b' },
  { a: 'Fp43', b: 'j43', color: '#c9301f' },       // from the switch to the + rail
  { a: 'Fp16', b: 'Np16', color: '#c9301f' },      // power to both sides of the board
  { a: 'Fn25', b: 'Nn25', color: '#26282b' },
  { a: 'Fp28', b: 'j28', color: '#c9301f' },       // pin 8, VCC
  { a: 'd28', b: 'Nn30', color: '#26282b', joints: flat([-2.5, 2.5], [-2.5, 3], [-1, 3], [-1, 8.5], [-0.5, 8.5]) },      // pin 1, GND
  { a: 'a31', b: 'Np31', color: '#c9301f' },       // pin 4, RESET held high
  { a: 'g30', b: 'd29', color: '#2358c5', joints: flat([-0.5, -2.5], [-3.5, -2.5], [-3.5, 2], [-1.5, 2], [-1.5, 2.5]) },      // pin 6, THRESHOLD, joined to pin 2, TRIGGER
  { a: 'd27', b: 'Nn26', color: '#26282b', joints: flat([-3.5, 2.5], [-4.5, 2.5], [-4.5, 8.5]) },      // the - leg of the capacitor
  { a: 'a38', b: 'Nn38', color: '#26282b' },       // the red LED, which lights when the output is high
  { a: 'b30', b: 'a40', color: '#218650', joints: flat([-0.5, 4.5], [9, 4.5], [9, 5.5], [9.5, 5.5]) },      // pin 3, OUTPUT, to the blue LED, which lights when it is low
  { a: 'i29', b: 'f34', color: '#e8701a', joints: flat([-1.5, -4.5], [2, -4.5], [2, -1.5], [3.5, -1.5]) },      // pin 7, DISCHARGE, to the knob
  { a: 'h30', b: 'f35', color: '#dcdedc', joints: flat([-0.5, -3.5], [1.5, -3.5], [1.5, -1], [4.5, -1], [4.5, -1.5]) },      // and from the knob to pin 6
];

const WIRES_FLASHER = [
  { a: [2, 'pos'], b: 'Fp1', color: RED },
  { a: [2, 'neg'], b: 'Fn2', color: DARK },
  { a: 'Fp4', b: 'Np4', color: RED },          // power to both sides of the board
  { a: 'Fn5', b: 'Nn5', color: DARK },
  { a: 'j29', b: 'Fp29', color: RED },         // pin 8, VCC
  { a: 'a29', b: 'Nn29', color: DARK },        // pin 1, GND
  { a: 'a32', b: 'Np32', color: RED },         // pin 4, RESET held high
  { a: 'j26', b: 'Fp26', color: RED },
  { a: 'g30', b: 'g34', color: ORANGE },       // pin 7, DISCHARGE
  { a: 'j38', b: 'j31', color: BLUE },         // pin 6, THRESHOLD
  { a: 'g31', b: 'b30', color: BLUE },         // joined to pin 2, TRIGGER
  { a: 'a30', b: 'a25', color: BLUE },         // and to the top of the capacitor
  { a: 'a24', b: 'Nn23', color: DARK },
  { a: 'b31', b: 'b38', color: GREEN },        // pin 3, OUTPUT, to the red LED
  { a: 'a43', b: 'Nn43', color: DARK },
  { a: 'd31', b: 'j47', color: GREEN },        // and to the blue LED, which lights when the output is low
  { a: 'Fp52', b: 'j52', color: RED },
];

export const GALLERY_EXAMPLES = [
  // the most varied ones come first
  ...PROJECTS.map((p, i) => entry({ ...p, publishedAt: Date.UTC(2026, 11, 27, 12, 0, 0) - i * 60000 })),
  example({
    id: 'arduino-blink',
    title: 'Arduino Blink: your first sketch',
    description: 'An Arduino Uno, a 330 Ω resistor and a red LED. Open it, press Run sketch and D13 blinks once a second. Edit the delays to change the rhythm.',
    category: 'Beginner',
    board: { type: 'arduino', x: 0, z: -24, rot: 2 },
    boardProps: { sketch: SKETCH_BLINK },
    parts: [
      mount(3, 'resistor', 18, 'b', 0, { ohms: 330 }),
      mount(4, 'led', 24, 'b', 0, { color: 'red' }),
    ],
    wires: [
      { a: [2, 'd13'], b: [3, 'p1'], color: RED },
      { a: [3, 'p2'], b: [4, 'anode'], color: GREEN },
      { a: [4, 'cathode'], b: [2, 'gnd'], color: DARK },
    ],
    publishedAt: BUILT_AT - 0 * 3600000,
  }),
  example({
    id: 'arduino-button',
    title: 'Arduino pushbutton controls an LED',
    description: 'D2 uses INPUT_PULLUP to read a pushbutton wired to GND. While the button is held, the sketch lights the LED on D13 and logs each press to the Serial monitor.',
    category: 'Beginner',
    board: { type: 'arduino', x: 0, z: -24, rot: 2 },
    boardProps: { sketch: SKETCH_BUTTON },
    parts: [
      mount(3, 'pushbutton', 22, 'e', 0, { pressed: false }),
      mount(4, 'resistor', 34, 'b', 0, { ohms: 330 }),
      mount(5, 'led', 40, 'b', 0, { color: 'red' }),
    ],
    wires: [
      { a: [2, 'd2'], b: [3, '1a'], color: GREEN },
      { a: [3, '2a'], b: [2, 'gnd'], color: DARK },
      { a: [2, 'd13'], b: [4, 'p1'], color: RED },
      { a: [4, 'p2'], b: [5, 'anode'], color: GREEN },
      { a: [5, 'cathode'], b: [2, 'gnd'], color: DARK },
    ],
    publishedAt: BUILT_AT - 1 * 3600000,
  }),
  example({
    id: 'arduino-pot-dimmer',
    title: 'Arduino potentiometer PWM dimmer',
    description: 'A 10 kΩ potentiometer feeds A0 through a voltage divider. The sketch maps the reading to PWM on D9 so the LED dims and brightens as you turn the knob, and prints values to Serial.',
    category: 'Analog Electronics',
    board: { type: 'arduino', x: 0, z: -24, rot: 2 },
    boardProps: { sketch: SKETCH_POT },
    parts: [
      mount(3, 'pot', 20, 'd', 0, { ohms: 10000, turn: 0.5 }),
      mount(4, 'resistor', 34, 'b', 0, { ohms: 330 }),
      mount(5, 'led', 40, 'b', 0, { color: 'red' }),
    ],
    wires: [
      { a: [2, '5v'], b: [3, 'end1'], color: RED },
      { a: [3, 'end2'], b: [2, 'gnd'], color: DARK },
      { a: [3, 'wiper'], b: [2, 'a0'], color: ORANGE },
      { a: [2, 'd9'], b: [4, 'p1'], color: BLUE },
      { a: [4, 'p2'], b: [5, 'anode'], color: GREEN },
      { a: [5, 'cathode'], b: [2, 'gnd'], color: DARK },
    ],
    publishedAt: BUILT_AT - 2 * 3600000,
  }),
  example({
    id: 'arduino-traffic',
    title: 'Arduino traffic light',
    description: 'Two LEDs, two resistors and two digital pins. D12 drives the red LED and D13 drives the green one; the loop swaps them on a timer, and you can slow the delay down or add a yellow phase.',
    category: 'Intermediate',
    board: { type: 'arduino', x: 0, z: -24, rot: 2 },
    boardProps: { sketch: SKETCH_TRAFFIC },
    parts: [
      mount(3, 'resistor', 14, 'b', 0, { ohms: 330 }),
      mount(4, 'led', 20, 'b', 0, { color: 'red' }),
      mount(5, 'resistor', 28, 'b', 0, { ohms: 330 }),
      mount(6, 'led', 34, 'b', 0, { color: 'green' }),
    ],
    wires: [
      { a: [2, 'd12'], b: [3, 'p1'], color: RED },
      { a: [3, 'p2'], b: [4, 'anode'], color: ORANGE },
      { a: [4, 'cathode'], b: [2, 'gnd'], color: DARK },
      { a: [2, 'd13'], b: [5, 'p1'], color: GREEN },
      { a: [5, 'p2'], b: [6, 'anode'], color: GREEN },
      { a: [6, 'cathode'], b: [2, 'gnd'], color: DARK },
    ],
    publishedAt: BUILT_AT - 3 * 3600000,
  }),
  example({
    id: 'arduino-buzzer',
    title: 'Arduino two-tone buzzer alarm',
    description: 'A piezo buzzer on D8 plays a repeating two-note beep. The sketch uses tone() and noTone(); change the frequencies to tune your own alarm or doorbell.',
    category: 'Beginner',
    board: { type: 'arduino', x: 0, z: -24, rot: 2 },
    boardProps: { sketch: SKETCH_BUZZER },
    parts: [
      mount(3, 'buzzer', 30, 'b', 0, {}),
    ],
    wires: [
      { a: [2, 'd8'], b: [3, 'pos'], color: RED },
      { a: [3, 'neg'], b: [2, 'gnd'], color: DARK },
    ],
    publishedAt: BUILT_AT - 4 * 3600000,
  }),
  example({
    id: 'arduino-nano-fade',
    title: 'Arduino Nano PWM breathing LED',
    description: 'The same fade sketch on a tiny Arduino Nano: PWM on D9 sweeps the brightness up and down through a 330 Ω resistor. A great first test of analogWrite() and variables.',
    category: 'Intermediate',
    board: { type: 'nano', x: -6, z: -22, rot: 0 },
    boardProps: { sketch: SKETCH_FADE },
    parts: [
      mount(3, 'resistor', 34, 'b', 0, { ohms: 330 }),
      mount(4, 'led', 40, 'b', 0, { color: 'blue' }),
    ],
    wires: [
      { a: [2, 'd9'], b: [3, 'p1'], color: BLUE },
      { a: [3, 'p2'], b: [4, 'anode'], color: GREEN },
      { a: [4, 'cathode'], b: [2, 'gnd'], color: DARK },
    ],
    publishedAt: BUILT_AT - 5 * 3600000,
  }),
  example({
    id: 'arduino-chaser',
    title: 'Arduino LED chaser',
    description: 'Five LEDs on D3 to D7 light one after another, there and back. The sketch walks through the pins with two for loops, so changing one number changes the speed.',
    category: 'Beginner',
    board: { type: 'arduino', x: 0, z: -24, rot: 2 },
    boardProps: { sketch: SKETCH_CHASER },
    parts: [
      mount(3, 'resistor', 10, 'h', 0, { ohms: 330 }),
      mount(4, 'led', 14, 'g', 2, { color: 'red' }),
      mount(5, 'resistor', 19, 'h', 0, { ohms: 330 }),
      mount(6, 'led', 23, 'g', 2, { color: 'yellow' }),
      mount(7, 'resistor', 28, 'h', 0, { ohms: 330 }),
      mount(8, 'led', 32, 'g', 2, { color: 'green' }),
      mount(9, 'resistor', 37, 'h', 0, { ohms: 330 }),
      mount(10, 'led', 41, 'g', 2, { color: 'yellow' }),
      mount(11, 'resistor', 46, 'h', 0, { ohms: 330 }),
      mount(12, 'led', 50, 'g', 2, { color: 'red' }),
    ],
    wires: [
      { a: [2, 'gnd'], b: 'Fn8', color: DARK },
      { a: [2, 'd3'], b: 'j10', color: RED },
      { a: 'j15', b: 'Fn15', color: DARK },
      { a: [2, 'd4'], b: 'j19', color: ORANGE },
      { a: 'j24', b: 'Fn25', color: DARK },
      { a: [2, 'd5'], b: 'j28', color: GREEN },
      { a: 'j33', b: 'Fn33', color: DARK },
      { a: [2, 'd6'], b: 'j37', color: ORANGE },
      { a: 'j42', b: 'Fn43', color: DARK },
      { a: [2, 'd7'], b: 'j46', color: RED },
      { a: 'j51', b: 'Fn51', color: DARK },
    ],
    publishedAt: ADDED_AT - 0 * 3600000,
  }),
  example({
    id: 'arduino-night-light',
    title: 'Arduino night light',
    description: 'A photoresistor on A0 tells the sketch how bright the room is. In the dark the LED on D9 turns on. Select the photoresistor and slide the light up to see it switch off.',
    category: 'Beginner',
    board: { type: 'arduino', x: 0, z: -24, rot: 2 },
    boardProps: { sketch: SKETCH_NIGHT },
    parts: [
      mount(3, 'ldr', 12, 'h', 0, { light: 20 }),
      mount(4, 'resistor', 14, 'g', 0, { ohms: 10000 }),
      mount(5, 'resistor', 30, 'h', 0, { ohms: 330 }),
      mount(6, 'led', 34, 'g', 2, { color: 'yellow' }),
    ],
    wires: [
      { a: [2, 'gnd'], b: 'Fn8', color: DARK },
      { a: [2, '5v'], b: 'Fp7', color: RED },
      { a: 'Fp13', b: 'j12', color: RED },
      { a: 'j14', b: [2, 'a0'], color: ORANGE },
      { a: 'j18', b: 'Fn19', color: DARK },
      { a: [2, 'd9'], b: 'j30', color: BLUE },
      { a: 'j35', b: 'Fn35', color: DARK },
    ],
    publishedAt: ADDED_AT - 1 * 3600000,
  }),
  example({
    id: 'arduino-temperature',
    title: 'Arduino temperature warning',
    description: 'A thermistor on A0 changes with heat. The blue LED means normal and the red one means hot. Select the thermistor and raise the temperature past about 35 °C.',
    category: 'Intermediate',
    board: { type: 'arduino', x: 0, z: -24, rot: 2 },
    boardProps: { sketch: SKETCH_TEMP },
    parts: [
      mount(3, 'thermistor', 12, 'h', 0, { temp: 25 }),
      mount(4, 'resistor', 14, 'g', 0, { ohms: 10000 }),
      mount(5, 'resistor', 30, 'h', 0, { ohms: 330 }),
      mount(6, 'led', 34, 'g', 2, { color: 'blue' }),
      mount(7, 'resistor', 42, 'h', 0, { ohms: 330 }),
      mount(8, 'led', 46, 'g', 2, { color: 'red' }),
    ],
    wires: [
      { a: [2, 'gnd'], b: 'Fn8', color: DARK },
      { a: [2, '5v'], b: 'Fp7', color: RED },
      { a: 'Fp13', b: 'j12', color: RED },
      { a: 'j14', b: [2, 'a0'], color: ORANGE },
      { a: 'j18', b: 'Fn19', color: DARK },
      { a: [2, 'd9'], b: 'j30', color: BLUE },
      { a: 'j35', b: 'Fn35', color: DARK },
      { a: [2, 'd10'], b: 'j42', color: RED },
      { a: 'j47', b: 'Fn47', color: DARK },
    ],
    publishedAt: ADDED_AT - 2 * 3600000,
  }),
  example({
    id: 'arduino-motion-alarm',
    title: 'Arduino motion alarm',
    description: 'A PIR motion sensor on D2 watches the room. When it sees motion, the LED on D13 flashes and the buzzer on D8 beeps. Select the sensor to switch motion on and off.',
    category: 'Intermediate',
    board: { type: 'arduino', x: 0, z: -24, rot: 2 },
    boardProps: { sketch: SKETCH_MOTION },
    parts: [
      mount(3, 'pir', 14, 'h', 0, { motion: false, pinout: 2 }),
      mount(4, 'resistor', 28, 'h', 0, { ohms: 330 }),
      mount(5, 'led', 32, 'g', 2, { color: 'red' }),
      mount(6, 'buzzer', 44, 'g', 2, {}),
    ],
    wires: [
      { a: [2, 'gnd'], b: 'Fn8', color: DARK },
      { a: [2, '5v'], b: 'Fp7', color: RED },
      { a: 'Fp14', b: 'j14', color: RED },
      { a: 'j15', b: [2, 'd2'], color: GREEN },
      { a: 'j16', b: 'Fn16', color: DARK },
      { a: [2, 'd13'], b: 'j28', color: ORANGE },
      { a: 'j33', b: 'Fn33', color: DARK },
      { a: [2, 'd8'], b: 'j44', color: BLUE },
      { a: 'j47', b: 'Fn47', color: DARK },
    ],
    publishedAt: ADDED_AT - 3 * 3600000,
  }),
  example({
    id: 'arduino-rgb-mixer',
    title: 'Arduino RGB colour mixer',
    description: 'One RGB LED, three resistors and three PWM pins. The sketch steps through red, yellow, green, cyan, blue, magenta and white by mixing the three colours.',
    category: 'Intermediate',
    board: { type: 'arduino', x: 0, z: -24, rot: 2 },
    boardProps: { sketch: SKETCH_RGB },
    parts: [
      mount(3, 'rgbled', 32, 'g', 0, {}),
      mount(4, 'resistor', 32, 'd', 1, { ohms: 330 }),
      mount(5, 'resistor', 26, 'h', 0, { ohms: 330 }),
      mount(6, 'resistor', 37, 'h', 2, { ohms: 330 }),
    ],
    wires: [
      { a: [2, 'gnd'], b: 'Fn8', color: DARK },
      { a: [2, 'd9'], b: 'a32', color: RED },
      { a: [2, 'd10'], b: 'j26', color: GREEN },
      { a: [2, 'd11'], b: 'j37', color: BLUE },
      { a: 'j31', b: 'Fn31', color: DARK },
    ],
    publishedAt: ADDED_AT - 4 * 3600000,
  }),
  example({
    id: 'arduino-digit-counter',
    title: 'Arduino digit counter',
    description: 'A 7-segment display counts from 0 to 9 and starts again. Each segment has its own resistor and pin, D2 to D8, and one number per digit says which segments to light.',
    category: 'Digital Logic',
    board: { type: 'arduino', x: 0, z: -24, rot: 2 },
    boardProps: { sketch: SKETCH_DIGITS },
    parts: [
      mount(3, 'sevenseg', 31, 'h', 0, { common: 'cathode', color: 'red' }),
      mount(4, 'resistor', 35, 'j', 2, { ohms: 330 }),   // segment a
      mount(5, 'resistor', 36, 'i', 2, { ohms: 330 }),   // segment b
      mount(6, 'resistor', 35, 'a', 2, { ohms: 330 }),   // segment c
      mount(7, 'resistor', 25, 'a', 0, { ohms: 330 }),   // segment d
      mount(8, 'resistor', 24, 'b', 0, { ohms: 330 }),   // segment e
      mount(9, 'resistor', 25, 'j', 0, { ohms: 330 }),   // segment f
      mount(10, 'resistor', 24, 'i', 0, { ohms: 330 }),   // segment g
    ],
    wires: [
      { a: [2, 'gnd'], b: 'Fn8', color: DARK },
      { a: 'j30', b: 'Fn31', color: DARK },
      { a: [2, 'd2'], b: 'f35', color: RED },
      { a: [2, 'd3'], b: 'f36', color: ORANGE },
      { a: [2, 'd4'], b: 'e35', color: GREEN },
      { a: [2, 'd5'], b: 'e25', color: BLUE },
      { a: [2, 'd6'], b: 'e24', color: RED },
      { a: [2, 'd7'], b: 'f25', color: ORANGE },
      { a: [2, 'd8'], b: 'f24', color: GREEN },
    ],
    publishedAt: ADDED_AT - 5 * 3600000,
  }),
  // the first circuit of the home page (hero in web/landing/js/data.js), hole for hole and bend for bend. Column 1
  // of that board is column 16 here. Change both together: node tools/gallery/hero.mjs tells whether they are still the same.
  example({
    id: 'timer-555-two-leds',
    title: '555 timer: flashing LEDs with a speed knob',
    description: 'The circuit from the home page. A 555 timer runs by itself from a 9 V battery: a 10 µF capacitor fills through the knob until the chip empties it again, over and over, and the red and blue LEDs flash in turn. Use the slide switch to turn it on and off, and turn the knob to change the speed.',
    category: 'Beginner',
    base: 'halfboard',
    parts: [
      { id: 2, type: 'battery', x: 23, z: 5.4, rot: 2, props: {} },
      { id: 3, type: 'timer555', x: -1, z: 0, rot: 0, props: {} },             // pins 1-4 in e28-e31, pins 8-5 in f28-f31
      { id: 4, type: 'switch', x: 12.5, z: -3.5, rot: 0, props: { slide: 'right' } },      // h42, h43, h44
      { id: 5, type: 'pot', x: 4.5, z: -4.5, rot: 2, props: { ohms: 250000, turn: 0.728 } },      // j34, j35, j36
      { id: 6, type: 'capacitor', x: -2.5, z: 4.5, rot: 0, props: { uf: 10, legs: { pos: { dx: 0.5, dz: 0 }, neg: { dx: -0.5, dz: 0 } } } },      // b29, b27
      { id: 7, type: 'resistor', x: -1.5, z: -6.5, rot: 1, props: { ohms: 1000, legs: { p1: { dx: 1, dz: 0 }, p2: { dx: -1, dz: 0 } } } },      // + to j29, pin 7
      { id: 8, type: 'resistor', x: 2.5, z: 2.5, rot: 0, props: { ohms: 470, legs: { p1: { dx: -1, dz: 0 }, p2: { dx: 1, dz: 0 } } } },      // d30, d36
      { id: 9, type: 'led', x: 6.5, z: 1.5, rot: 2, props: { color: 'red', legs: { anode: { dx: 0.5, dz: 0 }, cathode: { dx: -0.5, dz: 0 } } } },      // e36, e38
      { id: 10, type: 'led', x: 10.5, z: 3.5, rot: 0, props: { color: 'blue', legs: { anode: { dx: 0.5, dz: 0 }, cathode: { dx: -0.5, dz: 0 } } } },      // c42, c40
      { id: 11, type: 'resistor', x: 11.5, z: 6.5, rot: 1, props: { ohms: 470, legs: { p1: { dx: 1, dz: 0 }, p2: { dx: -1, dz: 0 } } } },      // + to a42
    ],
    wires: WIRES_HOME,
    publishedAt: Date.UTC(2026, 11, 26, 0, 0, 0),
  }),
  example({
    id: 'timer-555-flasher',
    title: '555 timer: slow flasher',
    description: 'A slower 555 that runs by itself from a 9 V battery. A 100 µF capacitor fills through two resistors until the chip empties it again, over and over, and the red and blue LEDs take turns. Pick another capacitor or resistor to change the speed.',
    category: 'Intermediate',
    parts: [
      { id: 2, type: 'battery', x: -45, z: 0, rot: 0, props: {} },
      { id: 3, type: 'timer555', x: 0, z: 0, rot: 0, props: {} },             // pins 1-4 in e29-e32, pins 8-5 in f29-f32
      mount(4, 'capacitor', 25, 'c', 0, { uf: 100 }),
      mount(5, 'resistor', 26, 'i', 0, { ohms: 1000 }),                       // + to pin 7, DISCHARGE
      mount(6, 'resistor', 34, 'h', 0, { ohms: 33000 }),                      // pin 7 to pin 6, THRESHOLD
      mount(7, 'resistor', 38, 'c', 0, { ohms: 330 }),
      mount(8, 'led', 42, 'b', 2, { color: 'red' }),
      mount(9, 'resistor', 52, 'h', 2, { ohms: 330 }),
      mount(10, 'led', 48, 'g', 0, { color: 'blue' }),
    ],
    wires: WIRES_FLASHER,
    publishedAt: Date.UTC(2026, 11, 26, 1, 0, 0),
  }),
];

export const galleryExampleById = id => GALLERY_EXAMPLES.find(e => e.id === id) ?? null;
