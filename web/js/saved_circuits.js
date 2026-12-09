// Saved circuits: ready-made diagrams the app can build with one click.
// Each entry is an ordinary netlist — the same format the diagram reader produces — so it goes
// through the same auto-builder and wiring check as an uploaded picture.
//
// groups: Logic Gates / Adder Circuits / Subtractor Circuits / Seven-Segment Displays
import { SAMPLE_7SEG } from './autobuild.js';

const R = (id, ohms = 330) => ({ id, kind: 'resistor', part: '', value: ohms, color: 'none', common: 'none' });
const LED = (id, color = 'red') => ({ id, kind: 'led', part: '', value: 0, color, common: 'none' });
const IC = (id, part) => ({ id, kind: 'ic', part, value: 0, color: 'none', common: 'none' });
const SEG = (id, common) => ({ id, kind: 'seven_segment', part: '', value: 0, color: 'red', common });
const SEGS = 'abcdefg'.split('');

// one gate driving an LED through a 330 Ω resistor: gate output pin -> R -> LED anode, LED cathode on 0 V
const output = (name, pin, r, led) => [
  { name: `${name} out`, role: 'signal', pins: [pin, `${r}.1`] },
  { name: `${name} led`, role: 'signal', pins: [`${r}.2`, `${led}.anode`] },
];
const oneGate = (title, part, [ia, ib, out]) => ({
  title,
  components: [IC('U1', part), R('R1'), LED('D1', 'red')],
  nets: [
    { name: '+5V', role: 'power', pins: ['U1.14'] },
    { name: '0V', role: 'ground', pins: ['U1.7', 'D1.cathode'] },
    { name: 'A', role: 'input', pins: [`U1.${ia}`] },
    ...(ib ? [{ name: 'B', role: 'input', pins: [`U1.${ib}`] }] : []),
    ...output('gate', `U1.${out}`, 'R1', 'D1'),
  ],
});

