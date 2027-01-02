// The words of the guided builds. The editor turns each circuit in tutorials.js into one action per step
// and looks up the text here:
//   goal    what the finished circuit does (first step)
//   parts   part id -> why this part is there
//   wires   wire id -> [short title, why this wire is there]
//   tests   things to try at the end: { t: title, do: what to do, see: what happens, sim: needs Simulate on, ok(get) -> done yet? }
// Every "see" has been checked against the simulator. Change a circuit and these need checking again.
const lit = p => (p?.reading?.current ?? 0) > 0.0005;
const RUN = see => ({ t: 'Switch it on', do: 'Press the yellow <b>Simulate</b> button at the top.', see, sim: true, run: true });

export const TUTORIAL_TEXT = {
  'first-led': {
    goal: 'You will make one loop: out of the battery, through a resistor, through an LED, and back to the battery. Current only flows when the loop is complete.',
    parts: {
      1: 'The battery pushes the current around. Its red lead is +, the black one is −.',
      2: 'The resistor holds the current down to a safe level. Without it the LED would burn out.',
      3: 'The LED is the light. It has a + leg (anode) and a − leg (cathode), and only works one way round.',
    },
    wires: {
      10: ['Battery + to the resistor', 'Current leaves the battery at +.'],
      11: ['Resistor to the LED', 'The + leg of the LED must face the + side of the battery.'],
      12: ['LED back to battery −', 'This closes the loop, so current can start to flow.'],
    },
    tests: [
      { ...RUN('The LED lights up.') },
      { t: 'Use a bigger resistor', do: 'Press <b>Stop</b>. Click the resistor and choose <b>1 kΩ</b> in the panel on the right.', see: 'The LED gets dimmer. More resistance means less current: about 7 mA instead of 21 mA.', ok: g => g(2)?.props.ohms === 1000 },
    ],
  },
  'switch-led': {
    goal: 'You will add a switch to the LED loop. When the switch opens, the loop is broken and the light goes out.',
    parts: {
      1: 'The battery powers the loop.',
      2: 'The slide switch has three legs. The middle leg connects to the left leg or the right leg, depending on where the knob is.',
      3: 'The resistor protects the LED from too much current.',
      4: 'The LED shows whether current is flowing.',
    },
    wires: {
      10: ['Battery + to the switch', 'Use the left leg. The knob starts on the left, so this side is connected.'],
      11: ['Switch to the resistor', 'The middle leg is the way out of the switch.'],
      12: ['Resistor to the LED', 'Connect to the + leg of the LED.'],
      13: ['LED back to battery −', 'This closes the loop.'],
    },
    tests: [
      { ...RUN('The LED lights up, because the switch is on.') },
      { t: 'Turn it off', do: 'Click the switch on the bench.', see: 'The knob slides right and the LED goes out. The right leg has no wire, so the loop is open.', sim: true, ok: g => g(2)?.props.slide === 'right' },
    ],
  },
  doorbell: {
    goal: 'You will make a buzzer that sounds only while you hold a button down, like a doorbell.',
    parts: {
      1: 'The battery powers the buzzer.',
      2: 'The button connects its left side to its right side only while it is held down.',
      3: 'The buzzer makes the sound. Like an LED, it has a + leg and a − leg.',
    },
    wires: {
      10: ['Battery + to the button', 'Power waits here until the button is pressed.'],
      11: ['Button to the buzzer', 'Connect the other side of the button to the + leg of the buzzer.'],
      12: ['Buzzer back to battery −', 'This is the way home for the current.'],
    },
    tests: [
      { ...RUN('Nothing yet. The button is up, so the loop is open.') },
      { t: 'Ring the bell', do: 'Press the button on the bench and keep holding it.', see: 'The buzzer sounds until you let go.', sim: true, ok: g => !!g(2)?.props.pressed },
    ],
  },
  dimmer: {
    goal: 'You will make a dimmer: a knob that changes how much current reaches an LED.',
    parts: {
      1: 'The battery powers the loop.',
      2: 'The potentiometer (“pot”) is a resistor you can change with a knob.',
      3: 'This resistor keeps the LED safe even when the knob is turned all the way down.',
      4: 'The LED shows the change as brightness.',
    },
    wires: {
      10: ['Battery + to the pot', 'Connect to end 1, one of the outer legs.'],
      11: ['Pot to the resistor', 'The wiper is the middle leg. Turning the knob moves it closer to end 1 or further away.'],
      12: ['Resistor to the LED', 'Connect to the + leg of the LED.'],
      13: ['LED back to battery −', 'This closes the loop.'],
    },
    tests: [
      { t: 'Make it bright', do: 'Click the potentiometer. In the panel on the right, drag <b>Knob</b> down to 0%.', see: 'The LED gets much brighter, at about 21 mA. The pot now adds almost no resistance.', sim: true, ok: g => g(2)?.props.turn < 0.05 },
      { t: 'Make it dim', do: 'Drag <b>Knob</b> up to 100%.', see: 'The LED almost goes out, at under 1 mA. The pot now adds 10 kΩ.', sim: true, ok: g => g(2)?.props.turn > 0.95 },
    ],
  },
  'arduino-led': {
    goal: 'You will light an LED from an Arduino pin. Setting a pin HIGH puts 5 V on it, and LOW connects it to ground.',
    parts: {
      1: 'The Arduino gets its power from USB here, so you don’t need a battery.',
      2: 'The resistor protects the LED and the Arduino pin.',
      3: 'The LED shows whether the pin is HIGH or LOW.',
    },
    wires: {
      10: ['Pin D13 to the resistor', 'D13 is the pin that will switch the light.'],
      11: ['Resistor to the LED', 'Connect to the + leg of the LED.'],
      12: ['LED to GND', 'GND (ground) is the − side of the Arduino.'],
    },
    tests: [
      { ...RUN('Nothing yet. The pin has not been told what to do.') },
      { t: 'Set the pin HIGH', do: 'Click pin <b>D13</b> on the Arduino.', see: 'The LED lights up. Click again for LOW and it goes out.', sim: true, ok: g => lit(g(3)) },
      { t: 'Do it with code', do: 'Press <b>Stop</b>, click the Arduino, then press <b>Write Arduino code</b>.', see: 'In a sketch, the same thing is pinMode(13, OUTPUT); then digitalWrite(13, HIGH);' },
    ],
  },
  'arduino-buzzer': {
    goal: 'You will make a buzzer beep from an Arduino pin.',
    parts: {
      1: 'The Arduino gets its power from USB here, so you don’t need a battery.',
      2: 'The buzzer has a + leg and a − leg.',
    },
    wires: {
      10: ['Pin D8 to the buzzer', 'Connect to the + leg of the buzzer.'],
      11: ['Buzzer to GND', 'GND is the − side of the Arduino.'],
    },
    tests: [
      { ...RUN('It is quiet. The pin has not been switched on yet.') },
      { t: 'Make it beep', do: 'Click pin <b>D8</b> on the Arduino.', see: 'The pin goes HIGH and the buzzer sounds. Click again for LOW and it stops.', sim: true, ok: g => !!g(2)?.reading?.on },
    ],
  },
  'arduino-traffic': {
    goal: 'You will control a red and a green LED from two Arduino pins, like a small traffic light.',
    parts: {
      1: 'The Arduino will switch each light from its own pin.',
      2: 'This resistor protects the red LED.',
      3: 'The red light.',
      4: 'The green LED needs its own resistor.',
      5: 'The green light.',
    },
    wires: {
      10: ['Pin D12 to the red light’s resistor', 'D12 will control red.'],
      11: ['Resistor to the red LED', 'Connect to the + leg.'],
      12: ['Red LED to GND', 'This finishes the red loop.'],
      13: ['Pin D13 to the green light’s resistor', 'D13 will control green.'],
      14: ['Resistor to the green LED', 'Connect to the + leg.'],
      15: ['Green LED to GND', 'Both lights can share the same GND pin.'],
    },
    tests: [
      { ...RUN('Both lights are off.') },
      { t: 'Red light', do: 'Click pin <b>D12</b> on the Arduino.', see: 'The red LED lights up.', sim: true, ok: g => lit(g(3)) },
      { t: 'Change to green', do: 'Click <b>D12</b> again to turn red off, then click <b>D13</b>.', see: 'Green is on and red is off.', sim: true, ok: g => lit(g(5)) && !lit(g(3)) },
    ],
  },
  'breadboard-basics': {
    goal: 'You will build the switch and LED circuit on a breadboard, where metal strips inside do some of the wiring for you.',
    parts: {
      1: 'In each numbered column, holes a to e are joined inside, and so are holes f to j. The long + and − rows along the edges are the power rails.',
      2: 'The battery sits beside the board and feeds the rails.',
      3: 'Each leg of the switch goes into its own column.',
      4: 'One end shares a column with the middle leg of the switch, so they are joined without a wire.',
      5: 'The + leg shares a column with the resistor. The − leg has a column to itself.',
    },
    wires: {
      10: ['Battery + to the + rail', 'Now every hole along that + row is at 9 V.'],
      11: ['Battery − to the − rail', 'Every hole along that − row is now the way back to the battery.'],
      12: ['+ rail to the switch', 'Column 5 holds the left leg of the switch, so this gives the switch power.'],
      13: ['LED to the − rail', 'Column 11 holds the − leg of the LED. This closes the loop.'],
    },
    tests: [
      { ...RUN('The LED lights up.') },
      { t: 'Use the switch', do: 'Click the switch on the breadboard.', see: 'The LED goes out. Click again to bring it back.', sim: true, ok: g => g(3)?.props.slide === 'right' },
      { t: 'See the hidden strips', do: 'Press <b>Stop</b>, then point at any hole.', see: 'Every hole joined to it lights up green.' },
    ],
  },
  'breadboard-and': {
    goal: 'You will wire up a real logic chip, the 7408. It has AND gates inside: the LED lights only when switch A <b>and</b> switch B are both on.',
    types: {
      breadboard: 'In each numbered column, holes a to e are joined inside, and so are holes f to j. The + and − rows along the edges carry power.',
      ic14: 'The chip sits across the gap in the middle, so each of its 14 pins gets its own column.',
      dipswitch: 'Lever 1 is input A and lever 2 is input B. You won’t need the other two.',
      led: 'The LED shows the chip’s answer.',
      supply: 'The chip runs on 5 V, so this circuit uses a power supply and not a 9 V battery.',
    },
    resistors: { 1000: 'These two pull inputs A and B down to 0 while their levers are off.', 330: 'This protects the LED.' },
    tests: [
      { ...RUN('The LED is off, because both levers are off.') },
      { t: 'Turn on A only', do: 'Click lever <b>1</b> on the switch box.', see: 'Still off. AND needs both.', sim: true, ok: (g, type) => { const on = type('dipswitch')?.props.on; return !!on && on[0] !== on[1]; } },
      { t: 'Turn on B as well', do: 'Click lever <b>2</b>.', see: 'Now both are on and the LED lights up.', sim: true, ok: (g, type) => lit(type('led')) },
    ],
  },
  'breadboard-display': {
    goal: 'You will make a digit display. Four levers set a number and the 74LS47 chip works out which of the seven bars to light. This is a long build: 53 wires, a few at a time. “Do it for me” can place any group for you.',
    types: {
      breadboard: 'This circuit needs two breadboards, one in front of the other.',
      ic16: 'The 74LS47 turns a number into the right pattern of bars. Notice that it goes in turned around.',
      sevenseg: 'The display has seven bars, named a to g. Each one is an LED.',
      dipswitch: 'The levers are worth 1, 2, 4 and 8. Add up the ones that are on to get the number.',
      supply: 'The chip runs on 5 V.',
    },
    resistors: { 330: 'Each bar of the display is an LED, so each one needs its own resistor.', 1000: 'These pull the four inputs down to 0 while their levers are off.' },
    tests: [
      { ...RUN('The display shows 0, because all four levers are off.') },
      { t: 'Show a 5', do: 'Turn on levers <b>1</b> and <b>3</b>.', see: 'They are worth 1 and 4, so the display shows 5.', sim: true, ok: (g, type) => type('dipswitch')?.props.on.map(Number).join('') === '1010' },
      { t: 'Show a 9', do: 'Turn on only levers <b>1</b> and <b>4</b>.', see: '1 + 8 = 9. Above 9 the chip shows odd shapes, because one digit can’t go any higher.', sim: true, ok: (g, type) => type('dipswitch')?.props.on.map(Number).join('') === '1001' },
    ],
  },
  'course-diode': {
    goal: 'You will see that a diode lets current through in one direction only.',
    parts: {
      1: 'The battery powers the loop.',
      2: 'The resistor protects the LED.',
      3: 'The diode is a one-way valve. Current goes in at the anode and out at the cathode, the end with the silver band.',
      4: 'The LED shows whether current gets through.',
    },
    wires: {
      10: ['Battery + to the resistor', 'Current starts here.'],
      11: ['Resistor to the diode', 'Connect to the anode, the end without the silver band.'],
      12: ['Diode to the LED', 'Current leaves at the silver band. Connect it to the + leg of the LED.'],
      13: ['LED back to battery −', 'This closes the loop.'],
    },
    tests: [
      { ...RUN('The LED lights up. The diode is the right way round.') },
      { t: 'Turn the diode around', do: 'Press <b>Stop</b>. Click each green wire that touches the diode and press <b>Delete</b>. Then join the resistor to the end <b>with</b> the band, and the other end to the LED’s + leg.', see: 'The LED stays dark. The diode now blocks the current.', ok: (g, type, joined) => joined([2, 'p2'], [3, 'cathode']) && joined([3, 'anode'], [4, 'anode']) && !lit(g(4)) },
    ],
  },
  'course-transistor': {
    goal: 'You will use a transistor as a switch: a small current from a button turns on a bigger current through an LED.',
    parts: {
      1: 'The battery powers both halves of the circuit.',
      2: 'The button sends the small signal.',
      3: 'This resistor keeps the signal current small.',
      4: 'The transistor is the switch. It has three legs: base (the signal goes in), collector (current comes in) and emitter (current goes out).',
      5: 'This resistor protects the LED.',
      6: 'The LED is what the transistor switches on.',
    },
    wires: {
      10: ['Battery + to the button', 'This is the start of the signal side.'],
      11: ['Button to the 1 kΩ resistor', 'Current flows here only while the button is held.'],
      12: ['Resistor to the base', 'The base is the leg that turns the transistor on.'],
      13: ['Emitter to battery −', 'Current leaves the transistor here.'],
      14: ['Battery + to the 330 Ω resistor', 'This is the start of the LED side.'],
      15: ['Resistor to the LED', 'Connect to the + leg of the LED.'],
      16: ['LED to the collector', 'Current from the LED has to pass through the transistor to get back to the battery.'],
    },
    tests: [
      { ...RUN('The LED is off. No signal is reaching the base.') },
      { t: 'Send the signal', do: 'Press the button on the bench and hold it.', see: 'The LED lights up. About 8 mA into the base switches on 20 mA through the LED.', sim: true, ok: g => !!g(2)?.props.pressed },
    ],
  },
  'course-ldr': {
    goal: 'You will make a light sensor: an LED that comes on in bright light and goes off in the dark.',
    parts: {
      1: 'The battery powers both halves of the circuit.',
      2: 'The LDR is a resistor that reacts to light. Bright light lowers its resistance and lets more current through.',
      3: 'This resistor keeps the signal current small.',
      4: 'The signal from the LDR is too weak for an LED, so a transistor does the switching. Its three legs are the emitter, base and collector.',
      5: 'This resistor protects the LED.',
      6: 'The LED shows what the sensor has decided.',
    },
    wires: {
      10: ['Battery + to the LDR', 'This is the start of the sensor side.'],
      11: ['LDR to the 10 kΩ resistor', 'More light means more current here.'],
      12: ['Resistor to the base', 'Enough current into the base turns the transistor on.'],
      13: ['Emitter to battery −', 'Current leaves the transistor here.'],
      14: ['Battery + to the 330 Ω resistor', 'This is the start of the LED side.'],
      15: ['Resistor to the LED', 'Connect to the + leg of the LED.'],
      16: ['LED to the collector', 'The transistor decides whether this current can get back to the battery.'],
    },
    tests: [
      { t: 'Make it dark', do: 'Click the LDR. In the panel on the right, drag <b>Light</b> below 20%.', see: 'The LED goes out.', sim: true, ok: g => g(2)?.props.light <= 20 && !lit(g(6)) },
      { t: 'Shine a light on it', do: 'Drag <b>Light</b> back above 50%.', see: 'The LED comes on again.', sim: true, ok: g => g(2)?.props.light >= 50 && lit(g(6)) },
    ],
  },
  'course-555': {
    goal: 'The 555 is a chip that switches its <b>output</b> on when its <b>trigger</b> pin goes low. You will control the trigger with a slide switch and watch the output with an LED.',
    parts: {
      6: 'In each numbered column, holes a to e are joined inside, and so are holes f to j. The + and − rows along the edges are the power rails.',
      1: 'It gives the chip a steady 5 V. The red post is + and the black post is −.',
      2: 'The chip sits across the gap in the middle, so each of its 8 pins gets its own column. Pins 1 to 4 run along the front, left to right. Pins 5 to 8 run along the back, right to left.',
      5: 'You will use this switch to make the trigger low (−) or high (+). Each leg goes into its own column.',
      3: 'The resistor protects the LED.',
      4: 'The LED shows whether the chip’s output is on. Its + leg shares a column with the resistor, so they are joined without a wire.',
    },
    wires: {
      19: ['Supply + to the front + rail', 'Now every hole along that + row is at 5 V.'],
      20: ['Supply − to the front − rail', 'Every hole along that − row is now the way back to the supply.'],
      21: ['Front + rail to the back + rail', 'The two edges of the board are not joined inside. This wire takes 5 V to the back.'],
      10: ['Power for the chip: pin 8 to +', 'Pin 8 is VCC, where the chip gets its power. It is at the back, in column 29.'],
      11: ['Ground for the chip: pin 1 to −', 'Pin 1 is GND, at the front of column 29. With pins 1 and 8 connected, the chip has power.'],
      12: ['Keep it awake: pin 4 to +', 'Pin 4 is RESET, in column 32. If it goes low the chip switches off, so tie it to + and leave it there.'],
      13: ['Switch, left leg to −', 'With the knob on the left, the switch will send “low”.'],
      14: ['Switch, right leg to +', 'With the knob on the right, the switch will send “high”.'],
      15: ['Switch, middle leg to pin 2', 'Pin 2 is TRIGGER, the pin the chip watches. It is in column 30.'],
      16: ['Output: pin 3 to the resistor', 'Pin 3 is OUTPUT, in column 31. The chip puts out about 4 to 5 V here when it is on.'],
      18: ['LED to −', 'Column 41 holds the − leg of the LED. This gives its current a way back to the supply.'],
    },
    tests: [
      { ...RUN('The LED lights up. The switch is on the left, so the trigger is low and the output is on.') },
      { t: 'Make the trigger high', do: 'Click the slide switch.', see: 'The LED goes out. The trigger is high, so the output switches off.', sim: true, ok: g => g(5)?.props.slide === 'right' && !lit(g(4)) },
      { t: 'Make it low again', do: 'Click the slide switch once more.', see: 'The LED comes back on. Low trigger, output on: that is the main idea of the 555.', sim: true, ok: g => g(5)?.props.slide === 'left' && lit(g(4)) },
      { t: 'Where the timing comes from', do: 'In a real timer, a capacitor and resistors take the place of your switch. The capacitor slowly fills and empties, which flips the chip on and off by itself.', see: 'That is how a 555 blinks a light. To watch one do it, open “555 timer: flashing LEDs” from the gallery.' },
    ],
  },
  'course-motor': {
    goal: 'You will switch a motor on and off, then make it spin the other way.',
    parts: {
      1: 'The battery powers the motor.',
      2: 'The switch starts and stops the motor.',
      3: 'The motor has two terminals, A and B. The direction it spins depends on which one gets +.',
    },
    wires: {
      10: ['Battery + to the switch', 'Use the left leg. The knob starts on the left, so this side is connected.'],
      11: ['Switch to the motor', 'The middle leg goes to terminal A.'],
      12: ['Motor back to battery −', 'Terminal B goes to −, which closes the loop.'],
    },
    tests: [
      { ...RUN('The motor spins.') },
      { t: 'Stop the motor', do: 'Click the switch on the bench.', see: 'The motor slows down and stops.', sim: true, ok: g => g(2)?.props.slide === 'right' },
      { t: 'Reverse it', do: 'Press <b>Stop</b>. Delete the two wires on the motor, then connect the switch to terminal <b>B</b> and battery − to terminal <b>A</b>. Simulate with the switch on the left.', see: 'The motor spins the other way.', sim: true, ok: g => (g(3)?.reading?.current ?? 0) < -0.01 },
    ],
  },
};
