# Using CircuitForge 3D

[Back to the README](../README.md)

- [How to use](#how-to-use)
- [Animate and download](#animate-and-download)
- [Guided builds](#guided-builds)
- [Arduino code](#arduino-code)
- [Build a circuit from a diagram](#build-a-circuit-from-a-diagram)
- [Saving, accounts and sharing](#saving-accounts-and-sharing)
- [Parts](#parts)
- [How the simulation works](#how-the-simulation-works)

## How to use

- Click a part in the list, then click the workplane or the breadboard to drop it. Legs snap into the holes.
- Drag parts to move them (dragging a breadboard moves everything plugged into it).
- **Rotating:** click a part and a **⟳** button appears above it. Click it for a quarter turn clockwise, or drag it round. Parts always turn in 90° steps, so they stay lined up with the breadboard. `R` also turns the selected part a quarter turn. On a breadboard the part settles into the nearest holes that fit; a part that cannot fit that way round, such as a chip, skips to the next turn that does. If there is no room it stays as it was.
- **On a phone:** tap a part in the list, then touch the bench, slide it into place and lift your finger. One finger turns the camera, two fingers pinch and pan. To move a breadboard, tap it first. The top bar keeps only share, simulate, undo and settings, as icons; everything else is in the gear menu.
- **Wires:** click a hole, a leg or a terminal, then click another one. Select a wire to change its colour.
- Hover a breadboard hole to see, in green, every hole it is connected to — and its voltage.
- Click a slide switch to flip it, or click a lever on a switch box. `Space` flips a selected slide switch.
- Select a part to change it in the side panel: LED colour, resistor value, supply voltage, potentiometer knob, and so on.
- **Any resistance:** a resistor (or a potentiometer's total) has a number box and a unit picker — type `4.7` and choose `kΩ`, or `2` and choose `GΩ`. The quick-value buttons are still there.
- `Delete` removes the selection. `Ctrl+Z` undoes, `Ctrl+Y` (or `Ctrl+Shift+Z`) redoes. `Esc` cancels.
- **Selecting:** left-click a part or wire. `Shift`+click adds or removes one more, and `Shift`+drag draws a box around several. A breadboard counts only when all of it is inside the box. `Ctrl+A` selects everything.
- With several things selected, drag any of them to move them all, or press `Delete` to remove them.
- **Camera:** right-drag to turn (the part of the bench you grab follows the mouse, so the top half of the screen turns the opposite way to the bottom half), drag empty space with the left button to move around, and roll the wheel to zoom. Holding the scroll wheel turns the view too. From the keyboard, hold **W A S D** to move and **Q** or **E** to turn. The same keys work in 2D and on the Animate screen, and W A S D slide the schematic. On a touchpad, hold `Alt` and drag to turn. **Home view** resets it.

The top bar has **Arduino code**, **Share**, **Simulate**, **Build from diagram**, **Tidy wires**, undo and redo. **Tidy wires** lays every wire again in straight runs with square corners, around the parts; an end may move to another hole of the same strip, so the connections stay the same, and Undo brings the old wires back ([`rewire.js`](../web/js/rewire.js)). The gear menu holds the rest: signing in, the 3D, 2D and schematic views, current flow, readings, a grid on the table (off to begin with), dim lights, dark mode, the gallery, **Import a circuit**, **Save file**, **Open**, themes and language.

### Simulation mode

Click **▶ Simulate** to try the circuit the way you would a real one:

- all readings are hidden: no labels above parts, no current animation, no voltages on hover, and the supply's screen shows only its set voltage;
- nothing can be moved, wired, rotated or deleted;
- only **slide switches, switch-box levers and pushbuttons** respond to a click. LEDs, the display, the motor and the buzzer react as usual;
- the camera, **Dim lights** and **Home view** still work.

Click **■ Stop simulation** or press `Esc` to go back to building.

## Animate and download

Press **Animate** in the top bar to see your circuit on its own, with its pieces falling into place: breadboards first, then components, then wires. It lights up once the last one lands.

- Move around it exactly as in the editor: right-drag to turn, drag to move, scroll to zoom, or use **W A S D** and **Q** / **E**. On a touch screen, drag with one finger to turn and two to move.
- **Download video** records the pieces falling and one turn around the circuit, usually 12 to 17 seconds. You can turn it yourself while it records. Keep the tab open until it finishes. The file is MP4 or WebM, depending on your browser.
- **Download picture** saves what you see as a PNG.
- **Done** or `Esc` goes back to the editor. Animate never changes your circuit.

## Guided builds

Start one from the [course](https://circuitforge-3d.web.app/course.html) or the home page. It opens on an empty bench.

1. Click the highlighted part in the parts list, then click the yellow outline on the bench. The part settles into the right place, already set to the right value.
2. For a wire, click marker 1, then marker 2. Clicking close to a marker is enough.
3. The step ticks itself off when it is right. If a wire goes to the wrong place, it gets a red ring.

**Do it for me** finishes the current step and anything you skipped. **Zoom in** moves the camera to the marked spots.

## Arduino code

Select an Arduino, ESP32, ESP8266, Pico, Mega, Nano or Leonardo board and click **Write Arduino code** in the side panel (or the `</>` button in the top bar). A sketch editor opens with six ready-made examples and a board picker.

```cpp
const int LED = 13;

void setup() {
  pinMode(LED, OUTPUT);
}

void loop() {
  digitalWrite(LED, HIGH);
  delay(500);
  digitalWrite(LED, LOW);
  delay(500);
}
```

Press **Run sketch** and the code runs on the board in real time while the circuit keeps simulating. The editor understands the usual beginner Arduino subset: `setup()`/`loop()`, variables and arrays, `if`/`else`, `for`/`while`, your own functions, `pinMode` (`OUTPUT`, `INPUT`, `INPUT_PULLUP`), `digitalWrite`/`digitalRead`, `analogRead`, `analogWrite` (PWM brightness on LEDs), `tone`/`noTone`, `delay`, `millis`, `map`, `constrain`, `Serial.print`/`println` and a Serial monitor. Pin changes are saved with the board (`props.sketch`), so a sketch survives saving, sharing and reopening the circuit. Inputs read the solved voltage on the pin — wire a pushbutton from a pin to GND with `INPUT_PULLUP`, or a potentiometer from 5 V/GND to A0. Stop responds immediately, even in the middle of a `delay()`.

The runner lives in [`web/js/arduino.js`](../web/js/arduino.js) and the panel in [`web/js/code-panel.js`](../web/js/code-panel.js).

### Jumper wires

Pick **Jumper Wire** in the Components palette to draw one flexible wire:

- choose any of 12 colors before or after drawing — select a wire and click a swatch in the side panel to recolor it at any time;
- to stop without finishing, press `Esc`, **Stop wiring**, or the Jumper Wire card again;
- click a pin or breadboard hole to start, click empty workspace to drop route **joints** as you go, and click the far end to finish — the wire stays electrically connected wherever it is routed;
- select a wire to show its route handles: pull a **teal point** up to lift the wire or sideways to bend it around parts, drag an **orange joint** to move it or its **arrow** to raise and lower it, or use **Add joint** / **Clear joints** in the inspector. Right-click a joint to remove it;
- joints are stored with the wire (`joints` in the circuit file), so shared, saved, copied and exported circuits keep their shapes. Every wire, including ones drawn the usual two-click way, can be given joints and recolored.

Older saves that contain the previous four-wire **Jumper Wire Set** part still load and simulate; the new palette entry replaces it with the single-wire tool.

## Build a circuit from a diagram

![The diagram window, with the symbols it can read](screenshots/build-from-diagram.png)

Use standard schematic symbols, US style (IEEE 315) or international (IEC 60617), with straight wires, a dot where wires join, and a value beside each part. Check the values once it is built: small print can be misread.

1. Click **📷 Build from diagram**, then drop in, choose, or paste (Ctrl+V) a photo or screenshot of a schematic. On a phone, **Take a photo** opens the camera; drag the four corners to frame the diagram and the app squares it up and removes shadows before reading it ([`photo-scan.js`](../web/js/photo-scan.js), all in the browser). The result is added beside what is already on the table.
2. Click **Build it**. A Python script ([`schematic_reader.py`](../schematic_reader.py)) reads the picture itself — **no AI model, no account, no tokens, no internet**. It finds the component outlines, the pins where wires touch them, and traces which pins share a wire, then returns a *netlist*: which parts the diagram has and which pins are wired together.
   - One-time setup: `pip install opencv-python-headless pillow` (this also installs numpy). Text on the diagram is read with the OCR that is already built into Windows.
3. `web/js/autobuild.js` lays the netlist out:
   - chips and displays straddle the center channel;
   - it follows breadboard wiring rules: a leg goes straight into a strip that already carries its connection (no jumper needed), unused chip pins and a switch's spare side get a strip of their own, and the outer rows are kept free for short straight jumpers to the rails (red = +, black = −);
   - jumpers lie flat on the board and run **only straight across or straight along it**. Where a connection would need a slanted wire, it uses two wires instead, one across and one along, meeting at a free strip. Only the short jumpers to the power rails may slant;
   - parts are given their real size (an LED dome is about two holes wide), so no part sits on another part, on another part's leg, or on a jumper, and jumpers are kept from running under a part;
   - a resistor to + or − can stand with one leg in its strip and the other straight in the rail, with no jumper needed (common for pull-down resistors);
   - jumpers are placed so they **don't cross each other or pass under a part**, and two jumpers don't run side by side in neighbouring rows over the same columns (from the usual camera angle they'd look piled on top of each other). It tries many layouts (seeded, so the same diagram always builds the same way) and keeps the tidiest;
   - a crossing or a jumper under a part counts as much worse than using a second breadboard, so a second board is used whenever that gives a cleaner layout. A small circuit that already sits tidily on one board stays on one board. If a crossing, a jumper under a part or a side-by-side pair still can't be avoided, the build message says how many.
4. Logic inputs from outside the circuit (like **A, B, C, D** on a decoder) become switches. One input gets a slide switch: left = 0 (GND), right = 1 (+5 V). Two or more share a **switch box** (DIP switch): each switch connects its input to +5 V, and a 1 kΩ resistor pulls the input down to GND, so ON = 1 and OFF = 0. Click a lever to flip it. If the diagram itself draws two or more switches, they go into a switch box too.
5. If the diagram has no battery or supply, a 5 V power supply is added.
6. After building, the app re-checks the wiring: every net must be one connected piece and no two nets may touch. Problems appear as a warning.

The motor, servo and transistors are placed by hand — the auto-builder does not use them yet.

### What the built-in reader understands

Two readers live in the Python code; the app picks the right one by itself.

**Any clean schematic** ([`schematic_generic.py`](../schematic_generic.py)) — like a textbook nodal-analysis problem or a Tinkercad *Schematic view* screenshot:

- resistors drawn as a zigzag (any direction) or a small empty box
- batteries / cells (stacked long-short plates; the long plate is +)
- capacitors (two equal plates), ground symbols
- voltage sources and current sources (a circle, two overlapping circles, or a box with circles inside). A value ending in **A** makes it a current source, **V** a voltage source. The `+` / `V+` mark beside a lead decides which way it pushes; the current comes out of +.
- diodes and LEDs (a triangle with a bar; arrows next to it make it an LED), also when the wire is drawn straight through the triangle
- toggle switches (two small rings with a lever between them); a switch drawn open is built switched off
- chips: a box with 14 or 16 pins. A part number written on or next to it (7400, 7408, 74LS47 …) picks the chip; with no number a 14-pin box becomes a 7408 (change it in the side panel). Pins are counted like a real chip (down the left side, up the right), and **VCC** / **GND** written inside the box put the power pins where they are drawn.
- wires: a dot joins crossing wires; two wires crossing **without** a dot are not connected (the usual schematic rule)
- values printed next to parts: `2Ω`, `4.7k`, `20V`, `4A`, `100uF`. Node names like **V1**, **V2** become the names of those connections.
- Text is read in two ways: the OCR built into Windows for longer words, and [`glyph_reader.py`](../glyph_reader.py), a small template matcher that compares each letter with the same letter drawn in the fonts on this PC (it catches short labels like "4A" or "V+" that Windows skips). It also tells Ω from 0: an Ω has no closed hole.
- A circuit with no LEDs or chips is treated as a *textbook* circuit: its parts are ideal (resistors never overheat, sources have no current limit), so problems with 20 V and 4 A work. **Hover any hole or leg to see its voltage** (measured from the − of the main source).

  Example: the 20 V / 4 A two-node circuit builds as 4 resistors, a 20 V supply and a 4 A current source, and the app shows V1 = 20.78 V and V2 = 30.65 V, the same as solving it by hand.

**74LS47 → 7-segment display** ([`schematic_reader.py`](../schematic_reader.py)), drawn as a logic symbol: an IC box with 7 pins down each side, VCC on top and GND below; a 7-segment display with inputs a–g; one resistor per segment; inputs A–D on the decoder. Pin order follows the 74LS47 symbol (left: 7, 1, 2, 6, 4, 5, 3; right: 13, 12, 11, 10, 9, 15, 14; VCC 16; GND 8). Resistor values are used if printed; otherwise 330 Ω. The display is common anode unless the word "cathode" appears.

Both readers need a clean, straight-on picture with dark lines on a light background (a screenshot works best; a PNG with a see-through background is fine). Pushbuttons, potentiometers and buzzers are not read from pictures yet (use a Tinkercad `.brd` file for those). If a part isn't recognised, the reader says what it couldn't find instead of guessing.

### Tinkercad circuits

- **Exact copy (best):** in Tinkercad Circuits click **Export → Download for Eagle (.brd)** and choose that file in the dialog. It lists every part and every connection, so nothing has to be read from a picture ([`tinkercad_import.py`](../tinkercad_import.py)). Parts CircuitForge doesn't have yet (an Arduino, sensors, relays …) are listed as "not built". *Note: the importer follows the Eagle .brd file format; it was tested with a hand-made .brd file, not yet with a real Tinkercad download — if a part comes out wrong, the build message says which.*
- **From a picture:** switch Tinkercad to **Schematic view** and screenshot it. A screenshot of the normal breadboard view is refused with a message, because a colourful 3D-looking breadboard can't be traced reliably.

| Tinkercad part | CircuitForge part |
|---|---|
| Resistor, LED, Slide switch, Pushbutton, Potentiometer, Capacitor (polarized or not), Diode, Piezo, 9V battery, Power supply, 7-segment display, 74HC00/02/04/08/32/86, 7447 | the matching part |
| Current source (textbook diagrams) | Current source |
| Arduino / micro:bit, motors, servos, sensors, transistors, relays, ICs not listed above | not built yet (listed in the build message) |

**Try the sample:** click **Try the sample: 74LS47 → 7-segment**. It builds the decoder circuit (74LS47 driving a common-anode display through 7 × 330 Ω resistors) from a netlist stored in the app. Flip the four switches to count from 0 to 9 in binary.

*(Optional experiment: the server still contains two model-based readers — `DIAGRAM_BACKEND=local` with Ollama, or `claude` with an API key. The built-in reader is the default and the only one needed.)*

## Saving, accounts and sharing

### This browser (no account)

Circuits are stored in the browser (IndexedDB, with `localStorage` as a fallback), so they survive a refresh or a closed tab. Rename, duplicate, export to a `.json` file, import a file, or delete. Nothing here needs an account or a network connection.

### My account (cloud)

Sign in with Google, GitHub, Microsoft, or an email and password. The GitHub and Microsoft buttons appear once that service is switched on in the Firebase console (Authentication, Sign-in method). If your email already has an account, sign in the old way once and both ways work afterwards. Circuits saved to the account are stored in Firestore, so they follow you to another device. The circuit you are working on saves automatically while you edit. Only you can open your private circuits.

When you sign in, circuits saved in the browser can be copied to the account with **Copy all to my account**.

### Import beside your circuit

![The Import a circuit window](screenshots/import-circuit.png)

**Settings → Import a circuit** brings in a circuit from the gallery, this browser, your online circuits or a `.json` file and places it in free space beside the open one. The **Arduino** tab has twelve ready-made Arduino circuits with their sketches: import one, then press **Arduino code** to run it. Nothing already on the table moves or changes, and one **Undo** takes it out again. (**Open** still replaces the table with a file.)

### Shared with me

Press **Share**, then **Create a link**. Neither you nor the people you send it to need an account: anyone who opens the link joins with the permission you chose. Published gallery circuits open as a copy of your own, so you can change them without touching the original.

| Role | Can do |
|---|---|
| Owner | everything, plus managing access, renaming and deleting the circuit |
| Editor | add, remove and change parts and wires |
| Commenter | look, simulate, comment, chat and talk, but not change the circuit |
| Viewer | look at the circuit and simulate it, read the chat and listen |

Everyone editing sees each other's changes as they happen, and the avatars in the top bar show who is here. Edits are sent per part and per wire, so two people changing different things do not overwrite each other. **New link** makes every link handed out so far stop working, and **Stop sharing** removes everyone who joined. The permissions are enforced by the Firestore security rules, not only by the page.

### The Group panel

The **Group** button in the top bar of a shared circuit opens a panel with:

- **People:** who is active now and who is not. People without an account are marked **Guest**.
- **Chat:** the last 100 messages. You can delete your own; the organizer can delete any.
- **Comments:** select a part and press **Comment** to write about just that part. A numbered bubble above it shows how many there are. Comments need a circuit that is saved online or shared.
- **Voice:** **Join voice** to talk, up to 8 people at once. The sound goes straight between the browsers and is not recorded or stored. Each person's browser therefore learns the internet address of the others, and some school or office networks block it.

The owner is the organizer. **Manage** next to a person changes them to editor, commenter or viewer, mutes them (no chat, no voice), or kicks them out. Someone who was kicked out cannot come back with the link until the organizer presses **Let back in**. A guest who clears their browser counts as a new person, so press **New link** as well if somebody keeps coming back.

### Your profile

Everyone gets a made-up name such as **CoolLizard**. It is automatic and cannot be changed. [`web/profile.html`](../web/profile.html) shows your name, your join date and every circuit you have made, online and in this browser. **Change picture** offers 16 ready-made cartoons (animals, and scientists such as Albert Einstein), your initials or your Google photo. Other people see only the circuits you published. Open someone's profile from their name in the gallery or their icon in a shared circuit; hovering over the icon shows their newest public circuits.

### Circuit gallery

**Gallery** opens [`web/gallery.html`](../web/gallery.html): published circuits with a thumbnail, title, creator and description, plus built-in **Arduino board examples** (Blink, pushbutton-controlled LED, potentiometer PWM dimmer, traffic light, two-tone buzzer and Nano breathing LED, among others) and a **555 timer** circuit with a switch and two LEDs. The built-in examples live in [`web/js/gallery_examples.js`](../web/js/gallery_examples.js), appear even when the cloud is offline, and open in the simulator, the Arduino ones with their sketch editor running so the board is already blinking, dimming or beeping. Anyone can look, search, filter by category (Beginner, Intermediate, Advanced, Digital Logic, Analog Electronics) and sort by Recently added, Most popular or Trending — with or without an account. Signing in adds liking and copying a circuit to your account or to this browser. Press **Publish** on one of your own circuits to add it, and **Unpublish** to take it out again.

### Chips and small boards

Drop a chip, an Arduino Nano, an ESP32, an ESP8266 or a Raspberry Pi Pico over the middle of a breadboard and it clicks into the nearest holes, turning a quarter turn if it has to. If it does not fit there, because it is too far off the middle or another part is in the way, it is put beside the breadboard. An Uno, Leonardo or Mega is too wide to plug in, so it always goes beside.

### 2D views

**2D** in the gear menu shows the same board from straight above, with working lights and switches. **Back to 3D**, at the top left, brings you back.

### 2D schematic view

**2D schematic** switches the same circuit to a circuit diagram: standard symbols with designators and values (R1 330 Ω, LED1, U1 7408 …), orthogonal wires with junction dots, and two shared rails. A power rail above the circuit is fed from the + side of the battery or supply and every power pin taps into it; a ground rail below the circuit is fed from its − side, carries a single ground symbol, and every ground pin taps into it. Both views read and write the same circuit data, so a part or a wire added in one view shows up in the other.

In the 2D view you can:

- **drag a symbol** to move it on the sheet — this moves the drawing only; the part stays where it is on the 3D breadboard;
- **press R** to turn the selected symbol a quarter turn;
- **click two pins** to join them with a wire in the circuit itself (pins that are already connected are refused);
- **click a wire** to select it, and **Del** to delete it;
- **scroll** to zoom and **right-drag** (or drag the empty sheet) to pan.

Parts that are joined only through the breadboard strips are drawn as plain lines with no wire to click — hover them to see *Joined by the breadboard*.

## Parts

The parts list has more than 90 parts, including sensors, displays, relays, regulators and nine development boards. These are the ones you will use most.

| | Part | What it does |
|---|---|---|
| <img src="../web/assets/thumbs/breadboard.png" width="110" alt="Breadboard"> | **Breadboard** | Full size: 60 columns, rows a–e and f–j, plus power rails. Up to 4 boards can be used at once. |
| <img src="../web/assets/thumbs/arduino.png" width="110" alt="Arduino Uno"> | **Arduino Uno** | USB-powered 5 V board: D0–D13 and A0–A5, each switchable HIGH/LOW/floating, plus 5V, 3V3, GND and VIN pins. |
| <img src="../web/assets/thumbs/battery.png" width="110" alt="9V battery"> | **9V Battery** | 9 V with 1.5 Ω inside, like a real one. |
| <img src="../web/assets/thumbs/supply.png" width="110" alt="Power supply"> | **Power Supply** | Bench supply: 3.3, 5, 6, 9, 12, 20 or 24 V. The screen shows voltage and current. |
| <img src="../web/assets/thumbs/isource.png" width="110" alt="Current source"> | **Current Source** | Pushes a set current (1 mA … 4 A) out of its + post. |
| <img src="../web/assets/thumbs/led.png" width="110" alt="LED"> | **LED** | 5 mm, five colours. Burns out above 50 mA. |
| <img src="../web/assets/thumbs/resistor.png" width="110" alt="Resistor"> | **Resistor** | Any value from 0.1 Ω to 10 GΩ: type a number and pick Ω, kΩ, MΩ or GΩ. The colour bands follow the value. Rated 0.25 W. |
| <img src="../web/assets/thumbs/switch.png" width="110" alt="Slide switch"> | **Slide Switch** | Three legs: left, common, right. Click it to slide. |
| <img src="../web/assets/thumbs/dipswitch.png" width="110" alt="Switch box"> | **Switch Box** | Four on/off switches in one blue box. Click a lever. |
| <img src="../web/assets/thumbs/dipswitch8.png" width="110" alt="Long switch box"> | **Long Switch Box** | The same in red, with eight switches. |
| <img src="../web/assets/thumbs/pushbutton.png" width="110" alt="Pushbutton"> | **Pushbutton** | Hold the mouse down on it to press. |
| <img src="../web/assets/thumbs/pot.png" width="110" alt="Potentiometer"> | **Potentiometer** | 1 kΩ, 10 kΩ or 100 kΩ. The 3D knob is only a picture of the setting — turn it with the **Knob** slider in the side panel. |
| <img src="../web/assets/thumbs/capacitor.png" width="110" alt="Capacitor"> | **Capacitor** | 100 µF. Fills and empties over time; shows its voltage and stored charge. |
| <img src="../web/assets/thumbs/diode.png" width="110" alt="Diode"> | **Diode** | 1N4001: conducts one way above 0.7 V. |
| <img src="../web/assets/thumbs/buzzer.png" width="110" alt="Buzzer"> | **Piezo Buzzer** | Beeps when current flows from + to −. |
| <img src="../web/assets/thumbs/npn.png" width="110" alt="NPN transistor"> | **NPN Transistor** | 2N2222 style. A small base current switches a much bigger one. |
| <img src="../web/assets/thumbs/pnp.png" width="110" alt="PNP transistor"> | **PNP Transistor** | 2N3906 style. Switches the + side of a load. |
| <img src="../web/assets/thumbs/motor.png" width="110" alt="DC motor"> | **DC Motor** | Spins when current flows. Swap the leads to reverse it. |
| <img src="../web/assets/thumbs/servo.png" width="110" alt="Micro servo"> | **Micro Servo** | Three leads: ground, +5 V, signal. The horn follows the signal pin. |
| <img src="../web/assets/thumbs/ic14.png" width="110" alt="Logic chip"> | **Logic Chip** | 14-pin 7400-series gates: NAND, NOR, NOT, AND, OR, XOR. |
| <img src="../web/assets/thumbs/ic16.png" width="110" alt="74LS47 decoder"> | **74LS47 Decoder** | Turns a 4-bit number into the segments of a display. |
| <img src="../web/assets/thumbs/sevenseg.png" width="110" alt="7-segment display"> | **7-Segment Display** | Common anode or cathode. Shows which digit is lit. |

## How the simulation works

The simulator uses nodal analysis, the same core method real circuit simulators (SPICE) use. The breadboard's internal strips and rails join holes into connected groups called "nets".

- **9V battery:** 1.5 Ω internal resistance
- **LED:** turn-on voltage of 1.8 V (red) up to 3.0 V (blue/white); current flows one way only; **burns out above 50 mA**
- **Resistor:** rated for 0.25 W; warns and smokes if it gets hotter than that
- **Slide switch:** the middle pin connects to the left or right pin
- **Bench power supply:** set it to 3.3, 5, 6, 9, 12, 20 or 24 V (or any value from a diagram); the screen shows the voltage and current
- **Current source:** pushes a set current (1 mA … 4 A) out of its + post and changes its own voltage to do it. It is added to the nodal equations as a current injected into a node — the textbook way.
- **Diode (1N4001):** conducts one way above 0.7 V; burns out above 1 A
- **Capacitor:** charges and discharges in real time through the parts around it (Q = C × V), so RC delays and 555 blinkers run by themselves. Blinking faster than about 8 times a second is shown as a steady average. A full capacitor blocks steady (DC) current
- **Potentiometer:** two resistors that add up to its total value; the knob moves the middle (wiper) leg
- **Pushbutton:** hold the mouse down on it to press; the legs on each side are joined inside
- **Piezo buzzer:** about 200 Ω; beeps when current flows from + to −
- **NPN / PNP transistor:** the base–emitter junction conducts above 0.7 V. Once more than 0.2 mA flows into the base (NPN) or out of it (PNP), the collector–emitter path closes (about 1.5 Ω, 0.2 V across it) and carries a much larger current. It only conducts the right way round, and the base always needs a resistor (about 1 kΩ).
- **DC motor:** about 12 Ω. It starts to turn above 20 mA and spins faster with more current (up to 30 rad/s at 0.3 A). Current into terminal A spins it anticlockwise seen from above; swap the leads and it spins the other way.
- **Micro servo:** draws about 10 mA and needs at least 4 V on its supply. The horn turns to *signal voltage ÷ supply voltage × 180°*, so 0 V is 0°, half the supply is 90° and the full supply is 180°. A real servo reads a pulse width; here the voltage on the signal pin stands in for it. With no power the horn stays where it is.
- **74xx chips (TTL logic):**
  - The chip only works with at least 4 V between VCC and GND.
  - An input above 1.4 V reads as 1 (HIGH).
  - An input that isn't connected floats HIGH, like real TTL.
  - Gate outputs drive about 3.4 V (HIGH) or 0.15 V (LOW).
  - The 74LS47's outputs are *open collector* and *active low*: they pull a segment's pin LOW to light it.
  - The app solves the circuit, works out the logic, and repeats until nothing changes.
- **7-segment display:** seven LEDs (a–g) plus a decimal point sharing one common pin (common anode or common cathode). The readout tells you which digit it shows.

Try these:

- 9V → 330 Ω → red LED: about 21 mA. A nice bright LED.
- Take the resistor out: about 440 mA. The LED burns out 💥 (that's why you need a resistor).
- Change the resistor to 1 kΩ, then 10 kΩ, and watch the LED dim (Ohm's law).
- Plug the LED in backwards: it stays dark ("backwards").
- Wire + straight to −: short circuit ⚠️
- Build the sample decoder diagram and flip A–D: 0101 shows **5**, 1001 shows **9**. The 74LS47 draws a 6 without its top tail and a 9 without its bottom tail.
- 5 V → 1 kΩ → base of an NPN, emitter to −, and a motor between + and the collector: about 4 mA at the base switches about 350 mA through the motor.
- A servo with its signal pin on a potentiometer wiper: turn the knob and the horn follows.
