// The varied gallery circuits: displays, motors, sensors, chips and different boards.
// Run  node tools/gallery/build.mjs  (with the local server running) to wire them up, tidy the wires, run every
// sketch and write web/js/gallery_projects.js.
//
// base    the breadboard: 'breadboard' (columns 1-60), 'halfboard' (16-45), 'miniboard' (22-38) or null
// on      [name, type, row, column, turn, props]  plugged in: column of its leftmost leg, row of its front legs
// off     [name, type, x, z, turn, props]         lying on the table
// wires   'name.pin' to 'name.pin', or '+' / '-' for the power rails (each end takes a free hole of its strip)
// feed    [plus, minus] what powers the rails
// brief   a shorter text for the card on the home page (the first three show there)
// check   what must be true after it has run for a while; P is each part's reading by name

import { LOGIC_PROJECTS } from './logic.mjs';      // adders, subtractors, ALUs, processors and a calculator, on as many breadboards as they need

const LEFT = [-31, 0, 3];              // an Uno left of a half-size board, digital pins facing it

// ---- logic gates from single transistors. Inputs A and B are slide switches: right is HIGH, left is LOW.
// A transistor stands at column c (E, B, C); its base resistor bridges the middle gap, so the input arrives in the upper half.
const input = (name, c, high = true) => [name, 'switch', 'c', c, 0, { slide: high ? 'right' : 'left' }];
const stage = (n, c) => [['rb' + n, 'resistor', 'e', c + 1, 1, { ohms: 10000 }], ['q' + n, 'npn', 'b', c, 0]];
const lamp = (n, c, color) => [['r' + n, 'resistor', 'e', c, 1, { ohms: 330 }], [n, 'led', 'c', c + 3, 2, { color }]];
const levels = (...names) => names.flatMap(n => [`${n}.right +`, `${n}.left -`]);
/** the light hangs between + and the transistors: it is on when they conduct */
const above = n => [`r${n}.p2 +`, `r${n}.p1 ${n}.anode`];
/** the light stands beside the transistors: they take its current away when they conduct */
const beside = n => [`r${n}.p2 +`, `r${n}.p1 ${n}.anode`, `${n}.cathode -`];
const gate = (id, title, about, on, wires, check, base = 'halfboard') => ({
  id, title, category: 'Digital Logic', about, base, off: [['psu', 'supply', base === 'halfboard' ? -30 : -44, 0, 0, { volts: 5 }]], on, feed: ['psu.pos', 'psu.neg'], wires, check,
});
const GATES = [
  gate('gate-not', 'NOT gate from one transistor',
    'The simplest gate: the output is the opposite of the input. While the switch is at the left, the transistor is off and the LED is on. Move the switch to the right: the transistor conducts, takes the current away from the LED, and the light goes out. No logic chip is needed.',
    [input('a', 18, false), ...stage(1, 26), ...lamp('led', 34, 'green')],
    [...levels('a'), 'a.common rb1.p2', 'q1.e -', 'q1.c rled.p1', ...beside('led')], P => P.led.on && !P.q1.on),
  gate('gate-and', 'AND gate from two transistors',
    'Two transistors in a row, like two gates on one path: current only gets through when both are open. The LED is on only when switch A and switch B are both at the right. Click a switch to change it.',
    [input('a', 17), input('b', 22), ...stage(1, 28), ...stage(2, 33), ...lamp('led', 39, 'green')],
    [...levels('a', 'b'), 'a.common rb1.p2', 'b.common rb2.p2', 'q1.e q2.c', 'q2.e -', ...above('led'), 'led.cathode q1.c'], P => P.led.on && P.q1.on && P.q2.on),
  gate('gate-or', 'OR gate from two transistors',
    'Two transistors side by side give the current two ways to the ground. One is enough, so the LED is on when switch A, switch B or both are at the right. Click a switch to change it.',
    [input('a', 17), input('b', 22, false), ...stage(1, 28), ...stage(2, 33), ...lamp('led', 39, 'green')],
    [...levels('a', 'b'), 'a.common rb1.p2', 'b.common rb2.p2', 'q1.e -', 'q2.e -', 'q1.c q2.c', ...above('led'), 'led.cathode q2.c'], P => P.led.on && P.q1.on && !P.q2.on),
  gate('gate-nand', 'NAND gate from two transistors',
    'An AND gate turned around. The LED is on until both switches are at the right: then the two transistors in a row conduct and take its current away. Every other gate, and a whole computer, can be made from NAND gates alone.',
    [input('a', 17), input('b', 22, false), ...stage(1, 28), ...stage(2, 33), ...lamp('led', 39, 'yellow')],
    [...levels('a', 'b'), 'a.common rb1.p2', 'b.common rb2.p2', 'q1.e q2.c', 'q2.e -', 'q1.c rled.p1', ...beside('led')], P => P.led.on && !P.q2.on),
  gate('gate-nor', 'NOR gate from two transistors',
    'An OR gate turned around. The LED is on only while both switches are at the left. As soon as one transistor conducts, it takes the current away from the LED. The computer that flew Apollo to the Moon was built from NOR gates.',
    [input('a', 17, false), input('b', 22, false), ...stage(1, 28), ...stage(2, 33), ...lamp('led', 39, 'yellow')],
    [...levels('a', 'b'), 'a.common rb1.p2', 'b.common rb2.p2', 'q1.e -', 'q2.e -', 'q1.c q2.c', 'q2.c rled.p1', ...beside('led')], P => P.led.on && !P.q1.on && !P.q2.on),
  gate('gate-xor', 'XOR gate from five transistors',
    'The LED is on when the two switches are different. Two transistors side by side check that at least one input is HIGH. Two in a row notice when both are, and then switch the fifth transistor off, which breaks the path to the LED.',
    [input('a', 3), input('b', 9, false), ...stage(1, 16), ...stage(2, 21), ...stage(3, 27), ...stage(4, 33), ...stage(5, 38), ['pull', 'resistor', 'e', 43, 1, { ohms: 1000 }], ...lamp('led', 49, 'blue')],
    [...levels('a', 'b'), 'a.common rb1.p2', 'b.common rb2.p2', 'rb1.p2 rb4.p2', 'rb2.p2 rb5.p2', 'q1.e -', 'q2.e -', 'q1.c q2.c', 'q2.c q3.e', 'q4.e q5.c', 'q5.e -', 'pull.p2 +', 'pull.p1 q4.c', 'q4.c rb3.p2', ...above('led'), 'led.cathode q3.c'],
    P => P.led.on && P.q3.on && !P.q2.on, 'breadboard'),
  gate('half-adder', 'Adding machine from seven transistors',
    'This circuit adds two numbers of one bit, as the processor in every computer does. The blue LED is the sum (an XOR gate) and the red LED is the carry (an AND gate). With both switches at the right only the red one is on: 1 + 1 = 10 in binary.',
    [input('a', 2), input('b', 7), ...stage(1, 12), ...stage(2, 16), ...stage(3, 20), ...stage(4, 24), ...stage(5, 28), ['pull', 'resistor', 'e', 32, 1, { ohms: 1000 }], ...lamp('sum', 35, 'blue'), ...stage(6, 43), ...stage(7, 47), ...lamp('carry', 52, 'red')],
    [...levels('a', 'b'), 'a.common rb1.p2', 'b.common rb2.p2', 'rb1.p2 rb4.p2', 'rb2.p2 rb5.p2', 'rb4.p2 rb6.p2', 'rb5.p2 rb7.p2', 'q1.e -', 'q2.e -', 'q1.c q2.c', 'q2.c q3.e', 'q4.e q5.c', 'q5.e -', 'pull.p2 +', 'pull.p1 q4.c', 'q4.c rb3.p2', ...above('sum'), 'sum.cathode q3.c',
      'q6.e q7.c', 'q7.e -', ...above('carry'), 'carry.cathode q6.c'],
    P => P.carry.on && !P.sum.on, 'breadboard'),
];

