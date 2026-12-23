# CircuitForge 3D

**Live app: <https://circuitforge-3d.web.app>**

![CircuitForge 3D with a full adder built on two breadboards](docs/screenshots/app.png)

A 3D breadboard circuit builder, like Tinkercad Circuits but in 3D. Every part is modeled in Blender by a Python script at real-world size, then loaded into a three.js web app. There you plug parts into a breadboard, run jumper wires, and watch a real circuit simulation.

It runs entirely on your own PC: no account, no internet, no AI model and no tokens — including reading a circuit diagram from a picture. An account is optional and only adds cloud saving, sharing and the gallery; the simulator itself never asks you to sign in.

## What it can do

- **Build by hand** — drop parts onto a breadboard, legs snap into the holes, click two points to run a wire.
- **Simulate** — a real circuit solver (nodal analysis, the method SPICE uses) with voltages, currents, burnt-out parts, smoke, short-circuit warnings and moving current animation.
- **Simulation mode** — hides every reading and locks the circuit so you can only flip switches, like testing a real build.
- **Build from a diagram** — upload a picture of a schematic (or a Tinkercad export) and the app reads it and lays the circuit out on breadboards, wires and all.
- **Saved circuits** — 14 ready-made circuits (logic gates, adders, subtractors, 7-segment displays) that build with one click.
- **2D schematic view** — the same circuit drawn as a circuit diagram (symbols, designators, values, junction dots, ground symbols); wire and edit in either view and the other follows.
- **Local circuits** — save, rename, duplicate and reopen circuits in this browser (IndexedDB), no account needed.
- **Accounts and cloud saving** — optional sign-in with Google or email; circuits sync across devices and save automatically.
- **Real-time collaboration** — a share link with editor or viewer permission, live sync, and avatars of who is here.
- **Circuit gallery** — publish a circuit for everyone to see, search, like and copy.
- **21 parts** — from resistors and LEDs to logic chips, transistors, a motor and a servo.

![The new parts: a servo, a potentiometer, an NPN transistor switching a motor](docs/screenshots/new-parts.png)

## Requirements

| What | Needed for | Notes |
|---|---|---|
| **Windows 10 or 11** | everything | The launchers are `.bat` files and the diagram reader uses the OCR engine built into Windows. |
| **Python 3.9 or newer** (tested with 3.14) | the local server | Standard library only — nothing else to install to run the app. |
| **A browser with WebGL** (Edge, Chrome, Firefox) | the 3D view | three.js r170 is bundled in `web/vendor`, so no internet is needed. |
| `pip install opencv-python-headless pillow` | reading diagrams from pictures | One-time. numpy comes with OpenCV. Pillow draws the reference letters for the text reader. |
| **Blender 5.3** | rebuilding the 3D models | Optional — the models are already built and included. |

Nothing else is required: no GPU (software rendering works), no internet connection, no API keys. An account is only needed for cloud saving, sharing and publishing.

## Run it

**In a browser, nothing to install:** <https://yntcdd.github.io/CircuitForge3D/web/index.html>

Everything works there except **Build from diagram**, which needs the Python reader in `server.py`, so use `start.bat` for that.

Double-click **`start.bat`**. It starts the local server and opens <http://localhost:8000>.

Or from a terminal:

```
python server.py
```

Opening `web/app.html` directly does **not** work: browsers refuse to load 3D models and JavaScript modules from `file://`. If you don't need the diagram reader, any static server works too, for example `python -m http.server` inside `web/`.

The port can be changed by setting `PORT` before starting, for example `set PORT=9000` in the Command Prompt. Your circuit is saved in the browser automatically, and **Save file** / **Open** in the top bar export and import it as a `.json` file.

## Parts

