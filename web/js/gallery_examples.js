// Built-in Arduino example circuits shown in the public gallery. They live in
// the app itself, so anyone can open, simulate, edit and copy them even when
// the cloud is offline. Every example carries a real sketch in the board's
// props: opening it from the gallery launches the sketch editor and runs it.

const RED = '#e53935', DARK = '#222222', GREEN = '#2e9e44', BLUE = '#1e6fd9', ORANGE = '#ff7f00';

// breadboard row z positions (board is centred on the origin, rotation 0)
const ROW_Z = { a: 5.5, b: 4.5, c: 3.5, d: 2.5, e: 1.5, f: -1.5, g: -2.5, h: -3.5, i: -4.5, j: -5.5 };
// pin offsets on a part before rotation, in breadboard grid units
const PIN_OFFSETS = {
  resistor: { p1: [-2, 0], p2: [2, 0] },
  led: { anode: [0.5, 0], cathode: [-0.5, 0] },
  pushbutton: { '1a': [-1, 1.5], '1b': [-1, -1.5], '2a': [1, 1.5], '2b': [1, -1.5] },
  pot: { end1: [-1, 1], wiper: [0, 1], end2: [1, 1] },
  buzzer: { pos: [1.5, 0], neg: [-1.5, 0] },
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
function makeState({ board, boardProps = {}, parts, wires }) {
  const allParts = [
    { id: 1, type: 'breadboard', x: 0, z: 0, rot: 0, props: {} },
    { id: 2, ...board, props: { modes: {}, ...boardProps } },
    ...parts,
  ];
  const byId = new Map(allParts.map(p => [p.id, p]));
  const endpoint = (partId, pin) => {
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
      a: endpoint(...w.a), b: endpoint(...w.b), color: w.color,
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

const BUILT_AT = Date.UTC(2026, 11, 19, 18, 0, 0);

function example({ id, title, description, category, board, boardProps, parts, wires, publishedAt }) {
  const state = makeState({ board, boardProps, parts, wires });
  return {
    id,
    title,
    description,
    category,
    ownerId: 'circuitforge-examples',
    ownerName: 'CircuitForge team',
    builtin: true,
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

export const GALLERY_EXAMPLES = [
  example({
    id: 'arduino-blink',
    title: 'Arduino Blink: your first sketch',
    description: 'An Arduino Uno, a 330 Ω resistor and a red LED. Open it, press Run sketch and D13 blinks once a second. Edit the delays to change the rhythm.',
    category: 'Beginner',
    board: { type: 'arduino', x: -6, z: -22, rot: 0 },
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
    board: { type: 'arduino', x: -6, z: -22, rot: 0 },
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
    board: { type: 'arduino', x: -6, z: -22, rot: 0 },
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
    board: { type: 'arduino', x: -6, z: -22, rot: 0 },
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
    board: { type: 'arduino', x: -6, z: -22, rot: 0 },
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
];

export const galleryExampleById = id => GALLERY_EXAMPLES.find(e => e.id === id) ?? null;
