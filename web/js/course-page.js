// Beginner's Course: lessons, hands-on projects, quick checks and saved progress.
const TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4.500 12.500 5 5 10-11"/></svg>';
const CROSS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>';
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
      brief: 'Build one loop with a battery, a resistor and an LED, then switch it on.',
      steps: [
        'Place the battery, the 330 Ω resistor and the LED.',
        'Wire battery + to the resistor, the resistor to the LED’s + leg, and the LED’s − leg to battery −.',
        'Press Simulate. The LED lights up at about 21 mA.',
        'Change the resistor to 1 kΩ and see the LED get dimmer.',
      ],
    },
    tryIt: [
      'Click the resistor and choose a larger value, like 1 kΩ. Watch the LED dim.',
      'Delete the LED’s two wires and connect them the other way round. Why does it stop lighting?',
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
      brief: 'Add a slide switch to the LED loop so you can turn the light on and off.',
      steps: [
        'Place the battery, the slide switch, the resistor and the LED.',
        'Wire battery + to the switch’s left leg, and the middle leg to the resistor.',
        'Wire the resistor to the LED’s + leg, and the LED’s − leg to battery −.',
        'Press Simulate, then click the switch to turn the LED off and on.',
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
    parts: [{ name: '9 V battery', img: 'battery' }, { name: 'Pushbutton', img: 'pushbutton' }, { name: 'Active buzzer', img: 'abuzzer' }],
    intro: 'Not every switch stays put. A pushbutton is momentary: it only closes while you hold it. Swap the LED for a buzzer and you have a doorbell.',
    sections: [
      { h: 'Pushbuttons', p: 'A tactile pushbutton has four legs, internally joined in pairs. Side 1 (pins 1a and 1b) is one contact; side 2 (pins 2a and 2b) is the other. Pressing the button bridges side 1 to side 2, and a spring breaks the connection the moment you let go.' },
      { h: 'Buzzers', p: 'An active buzzer has + and − legs like an LED. A small circuit inside makes a disc vibrate, so it beeps as soon as it gets power. Check that yours is rated for 9 V before you use a 9 V battery. A bare piezo buzzer looks almost the same, but it has no circuit inside: on a battery it only clicks, and it needs a board to play notes.' },
    ],
    project: {
      tutorial: 'doorbell', label: 'Build a pushbutton doorbell',
      brief: 'Make a buzzer that sounds only while you hold a button.',
      steps: [
        'Place the battery, the button and the buzzer.',
        'Wire battery + to one side of the button, and the other side to the buzzer’s + leg.',
        'Wire the buzzer’s − leg to battery −.',
        'Press Simulate, then hold the button down to ring the bell.',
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
      brief: 'Use a knob to change how bright an LED is.',
      steps: [
        'Place the battery, the potentiometer, the resistor and the LED.',
        'Wire battery + to end 1 of the potentiometer, and its middle leg to the resistor.',
        'Wire the resistor to the LED’s + leg, and the LED’s − leg to battery −.',
        'Click the potentiometer and drag the Knob slider: 0% is bright, 100% is dim.',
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
      { h: 'Power rails', p: 'The long red (+) and blue/black (−) lines along the edges are power rails. Each rail runs the length of the board and is used to distribute power everywhere. The rail holes sit between the numbered columns, so a wire from a column to a rail leans a little. Battery or power-supply leads go into the rails; parts on the board tap into them with short jumper wires.' },
      { h: 'Using it', p: 'A resistor plugs in across the centre channel so each leg lands in a different column. An LED does the same. Jumper wires then bridge columns to rails or to other columns. Hover any hole in the simulator to highlight every hole it is connected to.' },
    ],
    project: {
      tutorial: 'breadboard-basics', label: 'Your first breadboard circuit',
      brief: 'Build the switch and LED circuit on a breadboard.',
      steps: [
        'Place the breadboard, then put the battery beside it.',
        'Plug in the switch, the resistor and the LED where the outlines show.',
        'Wire the battery to the + and − rails, then the rails to the circuit.',
        'Press Simulate and click the switch.',
        'Stop, then point at any hole to see which holes are joined to it.',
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
      brief: 'Put a diode in the LED loop, then turn it around to see it block the current.',
      steps: [
        'Place the battery, the resistor, the diode and the LED.',
        'Wire them in one loop. The end of the diode with the silver band goes towards the LED.',
        'Press Simulate. The LED lights up.',
        'Stop, swap the two wires on the diode, and the LED goes dark.',
      ],
    },
    tryIt: [
      'Replace the 1N4001 with the Zener diode; forward it still drops ~0.7 V.',
      'Now turn the LED around as well as the diode. Why does it stay dark?',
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
      brief: 'Use a button and a transistor to switch an LED.',
      steps: [
        'Place the six parts.',
        'Signal side: battery + to the button, the button to the 1 kΩ resistor, and the resistor to the transistor’s base.',
        'LED side: battery + to the 330 Ω resistor, then the LED, then the transistor’s collector.',
        'Wire the emitter to battery −.',
        'Press Simulate and hold the button. The LED lights up.',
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
      brief: 'Make an LED that comes on in bright light and goes off in the dark.',
      steps: [
        'Place the six parts.',
        'Sensor side: battery + to the LDR, the LDR to the 10 kΩ resistor, and the resistor to the transistor’s base.',
        'LED side: battery + to the 330 Ω resistor, then the LED, then the transistor’s collector.',
        'Wire the emitter to battery −.',
        'Click the LDR and drag the Light slider: below 20% the LED is off, above 50% it is on.',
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
      brief: 'Wire a 7408 chip on a breadboard so an LED lights only when two switches are both on.',
      steps: [
        'Place the breadboard, the chip, the switch box, the resistors, the LED and the power supply where the outlines show.',
        'Wire + and − to the rails, and from the rails to the chip and switches.',
        'Wire the switches to the chip, and the chip to the LED’s resistor.',
        'Press Simulate and try levers 1 and 2. The LED lights only when both are on.',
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
    subtitle: 'A small chip that turns its output on and off at the right moment.',
    parts: [{ name: 'Breadboard', img: 'breadboard' }, { name: '5 V power supply', img: 'supply' }, { name: 'Slide switch', img: 'switch' }, { name: '555 timer IC', img: 'timer555' }, { name: '330 Ω resistor', img: 'resistor' }, { name: 'Red LED', img: 'led' }],
    intro: 'The 555 timer has been around since 1972 and is still used in blinking lights, alarms and toys. It has one output that is either on or off. Other pins decide when it changes.',
    sections: [
      { h: 'The five pins you will use', p: 'Pin 8 (VCC) is power and pin 1 (GND) is ground. Pin 4 (RESET) must stay at + or the chip switches off. Pin 2 (TRIGGER) is the pin the chip watches. Pin 3 (OUTPUT) is the result: on or off.' },
      { h: 'What the trigger does', p: 'When the trigger drops below one third of the supply voltage, the output turns on. With a 5 V supply that is about 1.7 V. In this project a switch connects the trigger to − (low) or + (high), so you decide when it happens.' },
      { h: 'How it becomes a timer', p: 'In a real timer, a capacitor takes the place of the switch. It fills slowly through a resistor. When it reaches two thirds of the supply, pin 6 (THRESHOLD) turns the output off and pin 7 (DISCHARGE) empties the capacitor. Then it starts again, and the light blinks. A bigger capacitor or resistor makes it blink more slowly.' },
    ],
    project: {
      tutorial: 'course-555', label: 'Meet the 555 timer',
      brief: 'Control a 555 chip with a switch and see its output on an LED.',
      steps: [
        'Place the breadboard with the power supply beside it. Put the 555 chip across the middle gap, then add the switch, the resistor and the LED.',
        'Connect the supply to the + and − rails, and join the front + rail to the back one.',
        'Give the chip power: pin 8 to +, pin 1 to −, and pin 4 (RESET) to + so it stays awake.',
        'Wire the switch: left leg to −, right leg to +, and the middle leg to pin 2 (TRIGGER).',
        'Wire pin 3 (OUTPUT) to the resistor and the LED’s − leg to −. The resistor and the LED’s + leg share a column, so they are already joined.',
        'Press Simulate and click the switch. Trigger low: LED on. Trigger high: LED off.',
      ],
    },
    tryIt: [
      'Click the 555 and read its trigger and output voltages in the panel while the switch is on each side.',
      'Move the pin 4 (RESET) wire from + to −. The LED stays off, whatever the switch does.',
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
      brief: 'Switch a motor on and off, then make it spin the other way.',
      steps: [
        'Place the battery, the slide switch and the motor.',
        'Wire battery + to the switch’s left leg, the middle leg to motor terminal A, and terminal B to battery −.',
        'Press Simulate and click the switch to start and stop the motor.',
        'Stop, swap the two motor wires, and it spins the other way.',
      ],
    },
    tryIt: [
      'What happens to the speed if you add a 10 Ω resistor in the loop?',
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
      brief: 'Turn an LED on and off from an Arduino pin.',
      steps: [
        'Place the Arduino Uno, the resistor and the LED.',
        'Wire pin D13 to the resistor, the resistor to the LED’s + leg, and the LED’s − leg to GND.',
        'Press Simulate and click pin D13 on the board. HIGH lights the LED and LOW turns it off.',
        'To do the same in code: pinMode(13, OUTPUT); then digitalWrite(13, HIGH);',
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

const STORE = 'circuitdynamix.course.v1';
let saved = {};
try { saved = JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { saved = {}; }
const state = {
  completed: Array.isArray(saved.completed) ? saved.completed.filter(id => LESSONS.some(l => l.id === id)) : [],
  answers: saved.answers && typeof saved.answers === 'object' ? saved.answers : {},
  current: saved.current || LESSONS[0].id,
};
const persist = () => { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) { /* storage blocked */ } };
const isDone = id => state.completed.includes(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
  .replace(/(\d) (?=(?:[kM]?Ω|m?A|m?V|µF|Hz)(?![a-z]))/g, '$1\u00a0'); // keep a number and its unit on one line

const outlineEl = document.getElementById('course-outline');
const lessonEl = document.getElementById('lesson');
const prevBtn = document.getElementById('prev');
const nextBtn = document.getElementById('next');

for (const e of ['load', 'error']) lessonEl.addEventListener(e, ev => ev.target.classList.remove('ghost'), true);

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
      html += `<button class="${cls}" data-lesson="${l.id}" type="button"><span class="co-num">${isDone(l.id) ? TICK : i + 1}</span><span class="co-name">${esc(l.title)}</span><span class="co-check"></span></button>`;
    }
  }
  const x = outlineEl.scrollLeft;
  outlineEl.innerHTML = html;
  outlineEl.scrollLeft = x;
  // on narrow screens the outline is a sideways strip: keep the open lesson in it
  const act = outlineEl.querySelector('.active');
  if (act && outlineEl.scrollWidth > outlineEl.clientWidth) outlineEl.scrollLeft = act.offsetLeft - outlineEl.offsetLeft - 18;
  outlineEl.querySelectorAll('[data-lesson]').forEach(btn => btn.addEventListener('click', () => goTo(btn.dataset.lesson, true)));
}

function renderLesson(scrollToTop = false) {
  const idx = currentIndex();
  const l = LESSONS[idx];
  const done = isDone(l.id);
  const ans = state.answers[l.id];
  const answered = ans !== undefined;
  const partsHtml = l.parts.map(p => `<span class="part-chip"><img class="ghost" src="assets/thumbs/${p.img}.png?v=28" alt="" loading="lazy"><span>${esc(p.name)}</span></span>`).join('');
  const sectionsHtml = l.sections.map(s => `<div class="lsn-section"><h3>${esc(s.h)}</h3><p>${esc(s.p)}</p></div>`).join('');
  const q = l.quiz;
  const optionsHtml = q.options.map((opt, i) => {
    let cls = 'qz-option';
    if (answered && i === q.answer) cls += ' correct';
    else if (answered && i === ans) cls += ' wrong';
    const mark = answered && i === q.answer ? TICK : answered && i === ans ? CROSS : '';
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
      <h3>Project: ${esc(l.project.label)}</h3>
      <p class="pj-brief">${esc(l.project.brief)}</p>
      <ol>${l.project.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
      <div class="pj-actions">
        <a class="btn main" href="app.html?tutorial=${encodeURIComponent(l.project.tutorial)}">Start the project in the 3D editor</a>
        <span class="pj-note">A guide shows you where every part and wire goes.</span>
      </div>
    </div>
    <div class="try-box">
      <h3>What to try next</h3>
      <ul>${l.tryIt.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
    </div>
    <div class="quiz-box">
      <h3>${esc(q.q)}</h3>
      <div class="qz-options">${optionsHtml}</div>
      <div class="qz-feedback ${feedbackCls} ${answered ? 'show' : ''}" id="qz-feedback">${feedbackText}</div>
    </div>
    <div class="lsn-footer">
      <button class="btn btn-complete ${done ? 'done' : ''}" id="btn-complete" type="button">${done ? TICK + 'Lesson complete. Click to undo' : 'Mark lesson complete'}</button>
      <span class="pj-note">Progress is saved in this browser.</span>
    </div>`;

  lessonEl.querySelectorAll('[data-option]').forEach(btn => btn.addEventListener('click', () => answer(l, +btn.dataset.option)));
  document.getElementById('btn-complete').addEventListener('click', () => toggleDone(l.id));

  prevBtn.disabled = idx === 0;
  nextBtn.disabled = idx === LESSONS.length - 1;
  nextBtn.textContent = idx === LESSONS.length - 1 ? 'Course finished' : 'Next lesson';
  updateProgress();

  if (scrollToTop) {
    const y = lessonEl.getBoundingClientRect().top + window.scrollY - document.querySelector('.sh').offsetHeight - 24;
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