| | Part | What it does |
|---|---|---|
| <img src="web/assets/thumbs/breadboard.png" width="110" alt="Breadboard"> | **Breadboard** | Full size: 60 columns, rows a–e and f–j, plus power rails. Up to 4 boards can be used at once. |
| <img src="web/assets/thumbs/arduino.png" width="110" alt="Arduino Uno"> | **Arduino Uno** | USB-powered 5 V board: D0–D13 and A0–A5, each switchable HIGH/LOW/floating, plus 5V, 3V3, GND and VIN pins. |
| <img src="web/assets/thumbs/battery.png" width="110" alt="9V battery"> | **9V Battery** | 9 V with 1.5 Ω inside, like a real one. |
| <img src="web/assets/thumbs/supply.png" width="110" alt="Power supply"> | **Power Supply** | Bench supply: 3.3, 5, 6, 9, 12, 20 or 24 V. The screen shows voltage and current. |
| <img src="web/assets/thumbs/isource.png" width="110" alt="Current source"> | **Current Source** | Pushes a set current (1 mA … 4 A) out of its + post. |
| <img src="web/assets/thumbs/led.png" width="110" alt="LED"> | **LED** | 5 mm, five colours. Burns out above 50 mA. |
| <img src="web/assets/thumbs/resistor.png" width="110" alt="Resistor"> | **Resistor** | Any value from 0.1 Ω to 10 GΩ: type a number and pick Ω, kΩ, MΩ or GΩ. The colour bands follow the value. Rated 0.25 W. |
| <img src="web/assets/thumbs/switch.png" width="110" alt="Slide switch"> | **Slide Switch** | Three legs: left, common, right. Click it to slide. |
| <img src="web/assets/thumbs/dipswitch.png" width="110" alt="Switch box"> | **Switch Box** | Four on/off switches in one blue box. Click a lever. |
| <img src="web/assets/thumbs/dipswitch8.png" width="110" alt="Long switch box"> | **Long Switch Box** | The same in red, with eight switches. |
| <img src="web/assets/thumbs/pushbutton.png" width="110" alt="Pushbutton"> | **Pushbutton** | Hold the mouse down on it to press. |
| <img src="web/assets/thumbs/pot.png" width="110" alt="Potentiometer"> | **Potentiometer** | 1 kΩ, 10 kΩ or 100 kΩ. The 3D knob is only a picture of the setting — turn it with the **Knob** slider in the side panel. |
| <img src="web/assets/thumbs/capacitor.png" width="110" alt="Capacitor"> | **Capacitor** | 100 µF. Blocks steady current; shows its voltage and stored charge. |
| <img src="web/assets/thumbs/diode.png" width="110" alt="Diode"> | **Diode** | 1N4001: conducts one way above 0.7 V. |
| <img src="web/assets/thumbs/buzzer.png" width="110" alt="Buzzer"> | **Piezo Buzzer** | Beeps when current flows from + to −. |
| <img src="web/assets/thumbs/npn.png" width="110" alt="NPN transistor"> | **NPN Transistor** | 2N2222 style. A small base current switches a much bigger one. |
| <img src="web/assets/thumbs/pnp.png" width="110" alt="PNP transistor"> | **PNP Transistor** | 2N3906 style. Switches the + side of a load. |
| <img src="web/assets/thumbs/motor.png" width="110" alt="DC motor"> | **DC Motor** | Spins when current flows. Swap the leads to reverse it. |
| <img src="web/assets/thumbs/servo.png" width="110" alt="Micro servo"> | **Micro Servo** | Three leads: ground, +5 V, signal. The horn follows the signal pin. |
| <img src="web/assets/thumbs/ic14.png" width="110" alt="Logic chip"> | **Logic Chip** | 14-pin 7400-series gates: NAND, NOR, NOT, AND, OR, XOR. |
| <img src="web/assets/thumbs/ic16.png" width="110" alt="74LS47 decoder"> | **74LS47 Decoder** | Turns a 4-bit number into the segments of a display. |
| <img src="web/assets/thumbs/sevenseg.png" width="110" alt="7-segment display"> | **7-Segment Display** | Common anode or cathode. Shows which digit is lit. |

## How to use

