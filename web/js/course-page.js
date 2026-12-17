// Beginner's Course: lessons, hands-on projects, quick checks and saved progress.
const LESSONS = [
  {
    id: 'led-resistor', module: 'Module 1 · The electricity toolkit', minutes: 6,
    title: 'Light, current and the resistor',
    subtitle: 'A battery, a resistor and an LED — your first complete circuit.',
    parts: [{ name: '9 V battery', img: 'battery' }, { name: '330 Ω resistor', img: 'resistor' }, { name: 'Red LED', img: 'led' }],
    intro: 'Every circuit is a loop. Charge leaves the + terminal of the battery, travels through the parts, and returns to the − terminal. If the loop is broken anywhere, nothing happens. Today you close the loop with three of the most important parts in electronics.',
    sections: [
      { h: 'The LED', p: 'An LED (light-emitting diode) turns electrical energy into light. It has two legs of different lengths: the longer one is the anode (+), the shorter one is the cathode (−). Current can only pass from anode to cathode, so direction matters.' },
      { h: 'The resistor', p: 'A 9 V battery would push far too much current through an LED and destroy it in an instant. A resistor is a deliberate bottleneck: 330 Ω limits the current to around 20 mA, which is just right for a bright, safe LED. Ohm\'s law, I = V ÷ R, tells you how much current will flow.' },
      { h: 'Putting it together', p: 'Battery + → resistor → LED anode, LED cathode → battery −. The same current flows through every part because they are in series. Raise the resistance and the current falls; lower it and the LED gets brighter — until it burns out.' },
    ],
    project: {
      tutorial: 'first-led', label: 'Light your first LED',
      brief: 'Place the battery, resistor and LED on the bench, wire them into one loop, then simulate and watch the current arrows flow.',
      steps: [
        'Place the 9 V battery, the 330 Ω resistor and the red LED on the table.',
        'Wire battery + → resistor p1, resistor p2 → LED anode, LED cathode → battery −.',
        'Press Simulate. The LED glows and the meters show about 20 mA.',
        'Select the LED to read its current and brightness. Try flipping it with F — it stays dark backwards.',
      ],
    },
    tryIt: [
      'Click the resistor and choose a larger value, like 1 kΩ. Watch the LED dim.',
      'Flip the LED with the Flip button. Why does it stop lighting?',
    ],
    quiz: {
      q: 'What happens if you remove the 330 Ω resistor from this 9 V LED circuit?',
      options: ['The LED gets far too much current and can burn out', 'The LED still lights normally', 'The battery voltage drops to 2 V', 'Nothing changes at all'],
      answer: 0,
      why: 'Without the resistor the LED is the only limit on current, so it draws far too much and overheats. The resistor is the LED\'s bodyguard.',
    },
  },
  {
    id: 'switches', module: 'Module 1 · The electricity toolkit', minutes: 6,
    title: 'Switches: making and breaking the loop',
    subtitle: 'One controllable gap gives you power over the circuit.',
    parts: [{ name: '9 V battery', img: 'battery' }, { name: 'Slide switch', img: 'switch' }, { name: '330 Ω resistor', img: 'resistor' }, { name: 'Red LED', img: 'led' }],
    intro: 'A switch is the simplest control device there is: a gap you can open or close. Put it in series with an LED and you decide when current flows.',
    sections: [
      { h: 'Inside a slide switch', p: 'A slide switch has three pins: left, common (the middle pin) and right. The common pin is always connected to the moving contact. Slide the knob left and common joins left; slide it right and common joins right. The third pin simply stays unconnected.' },
      { h: 'Series and parallel', p: 'Because the switch sits in series with the LED, opening it breaks the only path for current — the current everywhere in that loop drops to zero instantly. If a second LED were wired in parallel, only the branch with the switch would turn off.' },
    ],
    project: {
      tutorial: 'switch-led', label: 'Control a light with a switch',
      brief: 'Slide a switch between the battery and the resistor, then toggle it in simulation to turn the LED on and off.',
      steps: [
        'Place the battery, slide switch, 330 Ω resistor and LED.',
        'Wire battery + → switch left, switch common → resistor, resistor → LED anode, LED cathode → battery −.',
        'Press Simulate and click the switch to slide it. Watch the current reading drop to zero.',
      ],
    },
    tryIt: [
      'Rotate the switch so the wires are easier to route — the simulator updates the wiring for you.',
      'Try wiring to the right pin instead: the behaviour looks the same, but the knob position is reversed.',
    ],
    quiz: {
      q: 'In a slide switch, which pin is joined to the left pin when the knob is slid left?',
      options: ['The common (middle) pin', 'The right pin', 'None of the pins', 'The battery negative terminal'],
      answer: 0,
      why: 'The common pin is the moving contact. It connects to exactly one of the two outer pins at a time.',
    },
  },
  {
    id: 'pushbuttons-buzzers', module: 'Module 1 · The electricity toolkit', minutes: 7,
    title: 'Pushbuttons and buzzers',
    subtitle: 'Momentary switches and turning current into sound.',
    parts: [{ name: '9 V battery', img: 'battery' }, { name: 'Pushbutton', img: 'pushbutton' }, { name: 'Piezo buzzer', img: 'buzzer' }],
    intro: 'Not every switch stays put. A pushbutton is momentary: it only closes while you hold it. Swap the LED for a buzzer and you have a doorbell.',
    sections: [
      { h: 'Pushbuttons', p: 'A tactile pushbutton has four legs, internally joined in pairs. Side 1 (pins 1a and 1b) is one contact; side 2 (pins 2a and 2b) is the other. Pressing the button bridges side 1 to side 2, and a spring breaks the connection the moment you let go.' },
      { h: 'Buzzers', p: 'A piezo buzzer has + and − legs like an LED. Current makes its tiny ceramic disc vibrate, pushing air and making sound. It needs a few milliamps, so it is happy running straight from a 9 V battery in a simple circuit.' },
    ],
    project: {
      tutorial: 'doorbell', label: 'Build a pushbutton doorbell',
      brief: 'A battery, a pushbutton and a buzzer. Hold the button in simulation to make the beep.',
      steps: [
        'Place the battery, pushbutton and buzzer.',
        'Wire battery + → pushbutton 1a, pushbutton 2a → buzzer +, buzzer − → battery −.',
        'Press Simulate, then hold the mouse down on the button. Release it to stop the sound.',
      ],
    },
    tryIt: [
      'Look at the buzzer meter in simulation: it says "quiet" until the button is held.',
      'Replace the buzzer with an LED and a 330 Ω resistor — you have rebuilt a pushbutton lamp.',
    ],
    quiz: {
      q: 'What kind of switch is a pushbutton?',
      options: ['A momentary switch — closed only while held', 'A latching switch — stays closed after one press', 'A rotary selector', 'A diode'],
      answer: 0,
      why: 'A pushbutton springs back when released, so its connection is only temporary.',
    },
  },
  {
    id: 'potentiometer', module: 'Module 1 · The electricity toolkit', minutes: 8,
    title: 'The potentiometer: a dimmer knob',
    subtitle: 'A resistor with a sliding contact lets you tune current smoothly.',
    parts: [{ name: '9 V battery', img: 'battery' }, { name: '10 kΩ potentiometer', img: 'pot' }, { name: '330 Ω resistor', img: 'resistor' }, { name: 'Red LED', img: 'led' }],
    intro: 'Some circuits need to be adjustable: volume knobs, lamp dimmers, sensor calibration. A potentiometer (pot) is a resistor with a wiper you can slide along it.',
    sections: [
      { h: 'Three terminals', p: 'A pot has two ends and a wiper in the middle. Between end 1 and end 2 there is always the full resistance, say 10 kΩ. The wiper taps a point along that resistance: near end 1 the resistance from end 1 to wiper is small; near end 2 it is large.' },
      { h: 'Two ways to use it', p: 'Wire only the wiper and one end and the pot becomes a variable resistor in series with your load — perfect for dimming. Wire all three pins with the ends across a supply and the wiper gives a variable voltage: that is a voltage divider and it is how most analog sensors are read.' },
    ],
    project: {
      tutorial: 'dimmer', label: 'Make a dimmer knob',
      brief: 'Place a potentiometer in series with the resistor and LED, then drag its knob to change the current.',
      steps: [
        'Place the battery, potentiometer, 330 Ω resistor and LED.',
        'Wire battery + → pot end1, pot wiper → resistor, resistor → LED anode, LED cathode → battery −.',
        'Press Simulate, select the potentiometer and drag the Knob slider. The LED dims as resistance grows.',
      ],
    },
    tryIt: [
      'Set the knob near 0 % and near 100 % and compare the LED current reading.',
      'Can you wire the pot as a voltage divider (using end2 as well) and light the LED from the wiper?',
    ],
    quiz: {
      q: 'With end 1 and the wiper wired in series with the LED, what does turning the knob change?',
      options: ['The resistance in series with the LED', 'The battery\'s voltage', 'The colour of the LED', 'The direction the LED points'],
      answer: 0,
      why: 'The pot acts as a variable resistor: moving the wiper changes the resistance between end 1 and the wiper, which changes the current.',
    },
  },
  {
    id: 'breadboard', module: 'Module 2 · Components that shape current', minutes: 8,
    title: 'Breadboards: wiring without solder',
    subtitle: 'Learn the hidden connections inside the plastic board.',
    parts: [{ name: 'Breadboard', img: 'breadboard' }, { name: '9 V battery', img: 'battery' }, { name: 'Slide switch', img: 'switch' }, { name: '330 Ω resistor', img: 'resistor' }, { name: 'Red LED', img: 'led' }],
    intro: 'A breadboard lets you build and rebuild circuits in seconds. Under the holes are metal clips, and knowing how those clips connect is the single most useful skill for electronics.',
    sections: [
      { h: 'Columns and rows', p: 'The main area has columns numbered 1, 2, 3… and lettered rows a–e on one side of the centre channel and f–j on the other. The five holes in one numbered column on one side of the channel are joined together as a strip. The channel in the middle separates the two sides so chips can straddle it.' },
      { h: 'Power rails', p: 'The long red (+) and blue/black (−) lines along the edges are power rails. Each rail runs the length of the board and is used to distribute power everywhere. Battery or power-supply leads go into the rails; parts on the board tap into them with short jumper wires.' },
      { h: 'Using it', p: 'A resistor plugs in across the centre channel so each leg lands in a different column. An LED does the same. Jumper wires then bridge columns to rails or to other columns. Hover any hole in the simulator to highlight every hole it is connected to.' },
    ],
    project: {
      tutorial: 'breadboard-basics', label: 'Your first breadboard circuit',
      brief: 'Build the battery-switch-resistor-LED circuit properly on the breadboard, using the rails for power.',
      steps: [
        'Place the breadboard on the table, then the battery, switch, resistor and LED.',
        'Feed the + rail from the battery + and the − rail from battery −.',
        'Plug the switch, resistor and LED into the columns and bridge them with short jumpers.',
        'Simulate and click the switch. Hover holes to see the hidden strips.',
      ],
    },
    tryIt: [
      'Move the LED one column over — does it still light? Why or why not?',
      'Switch to the 2D or Schematic view and compare the drawn connections with the breadboard.',
    ],
    quiz: {
      q: 'Which holes are connected together inside a full-size breadboard?',
      options: ['The five holes in the same numbered column on one side of the centre channel', 'Every hole in the same row across the whole board', 'All holes in the centre channel', 'Only the red + rail'],
      answer: 0,
      why: 'Each column-side strip of five holes (a–e or f–j) is one metal clip. The rails are separate long strips.',
    },
  },
  {
    id: 'diode', module: 'Module 2 · Components that shape current', minutes: 7,
    title: 'Diodes: a one-way street for current',
    subtitle: 'Let current through one way, block it the other.',
    parts: [{ name: '9 V battery', img: 'battery' }, { name: '330 Ω resistor', img: 'resistor' }, { name: '1N4001 diode', img: 'diode' }, { name: 'Red LED', img: 'led' }],
    intro: 'A diode is the simplest semiconductor device: a valve that only lets current flow from its anode to its cathode. The cathode is marked with a silver band.',
    sections: [
      { h: 'Forward and reverse', p: 'Connect the anode toward + and the cathode toward − and the diode conducts once the voltage across it reaches about 0.7 V (for a silicon diode like the 1N4001). That 0.7 V is "used up" as a fairly constant forward voltage drop. Reverse the diode and it blocks current almost completely.' },
      { h: 'Why they matter', p: 'Diodes protect circuits from reversed batteries, steer current around coils (flyback diodes), and turn alternating current into direct current in power supplies. LEDs, photodiodes, Schottky diodes and Zener diodes are all members of the same family with special talents.' },
    ],
    project: {
      tutorial: 'course-diode', label: 'One-way street: the diode',
      brief: 'Put a diode in series with the LED, measure the extra voltage drop, then reverse it.',
      steps: [
        'Place the battery, 330 Ω resistor, diode and LED.',
        'Wire battery + → resistor → diode anode, diode cathode → LED anode, LED cathode → battery −.',
        'Simulate: the LED lights and the diode shows about 0.7 V across it.',
        'Select the diode and press Flip so it blocks — the LED goes dark.',
      ],
    },
    tryIt: [
      'Replace the 1N4001 with the Zener diode; forward it still drops ~0.7 V.',
      'Flip the LED as well as the diode. Two reversals still block — why?',
    ],
    quiz: {
      q: 'Which way does a diode normally let current flow?',
      options: ['From anode to cathode', 'From cathode to anode', 'Equally well in both directions', 'Only when the circuit is switched off'],
      answer: 0,
      why: 'Forward bias means anode at higher voltage than cathode. The silver band marks the cathode.',
    },
  },
  {
    id: 'transistor', module: 'Module 2 · Components that shape current', minutes: 10,
    title: 'Transistors: switching with a small current',
    subtitle: 'A tiny base current controls a much larger load current.',
    parts: [{ name: '9 V battery', img: 'battery' }, { name: 'Pushbutton', img: 'pushbutton' }, { name: '1 kΩ resistor', img: 'resistor' }, { name: 'NPN transistor', img: 'npn' }, { name: '330 Ω resistor', img: 'resistor' }, { name: 'Red LED', img: 'led' }],
    intro: 'Transistors are the building blocks of every computer chip. Used as a switch, an NPN transistor lets a weak signal control a much bigger current.',
    sections: [
      { h: 'Three legs', p: 'An NPN transistor (like the 2N2222) has Emitter (E), Base (B) and Collector (C). The load sits on the collector side. With no base current the transistor is off and no current reaches the load. Feed a small current into the base through a resistor and the transistor turns on, letting a much larger current flow from collector to emitter.' },
      { h: 'Current gain', p: 'The ratio of collector current to base current is called gain (hFE), typically 100 or more. A 4 mA base current might switch 400 mA. That is why a microcontroller pin, which can only supply about 20 mA, can drive a motor or bright lamp through a transistor.' },
    ],
    project: {
      tutorial: 'course-transistor', label: 'Switch with a transistor',
      brief: 'Drive an LED from the collector of an NPN transistor, with the pushbutton feeding its base.',
      steps: [
        'Place the battery, pushbutton, 1 kΩ base resistor, NPN transistor, 330 Ω resistor and LED.',
        'Wire battery + → pushbutton → 1 kΩ → transistor base; emitter → battery −.',
        'Wire battery + → 330 Ω → LED anode; LED cathode → transistor collector.',
        'Simulate and hold the pushbutton: the LED lights while the base current is present.',
      ],
    },
    tryIt: [
      'Select the transistor and read its base and collector currents in simulation. Roughly what is the ratio?',
      'Try swapping the transistor for the MOSFET and driving its gate from + instead of the base.',
    ],
    quiz: {
      q: 'What turns an NPN transistor on when it is used as a switch?',
      options: ['A small current flowing into its base', 'Light shining on its collector', 'A magnet near it', 'Disconnecting the emitter'],
      answer: 0,
      why: 'Base current closes the collector-emitter path. Once conducting, a much larger load current can flow.',
    },
  },
  {
    id: 'ldr', module: 'Module 2 · Components that shape current', minutes: 9,
    title: 'Light sensors: the photoresistor',
    subtitle: 'A resistor whose value follows the light — wired to switch a transistor.',
    parts: [{ name: '9 V battery', img: 'battery' }, { name: 'Photoresistor (LDR)', img: 'ldr' }, { name: '10 kΩ resistor', img: 'resistor' }, { name: 'NPN transistor', img: 'npn' }, { name: '330 Ω resistor', img: 'resistor' }, { name: 'Red LED', img: 'led' }],
    intro: 'A photoresistor, or LDR (light-dependent resistor), changes its resistance when light falls on it. Pair it with a transistor and you can build a circuit that switches something on when the light level changes — the heart of automatic night lights and light meters.',
    sections: [
      { h: 'How it works', p: "The LDR's wiggly track is made from a semiconductor such as cadmium sulfide. Photons of light knock electrons loose, so more light means more free charge carriers and lower resistance. In darkness the resistance climbs into the hundreds of kilohms; in bright light it drops to a few kilohms." },
      { h: 'From light to a switch', p: 'The LDR and a fixed 10 kΩ resistor form a voltage divider between +9 V and the transistor base. In bright light the LDR is small compared with 10 kΩ, so enough current flows into the base to turn the NPN transistor on and light the LED. In dim light the LDR grows to hundreds of kilohms, the base current almost stops, the transistor turns off and the LED goes dark.' },
    ],
    project: {
      tutorial: 'course-ldr', label: 'A light-activated LED switch',
      brief: 'Build an LDR voltage divider driving an NPN transistor, then slide the light level to switch the LED on and off.',
      steps: [
        'Place the battery, LDR, 10 kΩ resistor, NPN transistor, 330 Ω resistor and LED.',
        'Wire battery + → LDR p1, LDR p2 → 10 kΩ p1, 10 kΩ p2 → transistor base, emitter → battery −.',
        'Wire battery + → 330 Ω → LED anode, LED cathode → transistor collector.',
        'Simulate, select the LDR and drag the Light slider: bright light turns the LED on, darkness turns it off.',
      ],
    },
    tryIt: [
      'Find the threshold: around what Light % does the LED switch on?',
      'Swap the LDR for a thermistor and slide the temperature instead — the same idea senses heat.',
    ],
    quiz: {
      q: "What happens to an LDR's resistance as more light falls on it?",
      options: ['It falls', 'It rises', 'It stays exactly the same', 'It becomes a negative value'],
      answer: 0,
      why: 'Light frees more charge carriers in the semiconductor, so it conducts more easily and its resistance drops.',
    },
  },
  {
    id: 'logic-and', module: 'Module 3 · Chips, motion and code', minutes: 12,
    title: 'Logic chips: the 7408 AND gate',
    subtitle: 'A chip that makes a decision from two inputs.',
    parts: [{ name: 'Breadboard', img: 'breadboard' }, { name: '7408 logic chip', img: 'ic14' }, { name: 'Input switches', img: 'dipswitch' }, { name: '330 Ω resistor', img: 'resistor' }, { name: 'Red LED', img: 'led' }, { name: 'Power supply', img: 'supply' }],
    intro: 'Inside every computer are millions of logic gates. A gate is a tiny circuit that takes 1s and 0s in and produces a 1 or a 0 out. The AND gate outputs 1 only when both of its inputs are 1.',
    sections: [
      { h: 'The 7408', p: 'The 7408 chip contains four independent AND gates in a 14-pin package. Pin 14 is the power pin (+5 V) and pin 7 is ground (0 V). Without power the chip does nothing, which is the first thing to check when a real build misbehaves.' },
      { h: 'Truth tables', p: 'For an AND gate the table is simple: 0 AND 0 = 0, 0 AND 1 = 0, 1 AND 0 = 0, 1 AND 1 = 1. A HIGH input is near 5 V and a LOW input is near 0 V. The output pin drives about 5 V when HIGH and 0 V when LOW, so it can light an LED through a resistor.' },
    ],
    project: {
      tutorial: 'breadboard-and', label: 'An AND gate on the breadboard',
      brief: 'Wire a real 7408 chip on a breadboard with two lever inputs and an LED output, then test all four input combinations.',
      steps: [
        'Place the breadboard and follow the guided placement of the power supply, 7408 chip, switch box, resistor and LED.',
        'Wire the chip power pins to the rails, the switches to inputs, and the output through the resistor to the LED.',
        'Simulate and flip the levers through 00, 01, 10 and 11. Only 11 lights the LED.',
        'Select the chip to watch every pin read H or L live.',
      ],
    },
    tryIt: [
      'Click the chip and change it to a 7432 OR chip. Now any lever lights the LED.',
      'Try 7400 NAND: the LED turns off only when both inputs are on.',
    ],
    quiz: {
      q: 'When does the output of a 7408 AND gate go HIGH?',
      options: ['Only when both inputs are HIGH', 'When either input is HIGH', 'Only when both inputs are LOW', 'When the inputs alternate'],
      answer: 0,
      why: 'AND means "both". Any single LOW input makes the output LOW.',
    },
  },
  {
    id: 'timer555', module: 'Module 3 · Chips, motion and code', minutes: 10,
    title: 'The 555 timer IC',
    subtitle: 'An 8-pin classic that turns signals into time delays and pulses.',
    parts: [{ name: '5 V power supply', img: 'supply' }, { name: '555 timer IC', img: 'timer555' }, { name: '330 Ω resistor', img: 'resistor' }, { name: 'Red LED', img: 'led' }],
    intro: 'Introduced in 1972, the 555 timer is still one of the most popular chips in the world. Inside are comparators, a flip-flop and a discharge transistor arranged so the chip can delay, pulse or oscillate.',
    sections: [
      { h: 'The pins that matter', p: 'Pin 8 is VCC (+5 V), pin 1 is GND, pin 4 is RESET (active low — tie it to +5 V to let the chip run), pin 2 is TRIGGER, pin 6 is THRESHOLD, pin 7 is DISCHARGE and pin 3 is the output. Two internal reference voltages sit at 1/3 and 2/3 of the supply.' },
      { h: 'Trigger and threshold', p: 'Pull TRIGGER below 1/3 VCC and the output jumps HIGH. Push THRESHOLD above 2/3 VCC and the output goes LOW while DISCHARGE pulls to ground. Connecting a resistor and capacitor to these pins makes the chip flip itself repeatedly — an oscillator that blinks LEDs, clicks relays or drives a buzzer.' },
    ],
    project: {
      tutorial: 'course-555', label: 'Meet the 555 timer',
      brief: 'Power a 555 from 5 V, tie RESET high and TRIGGER low, and light an LED from the output.',
      steps: [
        'Place the 5 V supply, 555 timer, 330 Ω resistor and LED.',
        'Wire pin 8 to +, pin 1 to −, pin 4 (RESET) to + and pin 2 (TRIGGER) to −.',
        'Wire output pin 3 → resistor → LED anode; LED cathode → −.',
        'Simulate: the trigger is low, so output pin 3 goes HIGH and the LED lights.',
      ],
    },
    tryIt: [
      'Select the 555 and check the trigger, threshold and output voltages in the inspector.',
      'Move the TRIGGER wire (pin 2) from − to + and simulate: the output goes LOW and the LED turns off.',
    ],
    quiz: {
      q: 'In the 555 project, what does pulling the TRIGGER pin (pin 2) below 1/3 of the supply do?',
      options: ['Sets the output HIGH', 'Forces the output LOW', 'Turns off the chip', 'Resets the power supply'],
      answer: 0,
      why: 'The 555 compares TRIGGER with 1/3 VCC; below that level the output flip-flop sets HIGH.',
    },
  },
  {
    id: 'dc-motor', module: 'Module 3 · Chips, motion and code', minutes: 8,
    title: 'DC motors: making things move',
    subtitle: 'Current in a magnetic field produces torque.',
    parts: [{ name: '9 V battery', img: 'battery' }, { name: 'Slide switch', img: 'switch' }, { name: 'DC motor', img: 'motor' }],
    intro: 'Motors convert electrical energy into motion. A small hobby DC motor is perfect for fans, wheels and anything that needs to spin.',
    sections: [
      { h: 'How a DC motor spins', p: 'Inside the motor, current flows through coils of wire sitting between the poles of a magnet. Each coil becomes an electromagnet and is pushed by the permanent magnet. A split-ring commutator flips the current twice per turn so the push keeps going in the same direction.' },
      { h: 'Current and direction', p: 'More current means a stronger magnetic force and faster spin. Reversing the voltage reverses the current and the motor spins the other way. Motors have low resistance and draw much more current than an LED, so in real builds they are driven through a transistor or a motor-driver chip like the L293D.' },
    ],
    project: {
      tutorial: 'course-motor', label: 'Spin a DC motor',
      brief: 'Connect a motor to a battery through a switch and watch it spin in the simulator.',
      steps: [
        'Place the battery, slide switch and DC motor.',
        'Wire battery + → switch left, switch common → motor + (pos), motor − (neg) → battery −.',
        'Simulate and click the switch. The motor spins while the switch is closed.',
        'Select the motor to read its current and speed direction.',
      ],
    },
    tryIt: [
      'Flip the motor or swap its two leads — does it spin in the other direction?',
      'Find the motor driver L298N in the components list and imagine inserting it to control two motors from tiny signals.',
    ],
    quiz: {
      q: 'Why does a DC motor spin faster when more current flows through it?',
      options: ['Stronger current makes a stronger magnetic force on the coils', 'The battery physically pushes the shaft', 'Current reduces friction in the bearings', 'The switch spins it'],
      answer: 0,
      why: 'Magnetic force from a coil is proportional to current, so more current means more torque and higher speed.',
    },
  },
  {
    id: 'arduino', module: 'Module 3 · Chips, motion and code', minutes: 12,
    title: 'Arduino: when code meets circuits',
    subtitle: 'A small computer that switches pins on and off for you.',
    parts: [{ name: 'Arduino Uno', img: 'arduino' }, { name: '330 Ω resistor', img: 'resistor' }, { name: 'Red LED', img: 'led' }],
    intro: 'Everything so far has been fixed by wires. An Arduino Uno replaces those switches with a program: its microcontroller can set pins HIGH or LOW thousands of times a second, read sensors and talk to chips.',
    sections: [
      { h: 'Pins and power', p: 'The Uno\'s header has power pins (5 V, 3.3 V, GND, VIN) and numbered digital pins D0–D13 plus analog inputs A0–A5. A pin configured as an OUTPUT set HIGH outputs about 5 V and can supply roughly 20 mA; set LOW it sinks current to ground. Each pin can light one LED through a resistor.' },
      { h: 'Blink: the first program', p: 'The classic first sketch is Blink: set pin 13 as OUTPUT, then in loop() write HIGH, wait 1000 ms, write LOW, wait 1000 ms. Your circuit is identical to the LED project you already built — only the switch has moved into software.' },
    ],
    project: {
      tutorial: 'arduino-led', label: 'Drive an LED from the Arduino',
      brief: 'Wire an LED to D13 through a 330 Ω resistor and switch the pin from the editor\'s pin controls.',
      steps: [
        'Place the Arduino Uno, a 330 Ω resistor and a red LED.',
        'Wire D13 → resistor p1, resistor p2 → LED anode, LED cathode → GND.',
        'Select the Uno and click D13 to cycle it from X (input) to H (drive high) to L (low).',
        'Press Simulate: H lights the LED, L turns it off. In real code that is digitalWrite(13, HIGH).',
      ],
    },
    tryIt: [
      'Open the Arduino buzzer and traffic light tutorials from the editor to go further.',
      'Set D12 HIGH and D13 LOW, then swap — you have built a two-light traffic signal.',
    ],
    quiz: {
      q: 'What does setting a digital pin to H do in the editor?',
      options: ['Drives about 5 V out of that pin', 'Reads a voltage from the pin', 'Connects the pin to ground', 'Turns the whole board off'],
      answer: 0,
      why: 'H sets the pin as a HIGH output: roughly 5 V through about 40 Ω, which lights an LED through a resistor.',
    },
  },
];

