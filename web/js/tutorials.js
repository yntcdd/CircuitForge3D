// Beginner projects: tiny working circuits. Their instructions are in tutorial-text.js.
// Each tutorial loads ordinary parts and wires, so everything the user sees
// in the 3D view, the 2D view and the simulator is the same data.
import { SAVED_CIRCUITS } from './saved_circuits.js';
import { SAMPLE_7SEG } from './autobuild.js';

const pin = (part, name) => ({ kind: 'pin', part, pin: name });
const hole = (name, board = 6) => ({ kind: 'hole', board, hole: name });
const RED = '#e53935', DARK = '#222222', GREEN = '#2e9e44', BLUE = '#1e6fd9';

const battery = (id, x, z = 0) => ({ id, type: 'battery', x, z, rot: 0 });
const resistor = (id, x, z = 0, ohms = 330) => ({ id, type: 'resistor', x, z, rot: 0, props: { ohms } });
const led = (id, x, z = 0) => ({ id, type: 'led', x, z, rot: 0, props: { color: 'red' } });

export const TUTORIALS = [
  {
    id: 'first-led',
    title: 'Light your first LED',
    level: 'Start here',
    minutes: 5,
    about: 'A battery, one resistor and an LED. The classic first circuit: a complete loop that makes light.',
    parts: ['9 V battery', '330 Ω resistor', 'Red LED'],
    state: () => ({
      version: 3,
      parts: [battery(1, -30), resistor(2, -12), led(3, 6)],
      wires: [
        { id: 10, a: pin(1, 'pos'), b: pin(2, 'p1'), color: RED },
        { id: 11, a: pin(2, 'p2'), b: pin(3, 'anode'), color: GREEN },
        { id: 12, a: pin(3, 'cathode'), b: pin(1, 'neg'), color: DARK },
      ],
    }),
  },
  {
    id: 'switch-led',
    title: 'Control a light with a switch',
    level: 'Beginner',
    minutes: 8,
    about: 'Add a slide switch to the loop. The middle pin connects to one side at a time, so the switch makes or breaks the circuit.',
    parts: ['9 V battery', 'Slide switch', '330 Ω resistor', 'Red LED'],
    state: () => ({
      version: 3,
      parts: [
        battery(1, -36), 
        { id: 2, type: 'switch', x: -18, z: 0, rot: 0, props: { slide: 'left' } },
        resistor(3, -2), led(4, 14),
      ],
      wires: [
        { id: 10, a: pin(1, 'pos'), b: pin(2, 'left'), color: RED },
        { id: 11, a: pin(2, 'common'), b: pin(3, 'p1'), color: GREEN },
        { id: 12, a: pin(3, 'p2'), b: pin(4, 'anode'), color: GREEN },
        { id: 13, a: pin(4, 'cathode'), b: pin(1, 'neg'), color: DARK },
      ],
    }),
  },
  {
    id: 'doorbell',
    title: 'Build a pushbutton doorbell',
    level: 'Beginner',
    minutes: 8,
    about: 'Swap the LED for a buzzer and the slide switch for a pushbutton. Hold the button down to hear the beep.',
    parts: ['9 V battery', 'Pushbutton', 'Piezo buzzer'],
    state: () => ({
      version: 3,
      parts: [
        battery(1, -30),
        { id: 2, type: 'pushbutton', x: -12, z: 0, rot: 0 },
        { id: 3, type: 'buzzer', x: 6, z: 0, rot: 0 },
      ],
      wires: [
        { id: 10, a: pin(1, 'pos'), b: pin(2, '1a'), color: RED },
        { id: 11, a: pin(2, '2a'), b: pin(3, 'pos'), color: GREEN },
        { id: 12, a: pin(3, 'neg'), b: pin(1, 'neg'), color: DARK },
      ],
    }),
  },
  {
    id: 'dimmer',
    title: 'Make a dimmer knob',
    level: 'Intermediate',
    minutes: 10,
    about: 'A potentiometer is a resistor with a sliding contact. Turn it to change the resistance and dim the LED.',
    parts: ['9 V battery', '10 kΩ potentiometer', '330 Ω resistor', 'Red LED'],
    state: () => ({
      version: 3,
      parts: [
        battery(1, -38),
        { id: 2, type: 'pot', x: -18, z: 0, rot: 0, props: { ohms: 10000, turn: 0.5 } },
        resistor(3, 0), led(4, 16),
      ],
      wires: [
        { id: 10, a: pin(1, 'pos'), b: pin(2, 'end1'), color: RED },
        { id: 11, a: pin(2, 'wiper'), b: pin(3, 'p1'), color: GREEN },
        { id: 12, a: pin(3, 'p2'), b: pin(4, 'anode'), color: GREEN },
        { id: 13, a: pin(4, 'cathode'), b: pin(1, 'neg'), color: DARK },
      ],
    }),
  },
  {
    id: 'arduino-led',
    title: 'Drive an LED from the Arduino',
    level: 'Intermediate',
    minutes: 10,
    about: 'The Uno is a tiny computer with pins you can switch on and off. Light an LED straight from digital pin D13.',
    parts: ['Arduino Uno', '330 Ω resistor', 'Red LED'],
    state: () => ({
      version: 3,
      parts: [
        { id: 1, type: 'arduino', x: -8, z: 6, rot: 0, props: { modes: {} } },
        resistor(2, 12), led(3, 26),
      ],
      wires: [
        { id: 10, a: pin(1, 'd13'), b: pin(2, 'p1'), color: GREEN },
        { id: 11, a: pin(2, 'p2'), b: pin(3, 'anode'), color: GREEN },
        { id: 12, a: pin(3, 'cathode'), b: pin(1, 'gnd'), color: DARK },
      ],
    }),
  },
  {
    id: 'arduino-buzzer',
    title: 'Beep a buzzer from the Arduino',
    level: 'Intermediate',
    minutes: 8,
    about: 'Drive a piezo buzzer straight from a digital pin. A pin set HIGH is a tiny 5 V power socket.',
    parts: ['Arduino Uno', 'Piezo buzzer'],
    state: () => ({
      version: 3,
      parts: [
        { id: 1, type: 'arduino', x: -8, z: 6, rot: 0, props: { modes: {} } },
        { id: 2, type: 'buzzer', x: 14, z: 0, rot: 0 },
      ],
      wires: [
        { id: 10, a: pin(1, 'd8'), b: pin(2, 'pos'), color: RED },
        { id: 11, a: pin(2, 'neg'), b: pin(1, 'gnd'), color: DARK },
      ],
    }),
  },
  {
    id: 'arduino-traffic',
    title: 'Build a two-light traffic signal',
    level: 'Intermediate',
    minutes: 12,
    about: 'Two LEDs on two pins: switch them from the side panel like a tiny traffic light, then think about the code you would write.',
    parts: ['Arduino Uno', 'two 330 Ω resistors', 'Red LED', 'Green LED'],
    state: () => ({
      version: 3,
      parts: [
        { id: 1, type: 'arduino', x: -8, z: 6, rot: 0, props: { modes: {} } },
        resistor(2, 12, 3), led(3, 26, 3),
        resistor(4, 12, -3),
        { id: 5, type: 'led', x: 26, z: -3, rot: 0, props: { color: 'green' } },
      ],
      wires: [
        { id: 10, a: pin(1, 'd12'), b: pin(2, 'p1'), color: RED },
        { id: 11, a: pin(2, 'p2'), b: pin(3, 'anode'), color: RED },
        { id: 12, a: pin(3, 'cathode'), b: pin(1, 'gnd'), color: DARK },
        { id: 13, a: pin(1, 'd13'), b: pin(4, 'p1'), color: GREEN },
        { id: 14, a: pin(4, 'p2'), b: pin(5, 'anode'), color: GREEN },
        { id: 15, a: pin(5, 'cathode'), b: pin(1, 'gnd'), color: DARK },
      ],
    }),
  },

  // ---- three breadboard builds of rising difficulty (shown on the home page)
  {
    id: 'breadboard-basics',
    title: 'Your first breadboard circuit',
    level: 'Start here',
    minutes: 8,
    about: 'Battery, switch, resistor and LED built on a real breadboard — learn how the rows and rails are joined inside the plastic.',
    parts: ['Breadboard', '9 V battery', 'Slide switch', '330 Ω resistor', 'Red LED'],
    state: () => ({
      version: 3,
      parts: [
        { id: 1, type: 'breadboard', x: 0, z: 0, rot: 0 },
        battery(2, -42, -4),
        { id: 3, type: 'switch', x: -24.5, z: -2.5, rot: 0, props: { slide: 'left' } },
        { id: 4, type: 'resistor', x: -22.5, z: -3.5, rot: 0, props: { ohms: 330 } },
        { id: 5, type: 'led', x: -20, z: -1.5, rot: 2, props: { color: 'red' } },
      ],
      wires: [
        { id: 10, a: pin(2, 'pos'), b: { kind: 'hole', board: 1, hole: 'Fp1' }, color: RED },
        { id: 11, a: pin(2, 'neg'), b: { kind: 'hole', board: 1, hole: 'Fn2' }, color: DARK },
        { id: 12, a: { kind: 'hole', board: 1, hole: 'Fp5' }, b: { kind: 'hole', board: 1, hole: 'j5' }, color: RED },
        { id: 13, a: { kind: 'hole', board: 1, hole: 'j11' }, b: { kind: 'hole', board: 1, hole: 'Fn11' }, color: DARK },
      ],
    }),
  },
  {
    id: 'breadboard-and',
    title: 'An AND gate on the breadboard',
    level: 'Intermediate',
    minutes: 12,
    about: 'A 7408 logic chip takes its power from the rails, two switches feed its inputs, and its output lights an LED through a resistor.',
    parts: ['Breadboard', '7408 logic chip', 'input switches', '330 Ω resistor', 'Red LED', 'Power supply'],
    netlist: SAVED_CIRCUITS.find(c => c.name === 'AND').netlist,
  },
  {
    id: 'breadboard-display',
    title: 'Wire a 7-segment decoder',
    level: 'Advanced',
    minutes: 18,
    about: 'The gallery’s decoder project: a 74LS47 turns four lever bits into a digit, driving seven segments through seven resistors.',
    parts: ['Two breadboards', '74LS47 decoder', '4-lever switch box', 'seven 330 Ω resistors', '7-segment display', 'Power supply'],
    netlist: SAMPLE_7SEG,
  },

  // ---- Beginner's Course lab projects (course.html walks through them one lesson at a time)
  {
    id: 'course-diode',
    title: 'One-way street: the diode',
    level: 'Beginner',
    minutes: 7,
    about: 'A diode only lets current flow from anode to cathode. Put one in series with the LED and watch it use up some of the voltage on the way through.',
    parts: ['9 V battery', '330 Ω resistor', '1N4001 diode', 'Red LED'],
    state: () => ({
      version: 3,
      parts: [battery(1, -34), resistor(2, -14), { id: 3, type: 'diode', x: -4, z: 0, rot: 0 }, led(4, 8)],
      wires: [
        { id: 10, a: pin(1, 'pos'), b: pin(2, 'p1'), color: RED },
        { id: 11, a: pin(2, 'p2'), b: pin(3, 'anode'), color: GREEN },
        { id: 12, a: pin(3, 'cathode'), b: pin(4, 'anode'), color: GREEN },
        { id: 13, a: pin(4, 'cathode'), b: pin(1, 'neg'), color: DARK },
      ],
    }),
  },
  {
    id: 'course-transistor',
    title: 'Switch with a transistor',
    level: 'Intermediate',
    minutes: 10,
    about: 'A tiny current into the base of an NPN transistor lets a much bigger current flow through the LED. That is how electronics switch loads with a weak signal.',
    parts: ['9 V battery', 'Pushbutton', '1 kΩ resistor', 'NPN transistor', '330 Ω resistor', 'Red LED'],
    state: () => ({
      version: 3,
      parts: [
        battery(1, -38),
        { id: 2, type: 'pushbutton', x: -26, z: 0, rot: 0, props: { pressed: false } },
        { id: 3, type: 'resistor', x: -16, z: 0, rot: 0, props: { ohms: 1000 } },
        { id: 4, type: 'npn', x: -4, z: 0, rot: 0 },
        resistor(5, 10),
        led(6, 20),
      ],
      wires: [
        { id: 10, a: pin(1, 'pos'), b: pin(2, '1a'), color: RED },
        { id: 11, a: pin(2, '2a'), b: pin(3, 'p1'), color: GREEN },
        { id: 12, a: pin(3, 'p2'), b: pin(4, 'b'), color: GREEN },
        { id: 13, a: pin(4, 'e'), b: pin(1, 'neg'), color: DARK },
        { id: 14, a: pin(1, 'pos'), b: pin(5, 'p1'), color: RED },
        { id: 15, a: pin(5, 'p2'), b: pin(6, 'anode'), color: GREEN },
        { id: 16, a: pin(6, 'cathode'), b: pin(4, 'c'), color: DARK },
      ],
    }),
  },
  {
    id: 'course-ldr',
    title: 'A light sensor: the LDR',
    level: 'Intermediate',
    minutes: 10,
    about: 'A photoresistor (LDR) lowers its resistance when light falls on it. Together with a fixed resistor it forms a voltage divider that drives the base of an NPN transistor — a real light-activated switch.',
    parts: ['9 V battery', 'Photoresistor (LDR)', '10 kΩ resistor', 'NPN transistor', '330 Ω resistor', 'Red LED'],
    state: () => ({
      version: 3,
      parts: [
        battery(1, -42),
        { id: 2, type: 'ldr', x: -26, z: 0, rot: 0, props: { light: 50 } },
        { id: 3, type: 'resistor', x: -16, z: 0, rot: 0, props: { ohms: 10000 } },
        { id: 4, type: 'npn', x: -4, z: 0, rot: 0 },
        resistor(5, 10),
        led(6, 20),
      ],
      wires: [
        { id: 10, a: pin(1, 'pos'), b: pin(2, 'p1'), color: RED },
        { id: 11, a: pin(2, 'p2'), b: pin(3, 'p1'), color: GREEN },
        { id: 12, a: pin(3, 'p2'), b: pin(4, 'b'), color: GREEN },
        { id: 13, a: pin(4, 'e'), b: pin(1, 'neg'), color: DARK },
        { id: 14, a: pin(1, 'pos'), b: pin(5, 'p1'), color: RED },
        { id: 15, a: pin(5, 'p2'), b: pin(6, 'anode'), color: GREEN },
        { id: 16, a: pin(6, 'cathode'), b: pin(4, 'c'), color: DARK },
      ],
    }),
  },
  {
    id: 'course-555',
    title: 'Meet the 555 timer',
    level: 'Beginner',
    minutes: 10,
    about: 'The 555 switches its output on when its trigger pin goes low. Flip a switch to control the trigger and watch the LED follow.',
    parts: ['Breadboard', '5 V power supply', 'Slide switch', '555 timer IC', '330 Ω resistor', 'Red LED'],
    state: () => ({
      version: 3,
      parts: [
        { id: 6, type: 'breadboard', x: 0, z: 0, rot: 0 },
        { id: 1, type: 'supply', x: -45, z: 0, rot: 0, props: { volts: 5 } },
        { id: 2, type: 'timer555', x: 0, z: 0, rot: 0 },                                  // pins 1-4 in e29-e32, pins 8-5 in f29-f32
        { id: 5, type: 'switch', x: -10.5, z: 3.5, rot: 0, props: { slide: 'left' } },     // c19, c20, c21
        { id: 3, type: 'resistor', x: 7.5, z: 3.5, rot: 0, props: { ohms: 330 } },         // c36 to c40
        { id: 4, type: 'led', x: 10, z: 4.5, rot: 2, props: { color: 'red' } },            // + in b40, - in b41
      ],
      wires: [
        { id: 19, a: pin(1, 'pos'), b: hole('Np1'), color: RED },
        { id: 20, a: pin(1, 'neg'), b: hole('Nn2'), color: DARK },
        { id: 21, a: hole('Np5'), b: hole('Fp5'), color: RED },
        { id: 10, a: hole('Fp29'), b: hole('j29'), color: RED },
        { id: 11, a: hole('a29'), b: hole('Nn29'), color: DARK },
        { id: 12, a: hole('a32'), b: hole('Np32'), color: RED },
        { id: 13, a: hole('a19'), b: hole('Nn19'), color: DARK },
        { id: 14, a: hole('a21'), b: hole('Np21'), color: RED },
        { id: 15, a: hole('a20'), b: hole('a30'), color: BLUE },
        { id: 16, a: hole('b31'), b: hole('b36'), color: GREEN },
        { id: 18, a: hole('a41'), b: hole('Nn41'), color: DARK },
      ],
    }),
  },
  {
    id: 'course-motor',
    title: 'Spin a DC motor',
    level: 'Beginner',
    minutes: 8,
    about: 'A motor turns electrical energy into motion. Connect a battery to the motor through a switch and watch it spin in the simulator.',
    parts: ['9 V battery', 'Slide switch', 'DC motor'],
    state: () => ({
      version: 3,
      parts: [battery(1, -34), { id: 2, type: 'switch', x: -18, z: 0, rot: 0, props: { slide: 'left' } }, { id: 3, type: 'motor', x: 4, z: 0, rot: 0 }],
      wires: [
        { id: 10, a: pin(1, 'pos'), b: pin(2, 'left'), color: RED },
        { id: 11, a: pin(2, 'common'), b: pin(3, 'pos'), color: GREEN },
        { id: 12, a: pin(3, 'neg'), b: pin(1, 'neg'), color: DARK },
      ],
    }),
  },
];
