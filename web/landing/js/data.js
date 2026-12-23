/* Demo circuits and short lessons for the landing page. The full course is course.html. */
(function (root) {
  const W = (a, b, color = 'black') => ({ type: 'wire', a, b, color });
  const R = (a, b, ohms, id) => ({ type: 'resistor', a, b, ohms, id });
  const L = (a, b, color, id) => ({ type: 'led', a, b, color, id });
  const BAT = (volts = 9) => ({ type: 'battery', a: '+t29', b: '-t29', volts, id: 'bat' });

  const first = [BAT(), W('+t9', 'a9', 'red'), R('b9', 'b15', 330, 'r1'), L('c15', 'c17', 'red', 'led1'), W('a17', '-t17')];
  const wigwag = [
    BAT(), W('+t2', '+b2', 'red'), W('-t3', '-b3'),
    { type: 'timer', at: 'f13', id: 'u1' },
    W('+t13', 'a13', 'red'), W('j13', '-b13'), W('j16', '+b16', 'red'),
    R('+t14', 'a14', 1000, 'r1'), R('b14', 'b20', 68000, 'rt'), W('d20', 'd15', 'orange'), W('c15', 'h14', 'blue'),
    { type: 'capacitor', a: 'i14', b: 'i12', uF: 10, id: 'c1' }, W('j12', '-b11'),
    R('g15', 'g21', 470, 'r3'), L('f21', 'f23', 'red', 'led1'), W('j23', '-b23'),
    W('j15', 'j25', 'green'), L('h27', 'h25', 'blue', 'led2'), R('+b27', 'j27', 470, 'r4')
  ];
  const parallel = [BAT(), W('-t2', '-b2'),
    W('+t3', 'a3', 'red'), R('b3', 'b7', 470, 'r1'), L('c7', 'c9', 'green', 'led1'), L('d9', 'd11', 'green', 'led2'), W('a11', '-t11'),
    W('+t15', 'a15', 'red'), R('b15', 'b19', 470, 'r2'), L('c19', 'c21', 'yellow', 'led3'), W('a21', '-t21'),
    W('e15', 'f15', 'orange'), R('g15', 'g19', 470, 'r3'), L('h19', 'h21', 'yellow', 'led4'), W('j21', '-b21')];
  const dimmer = [BAT(), W('-t9', 'a9'), { type: 'pot', at: 'c9', ohms: 1000, pos: .75, id: 'pot' }, W('a11', '+t11', 'red'),
    R('b10', 'b16', 330, 'r1'), L('c16', 'c18', 'yellow', 'led1'), W('a18', '-t17')];
  const circuits = [{ id: 'first', parts: first }, { id: 'wigwag', parts: wigwag }, { id: 'parallel', parts: parallel }, { id: 'dimmer', parts: dimmer }];

  const near = { target: [1, 1, -4], az: .25, el: .75, w: 24, h: 13 };
  const lessons = [
    { id: 'loop', title: 'Every circuit is a loop', level: 'Beginner', mins: 4, circuit: 'first', view: near,
      about: 'Why nothing happens until the path closes.',
      steps: [
        { t: 'Follow the yellow beads', p: 'They show current. It leaves the battery’s + side, passes through the red wire, the resistor and the LED, then comes home along the black wire.', read: ['supply'] },
        { t: 'Break the loop', p: 'Pull the black wire out. The LED goes dark at once, even though everything before the gap is still connected.', ctl: [{ kind: 'part', part: 'p4', label: 'Black wire connected' }], read: ['supply'] },
        { t: 'What to remember', p: 'Current needs a complete path from + back to −. When a real circuit is dead, look for the gap first. It is nearly always a leg in the wrong hole.', ctl: [{ kind: 'part', part: 'p4', label: 'Black wire connected' }], read: ['supply'] }] },
    { id: 'board', title: 'What’s inside a breadboard', level: 'Beginner', mins: 5, circuit: null, view: { target: [0, 0, 0], az: 0, el: 1.2, w: 35, h: 23 },
      about: 'Which holes are secretly joined together.',
      steps: [
        { t: 'Columns of five', p: 'Holes a to e in a column share one metal clip underneath. Two legs in the same column are already connected, with no wire needed. Point at any hole to see its partners.', hi: ['T10'], probe: true },
        { t: 'The gap in the middle', p: 'The channel splits every column in two. Holes a–e and f–j are separate, which lets a chip straddle the gap without shorting its own legs.', hi: ['T10', 'B10'], probe: true },
        { t: 'Rails run the long way', p: 'The red and blue lines mark power rails. Each one is joined along its whole length, so power is always a short wire away. The top and bottom rails are not joined to each other.', hi: ['+t', '-t'], probe: true }] },
    { id: 'ohm', title: 'Voltage, current, resistance', level: 'Beginner', mins: 6, circuit: 'first', view: near,
      about: 'Move two sliders and see Ohm’s law hold.',
      steps: [
        { t: 'Voltage pushes', p: 'Raise the battery voltage. More push means more current, so the LED gets brighter.', ctl: [{ kind: 'range', part: 'bat', key: 'volts', label: 'Battery', min: 1.5, max: 9, step: .5, unit: 'V' }], read: ['supply'] },
        { t: 'Resistance holds back', p: 'Now raise the resistance and leave the battery alone. Double the ohms and you get half the current.', ctl: [{ kind: 'range', part: 'r1', key: 'ohms', label: 'Resistor', min: 220, max: 4700, step: 10, unit: 'Ω' }], read: ['supply'] },
        { t: 'Put a number on it', p: 'Current = voltage ÷ resistance. A red LED uses about 1.8 V itself, so the resistor sees what is left: (9 − 1.8) ÷ 330 is roughly 22 mA. Set both sliders and check the sum.', ctl: [{ kind: 'range', part: 'bat', key: 'volts', label: 'Battery', min: 1.5, max: 9, step: .5, unit: 'V' }, { kind: 'range', part: 'r1', key: 'ohms', label: 'Resistor', min: 220, max: 4700, step: 10, unit: 'Ω' }], read: ['supply', 'r1'] }] },
    { id: 'bands', title: 'Reading resistor stripes', level: 'Beginner', mins: 5, circuit: 'first', view: { target: [-3.5, .8, -4.5], az: .1, el: .85, w: 11, h: 6.5 },
      about: 'Decode the coloured bands on any resistor.',
      steps: [
        { t: 'Two digits, then zeros', p: 'The first two stripes are digits. The third says how many zeros follow. Gold at the end means the value is accurate to 5%.', ctl: [{ kind: 'pick', part: 'r1', key: 'ohms', label: 'Resistor', opts: [220, 330, 470, 1000, 2200, 4700, 10000] }], read: ['bands'] },
        { t: 'Try it yourself', p: 'Orange, orange, brown: 3, 3, one zero. That is 330 Ω. Pick another value and work out the stripes before you look.', ctl: [{ kind: 'pick', part: 'r1', key: 'ohms', label: 'Resistor', opts: [330, 560, 680, 1500, 3300, 47000, 100000] }], read: ['bands'] }] },
    { id: 'led', title: 'LEDs only work one way', level: 'Beginner', mins: 4, circuit: 'first', view: { target: [1, 1.2, -4], az: .35, el: .5, w: 14, h: 9 },
      about: 'Long leg, short leg, and why it matters.',
      steps: [
        { t: 'Turn it around', p: 'An LED lets current through in one direction. Flip it and the current stops. Nothing breaks; it just stays dark.', ctl: [{ kind: 'flip', part: 'led1', label: 'Flip the LED' }], read: ['supply'] },
        { t: 'Always add a resistor', p: 'An LED does almost nothing to limit its own current. Lower the resistor and watch the reading: past about 30 mA a real LED overheats and dies.', ctl: [{ kind: 'range', part: 'r1', key: 'ohms', label: 'Resistor', min: 47, max: 1000, step: 1, unit: 'Ω' }], read: ['supply', 'warn'] }] },
    { id: 'series', title: 'Series and parallel', level: 'Beginner', mins: 6, circuit: 'parallel', view: { target: [-3, 1, 0], az: .2, el: .85, w: 28, h: 17 },
      about: 'One shared path, or one path each.',
      steps: [
        { t: 'Series shares', p: 'The two green LEDs sit on a single path. The same current goes through both, and the battery voltage is divided between them.', read: ['led1', 'led2'] },
        { t: 'Parallel splits', p: 'Each yellow LED has a branch of its own. Change one resistor: only that branch reacts.', ctl: [{ kind: 'range', part: 'r2', key: 'ohms', label: 'Back branch', min: 330, max: 4700, step: 10, unit: 'Ω' }], read: ['led3', 'led4'] },
        { t: 'Remove one', p: 'Take a green LED out and its partner goes dark as well. Take a yellow one out and the other carries on. That is why house lights are wired in parallel.', ctl: [{ kind: 'part', part: 'led1', label: 'Green LED fitted' }, { kind: 'part', part: 'led3', label: 'Yellow LED fitted' }], read: ['supply'] }] },
    { id: 'divider', title: 'Splitting a voltage', level: 'Intermediate', mins: 8, circuit: 'dimmer', view: { target: [-2, 1, -4], az: .2, el: .7, w: 18, h: 11 },
      about: 'Get any voltage you want from two resistances.',
      steps: [
        { t: 'A resistor with a tap', p: 'A potentiometer is one resistor with a movable contact. The contact splits it into two, and the voltage there depends on the ratio.', ctl: [{ kind: 'range', part: 'pot', key: 'pos', label: 'Knob', min: 0, max: 1, step: .01, unit: '%' }], read: ['v:a10', 'led1'] },
        { t: 'Loads change the answer', p: 'With nothing attached, halfway gives half the battery voltage: 4.5 V. Here the LED draws current from the tap and pulls it lower. Set the knob to 50% and compare.', ctl: [{ kind: 'range', part: 'pot', key: 'pos', label: 'Knob', min: 0, max: 1, step: .01, unit: '%' }], read: ['v:a10', 'led1'] }] },
    { id: 'timer', title: 'Making a 555 keep time', level: 'Advanced', mins: 12, circuit: 'wigwag', view: { target: [1, 1, .5], az: .25, el: .85, w: 25, h: 16 },
      about: 'How a capacitor and a resistor become a clock.',
      steps: [
        { t: 'Watch the capacitor', p: 'It charges through the timing resistor. At two thirds of the supply the 555 flips and starts draining it; at one third it flips back.', read: ['v:g14'] },
        { t: 'Change the tempo', p: 'More resistance means the capacitor fills more slowly. The period is about 0.69 × (R1 + 2R2) × C, with R1 = 1 kΩ and C = 10 µF.', ctl: [{ kind: 'range', part: 'rt', key: 'ohms', label: 'Timing resistor', min: 33000, max: 220000, step: 1000, unit: 'Ω' }], read: ['v:g14', 'rate'] }] }
  ];
  circuits.forEach(c => c.parts = root.CF.clean(c.parts));
  Object.assign(root.CF, { circuits, lessons, byId: id => circuits.find(c => c.id === id), blinkRate: r => 1.44 / ((1000 + 2 * r) * 10e-6) });
})(typeof window === 'undefined' ? globalThis : window);