- Click a part in the list, then click the workplane or the breadboard to drop it. Legs snap into the holes.
- Drag parts to move them (dragging a breadboard moves everything plugged into it).
- **Rotating:** click a part and a **⟳** button appears above it. Click it for a quarter turn, or drag it to turn the part to any angle — hold **Shift** while dragging to snap to 15° steps. `R` also turns the selected part a quarter turn. A part whose legs no longer line up with the breadboard holes comes off the board and sits on the workplane.
- **Wires:** click a hole, a leg or a terminal, then click another one. Select a wire to change its colour.
- Hover a breadboard hole to see, in green, every hole it is connected to — and its voltage.
- Click a slide switch to flip it, or click a lever on a switch box. `Space` flips a selected slide switch.
- Select a part to change it in the side panel: LED colour, resistor value, supply voltage, potentiometer knob, and so on.
- **Any resistance:** a resistor (or a potentiometer's total) has a number box and a unit picker — type `4.7` and choose `kΩ`, or `2` and choose `GΩ`. The quick-value buttons are still there.
- `Delete` removes the selection. `Ctrl+Z` undoes, `Ctrl+Y` (or `Ctrl+Shift+Z`) redoes. `Esc` cancels.
- Camera: left-drag orbits, right-drag pans, scroll zooms. **Home view** resets it.

Top bar buttons: **Circuits** (this browser, your account, shared), **Share**, **Gallery**, **Simulate**, **2D schematic**, **Current flow** (animated current in the wires), **Readings** (labels above parts), **Dim lights** (dark room so LEDs stand out), **Dark mode** (dark interface and a dimmed room, remembered next time), **Save file** / **Open**, **Example** (battery → switch → resistor → LED), **Undo**, **Redo**, **Clear**, **Sign in**.

### Simulation mode

![Simulation mode with the 7-segment display showing 5](docs/screenshots/simulation.png)

Click **▶ Simulate** to try the circuit the way you would a real one:

- all readings are hidden: no labels above parts, no current animation, no voltages on hover, and the supply's screen shows only its set voltage;
- nothing can be moved, wired, rotated or deleted;
- only **slide switches, switch-box levers and pushbuttons** respond to a click. LEDs, the display, the motor and the buzzer react as usual;
- the camera, **Dim lights** and **Home view** still work.

Click **■ Stop simulation** or press `Esc` to go back to building.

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

The runner lives in [`web/js/arduino.js`](web/js/arduino.js) and the panel in [`web/js/code-panel.js`](web/js/code-panel.js).

### Jumper wires

Pick **Jumper Wire** in the Components palette to draw one flexible wire:

- choose any of 12 colors before or after drawing — select a wire and click a swatch in the side panel to recolor it at any time;
- click a pin or breadboard hole to start, click empty workspace to drop route **joints** as you go, and click the far end to finish — the wire stays electrically connected wherever it is routed;
- select a wire to show its route handles: drag the **orange joints** to bend it around parts and through tight spaces (hold **Shift** to lift them up or down), drag a **teal midpoint** to add another joint, or use **Add joint** / **Clear joints** in the inspector. Right-click a joint to remove it;
- joints are stored with the wire (`joints` in the circuit file), so shared, saved, copied and exported circuits keep their shapes. Every wire, including ones drawn the usual two-click way, can be given joints and recolored.

Older saves that contain the previous four-wire **Jumper Wire Set** part still load and simulate; the new palette entry replaces it with the single-wire tool.

## Saved circuits

![The saved circuits dialog](docs/screenshots/saved-circuits.png)

Click **📁 Saved circuits** and pick one. It is built on the breadboards for you, then flip the switch-box levers to try it.

| Group | Circuits |
|---|---|
| Logic gates | AND, OR, NOT, XOR, NAND, NOR, XNOR |
| Adders | Half adder, full adder |
| Subtractors | Half subtractor, full subtractor |
| Seven-segment displays | LEDs only, one switch per segment, 74LS47 decoder |

## Saving, accounts and sharing

**Circuits** in the top bar opens the circuit library with three tabs. Everything in it shows a thumbnail, the name and when it was last changed.

### This browser (no account)

Circuits are stored in the browser (IndexedDB, with `localStorage` as a fallback), so they survive a refresh or a closed tab. Rename, duplicate, export to a `.json` file, import a file, or delete. Nothing here needs an account or a network connection.

### My account (cloud)

Sign in with Google or an email and password. Circuits saved to the account are stored in Firestore, so they follow you to another device. The circuit you are working on saves automatically while you edit. Only you can open your private circuits.

When you sign in, circuits saved in the browser can be copied to the account with **Copy all to my account**.

### Shared with me

Press **Share** on a circuit saved in your account to switch on link sharing. Anyone who opens the link and signs in joins with the permission you chose:

| Role | Can do |
|---|---|
| Owner | everything, plus managing access, renaming and deleting the circuit |
| Editor | add, remove and change parts and wires |
| Viewer | look at the circuit and simulate it, but not change it |

Everyone editing sees each other's changes as they happen, and the avatars in the top bar show who is here. Edits are sent per part and per wire, so two people changing different things do not overwrite each other. **New link** makes every link handed out so far stop working, and **Stop sharing** removes everyone who joined. The permissions are enforced by the Firestore security rules, not only by the page.

### Circuit gallery

**Gallery** opens [`web/gallery.html`](web/gallery.html): published circuits with a thumbnail, title, creator and description, plus six built-in **Arduino board examples** (Blink, pushbutton-controlled LED, potentiometer PWM dimmer, traffic light, two-tone buzzer and Nano breathing LED). The built-in examples live in [`web/js/gallery_examples.js`](web/js/gallery_examples.js), appear even when the cloud is offline, and open in the simulator with their sketch editor running so the board is already blinking, dimming or beeping. Anyone can look, search, filter by category (Beginner, Intermediate, Advanced, Digital Logic, Analog Electronics) and sort by Recently added, Most popular or Trending — with or without an account. Signing in adds liking and copying a circuit to your account or to this browser. Press **Publish** on one of your own circuits to add it, and **Unpublish** to take it out again.

### 2D schematic view

**2D schematic** switches the same circuit to a circuit diagram: standard symbols with designators and values (R1 330 Ω, LED1, U1 7408 …), orthogonal wires with junction dots, and two shared rails. A power rail above the circuit is fed from the + side of the battery or supply and every power pin taps into it; a ground rail below the circuit is fed from its − side, carries a single ground symbol, and every ground pin taps into it. Both views read and write the same circuit data, so a part or a wire added in one view shows up in the other.

In the 2D view you can:

- **drag a symbol** to move it on the sheet — this moves the drawing only; the part stays where it is on the 3D breadboard;
- **press R** to turn the selected symbol a quarter turn;
- **click two pins** to join them with a wire in the circuit itself (pins that are already connected are refused);
- **click a wire** to select it, and **Del** to delete it;
- **scroll** to zoom and **right-drag** (or drag the empty sheet) to pan.

Parts that are joined only through the breadboard strips are drawn as plain lines with no wire to click — hover them to see *Joined by the breadboard*.

### Firebase setup

Accounts, cloud saving, sharing and the gallery use the Firebase project `circuitforge-3d-517302`.

1. In the [Firebase console](https://console.firebase.google.com) open the project, go to **Authentication → Get started**, and enable **Email/Password** and **Google**. Add `circuitforge-3d.web.app` (and `localhost`) under **Settings → Authorized domains**.
2. Publish the security rules and indexes:
   ```
   firebase deploy --only firestore:rules,firestore:indexes
   ```

Without step 1 the simulator, the 2D view and saving in the browser all still work; only sign-in is unavailable.

## Put it online (Google Cloud Run)
The repo has a [`Dockerfile`](Dockerfile), so Google Cloud Run can run the server and give it a public web address.
1. Make a Google Cloud project at https://console.cloud.google.com (needs a payment method; a small project normally stays in the free tier).
2. Install the Google Cloud CLI (https://cloud.google.com/sdk), then sign in: `gcloud auth login`
3. In this folder run:
   ```
   gcloud run deploy circuitforge --source . --region us-central1 --allow-unauthenticated --project YOUR-PROJECT-ID
   ```
   After a few minutes it prints a link like `https://circuitforge-xxxx.run.app`.

Differences from running it on Windows:
- The server listens on `HOST=0.0.0.0` (set in the Dockerfile) so visitors can reach it. `start.bat` still only lets this PC in.
- Linux has no Windows OCR, so words on diagrams are read with **Tesseract** (installed in the Dockerfile), and the short-label reader uses the free Liberation and DejaVu fonts. Diagram reading may come out a little differently than on Windows; test your diagrams after deploying.
- [`.gcloudignore`](.gcloudignore) keeps the upload small (it leaves out the Blender files, `.git` and other folders the app doesn't use).

### Short address (Firebase)

`firebase.json` serves the static site in `web/` from Firebase Hosting's CDN at **https://circuitforge-3d.web.app**, and rewrites `/api/**` (the diagram reader) to Cloud Run. Deploy the web files with `firebase deploy --only hosting`; deploy the Python server with `gcloud run deploy` when its code changes.
To set it up again: `firebase login`, `firebase projects:addfirebase circuitforge-3d-517302`, `firebase hosting:sites:create circuitforge-3d`, then `firebase deploy --only hosting`.

## Build a circuit from a diagram

![The build-from-diagram dialog](docs/screenshots/build-from-diagram.png)

1. Click **📷 Build from diagram**, then drop in, choose, or paste (Ctrl+V) a photo or screenshot of a schematic.
2. Click **Build it**. A Python script ([`schematic_reader.py`](schematic_reader.py)) reads the picture itself — **no AI model, no account, no tokens, no internet**. It finds the component outlines, the pins where wires touch them, and traces which pins share a wire, then returns a *netlist*: which parts the diagram has and which pins are wired together.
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

**Any clean schematic** ([`schematic_generic.py`](schematic_generic.py)) — like a textbook nodal-analysis problem or a Tinkercad *Schematic view* screenshot:

- resistors drawn as a zigzag (any direction) or a small empty box
- batteries / cells (stacked long-short plates; the long plate is +)
- capacitors (two equal plates), ground symbols
- voltage sources and current sources (a circle, two overlapping circles, or a box with circles inside). A value ending in **A** makes it a current source, **V** a voltage source. The `+` / `V+` mark beside a lead decides which way it pushes; the current comes out of +.
- diodes and LEDs (a triangle with a bar; arrows next to it make it an LED), also when the wire is drawn straight through the triangle
- toggle switches (two small rings with a lever between them); a switch drawn open is built switched off
- chips: a box with 14 or 16 pins. A part number written on or next to it (7400, 7408, 74LS47 …) picks the chip; with no number a 14-pin box becomes a 7408 (change it in the side panel). Pins are counted like a real chip (down the left side, up the right), and **VCC** / **GND** written inside the box put the power pins where they are drawn.
- wires: a dot joins crossing wires; two wires crossing **without** a dot are not connected (the usual schematic rule)
- values printed next to parts: `2Ω`, `4.7k`, `20V`, `4A`, `100uF`. Node names like **V1**, **V2** become the names of those connections.
- Text is read in two ways: the OCR built into Windows for longer words, and [`glyph_reader.py`](glyph_reader.py), a small template matcher that compares each letter with the same letter drawn in the fonts on this PC (it catches short labels like "4A" or "V+" that Windows skips). It also tells Ω from 0: an Ω has no closed hole.
- A circuit with no LEDs or chips is treated as a *textbook* circuit: its parts are ideal (resistors never overheat, sources have no current limit), so problems with 20 V and 4 A work. **Hover any hole or leg to see its voltage** (measured from the − of the main source).

  Example: the 20 V / 4 A two-node circuit builds as 4 resistors, a 20 V supply and a 4 A current source, and the app shows V1 = 20.78 V and V2 = 30.65 V, the same as solving it by hand.

**74LS47 → 7-segment display** ([`schematic_reader.py`](schematic_reader.py)), drawn as a logic symbol: an IC box with 7 pins down each side, VCC on top and GND below; a 7-segment display with inputs a–g; one resistor per segment; inputs A–D on the decoder. Pin order follows the 74LS47 symbol (left: 7, 1, 2, 6, 4, 5, 3; right: 13, 12, 11, 10, 9, 15, 14; VCC 16; GND 8). Resistor values are used if printed; otherwise 330 Ω. The display is common anode unless the word "cathode" appears.

Both readers need a clean, straight-on picture with dark lines on a light background (a screenshot works best; a PNG with a see-through background is fine). Pushbuttons, potentiometers and buzzers are not read from pictures yet (use a Tinkercad `.brd` file for those). If a part isn't recognised, the reader says what it couldn't find instead of guessing.

### Tinkercad circuits

- **Exact copy (best):** in Tinkercad Circuits click **Export → Download for Eagle (.brd)** and choose that file in the dialog. It lists every part and every connection, so nothing has to be read from a picture ([`tinkercad_import.py`](tinkercad_import.py)). Parts CircuitForge doesn't have yet (an Arduino, sensors, relays …) are listed as "not built". *Note: the importer follows the Eagle .brd file format; it was tested with a hand-made .brd file, not yet with a real Tinkercad download — if a part comes out wrong, the build message says which.*
- **From a picture:** switch Tinkercad to **Schematic view** and screenshot it. A screenshot of the normal breadboard view is refused with a message, because a colourful 3D-looking breadboard can't be traced reliably.

| Tinkercad part | CircuitForge part |
|---|---|
| Resistor, LED, Slide switch, Pushbutton, Potentiometer, Capacitor (polarized or not), Diode, Piezo, 9V battery, Power supply, 7-segment display, 74HC00/02/04/08/32/86, 7447 | the matching part |
| Current source (textbook diagrams) | Current source |
| Arduino / micro:bit, motors, servos, sensors, transistors, relays, ICs not listed above | not built yet (listed in the build message) |

**Try the sample:** click **Try the sample: 74LS47 → 7-segment**. It builds the decoder circuit (74LS47 driving a common-anode display through 7 × 330 Ω resistors) from a netlist stored in the app. Flip the four switches to count from 0 to 9 in binary.

*(Optional experiment: the server still contains two model-based readers — `DIAGRAM_BACKEND=local` with Ollama, or `claude` with an API key. The built-in reader is the default and the only one needed.)*

## The physics (`web/js/sim.js`)

The simulator uses nodal analysis, the same core method real circuit simulators (SPICE) use. The breadboard's internal strips and rails join holes into connected groups called "nets".

- **9V battery:** 1.5 Ω internal resistance
- **LED:** turn-on voltage of 1.8 V (red) up to 3.0 V (blue/white); current flows one way only; **burns out above 50 mA**
- **Resistor:** rated for 0.25 W; warns and smokes if it gets hotter than that
- **Slide switch:** the middle pin connects to the left or right pin
- **Bench power supply:** set it to 3.3, 5, 6, 9, 12, 20 or 24 V (or any value from a diagram); the screen shows the voltage and current
- **Current source:** pushes a set current (1 mA … 4 A) out of its + post and changes its own voltage to do it. It is added to the nodal equations as a current injected into a node — the textbook way.
- **Diode (1N4001):** conducts one way above 0.7 V; burns out above 1 A
- **Capacitor:** blocks steady (DC) current; the app shows its voltage and stored charge (Q = C × V) once charged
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

## Rebuild the 3D models in Blender

Double-click **`build_models.bat`**, or run:

```
"C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --factory-startup --python blender\build_parts.py
```

The upgraded catalogue models (sensor modules, displays, development boards, transformer, inductor, motors, displays, jumpers, etc.) are built by [`blender/build_catalog_upgrade.py`](blender/build_catalog_upgrade.py):

```
"C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --factory-startup --python blender\build_catalog_upgrade.py
```

Add `-- --only=inductor,transformer --no-thumbs` after `--python blender\build_catalog_upgrade.py` to rebuild only chosen parts without re-rendering thumbnails.

This regenerates:

- `web/assets/models/*.glb` (the 3D models)
- `web/assets/models/parts.json` (where every breadboard hole is and which holes are connected)
- `web/assets/thumbs/*.png` (Eevee renders for the parts list)
- `blender/circuit_parts.blend` (open it to look at or tweak the parts)

Units: 1 Blender unit = 2.54 mm, the spacing between breadboard holes. That's why the legs always line up with the holes. Every pin is an empty with a `pin` property, and moving parts (switch slider, DIP levers, button plunger, knob, motor rotor, servo horn) are empties with a `role` property — the app finds them by name.

## Project layout

```
circuitsimulation/
├─ start.bat                  start the server and open the app
├─ build_models.bat           rebuild the 3D models with Blender
├─ server.py                  local web server + POST /api/diagram
├─ schematic_reader.py        74LS47 → 7-segment diagram reader
├─ schematic_generic.py       general schematic reader
├─ glyph_reader.py            letter/number template matcher
├─ tinkercad_import.py        Tinkercad .brd importer
├─ tools/ocr_windows.ps1      OCR with the engine built into Windows
├─ blender/
│  ├─ build_parts.py          builds every part, exports GLB + thumbnails + parts.json
│  └─ circuit_parts.blend     all the parts, laid out
├─ web/
│  ├─ index.html, app.html    landing page and editor
│  ├─ style.css, landing.css  styles
│  ├─ gallery.html            the circuit gallery page
│  ├─ js/main.js              3D view, placing, wiring, simulation, side panels
│  ├─ js/sim.js               circuit solver and part specifications
│  ├─ js/autobuild.js         lays a netlist out on breadboards
│  ├─ js/saved_circuits.js    the ready-made circuits
│  ├─ js/gallery-page.js      gallery page: search, filters, sorting, likes, copying
│  ├─ js/gallery_examples.js  built-in Arduino gallery examples with sketches
│  ├─ js/schematic/           the 2D schematic view (symbols, drawing, editing, thumbnails)
│  ├─ js/platform/            accounts, cloud and local saving, collaboration, gallery, dialogs
│  ├─ assets/models/          *.glb models and parts.json
│  ├─ assets/thumbs/          part thumbnails
│  ├─ vendor/three/           three.js r170 (bundled)
│  └─ vendor/firebase/        the Firebase SDK functions the app uses (bundled)
├─ firestore.rules            who may read and write each circuit
├─ firestore.indexes.json     the indexes the gallery and sharing queries need
└─ docs/screenshots/          the pictures used in this README
```

## Troubleshooting

| Problem | Fix |
|---|---|
| The page stays blank or the 3D view is empty | Open it through `start.bat`, not by double-clicking `index.html`. Check that the browser has WebGL (hardware acceleration) switched on. |
| "The diagram reader is not available" | Run `pip install opencv-python-headless pillow`, then restart the server. |
| Port 8000 is already in use | Start it on another port: `set PORT=9000`, then `python server.py`, and open <http://localhost:9000>. |
| The reader cannot find a part on my picture | Use a clean, straight-on screenshot with dark lines on a light background. The build message lists what it could not read. |
| The build message reports crossings or wires under a part | The layout could not avoid them; the message says how many. Move the parts or add a board by hand. |
| "Sign in" does nothing, or says the cloud is not available | Firebase Authentication is not switched on for the project yet — see [Firebase setup](#firebase-setup). Saving in this browser still works. |
| A shared link says you have no access | The link was replaced or sharing was stopped. Ask the owner for a new link. |

## License

MIT License — Copyright (c) 2026 Michael Zhang

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