const STORE = 'circuitforge3d.course.v1';
let saved = {};
try { saved = JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { saved = {}; }
const state = {
  completed: Array.isArray(saved.completed) ? saved.completed.filter(id => LESSONS.some(l => l.id === id)) : [],
  answers: saved.answers && typeof saved.answers === 'object' ? saved.answers : {},
  current: saved.current || LESSONS[0].id,
};
const persist = () => { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) { /* storage blocked */ } };
const isDone = id => state.completed.includes(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const outlineEl = document.getElementById('course-outline');
const lessonEl = document.getElementById('lesson');
const prevBtn = document.getElementById('prev');
const nextBtn = document.getElementById('next');

function currentIndex() {
  const i = LESSONS.findIndex(l => l.id === state.current);
  return i < 0 ? 0 : i;
}

function updateProgress() {
  const done = state.completed.length;
  const pct = Math.round(done / LESSONS.length * 100);
  document.getElementById('cp-label').textContent = `${done} of ${LESSONS.length} lessons complete`;
  document.getElementById('cp-pct').textContent = `${pct}%`;
  document.getElementById('cp-fill').style.width = `${pct}%`;
  const allDone = document.getElementById('cp-done');
  if (allDone) allDone.classList.toggle('show', done === LESSONS.length);
}

function renderOutline() {
  const mods = [];
  LESSONS.forEach((l, i) => {
    let m = mods.find(x => x.name === l.module);
    if (!m) { m = { name: l.module, items: [] }; mods.push(m); }
    m.items.push({ l, i });
  });
  let html = '<div class="co-title">Course outline</div>';
  for (const m of mods) {
    html += `<div class="co-module">${esc(m.name)}</div>`;
    for (const { l, i } of m.items) {
      const cls = ['co-item', l.id === state.current ? 'active' : '', isDone(l.id) ? 'done' : ''].filter(Boolean).join(' ');
      html += `<button class="${cls}" data-lesson="${l.id}" type="button"><span class="co-num">${isDone(l.id) ? '✓' : i + 1}</span><span class="co-name">${esc(l.title)}</span><span class="co-check"></span></button>`;
    }
  }
  outlineEl.innerHTML = html;
  outlineEl.querySelectorAll('[data-lesson]').forEach(btn => btn.addEventListener('click', () => goTo(btn.dataset.lesson, true)));
}

function renderLesson(scrollToTop = false) {
  const idx = currentIndex();
  const l = LESSONS[idx];
  const done = isDone(l.id);
  const ans = state.answers[l.id];
  const answered = ans !== undefined;
  const partsHtml = l.parts.map(p => `<span class="part-chip"><img src="assets/thumbs/${p.img}.png" alt="" loading="lazy"><span>${esc(p.name)}</span></span>`).join('');
  const sectionsHtml = l.sections.map(s => `<div class="lsn-section"><h3>${esc(s.h)}</h3><p>${esc(s.p)}</p></div>`).join('');
  const q = l.quiz;
  const optionsHtml = q.options.map((opt, i) => {
    let cls = 'qz-option';
    if (answered && i === q.answer) cls += ' correct';
    else if (answered && i === ans) cls += ' wrong';
    const mark = answered && i === q.answer ? '✓' : answered && i === ans ? '✕' : '';
    return `<button class="${cls}" type="button" data-option="${i}" ${answered ? 'disabled' : ''}><span class="qz-mark">${mark}</span><span>${esc(opt)}</span></button>`;
  }).join('');
  const feedbackCls = answered ? (ans === q.answer ? 'good' : 'bad') : '';
  const feedbackText = answered ? (ans === q.answer ? `Correct! ${esc(q.why)}` : `Not quite — the answer is “${esc(q.options[q.answer])}”. ${esc(q.why)}`) : '';

  lessonEl.innerHTML = `
    <div class="lsn-crumb"><span>${esc(l.module)}</span><span class="dot"></span><span>Lesson ${idx + 1} of ${LESSONS.length}</span><span class="dot"></span><span class="time">${l.minutes} min</span></div>
    <h2>${esc(l.title)}</h2>
    <p class="lsn-sub">${esc(l.subtitle)}</p>
    <div class="lsn-parts">${partsHtml}</div>
    <p class="lsn-lead">${esc(l.intro)}</p>
    <div class="lsn-sections">${sectionsHtml}</div>
    <div class="project-box">
      <span class="tag">Hands-on project</span>
      <h3>${esc(l.project.label)}</h3>
      <p class="pj-brief">${esc(l.project.brief)}</p>
      <ol>${l.project.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
      <div class="pj-actions">
        <a class="pill pill-primary" href="app.html?tutorial=${encodeURIComponent(l.project.tutorial)}">Start the project in the 3D editor</a>
        <span class="pj-note">It opens with a step-by-step guide — use “Do it for me” if you get stuck.</span>
      </div>
    </div>
    <div class="try-box">
      <h3>What to try next</h3>
      <ul>${l.tryIt.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
    </div>
    <div class="quiz-box">
      <div class="qz-label">Quick check</div>
      <h3>${esc(q.q)}</h3>
      <div class="qz-options">${optionsHtml}</div>
      <div class="qz-feedback ${feedbackCls} ${answered ? 'show' : ''}" id="qz-feedback">${feedbackText}</div>
    </div>
    <div class="lsn-footer">
      <button class="btn-complete ${done ? 'done' : ''}" id="btn-complete" type="button">${done ? '✓ Lesson complete — click to undo' : 'Mark lesson complete'}</button>
      <span class="pj-note">Progress is saved in this browser.</span>
    </div>`;

  lessonEl.querySelectorAll('[data-option]').forEach(btn => btn.addEventListener('click', () => answer(l, +btn.dataset.option)));
  document.getElementById('btn-complete').addEventListener('click', () => toggleDone(l.id));

  prevBtn.disabled = idx === 0;
  nextBtn.disabled = idx === LESSONS.length - 1;
  nextBtn.textContent = idx === LESSONS.length - 1 ? 'Course finished' : 'Next lesson →';
  updateProgress();

  if (scrollToTop) {
    const y = lessonEl.getBoundingClientRect().top + window.scrollY - 78;
    window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
  }
}

function answer(l, choice) {
  if (state.answers[l.id] !== undefined) return;
  state.answers[l.id] = choice;
  if (choice === l.quiz.answer && !isDone(l.id)) state.completed.push(l.id);
  persist();
  renderOutline();
  renderLesson(false);
}

function toggleDone(id) {
  const i = state.completed.indexOf(id);
  if (i >= 0) state.completed.splice(i, 1); else state.completed.push(id);
  persist();
  renderOutline();
  renderLesson(false);
}

function goTo(id, scroll) {
  if (!LESSONS.some(l => l.id === id)) return;
  state.current = id;
  persist();
  try { history.replaceState(null, '', '#' + id); } catch (e) { /* ignore */ }
  renderOutline();
  renderLesson(scroll);
}

prevBtn.addEventListener('click', () => { const i = currentIndex(); if (i > 0) goTo(LESSONS[i - 1].id, true); });
nextBtn.addEventListener('click', () => { const i = currentIndex(); if (i < LESSONS.length - 1) goTo(LESSONS[i + 1].id, true); });
document.getElementById('cp-start').addEventListener('click', e => { e.preventDefault(); goTo(LESSONS.find(l => !isDone(l.id))?.id || LESSONS[0].id, true); });

const fromHash = decodeURIComponent(location.hash.slice(1));
if (fromHash && LESSONS.some(l => l.id === fromHash)) state.current = fromHash;
renderOutline();
renderLesson(false);

// nav frost + reveal animations (same behaviour as the landing page)
(function () {
  const nav = document.getElementById('nav');
  const onScroll = () => nav.classList.toggle('scrolled', scrollY > 8);
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  const items = document.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    items.forEach(el => el.classList.add('in'));
    return;
  }
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });
  items.forEach(el => io.observe(el));
})();
