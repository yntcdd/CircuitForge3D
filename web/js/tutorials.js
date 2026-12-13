// Beginner projects: tiny working circuits with step-by-step instructions.
// Each tutorial loads ordinary parts and wires, so everything the user sees
// in the 3D view, the 2D view and the simulator is the same data.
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
];