export const SAVED_CIRCUITS = [
  // ------------------------------------------------------------------ 1. logic gates
  {
    group: 'Logic Gates',
    name: 'AND',
    about: '7408 gate: the LED lights only when A and B are both 1.',
    netlist: oneGate('AND gate (7408)', '7408', [1, 2, 3]),
  },
  {
    group: 'Logic Gates',
    name: 'OR',
    about: '7432 gate: the LED lights when A or B is 1.',
    netlist: oneGate('OR gate (7432)', '7432', [1, 2, 3]),
  },
  {
    group: 'Logic Gates',
    name: 'NOT',
    about: '7404 inverter: the LED lights when A is 0.',
    netlist: oneGate('NOT gate (7404)', '7404', [1, null, 2]),
  },
  {
    group: 'Logic Gates',
    name: 'XOR (EOR)',
    about: '7486 gate: the LED lights when A and B are different.',
    netlist: oneGate('XOR gate (7486)', '7486', [1, 2, 3]),
  },
  {
    group: 'Logic Gates',
    name: 'NAND',
    about: '7400 gate: the LED goes out only when A and B are both 1.',
    netlist: oneGate('NAND gate (7400)', '7400', [1, 2, 3]),
  },
  {
    group: 'Logic Gates',
    name: 'NOR',
    about: '7402 gate: the LED lights only when A and B are both 0.',
    netlist: oneGate('NOR gate (7402)', '7402', [2, 3, 1]),
  },
  {
    group: 'Logic Gates',
    name: 'XNOR',
    about: '7486 XOR followed by a 7404 inverter: the LED lights when A and B are the same.',
    netlist: {
      title: 'XNOR (7486 + 7404)',
      components: [IC('U1', '7486'), IC('U2', '7404'), R('R1'), LED('D1', 'red')],
      nets: [
        { name: '+5V', role: 'power', pins: ['U1.14', 'U2.14'] },
        { name: '0V', role: 'ground', pins: ['U1.7', 'U2.7', 'D1.cathode'] },
        { name: 'A', role: 'input', pins: ['U1.1'] },
        { name: 'B', role: 'input', pins: ['U1.2'] },
        { name: 'xor', role: 'signal', pins: ['U1.3', 'U2.1'] },
        ...output('gate', 'U2.2', 'R1', 'D1'),
      ],
    },
  },

  // ------------------------------------------------------------------ 2. adders
  {
    group: 'Adder Circuits',
    name: 'Half Adder',
    about: '7486 XOR + 7408 AND: green = sum, yellow = carry out.',
    netlist: {
      title: 'Half adder (7486 + 7408)',
      components: [IC('U1', '7486'), IC('U2', '7408'), R('R1'), R('R2'), LED('D1', 'green'), LED('D2', 'yellow')],
      nets: [
        { name: '+5V', role: 'power', pins: ['U1.14', 'U2.14'] },
        { name: '0V', role: 'ground', pins: ['U1.7', 'U2.7', 'D1.cathode', 'D2.cathode'] },
        { name: 'A', role: 'input', pins: ['U1.1', 'U2.1'] },
        { name: 'B', role: 'input', pins: ['U1.2', 'U2.2'] },
        ...output('sum', 'U1.3', 'R1', 'D1'),
        ...output('carry', 'U2.3', 'R2', 'D2'),
      ],
    },
  },
  {
    group: 'Adder Circuits',
    name: 'Full Adder',
    about: '7486 + 7408 + 7432: adds A, B and carry-in. Green = sum, yellow = carry out.',
    netlist: {
      title: 'Full adder (7486 + 7408 + 7432)',
      components: [IC('U1', '7486'), IC('U2', '7408'), IC('U3', '7432'), R('R1'), R('R2'), LED('D1', 'green'), LED('D2', 'yellow')],
      nets: [
        { name: '+5V', role: 'power', pins: ['U1.14', 'U2.14', 'U3.14'] },
        { name: '0V', role: 'ground', pins: ['U1.7', 'U2.7', 'U3.7', 'D1.cathode', 'D2.cathode'] },
        { name: 'A', role: 'input', pins: ['U1.1', 'U2.1'] },
        { name: 'B', role: 'input', pins: ['U1.2', 'U2.2'] },
        { name: 'Cin', role: 'input', pins: ['U1.5', 'U2.5'] },
        { name: 'half sum', role: 'signal', pins: ['U1.3', 'U1.4', 'U2.4'] },
        { name: 'half carry', role: 'signal', pins: ['U2.3', 'U3.1'] },
        { name: 'carry 2', role: 'signal', pins: ['U2.6', 'U3.2'] },
        ...output('sum', 'U1.6', 'R1', 'D1'),
        ...output('carry', 'U3.3', 'R2', 'D2'),
      ],
    },
  },

  // ------------------------------------------------------------------ 3. subtractors
  {
    group: 'Subtractor Circuits',
    name: 'Half Subtractor',
    about: '7486 + 7404 + 7408: green = A − B difference, yellow = borrow.',
    netlist: {
      title: 'Half subtractor (7486 + 7404 + 7408)',
      components: [IC('U1', '7486'), IC('U2', '7404'), IC('U3', '7408'), R('R1'), R('R2'), LED('D1', 'green'), LED('D2', 'yellow')],
      nets: [
        { name: '+5V', role: 'power', pins: ['U1.14', 'U2.14', 'U3.14'] },
        { name: '0V', role: 'ground', pins: ['U1.7', 'U2.7', 'U3.7', 'D1.cathode', 'D2.cathode'] },
        { name: 'A', role: 'input', pins: ['U1.1', 'U2.1'] },
        { name: 'B', role: 'input', pins: ['U1.2', 'U3.2'] },
        { name: 'not A', role: 'signal', pins: ['U2.2', 'U3.1'] },
        ...output('difference', 'U1.3', 'R1', 'D1'),
        ...output('borrow', 'U3.3', 'R2', 'D2'),
      ],
    },
  },
  {
    group: 'Subtractor Circuits',
    name: 'Full Subtractor',
    about: '7486 + 7404 + 7408 + 7432: A − B − borrow-in. Green = difference, yellow = borrow out.',
    netlist: {
      title: 'Full subtractor (7486 + 7404 + 7408 + 7432)',
      components: [IC('U1', '7486'), IC('U2', '7404'), IC('U3', '7408'), IC('U4', '7432'), R('R1'), R('R2'), LED('D1', 'green'), LED('D2', 'yellow')],
      nets: [
        { name: '+5V', role: 'power', pins: ['U1.14', 'U2.14', 'U3.14', 'U4.14'] },
        { name: '0V', role: 'ground', pins: ['U1.7', 'U2.7', 'U3.7', 'U4.7', 'D1.cathode', 'D2.cathode'] },
        { name: 'A', role: 'input', pins: ['U1.1', 'U2.1'] },
        { name: 'B', role: 'input', pins: ['U1.2', 'U3.2'] },
        { name: 'Bin', role: 'input', pins: ['U1.5', 'U3.5'] },
        { name: 'half diff', role: 'signal', pins: ['U1.3', 'U1.4', 'U2.3'] },
        { name: 'not A', role: 'signal', pins: ['U2.2', 'U3.1'] },
        { name: 'not half diff', role: 'signal', pins: ['U2.4', 'U3.4'] },
        { name: 'borrow 1', role: 'signal', pins: ['U3.3', 'U4.1'] },
        { name: 'borrow 2', role: 'signal', pins: ['U3.6', 'U4.2'] },
        ...output('difference', 'U1.6', 'R1', 'D1'),
        ...output('borrow', 'U4.3', 'R2', 'D2'),
      ],
    },
  },

  // ------------------------------------------------------------------ 4. seven-segment displays
  {
    group: 'Seven-Segment Displays',
    name: 'Basic display (LEDs only)',
    about: 'Seven LEDs, one per segment, each with its own resistor. No decoder, no switches.',
    netlist: {
      title: 'Seven-segment display driven by seven LEDs',
      notes: 'Each LED sits in series with one segment, so every segment lights.',
      components: [SEG('DS1', 'cathode'), ...SEGS.map((_, i) => R(`R${i + 1}`)), ...SEGS.map((_, i) => LED(`D${i + 1}`, 'red'))],
      nets: [
        { name: '+5V', role: 'power', pins: SEGS.map((_, i) => `R${i + 1}.1`) },
        { name: '0V', role: 'ground', pins: ['DS1.com', 'DS1.com2'] },
        ...SEGS.flatMap((s, i) => [
          { name: `led ${s}`, role: 'signal', pins: [`R${i + 1}.2`, `D${i + 1}.anode`] },
          { name: `seg ${s}`, role: 'signal', pins: [`D${i + 1}.cathode`, `DS1.${s}`] },
        ]),
      ],
    },
  },
  {
    group: 'Seven-Segment Displays',
    name: 'Display with switches',
    about: 'Seven switch-box levers, one per segment: flip them to draw any digit by hand.',
    netlist: {
      title: 'Seven-segment display with one switch per segment',
      components: [SEG('DS1', 'cathode'), ...SEGS.map((_, i) => R(`R${i + 1}`))],
      nets: [
        { name: '0V', role: 'ground', pins: ['DS1.com', 'DS1.com2'] },
        ...SEGS.flatMap((s, i) => [
          { name: s, role: 'input', pins: [`R${i + 1}.1`] },
          { name: `seg ${s}`, role: 'signal', pins: [`R${i + 1}.2`, `DS1.${s}`] },
        ]),
      ],
    },
  },
  {
    group: 'Seven-Segment Displays',
    name: 'Display with decoder',
    about: '74LS47 decoder: four levers give a BCD number and the display shows the digit.',
    netlist: SAMPLE_7SEG,
  },
];
