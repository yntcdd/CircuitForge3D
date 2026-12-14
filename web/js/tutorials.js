// Beginner projects: tiny working circuits with step-by-step instructions.
// Each tutorial loads ordinary parts and wires, so everything the user sees
// in the 3D view, the 2D view and the simulator is the same data.
import { SAVED_CIRCUITS } from './saved_circuits.js';
import { SAMPLE_7SEG } from './autobuild.js';

const pin = (part, name) => ({ kind: 'pin', part, pin: name });
const RED = '#e53935', DARK = '#222222', GREEN = '#2e9e44';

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
    steps: [
      'Look at the battery: the small round stud is + and the big socket is −.',
      'Trace the loop: current leaves +, goes through the resistor, through the LED, and returns to −.',
      'The resistor is in series, so it limits the current and keeps the LED from burning out.',
      'Press the Simulate button (top bar), then hover the wire to watch current flow.',
      'Select the LED to see its current and brightness in the side panel.',
    ],
    tip: 'Try the F key to flip the LED. A diode only passes current one way, so the other way round it stays dark.',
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
    steps: [
      'The switch has three pins: left, common (middle) and right.',
      'When the knob slides left, common joins the left pin and the loop is closed.',
      'Press Simulate, then click the switch to slide it and watch the LED turn on and off.',
      'Notice the current reading in the side panel drops to zero when the switch opens.',
    ],
    tip: 'A switch is just a controllable gap. Every light switch in your house works the same way.',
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
    steps: [
      'The pushbutton joins side 1 to side 2 only while you hold it down.',
      'The buzzer has + and − legs, just like the LED.',
      'Press Simulate, then hold the mouse down on the button.',
      'Let go and the sound stops — that is a momentary switch.',
    ],
    tip: 'Doorbells, keyboards and game controllers all use momentary switches like this one.',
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
    steps: [
      'The potentiometer has end 1, a middle wiper and end 2.',
      'Wired as end 1 → wiper, it acts as a variable resistor in series with the LED.',
      'Click the potentiometer, then drag the Knob slider in the side panel.',
      'Press Simulate and drag the knob: the current drops and the LED dims.',
    ],
    tip: 'Turn the knob fully down first. At the other end the resistance is highest and the LED is dimmest.',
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
    steps: [
      'The Uno is USB-powered in this app, so it already supplies 5 V and GND — no battery needed.',
      'Wire D13 (top header) to a 330 Ω resistor, then the resistor to the LED anode, and the LED cathode to any GND pin.',
      'Click the Uno, then click the D13 chip in the side panel: H pushes 5 V out, L pulls to ground, X floats.',
      'Or press Simulate and click the D13 header pin on the board to cycle it — H lights the LED, L turns it off.',
      'On a real Uno you would write pinMode(13, OUTPUT); digitalWrite(13, HIGH); in your sketch.',
    ],
    tip: 'That is the whole idea behind every Arduino sketch: read an input, decide, then drive an output.',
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
    steps: [
      'Wire D8 (top header) to the buzzer\'s + leg, and the buzzer\'s − leg to any GND pin.',
      'Click the Uno and set D8 to H in the side panel: the buzzer beeps.',
      'Set D8 back to L and the sound stops. X (floating) also leaves it quiet.',
      'In simulation mode you can click the D8 header pin directly to cycle H → L → X.',
      'A real sketch does the same with tone(8, 440) or digitalWrite(8, HIGH) on an active buzzer.',
    ],
    tip: 'A digital pin can happily drive a buzzer or an LED, but a motor needs a transistor — the pin cannot supply enough current.',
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
    steps: [
      'Wire D12 through a 330 Ω resistor to the red LED, and D13 through another to the green LED. Both LED cathodes go to GND.',
      'Click the Uno and set D12 to H (red on) while D13 stays L.',
      'Then swap: D12 to L and D13 to H — the green light takes over.',
      'Set both to H for a warning flash, or both to L for lights out.',
      'The real sketch would flip them on a timer: digitalWrite(red, LOW); digitalWrite(green, HIGH); delay(3000);',
    ],
    tip: 'Each pin can drive one LED directly. A whole set of traffic lights on a bigger board is just more pins and more delays.',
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
    steps: [
      'The wide board is a breadboard. Each numbered column of five holes is joined inside; the long + and − rows along the edges are power rails.',
      'The battery feeds the + and − rails with two jumpers, and the switch, resistor and LED sit in the columns between them.',
      'Press Simulate and click the switch: the loop closes, current flows and the LED lights.',
      'Hover any hole to see every hole it is connected to — that is the whole secret of a breadboard.',
      'Drag a leg into a different column and watch the circuit change.',
    ],
    tip: 'A breadboard is just a lot of hidden wires. Once you know the rows and rails, everything clicks.',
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
    steps: [
      'The 7408 is a quad AND chip: pin 14 needs +5 V and pin 7 needs ground, or nothing inside it works.',
      'Inputs A and B sit on the switch box: ON = 1, off = 0. The LED lights only when both are 1.',
      'Press Simulate and flip the levers through all four combinations.',
      'Select the chip to watch which pins read H (1) and L (0) live.',
      'A chip output can only supply a few milliamps — that is why the LED needs its 330 Ω resistor.',
    ],
    tip: 'AND truth table: 0·0=0, 0·1=0, 1·0=0, 1·1=1. Only the last row lights the LED.',
    netlist: SAVED_CIRCUITS.find(c => c.name === 'AND').netlist,
  },
  {
    id: 'breadboard-display',
    title: 'Wire a 7-segment decoder',
    level: 'Advanced',
    minutes: 18,
    about: 'The gallery’s decoder project: a 74LS47 turns four lever bits into a digit, driving seven segments through seven resistors.',
    parts: ['Breadboard', '74LS47 decoder', '4-lever switch box', 'seven 330 Ω resistors', '7-segment display', 'Power supply'],
    steps: [
      'Each lever is one bit of a binary number: four levers make 0–15, and 0–9 show as digits.',
      'The 74LS47 decodes A, B, C, D into the seven segment lines a–g, each through its own resistor.',
      'Press Simulate and flip the levers — the display changes digit as the number changes.',
      'Select the display to see which segments are lit and how much current each draws.',
      'This is the same circuit as “Display with decoder” in the gallery, on one breadboard.',
    ],
    tip: 'Common-anode displays share one + pin: the decoder pulls each segment LOW to light it.',
    netlist: SAMPLE_7SEG,
  },
];