export const PROJECTS = [
  {
    id: 'weather-station', title: 'Mini weather station', category: 'Beginner',
    brief: 'Reads the room temperature, shows it on a screen and warns you when it gets hot.',
    about: 'A DHT11 sensor measures the room and an LCD shows the temperature. Select the sensor and slide the temperature: above 30 °C the red LED warns you.',
    base: 'halfboard',
    off: [['uno', 'arduino', ...LEFT]],
    on: [['lcd', 'lcd1602', 'c', 22, 0, { text: 'Temp: 24.0 C\nNice and cool' }], ['dht', 'dht11', 'h', 36, 0, { temp: 24, humidity: 45 }], ['r', 'resistor', 'b', 33, 0, { ohms: 330 }], ['led', 'led', 'b', 38, 2, { color: 'red' }]],
    feed: ['uno.5v', 'uno.gnd'],
    wires: ['lcd.vcc +', 'lcd.gnd -', 'lcd.sda uno.a4', 'lcd.scl uno.a5', 'dht.vcc +', 'dht.gnd -', 'dht.out uno.a0', 'uno.d8 r.p1', 'r.p2 led.anode', 'led.cathode -'],
    sketch: `// Show the temperature on an LCD and warn when it gets hot.
#include <Wire.h>
#include <LiquidCrystal_I2C.h>

LiquidCrystal_I2C lcd(0x27, 16, 2);
const int SENSOR = A0;
const int WARNING = 8;

void setup() {
  pinMode(WARNING, OUTPUT);
  lcd.init();
  lcd.backlight();
}

void loop() {
  // In this simulator the DHT11 gives a voltage: 0 V is 0 C and 3.3 V is 60 C.
  float volts = analogRead(SENSOR) * 5.0 / 1023;
  float temp = volts / 3.3 * 60;

  lcd.clear();
  lcd.setCursor(0, 0);
  lcd.print("Temp: ");
  lcd.print(temp, 1);
  lcd.print(" C");
  lcd.setCursor(0, 1);
  if (temp > 30) {
    digitalWrite(WARNING, HIGH);
    lcd.print("Too hot!");
  } else {
    digitalWrite(WARNING, LOW);
    lcd.print("Nice and cool");
  }
  delay(500);
}
`,
    check: P => P.lcd.powered && /Temp: 2[34]/.test(P.lcd.shown),
  },
  {
    id: 'robot-car', title: 'Two-wheel robot that avoids walls', category: 'Advanced',
    brief: 'Drives forward on two motors and turns away when it sees a wall.',
    about: 'An L298N driver runs two DC motors from two AA batteries. When the infrared sensor sees a wall, one wheel turns backwards and the robot spins away. Select the sensor to put a wall in front of it.',
    base: 'miniboard',
    off: [['uno', 'arduino', -29, 0, 3], ['drv', 'l298n', 1, 21, 0], ['left', 'motor', -16, 32, 0], ['right', 'motor', 18, 32, 0], ['bat', 'aabattery', 24, 12, 0]],
    on: [['ir', 'ir', 'c', 30, 0, { obstacle: false }]],
    wires: ['uno.5v ir.vcc', 'uno.gnd ir.gnd', 'ir.out uno.d2', 'bat.pos drv.vcc', 'bat.neg drv.gnd', 'drv.gnd uno.gnd', 'uno.d5 drv.in1', 'uno.d6 drv.in2', 'uno.d9 drv.in3', 'uno.d10 drv.in4', 'drv.out1 left.pos', 'drv.out2 left.neg', 'drv.out3 right.pos', 'drv.out4 right.neg'],
    sketch: `// Drive forward until the infrared sensor sees a wall, then turn away.
const int WALL = 2;                       // LOW when something is close
const int LEFT_A = 5, LEFT_B = 6;
const int RIGHT_A = 9, RIGHT_B = 10;

void setup() {
  pinMode(WALL, INPUT);
  pinMode(LEFT_A, OUTPUT);
  pinMode(LEFT_B, OUTPUT);
  pinMode(RIGHT_A, OUTPUT);
  pinMode(RIGHT_B, OUTPUT);
  Serial.begin(9600);
}

void wheels(int leftForward, int rightForward) {
  digitalWrite(LEFT_A, leftForward);
  digitalWrite(LEFT_B, !leftForward);
  digitalWrite(RIGHT_A, rightForward);
  digitalWrite(RIGHT_B, !rightForward);
}

void loop() {
  if (digitalRead(WALL) == LOW) {
    Serial.println("Wall! Turning");
    wheels(HIGH, LOW);
    delay(700);
  } else {
    wheels(HIGH, HIGH);
  }
  delay(50);
}
`,
    check: P => P.left.on && P.right.on && P.left.dir === P.right.dir,
  },
  {
    id: 'radio-car', title: 'Radio-controlled car', category: 'Advanced',
    brief: 'A four-wheel car you steer by radio. It brakes by itself before it hits a wall.',
    about: 'An Arduino Nano reads a radio receiver and drives four wheels through an L298N motor driver. Press Simulate and drive with the arrow keys or the stick on the screen. The distance sensor makes it brake by itself 15 cm before a wall. At the border of the table a red wall stops it.',
    base: null,
    off: [['car', 'carchassis', 0, 0, 0], ['bat', 'lipo2s', -9.5, -0.5, 0], ['drv', 'l298n', -9.5, 3.5, 0], ['rx', 'rcreceiver', 1, -3, 0, { ch1: 50, ch2: 50 }], ['nano', 'nano', 3.5, 4, 0], ['eye', 'hcsr04', 14, 0, 1, { distance: 120 }]],
    wires: ['bat.pos drv.vcc', 'bat.neg drv.gnd', 'bat.pos nano.vin', 'drv.gnd nano.gnd', 'nano.5v rx.vcc', 'nano.gnd rx.gnd', 'nano.5v eye.vcc', 'nano.gnd eye.gnd', 'rx.ch1 nano.a0', 'rx.ch2 nano.a1', 'eye.trig nano.d2', 'eye.echo nano.d3',
      'nano.d5 drv.ena', 'nano.d7 drv.in1', 'nano.d8 drv.in2', 'nano.d6 drv.enb', 'nano.d9 drv.in3', 'nano.d10 drv.in4', 'drv.out1 car.lp', 'drv.out2 car.ln', 'drv.out3 car.rp', 'drv.out4 car.rn'],
    sketch: `// Drive a car by radio. It brakes by itself in front of a wall.
// Press Simulate and drive with the arrow keys.
const int STEER = A0;                     // channel 1: 50% is straight on
const int THROTTLE = A1;                  // channel 2: 50% stands still
const int TRIG = 2, ECHO = 3;
const int LEFT_SPEED = 5, LEFT_A = 7, LEFT_B = 8;
const int RIGHT_SPEED = 6, RIGHT_A = 9, RIGHT_B = 10;
const int TOO_CLOSE = 15;                 // centimeters

void setup() {
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
  pinMode(LEFT_SPEED, OUTPUT);
  pinMode(LEFT_A, OUTPUT);
  pinMode(LEFT_B, OUTPUT);
  pinMode(RIGHT_SPEED, OUTPUT);
  pinMode(RIGHT_A, OUTPUT);
  pinMode(RIGHT_B, OUTPUT);
  Serial.begin(9600);
}

// speed goes from -255 (backwards) to 255 (forwards)
void wheels(int speedPin, int a, int b, int speed) {
  if (abs(speed) < 40) speed = 0;         // ignore tiny movements of the stick
  digitalWrite(a, speed > 0 ? HIGH : LOW);
  digitalWrite(b, speed < 0 ? HIGH : LOW);
  analogWrite(speedPin, constrain(abs(speed), 0, 255));
}

long distance() {
  digitalWrite(TRIG, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG, LOW);
  return pulseIn(ECHO, HIGH) / 58;        // sound takes 58 microseconds per cm, there and back
}

void loop() {
  // In this simulator the receiver gives 0 to 5 V. A real one sends pulses: read those with pulseIn.
  int forward = map(analogRead(THROTTLE), 0, 1023, -255, 255);
  int turn = map(analogRead(STEER), 0, 1023, -255, 255);

  if (forward > 0 && distance() < TOO_CLOSE) {
    Serial.println("Wall! Braking");
    forward = 0;                          // it can still turn away or back up
  }
  wheels(LEFT_SPEED, LEFT_A, LEFT_B, forward + turn);
  wheels(RIGHT_SPEED, RIGHT_A, RIGHT_B, forward - turn);
  delay(50);
}
`,
    check: P => P.rx.powered && P.drv.powered && P.eye.powered && P.car.way === 'Stopped',
  },
  {
    id: 'quadcopter', title: 'Quadcopter drone', category: 'Advanced',
    brief: 'A drone you program yourself. Press Simulate, take off and fly it over the table.',
    about: 'An Arduino Nano is the flight controller: its sketch reads a radio receiver and sets the speed of four propellers. Press Simulate and fly with W A S D and the arrow keys, or change the sketch and let the drone fly by itself.',
    base: null,
    off: [['frame', 'droneframe', 0, 0, 0], ['bat', 'lipo3s', -8.5, 0, 1], ['nano', 'nano', 4.5, -1.5, 0], ['rx', 'rcreceiver', 9, 3.5, 2, { ch1: 50, ch2: 50, ch3: 50, ch4: 50 }]],
    wires: ['bat.pos frame.pos', 'bat.neg frame.neg', 'frame.pos nano.vin', 'frame.neg nano.gnd', 'nano.d3 frame.m1', 'nano.d5 frame.m2', 'nano.d6 frame.m3', 'nano.d9 frame.m4', 'nano.5v rx.vcc', 'nano.gnd rx.gnd', 'rx.ch1 nano.a0', 'rx.ch2 nano.a1', 'rx.ch3 nano.a2', 'rx.ch4 nano.a3'],
    sketch: `// A flight controller for a quadcopter.
// Press Simulate. W and S climb and sink, A and D turn, the arrows fly.
const int ROLL = A0, PITCH = A1, CLIMB = A2, TURN = A3;      // the receiver
const int REAR_LEFT = 3, REAR_RIGHT = 5, FRONT_RIGHT = 6, FRONT_LEFT = 9;
const int HOVER = 180;                    // this speed just carries the drone

void setup() {
  pinMode(REAR_LEFT, OUTPUT);
  pinMode(REAR_RIGHT, OUTPUT);
  pinMode(FRONT_RIGHT, OUTPUT);
  pinMode(FRONT_LEFT, OUTPUT);
}

// how far a stick is pushed: -30 to 30, and 0 in the middle
int stick(int pin) {
  int value = map(analogRead(pin), 0, 1023, -30, 30);
  if (abs(value) < 3) return 0;
  return value;
}

// climb: up or down. forward: ahead or back. right: sideways. turn: to the right
void fly(int climb, int forward, int right, int turn) {
  int power = HOVER + climb;
  // to fly ahead the rear propellers turn faster, so the drone tips forward
  analogWrite(REAR_LEFT, constrain(power + forward + right - turn, 0, 255));
  analogWrite(REAR_RIGHT, constrain(power + forward - right + turn, 0, 255));
  analogWrite(FRONT_RIGHT, constrain(power - forward - right - turn, 0, 255));
  analogWrite(FRONT_LEFT, constrain(power - forward + right + turn, 0, 255));
}

void loop() {
  fly(stick(CLIMB), stick(PITCH), stick(ROLL), stick(TURN));
  delay(20);

  // To fly by itself, put this in loop() instead:
  // fly(30, 0, 0, 0);  delay(1500);      // take off
  // fly(0, 25, 0, 0);  delay(2000);      // ahead
  // fly(0, 0, 0, 20);  delay(1500);      // turn
}
`,
    check: P => P.frame.on && P.frame.lift > 90 && P.rx.powered,
  },
  {
    id: 'led-matrix-pulse', title: '8×8 LED matrix animation', category: 'Advanced',
    brief: 'A square of light that grows and shrinks on 64 LEDs.',
    about: 'An Arduino Mega lights 64 LEDs with only 16 pins: 8 for the rows and 8 for the columns. A square grows from the middle and shrinks again. Change the wait to speed it up.',
    base: 'halfboard',
    off: [['mega', 'm2560', 0, -20, 2]],
    on: [['mx', 'matrix8x8', 'c', 23, 0, { color: 'red' }], ...[1, 2, 3, 4, 5, 6, 7, 8].map(k => ['r' + k, 'resistor', 'e', 22 + k, 1, { ohms: 220 }])],
    wires: [...[1, 2, 3, 4, 5, 6, 7, 8].flatMap(k => [`mega.d${k + 1} r${k}.p2`]), 'mega.d10 mx.c1', 'mega.d11 mx.c2', 'mega.d12 mx.c3', 'mega.d13 mx.c4', 'mega.a0 mx.c5', 'mega.a1 mx.c6', 'mega.a2 mx.c7', 'mega.a3 mx.c8'],
    sketch: `// A square that grows and shrinks on an 8x8 LED matrix.
// An LED lights when its row is HIGH and its column is LOW.
const int ROWS[] = {2, 3, 4, 5, 6, 7, 8, 9};
const int COLS[] = {10, 11, 12, 13, A0, A1, A2, A3};
const int WAIT = 350;

void setup() {
  for (int i = 0; i < 8; i++) {
    pinMode(ROWS[i], OUTPUT);
    pinMode(COLS[i], OUTPUT);
    digitalWrite(COLS[i], HIGH);
  }
}

void square(int size) {
  for (int i = 0; i < 8; i++) {
    bool inside = i >= 4 - size && i < 4 + size;
    digitalWrite(ROWS[i], inside ? HIGH : LOW);
    digitalWrite(COLS[i], inside ? LOW : HIGH);
  }
  delay(WAIT);
}

void loop() {
  for (int size = 1; size <= 4; size++) square(size);
  for (int size = 3; size >= 2; size--) square(size);
}
`,
    check: P => P.mx.lit >= 4,
  },
  {
    id: 'mini-voltmeter', title: 'Mini digital voltmeter', category: 'Intermediate',
    brief: 'Measures up to 20 volts and shows the number on a tiny screen.',
    about: 'An Arduino Nano measures a voltage and shows it on a tiny OLED screen. Two resistors divide the voltage by four, so it can read up to 20 V on a 5 V pin. Turn the knob to change the voltage it is measuring.',
    base: 'halfboard',
    off: [['bat', 'battery', -6, -20, 0]],
    on: [['nano', 'nano', 'e', 17, 0], ['knob', 'pot', 'h', 32, 0, { ohms: 10000, turn: 0.6 }], ['r1', 'resistor', 'd', 30, 0, { ohms: 30000 }], ['r2', 'resistor', 'b', 34, 0, { ohms: 10000 }], ['oled', 'oled130', 'c', 41, 0, { text: 'VOLTMETER\n5.06 V' }]],
    feed: ['bat.pos', 'bat.neg'],
    wires: ['nano.vin +', 'nano.gnd -', 'oled.vcc nano.5v', 'oled.gnd -', 'oled.sda nano.a4', 'oled.scl nano.a5', 'knob.end1 -', 'knob.end2 +', 'knob.wiper r1.p1', 'r1.p2 nano.a0', 'r2.p2 -'],
    sketch: `// A small voltmeter for 0 to 20 volts.
// To measure something else, take the wire off the knob and use it as the probe.
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>

Adafruit_SSD1306 display(128, 64, &Wire, -1);

const int PROBE = A0;
const float R1 = 30000;      // from the probe to A0
const float R2 = 10000;      // from A0 to ground

void setup() {
  display.begin(SSD1306_SWITCHCAPVCC, 0x3C);
  display.setTextColor(SSD1306_WHITE);
}

// The average of 16 readings, as the voltage on the pin.
float pinVolts() {
  long sum = 0;
  for (int i = 0; i < 16; i++) {
    sum += analogRead(PROBE);
    delay(2);
  }
  return sum / 16.0 * 5.0 / 1023;
}

void loop() {
  // R1 and R2 let only a quarter of the voltage through, so work back to the whole.
  float volts = pinVolts() * (R1 + R2) / R2;

  display.clearDisplay();
  display.setTextSize(2);
  display.setCursor(0, 0);
  display.print("VOLTMETER");
  display.setTextSize(3);
  display.setCursor(0, 24);
  display.print(volts, 2);
  display.print(" V");
  // a bar that is full at 10 volts
  display.drawRect(0, 54, 128, 10, SSD1306_WHITE);
  display.fillRect(0, 54, constrain(volts / 10 * 128, 0, 128), 10, SSD1306_WHITE);
  display.display();
  delay(150);
}
`,
    // within two of its steps of the real voltage across both resistors
    check: P => P.oled.powered && Math.abs(parseFloat(/([\d.]+) V/.exec(P.oled.shown)[1]) - P.r1.voltage - P.r2.voltage) < 0.05,
  },
  {
    id: 'mini-ammeter', title: 'Mini digital ammeter', category: 'Intermediate',
    brief: 'Measures the current through an LED and shows it in milliamps.',
    about: 'An Arduino Nano measures the current through an LED and shows it in milliamps on a tiny OLED screen. The current runs through a small 10 Ω resistor, and the voltage across it tells how much flows. Turn the knob to make the LED brighter and watch the number rise.',
    base: 'halfboard',
    off: [['bat', 'battery', -6, -20, 0]],
    on: [['nano', 'nano', 'e', 17, 0], ['knob', 'pot', 'h', 32, 0, { ohms: 1000, turn: 0.7 }], ['r', 'resistor', 'd', 30, 0, { ohms: 390 }], ['led', 'led', 'b', 34, 2, { color: 'red' }], ['shunt', 'resistor', 'd', 35, 0, { ohms: 10 }], ['oled', 'oled130', 'c', 41, 0, { text: 'AMMETER\n10.3 mA' }]],
    feed: ['bat.pos', 'bat.neg'],
    wires: ['nano.vin +', 'nano.gnd -', 'oled.vcc nano.5v', 'oled.gnd -', 'oled.sda nano.a4', 'oled.scl nano.a5', 'knob.end2 +', 'knob.wiper r.p1', 'led.cathode nano.a0', 'shunt.p2 -'],
    sketch: `// A small ammeter for 0 to 500 milliamps, in steps of about half a milliamp.
// The current to measure has to run through the 10 ohm resistor on its way to ground.
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>

Adafruit_SSD1306 display(128, 64, &Wire, -1);

const int PROBE = A0;
const float SHUNT = 10;      // ohms, between A0 and ground

void setup() {
  display.begin(SSD1306_SWITCHCAPVCC, 0x3C);
  display.setTextColor(SSD1306_WHITE);
}

// The average of 16 readings, as the voltage on the pin.
float pinVolts() {
  long sum = 0;
  for (int i = 0; i < 16; i++) {
    sum += analogRead(PROBE);
    delay(2);
  }
  return sum / 16.0 * 5.0 / 1023;
}

void loop() {
  // Ohm's law: current is voltage divided by resistance. Times 1000 makes milliamps.
  float milliamps = pinVolts() / SHUNT * 1000;

  display.clearDisplay();
  display.setTextSize(2);
  display.setCursor(0, 0);
  display.print("AMMETER");
  display.setTextSize(3);
  display.setCursor(0, 24);
  display.print(milliamps, 1);
  if (milliamps < 100) display.print(" ");
  display.print("mA");
  // a bar that is full at 20 milliamps
  display.drawRect(0, 54, 128, 10, SSD1306_WHITE);
  display.fillRect(0, 54, constrain(milliamps / 20 * 128, 0, 128), 10, SSD1306_WHITE);
  display.display();
  delay(150);
}
`,
    // within about one step of the real current through the LED
    check: P => P.oled.powered && P.led.on && Math.abs(parseFloat(/([\d.]+) mA/.exec(P.oled.shown)[1]) - P.led.current * 1000) < 0.6,
  },
  {
    id: 'touch-lamp', title: 'RGB strip touch lamp', category: 'Beginner',
    about: 'No code needed. Touch the sensor and the light strip comes on, powered from a USB adapter. Select the touch sensor to press it, or the strip to pick another colour.',
    base: 'halfboard',
    off: [['usb', 'usbpower', -24, 2, 0]],
    on: [['touch', 'captouch', 'c', 21, 0, { touched: true }], ['strip', 'neopixel', 'g', 32, 0, { color: 'blue' }], ['c', 'capacitor', 'b', 38, 0, { uf: 100 }]],
    feed: ['usb.pos', 'usb.neg'],
    wires: ['touch.vcc +', 'touch.gnd -', 'touch.out strip.din', 'strip.vcc +', 'strip.gnd -', 'c.pos +', 'c.neg -'],
    check: P => P.strip.on,
  },
  {
    id: 'servo-knob', title: 'Steer a servo with a knob', category: 'Beginner',
    about: 'Turn the potentiometer and the servo arm follows, from 0° to 180°. This is how a remote control steers a model car. Select the knob and move its slider.',
    base: 'halfboard',
    off: [['uno', 'arduino', ...LEFT], ['servo', 'servo', 27, 5, 0]],
    on: [['pot', 'pot', 'd', 28, 0, { ohms: 10000, turn: 0.3 }]],
    feed: ['uno.5v', 'uno.gnd'],
    wires: ['pot.end1 -', 'pot.end2 +', 'pot.wiper uno.a0', 'servo.vcc +', 'servo.gnd -', 'servo.sig uno.d9'],
    sketch: `// The servo arm follows the knob.
#include <Servo.h>

Servo arm;
const int KNOB = A0;

void setup() {
  arm.attach(9);
  Serial.begin(9600);
}

void loop() {
  int value = analogRead(KNOB);               // 0 to 1023
  int angle = map(value, 0, 1023, 0, 180);
  arm.write(angle);
  Serial.print("Angle: ");
  Serial.println(angle);
  delay(60);
}
`,
    check: P => P.servo.powered && P.servo.target > 20 && P.servo.target < 160,
  },
  {
    id: 'keypad-lock', title: 'Keypad door lock', category: 'Advanced',
    about: 'Type 2-5-8 on the keypad and the lock solenoid switches on for three seconds. A MOSFET switches the 9 V solenoid, a diode protects it, and a 20×4 LCD says what is going on.',
    base: 'halfboard',
    off: [['uno', 'arduino', ...LEFT], ['keys', 'keypad44', -4, 17, 0], ['bolt', 'solenoid', 25, -4, 0], ['bat', 'battery', 22, 20, 0]],
    on: [['lcd', 'lcd2004', 'c', 17, 0, { text: 'DOOR LOCK\nEnter code:' }], ['r', 'resistor', 'c', 27, 0, { ohms: 330 }], ['fet', 'mosfet', 'c', 36, 0], ['d', 'diode', 'h', 37, 0]],
    feed: ['uno.5v', 'uno.gnd'],
    wires: ['lcd.vcc +', 'lcd.gnd -', 'lcd.sda uno.a4', 'lcd.scl uno.a5', ...[1, 2, 3, 4].flatMap(k => [`keys.r${k} uno.d${k + 1}`, `keys.c${k} uno.d${k + 5}`]), 'uno.d10 r.p1', 'r.p2 fet.g', 'fet.s -', 'bat.neg -', 'bat.pos d.cathode', 'd.anode fet.d', 'bolt.pos d.cathode', 'bolt.neg d.anode'],
    sketch: `// A door lock: type the secret code on the keypad to open the bolt.
#include <Wire.h>
#include <LiquidCrystal_I2C.h>

LiquidCrystal_I2C lcd(0x27, 20, 4);
const int ROWS[] = {2, 3, 4, 5};
const int COLS[] = {6, 7, 8, 9};
const int BOLT = 10;
const String KEYS = "123A456B789C*0#D";
const String CODE = "258";
String typed = "";

void screen(String line) {
  lcd.clear();
  lcd.print("DOOR LOCK");
  lcd.setCursor(0, 1);
  lcd.print(line);
}

void setup() {
  pinMode(BOLT, OUTPUT);
  for (int i = 0; i < 4; i++) {
    pinMode(ROWS[i], INPUT);
    pinMode(COLS[i], INPUT_PULLUP);
  }
  lcd.init();
  lcd.backlight();
  screen("Enter code:");
}

// Pull one row LOW at a time; a pressed key pulls its column LOW too.
int pressedKey() {
  int found = -1;
  for (int r = 0; r < 4; r++) {
    pinMode(ROWS[r], OUTPUT);
    for (int c = 0; c < 4; c++) {
      if (digitalRead(COLS[c]) == LOW) found = r * 4 + c;
    }
    pinMode(ROWS[r], INPUT);
  }
  return found;
}

void loop() {
  int key = pressedKey();
  if (key >= 0) {
    typed += KEYS[key];
    screen("Code: " + typed);
    while (pressedKey() >= 0) delay(30);      // wait until it is let go
    if (typed.length() >= 3) {
      if (typed == CODE) {
        screen("Open!");
        digitalWrite(BOLT, HIGH);
        delay(3000);
        digitalWrite(BOLT, LOW);
      } else {
        screen("Wrong code");
        delay(1200);
      }
      typed = "";
      screen("Enter code:");
    }
  }
  delay(40);
}
`,
    check: P => P.lcd.powered && /Enter code/.test(P.lcd.shown),
  },
  {
    id: 'joystick-oled', title: 'ESP32 joystick with an OLED screen', category: 'Intermediate',
    about: 'An ESP32 plugged into the breadboard reads both joystick axes and writes them on a small OLED screen. Select the joystick and move its sliders to see the numbers change.',
    base: 'halfboard',
    off: [['usb', 'usbpower', -24, 2, 0]],
    on: [['esp', 'esp32', 'd', 17, 0], ['joy', 'joystick', 'c', 34, 0, { x: 72, y: 35 }], ['oled', 'oled096', 'c', 41, 0, { text: 'X 72\nY 35\nRIGHT' }]],
    feed: ['usb.pos', 'usb.neg'],
    wires: ['esp.5v +', 'esp.gnd -', 'joy.vcc +', 'joy.gnd -', 'joy.vrx esp.a0', 'joy.vry esp.a1', 'oled.vcc +', 'oled.gnd -', 'oled.sda esp.a4', 'oled.scl esp.a5'],
    sketch: `// Read a joystick and show where it points on an OLED screen.
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>

Adafruit_SSD1306 display(128, 64, &Wire, -1);

void setup() {
  display.begin(SSD1306_SWITCHCAPVCC, 0x3C);
  display.setTextSize(2);
  display.setTextColor(SSD1306_WHITE);
}

void loop() {
  int x = map(analogRead(A0), 0, 675, 0, 100);   // 675 is 3.3 V
  int y = map(analogRead(A1), 0, 675, 0, 100);

  display.clearDisplay();
  display.setCursor(0, 0);
  display.print("X ");
  display.println(x);
  display.print("Y ");
  display.println(y);
  if (x > 60) display.print("RIGHT");
  else if (x < 40) display.print("LEFT");
  else if (y > 60) display.print("UP");
  else if (y < 40) display.print("DOWN");
  else display.print("MIDDLE");
  display.display();
  delay(120);
}
`,
    check: P => P.oled.powered && /X 7[0-4]/.test(P.oled.shown) && /RIGHT/.test(P.oled.shown),
  },
  {
    id: 'plant-waterer', title: 'Automatic plant waterer', category: 'Intermediate',
    about: 'A moisture sensor feels the soil. When it is dry, a relay switches on a 9 V pump, and an e-paper screen shows the reading. Select the sensor and make the soil wetter to stop the pump.',
    base: 'halfboard',
    off: [['uno', 'arduino', ...LEFT], ['pump', 'motor', 28, -8, 0], ['bat', 'battery', 36, 16, 0]],
    on: [['soil', 'soil', 'd', 19, 0, { moisture: 20 }], ['relay', 'relay', 'g', 35, 0], ['paper', 'epaper', 'c', 29, 0, { text: 'Soil: 20%\nWATERING' }]],
    feed: ['uno.5v', 'uno.gnd'],
    wires: ['soil.vcc +', 'soil.gnd -', 'soil.out uno.a0', 'paper.vcc +', 'paper.gnd -', 'paper.sda uno.a4', 'paper.scl uno.a5', 'relay.vcc +', 'relay.gnd -', 'relay.in uno.d7', 'bat.pos relay.com', 'relay.no pump.pos', 'pump.neg bat.neg'],
    sketch: `// Water the plant when the soil is dry.
#include <Wire.h>
#include <LiquidCrystal_I2C.h>

LiquidCrystal_I2C screen(0x27, 16, 3);
const int SOIL = A0;
const int PUMP = 7;
const int DRY = 35;            // percent

void setup() {
  pinMode(PUMP, OUTPUT);
  screen.init();
}

void loop() {
  int wet = map(analogRead(SOIL), 0, 675, 0, 100);
  bool dry = wet < DRY;
  digitalWrite(PUMP, dry ? HIGH : LOW);
  screen.clear();
  screen.print("Soil: ");
  screen.print(wet);
  screen.print("%");
  screen.setCursor(0, 1);
  screen.print(dry ? "WATERING" : "Happy plant");
  delay(400);
}
`,
    check: P => P.pump.on && P.relay.on && /WATERING/.test(P.paper.shown),
  },
  {
    id: 'four-bit-adder', title: '4-bit adding machine', category: 'Digital Logic',
    about: 'Set two numbers from 0 to 15 with the switch box and a 74LS283 chip adds them. Five LEDs show the answer in binary: 1, 2, 4, 8 and 16. It starts with 5 + 6. Click a lever to change a number.',
    base: 'breadboard',
    off: [['psu', 'supply', -44, 0, 0, { volts: 5 }]],
    on: [['sw', 'dipswitch8', 'e', 8, 0, { on: [true, false, true, false, false, true, true, false] }], ...[0, 1, 2, 3, 4, 5, 6, 7].map(k => ['p' + k, 'resistor', 'Nn', k === 4 ? 29 : 8 + k, 1, { ohms: 10000 }]),
      ['add', 'adder7483', 'e', 24, 0], ...['red', 'yellow', 'green', 'blue', 'white'].flatMap((color, k) => [['r' + k, 'resistor', 'e', 40 + k * 4, 1, { ohms: 330 }], ['led' + k, 'led', 'i', 40 + k * 4, 2, { color }]])],
    feed: ['psu.pos', 'psu.neg'],
    wires: ['add.16 +', 'add.8 -', 'add.7 -', ...[9, 10, 11, 12, 13, 14, 15, 16].map(k => `sw.${k} +`),
      'sw.1 add.5', 'sw.2 add.3', 'sw.3 add.14', 'sw.4 add.12', 'sw.5 add.6', 'sw.6 add.2', 'sw.7 add.15', 'sw.8 add.11',
      'add.4 r0.p1', 'add.1 r1.p1', 'add.13 r2.p1', 'add.10 r3.p1', 'add.9 r4.p1', ...[0, 1, 2, 3, 4].map(k => `led${k}.cathode -`)],
    check: P => P.add.sum === 11 && P.led0.on && P.led1.on && !P.led2.on && P.led3.on && !P.led4.on,
  },
  {
    id: 'stepper-turntable', title: 'Stepper motor turntable', category: 'Intermediate',
    about: 'A stepper motor turns in small exact steps, one coil after another, so it can stop anywhere. The toggle switch changes the direction. The same idea moves 3D printers.',
    base: 'miniboard',
    off: [['uno', 'arduino', -29, 0, 3], ['drv', 'l298n', 1, 19, 0], ['step', 'stepper', 26, 24, 0], ['bat', 'battery', 30, -6, 2]],
    on: [['dir', 'toggle', 'c', 30, 0, { slide: 'left' }]],
    wires: ['uno.gnd dir.right', 'dir.common uno.d2', 'bat.pos drv.vcc', 'bat.neg drv.gnd', 'drv.gnd uno.gnd', ...[1, 2, 3, 4].flatMap(k => [`uno.d${k + 7} drv.in${k}`, `drv.out${k} step.${'abcd'[k - 1]}`]), 'step.common drv.vcc'],
    sketch: `// Turn a stepper motor one coil at a time.
const int COILS[] = {8, 9, 10, 11};
const int DIRECTION = 2;
const int WAIT = 150;          // milliseconds between steps
int at = 0;

void setup() {
  pinMode(DIRECTION, INPUT_PULLUP);
  for (int i = 0; i < 4; i++) {
    pinMode(COILS[i], OUTPUT);
  }
}

void loop() {
  if (digitalRead(DIRECTION) == HIGH) at = (at + 1) % 4;
  else at = (at + 3) % 4;
  for (int i = 0; i < 4; i++) {
    // the middle wire is +, so a coil is on when its own wire is LOW
    digitalWrite(COILS[i], i == at ? LOW : HIGH);
  }
  delay(WAIT);
}
`,
    check: P => P.step.on && P.step.phases.filter(Boolean).length === 1,
  },
  {
    id: 'gas-alarm', title: 'Gas alarm with a colour screen', category: 'Intermediate',
    about: 'An ESP8266 watches an MQ-2 gas sensor. The colour screen shows the level, and the buzzer sounds when there is too much gas. Select the sensor and raise the gas to set it off.',
    base: 'halfboard',
    off: [['usb', 'usbpower', -24, 2, 0]],
    on: [['esp', 'esp8266', 'd', 17, 0], ['gas', 'mq2', 'c', 34, 0, { gas: 65 }], ['tft', 'tft24', 'c', 41, 0, { text: 'GAS 65%\nDANGER!' }], ['buz', 'abuzzer', 'h', 36, 0]],
    feed: ['usb.pos', 'usb.neg'],
    wires: ['esp.5v +', 'esp.gnd -', 'gas.vcc +', 'gas.gnd -', 'gas.ao esp.a0', 'tft.vcc +', 'tft.gnd -', 'tft.sda esp.a4', 'tft.scl esp.a5', 'buz.pos esp.d5', 'buz.neg -'],
    sketch: `// Sound an alarm when the gas sensor reads too much.
#include <Wire.h>
#include <LiquidCrystal_I2C.h>

LiquidCrystal_I2C screen(0x27, 16, 3);
const int GAS = A0;
const int BUZZER = 5;
const int LIMIT = 50;          // percent

void setup() {
  pinMode(BUZZER, OUTPUT);
  screen.init();
}

void loop() {
  int level = map(analogRead(GAS), 20, 920, 0, 100);
  bool danger = level > LIMIT;
  digitalWrite(BUZZER, danger ? HIGH : LOW);
  screen.clear();
  screen.print("GAS ");
  screen.print(level);
  screen.print("%");
  screen.setCursor(0, 1);
  screen.print(danger ? "DANGER!" : "Air is safe");
  delay(400);
}
`,
    check: P => P.tft.powered && /GAS 6[2-8]/.test(P.tft.shown) && P.buz.on,
  },
  {
    id: 'motor-speed', title: 'Fan with speed control', category: 'Intermediate',
    about: 'A tiny Arduino Nano and an L293D motor chip on one breadboard. The knob sets how fast the fan spins, using quick on-off pulses (PWM). The motor has its own 9 V battery.',
    base: 'halfboard',
    off: [['usb', 'usbpower', -24, 2, 0], ['fan', 'motor', 25, -6, 0], ['bat', 'battery', 32, 14, 0]],
    on: [['nano', 'nano', 'e', 17, 0], ['knob', 'pot', 'd', 33, 0, { ohms: 10000, turn: 0.75 }], ['drv', 'l293d', 'e', 38, 0]],
    feed: ['usb.pos', 'usb.neg'],
    wires: ['nano.5v +', 'nano.gnd -', 'knob.end1 -', 'knob.end2 +', 'knob.wiper nano.a0', 'nano.d9 drv.1', 'nano.d7 drv.2', 'nano.d8 drv.7', 'drv.16 +', 'drv.4 -', 'bat.pos drv.8', 'bat.neg -', 'drv.3 fan.pos', 'drv.6 fan.neg'],
    sketch: `// Set the speed of a fan with a knob.
const int KNOB = A0;
const int SPEED = 9;           // PWM pin to the driver's enable pin
const int FORWARD = 7;
const int BACKWARD = 8;

void setup() {
  pinMode(FORWARD, OUTPUT);
  pinMode(BACKWARD, OUTPUT);
  digitalWrite(FORWARD, HIGH);
  digitalWrite(BACKWARD, LOW);
}

void loop() {
  int value = analogRead(KNOB);
  analogWrite(SPEED, map(value, 0, 1023, 0, 255));
  delay(50);
}
`,
    check: P => P.fan.on,
  },
  {
    id: 'night-light-opamp', title: 'Night light without a computer', category: 'Analog Electronics',
    about: 'An LM358 op-amp compares the light on a photoresistor with a level you set on the knob, and turns two LEDs on when it gets dark. Select the photoresistor and brighten the room.',
    base: 'halfboard',
    off: [['psu', 'supply', -30, 0, 0, { volts: 5 }]],
    on: [['ldr', 'ldr', 'g', 18, 0, { light: 10 }], ['r', 'resistor', 'h', 20, 1, { ohms: 10000 }], ['knob', 'pot', 'd', 24, 0, { ohms: 10000, turn: 0.5 }], ['amp', 'lm358', 'd', 29, 1], ['ra', 'resistor', 'g', 35, 0, { ohms: 330 }], ['la', 'led', 'i', 39, 2, { color: 'yellow' }], ['rb', 'resistor', 'c', 35, 0, { ohms: 330 }], ['lb', 'led', 'a', 39, 2, { color: 'white' }]],
    feed: ['psu.pos', 'psu.neg'],
    wires: ['ldr.p1 -', 'ldr.p2 amp.3', 'knob.end1 -', 'knob.end2 +', 'knob.wiper amp.2', 'amp.8 +', 'amp.4 -', 'amp.1 ra.p1', 'amp.1 rb.p1', 'la.cathode -', 'lb.cathode -'],
    check: P => P.la.on && P.lb.on,
  },
  {
    id: 'reaction-timer', title: 'Reaction timer game', category: 'Intermediate',
    about: 'Wait for the green light, then press the button as fast as you can. An Arduino Leonardo times you and the OLED screen shows your score in milliseconds.',
    base: 'halfboard',
    off: [['leo', 'leonardo', 0, -22, 2]],
    on: [['btn', 'pushbutton', 'e', 19, 0], ['oled', 'oled130', 'c', 27, 0, { text: 'GET READY' }], ['r', 'resistor', 'c', 35, 0, { ohms: 330 }], ['led', 'led', 'e', 39, 2, { color: 'green' }]],
    feed: ['leo.5v', 'leo.gnd'],
    wires: ['btn.2a -', 'btn.1b leo.d2', 'oled.vcc +', 'oled.gnd -', 'oled.sda leo.a4', 'oled.scl leo.a5', 'leo.d8 r.p1', 'led.cathode -'],
    sketch: `// How fast can you press the button after the light comes on?
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>

Adafruit_SSD1306 display(128, 64, &Wire, -1);
const int BUTTON = 2;
const int LIGHT = 8;

void show(String text) {
  display.clearDisplay();
  display.setCursor(0, 0);
  display.print(text);
  display.display();
}

void setup() {
  pinMode(BUTTON, INPUT_PULLUP);
  pinMode(LIGHT, OUTPUT);
  display.begin(SSD1306_SWITCHCAPVCC, 0x3C);
  display.setTextSize(2);
  display.setTextColor(SSD1306_WHITE);
}

void loop() {
  show("GET READY");
  delay(random(1500, 3500));
  digitalWrite(LIGHT, HIGH);
  show("PRESS!");
  long start = millis();
  while (digitalRead(BUTTON) == HIGH) {
    delay(1);
  }
  long time = millis() - start;
  digitalWrite(LIGHT, LOW);
  show("YOUR TIME\\n" + String(time) + " ms");
  delay(3000);
}
`,
    check: P => P.oled.powered && /PRESS/.test(P.oled.shown) && P.led.on,
  },
  {
    id: 'card-door', title: 'RFID card door', category: 'Advanced',
    about: 'Hold a card to the reader and a servo opens the door while the green light is on; otherwise it stays shut and red. Select the RFID reader to put a card on it.',
    base: 'halfboard',
    off: [['usb', 'usbpower', -24, 2, 0], ['door', 'servo', 25, 5, 0]],
    on: [['nano', 'nano', 'e', 17, 0], ['rfid', 'rfid', 'c', 35, 0, { card: true }], ['rr', 'resistor', 'h', 33, 0, { ohms: 330 }], ['red', 'led', 'f', 37, 2, { color: 'red' }], ['rg', 'resistor', 'h', 40, 0, { ohms: 330 }], ['green', 'led', 'f', 44, 2, { color: 'green' }]],
    feed: ['usb.pos', 'usb.neg'],
    wires: ['nano.5v +', 'nano.gnd -', 'rfid.vcc nano.3v3', 'rfid.gnd -', 'rfid.irq nano.d2', 'nano.d6 rr.p1', 'red.cathode -', 'nano.d7 rg.p1', 'green.cathode -', 'door.vcc +', 'door.gnd -', 'door.sig nano.d9'],
    sketch: `// Open the door for a card.
#include <Servo.h>

Servo door;
const int CARD = 2;            // the reader pulls this LOW when it sees a card
const int RED = 6;
const int GREEN = 7;

void setup() {
  pinMode(CARD, INPUT);
  pinMode(RED, OUTPUT);
  pinMode(GREEN, OUTPUT);
  door.attach(9);
}

void loop() {
  bool open = digitalRead(CARD) == LOW;
  digitalWrite(GREEN, open ? HIGH : LOW);
  digitalWrite(RED, open ? LOW : HIGH);
  door.write(open ? 150 : 20);
  delay(100);
}
`,
    check: P => P.green.on && !P.red.on && P.door.target > 120,
  },
  {
    id: 'bench-power', title: '9 V battery to steady 5 V', category: 'Analog Electronics',
    about: 'The start of most projects: a 7805 regulator turns 9 V into a steady 5 V, two capacitors smooth it, a fuse protects it, and an LED shows it is on. Click the toggle to switch it off.',
    base: 'halfboard',
    off: [['bat', 'battery', -28, 6, 0]],
    on: [['sw', 'toggle', 'i', 17, 0, { slide: 'right' }], ['f', 'fuse', 'h', 19, 0, { amps: 0.5 }], ['c1', 'capacitor', 'h', 25, 0, { uf: 100 }], ['reg', 'regulator', 'h', 28, 0], ['c2', 'capacitor', 'h', 33, 0, { uf: 10 }], ['r', 'resistor', 'd', 33, 0, { ohms: 330 }], ['led', 'led', 'b', 37, 2, { color: 'green' }], ['buzz', 'vibmotor', 'c', 42, 0]],
    feed: ['reg.out', 'bat.neg'],
    wires: ['bat.pos sw.common', 'f.p2 reg.in', 'c1.pos reg.in', 'c1.neg -', 'reg.gnd -', 'c2.pos +', 'c2.neg -', 'r.p1 +', 'led.cathode -', 'buzz.pos +', 'buzz.neg -'],
    check: P => P.reg.regulated && Math.abs(P.reg.voltage - 5) < 0.3 && P.led.on && P.buzz.on,
  },
  {
    id: 'sound-meter', title: 'Raspberry Pi Pico sound meter', category: 'Beginner',
    about: 'A Raspberry Pi Pico listens with a sound sensor and draws the loudness as a bar on a small 84×48 screen. Select the sensor and make some noise with the slider.',
    base: 'halfboard',
    off: [['usb', 'usbpower', -24, 2, 0]],
    on: [['pico', 'pico', 'd', 17, 0], ['mic', 'sound', 'c', 34, 0, { level: 70 }], ['lcd', 'nokia5110', 'c', 41, 0, { text: 'SOUND 70%\n#######' }], ['r', 'resistor', 'h', 34, 0, { ohms: 330 }], ['led', 'led', 'f', 38, 2, { color: 'yellow' }]],
    feed: ['usb.pos', 'usb.neg'],
    wires: ['pico.5v +', 'pico.gnd -', 'mic.vcc +', 'mic.gnd -', 'mic.out pico.a0', 'lcd.vcc +', 'lcd.gnd -', 'lcd.sda pico.a4', 'lcd.scl pico.a5', 'pico.d9 r.p1', 'led.cathode -'],
    sketch: `// Draw how loud it is as a bar, and light an LED to match.
#include <Wire.h>
#include <LiquidCrystal_I2C.h>

LiquidCrystal_I2C screen(0x27, 14, 3);
const int MIC = A0;
const int LIGHT = 9;

void setup() {
  pinMode(LIGHT, OUTPUT);
  screen.init();
}

void loop() {
  int loud = constrain(map(analogRead(MIC), 0, 675, 0, 100), 0, 100);
  analogWrite(LIGHT, map(loud, 0, 100, 0, 255));
  screen.clear();
  screen.print("SOUND ");
  screen.print(loud);
  screen.print("%");
  screen.setCursor(0, 1);
  for (int i = 0; i < loud / 10; i++) {
    screen.print("#");
  }
  delay(200);
}
`,
    check: P => P.lcd.powered && /SOUND (69|7[01])/.test(P.lcd.shown) && P.led.on,
  },
  {
    id: 'four-digit-runner', title: '4-digit display runner', category: 'Digital Logic',
    about: 'Four digits share the same seven segment wires, so the Arduino lights one digit at a time: 1, then 2, 3 and 4. Make the wait very short and your eyes see all four at once.',
    base: 'halfboard',
    off: [['uno', 'arduino', 0, -24, 2]],
    on: [['seg', 'seg4', 'c', 25, 0, { common: 'cathode', color: 'red' }], ...[...'abcdefg'].map((s, k) => ['r' + s, 'resistor', 'e', 29 + k, 1, { ohms: 330 }])],
    wires: [...[...'abcdefg'].map((s, k) => `uno.d${k + 2} r${s}.p2`), 'uno.d9 seg.d1', 'uno.d10 seg.d2', 'uno.d11 seg.d3', 'uno.d12 seg.d4'],
    sketch: `// Light the four digits of a display one after another.
const int SEGMENTS[] = {2, 3, 4, 5, 6, 7, 8};      // a b c d e f g
const int DIGITS[] = {9, 10, 11, 12};              // LOW switches a digit on
const int SHAPES[] = {0b0000110, 0b1011011, 0b1001111, 0b1100110};   // 1 2 3 4
const int WAIT = 450;

void setup() {
  for (int i = 0; i < 7; i++) pinMode(SEGMENTS[i], OUTPUT);
  for (int i = 0; i < 4; i++) {
    pinMode(DIGITS[i], OUTPUT);
    digitalWrite(DIGITS[i], HIGH);
  }
}

void loop() {
  for (int d = 0; d < 4; d++) {
    for (int s = 0; s < 7; s++) {
      digitalWrite(SEGMENTS[s], bitRead(SHAPES[d], s));
    }
    digitalWrite(DIGITS[d], LOW);
    delay(WAIT);
    digitalWrite(DIGITS[d], HIGH);
  }
}
`,
    check: P => P.seg.digits.filter(Boolean).length === 1,
  },
  {
    id: 'bluetooth-mood-light', title: 'Bluetooth mood light', category: 'Intermediate',
    about: 'While a phone is paired with the HC-05 module, an RGB LED fades slowly through its colours; unpaired, it glows a dim red. Select the module to connect or disconnect the phone.',
    base: 'halfboard',
    off: [['usb', 'usbpower', -24, 2, 0]],
    on: [['nano', 'nano', 'e', 16, 0], ['bt', 'hc05', 'c', 32, 0, { connected: true }], ['rgb', 'rgbled', 'g', 37, 0], ['r1', 'resistor', 'd', 39, 1, { ohms: 330 }], ['r2', 'resistor', 'h', 31, 0, { ohms: 330 }], ['r3', 'resistor', 'h', 41, 2, { ohms: 330 }]],
    feed: ['usb.pos', 'usb.neg'],
    wires: ['nano.5v +', 'nano.gnd -', 'bt.vcc +', 'bt.gnd -', 'bt.state nano.d2', 'rgb.k -', 'rgb.g r2.p2', 'rgb.b r3.p2', 'nano.d9 r1.p1', 'nano.d10 r2.p1', 'nano.d11 r3.p1'],
    sketch: `// Fade through colours while a phone is connected.
const int PAIRED = 2;
const int RED = 9;
const int GREEN = 10;
const int BLUE = 11;
float t = 0;

void setup() {
  pinMode(PAIRED, INPUT);
}

void light(int r, int g, int b) {
  analogWrite(RED, 110 + r);
  analogWrite(GREEN, 110 + g);
  analogWrite(BLUE, 140 + b);
}

void loop() {
  if (digitalRead(PAIRED) == HIGH) {
    t = t + 6;
    if (t >= 300) t = 0;
    if (t < 100) light(140 - t, t, 0);
    else if (t < 200) light(0, 240 - t, t - 100);
    else light(t - 200, 0, 115 - (t - 200));
  } else {
    analogWrite(RED, 120);
    analogWrite(GREEN, 0);
    analogWrite(BLUE, 0);
  }
  delay(80);
}
`,
    check: P => P.rgb.current > 0.001,
  },
  {
    id: 'pocket-alarm', title: 'Pocket motion alarm', category: 'Beginner',
    about: 'A motion sensor, one transistor and a vibration motor, with no computer at all. When something moves, the sensor switches the transistor on and the motor buzzes. Select the sensor to stop the motion.',
    base: 'halfboard',
    off: [['usb', 'usbpower', -24, 2, 0]],
    on: [['pir', 'hcsr501', 'c', 20, 0, { motion: true }], ['r', 'resistor', 'c', 26, 0, { ohms: 1000 }], ['t', 'npn', 'c', 33, 0], ['buzz', 'vibmotor', 'h', 34, 0], ['r2', 'resistor', 'h', 38, 0, { ohms: 330 }], ['led', 'led', 'f', 42, 2, { color: 'red' }]],
    feed: ['usb.pos', 'usb.neg'],
    wires: ['pir.vcc +', 'pir.gnd -', 'pir.out r.p1', 'r.p2 t.b', 't.e -', 't.c buzz.neg', 'buzz.pos +', 'r2.p1 +', 'led.cathode buzz.neg'],
    check: P => P.buzz.on && P.led.on && P.t.on,
  },
  ...GATES,
  ...LOGIC_PROJECTS,
];
