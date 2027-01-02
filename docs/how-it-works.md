# How Circuit Dynamix works

[Back to the README](../README.md)

This page explains what happens inside the project: what it is built with, how the current is calculated and drawn, and what changes when you switch modes. To learn how to *use* the app, read [the guide](guide.md). To run or publish it, read [Running and changing it](development.md).

1. [The short version](#the-short-version)
2. [What it is built with](#what-it-is-built-with)
3. [What a circuit is to the computer](#what-a-circuit-is-to-the-computer)
4. [How the current is calculated](#how-the-current-is-calculated)
5. [How the moving current is drawn](#how-the-moving-current-is-drawn)
6. [How the 3D picture is drawn](#how-the-3d-picture-is-drawn)
7. [How Arduino code runs](#how-arduino-code-runs)
8. [Modes and views](#modes-and-views)
9. [Game controllers](#game-controllers)
10. [Saving, accounts and working together](#saving-accounts-and-working-together)
11. [Diagrams and the robot](#diagrams-and-the-robot)
12. [How it gets online](#how-it-gets-online)
13. [What it leaves out](#what-it-leaves-out)
14. [Where to find things in the code](#where-to-find-things-in-the-code)
15. [Words used here](#words-used-here)
16. [Changes](#changes)

## The short version

The app keeps one list of parts and one list of wires. Each time something changes, it works out which pins are connected, turns the circuit into equations, and solves them for every voltage and current. The 3D view then shows the answer as glowing LEDs, turning motors and yellow beads moving along the wires.

```mermaid
flowchart LR
  A[You change something] --> B[Find which pins<br>are connected]
  B --> C[Turn parts<br>into equations]
  C --> D[Solve for voltages<br>and currents]
  D --> E{Did a chip or<br>transistor switch?}
  E -- yes --> C
  E -- no --> F[Give each part<br>its readings]
  F --> G[Draw lights, motion<br>and beads]
```

All of this runs in your browser. The simulation needs no server.

## What it is built with

| Piece | What it does here |
|---|---|
| **HTML, CSS and JavaScript** | The whole app. It uses plain JavaScript modules, with no framework such as React and no build step: the browser runs the files as they are written. |
| **three.js** (r170) | Draws the 3D scene with WebGL, the browser's way of using the graphics card. |
| **Blender** | Makes the 3D models. Python scripts in `blender/` build each part and export it as a `.glb` file. |
| **Firebase** | Accounts (Authentication), circuits saved online (the Firestore database) and the website itself (Hosting). |
| **Python** | `server.py` serves the app on your own computer and reads pictures of circuit diagrams. Online, it runs on Google Cloud Run. |
| **WebRTC** | Voice chat, sent straight from one browser to another. |
| **Service worker** | Lets the editor open without internet. |

The circuit solver, the Arduino language translator and the schematic drawing were written for this project.

```mermaid
flowchart TB
  subgraph Browser
    UI[Editor<br>main.js] --> SIM[Circuit solver<br>sim.js]
    UI --> THREE[3D view<br>three.js]
    UI --> INO[Arduino code<br>sketch.js, arduino.js]
    UI --> SCH[Schematic view<br>schematic/]
    UI --> SES[Saving<br>platform/session.js]
    SES --> LOC[(This browser)]
  end
  SES --> FS[(Firestore:<br>accounts, circuits, gallery)]
  UI -- picture of a diagram --> PY[server.py:<br>diagram reader]
```

## What a circuit is to the computer

A saved circuit is plain text (JSON). This is a battery with one wire:

```json
{
  "version": 3,
  "parts": [
    { "id": 1, "type": "breadboard", "x": 0, "z": 0, "rot": 0, "props": {} },
    { "id": 2, "type": "battery", "x": -42, "z": 0, "rot": 0, "props": {} }
  ],
  "wires": [
    { "id": 3, "a": { "kind": "pin", "part": 2, "pin": "pos" },
              "b": { "kind": "hole", "board": 1, "hole": "a5" }, "color": "#e53935" }
  ]
}
```

- **`type`** says which part it is, and **`x`, `z`, `rot`** say where it stands and which way it is turned (in quarter turns).
- **`props`** holds its settings, such as a resistor's ohms, an LED's color or an Arduino's sketch.
- A wire only stores its **two ends**. An end is either a hole in a breadboard or a pin of a part.

The 3D view, the 2D view, the schematic, undo, saving and sharing all use this same data. That is why a change in one view appears in the others.

One unit of distance is 2.54 mm, the space between two breadboard holes. The models use the same unit, so legs line up with the holes.

## How the current is calculated

`runSim()` in [`main.js`](../web/js/main.js) does this work with the solver in [`sim.js`](../web/js/sim.js). It uses **nodal analysis**, the same core method as SPICE, the simulator engineers use.

### Step 1: find what is connected

On a real breadboard, metal strips join the holes in each half-row and along each rail. The app puts everything that touches into one group, called a **net**:

- the holes of one strip or rail;
- a hole and the leg plugged into it.

It uses a method called *union-find*, which merges groups quickly. A jumper wire is not merged. It counts as a tiny resistor of 0.001 Ω between two nets, because that lets the app know how much current flows through each wire. The moving beads need that number.

### Step 2: turn every part into simple pieces

Every piece in the solver has the same form: a voltage **E** in series with a conductance **G** (1 ÷ resistance) between two nets, *a* and *b*. Its current is:

> **i = G × (V<sub>a</sub> − V<sub>b</sub> − E)**

With E = 0 this is Ohm's law, I = V ÷ R. Most parts fit this form:

| Part | E | Resistance |
|---|---|---|
| Wire | 0 | 0.001 Ω |
| Closed switch | 0 | 0.05 Ω |
| Open switch | not in the circuit at all | |
| Resistor | 0 | its value |
| 9 V battery | 9 V | 1.5 Ω inside it |
| Red LED | 1.8 V | 15 Ω, one way only |
| DC motor | 0 | 12 Ω |
| Arduino pin set HIGH | 5 V | 40 Ω |

The values are in `SPECS`, at the top of `sim.js`.

### Step 3: write and solve the equations

Kirchhoff's current law says the current flowing into a net equals the current flowing out. That gives one equation per net, with the net's voltage as the unknown. The app puts them in a table (a matrix) and solves it with **Gaussian elimination**, the same way you solve simultaneous equations by hand: remove one unknown at a time, then work backwards.

In a large circuit almost every place in that table is empty, because a net only touches a few others. The app keeps only the filled places, and removes the nets with the fewest neighbours first. It remembers that order for the next time. This is what lets a circuit with hundreds of transistors answer within a few hundredths of a second.

Each net also gets an extremely small leak (0.000000001 siemens), so pieces that are not connected to anything still have an answer.

### Step 4: decide which LEDs conduct

An LED or diode lets current through one way only, and only above its turn-on voltage. The solver starts from what conducted the last time, or with all of them off. After each solution it checks:

- Is current being pushed backwards through one that is on? Turn it off.
- Is there enough voltage across one that is off? Turn it on, then solve again.

At first it switches all of them that are wrong at once. If that does not settle, it goes on one at a time. It stops when nothing changes.

### Step 5: chips and transistors

A chip's output depends on its inputs, and its output may change those inputs. So the app solves, lets every chip, transistor, relay and sensor look at its pins, and solves again if any of them switched. It tries at least 16 times before it gives up, and more often in a circuit with many transistors or chips, because a change goes through one of them per try. Chips that react to a pulse, such as counters and memory chips, all look at the same moment, once everything else has settled.

Transistors and logic chips go on from the state they had. That is how two transistors that hold each other can remember something, as in the calculator.

### The machines that count

The gallery has adders and subtractors from one to eight bits, three ALUs (the part of a processor that calculates) and a calculator, all from single transistors, and two small processors from chips.

- [`logic.mjs`](../tools/gallery/logic.mjs) describes each circuit as a list of parts and the nets they join.
- [`boards.mjs`](../tools/gallery/boards.mjs) places the parts on as many breadboards as needed and adds the wires. It then follows the metal to check that it is the circuit that was asked for.
- `node tools/gallery/build.mjs` tidies the wires in the app, checks each circuit and takes its picture.

**The calculator** has 206 transistors. A key joins a row to a column of the keypad. Transistors turn that into a number, and pairs of transistors remember it. To subtract, every bit of the second number is turned around. If the answer is below zero, it is turned back and the minus lights. From ten on, a 1 lights in front.

**The processors** do one step in two halves of a clock pulse. When the clock goes up, the instruction register takes the switches of the current step. When it goes down, the adder's answer goes into the accumulator and the step counter moves on.

### A worked example

A 9 V battery, a 330 Ω resistor and a red LED in one loop:

> I = (9 V − 1.8 V) ÷ (330 Ω + 1.5 Ω + 15 Ω) = 7.2 ÷ 346.5 = **20.8 mA**

These are the solver's own results for that loop:

| Resistor | LED current | What you see |
|---|---|---|
| 330 Ω | 20.8 mA | bright |
| 1 kΩ | 7.1 mA | dimmer |
| 10 kΩ | 0.7 mA | very dim |
| none | 436 mA | it burns out, since the limit is 50 mA |
| 330 Ω, LED backwards | 0 mA | dark |

### Capacitors, blinking and time

Most circuits settle at once, so they are solved once per change. A capacitor is different, because its voltage depends on what happened before.

The app moves such a circuit forward in small time steps, normally up to 8 ms each. In every step, a capacitor acts as a small battery that holds its last voltage, with a resistance of *step time ÷ capacitance*. After the step, its new voltage is stored for the next one. This is the *backward Euler* method. It makes RC delays and 555 timers work without any special blinking code.

- If nothing changes any more, the clock sleeps to save power.
- If something switches more than 16 times a second (8 blinks), the steps shrink to 2 ms and the picture shows the average, because your eye could not follow it either.
- The clock uses at most about 6 ms of each frame, so a large circuit does not freeze the page.

### Burning out

After solving, each part is compared with its limits: [`burn.js`](../web/js/burn.js) for most parts, and `main.js` for LEDs, displays and fuses. An LED burns out above 50 mA. A burnt part leaves the circuit and everything is solved again. When there are capacitors, too much current must last 0.12 seconds to do damage, so the short rush into an empty capacitor does not count.

## How the moving current is drawn

The yellow beads show the solved current of each wire. [`flow.js`](../web/js/flow.js) moves them, and `updateFlow()` in `main.js` draws them.

- **Direction:** from + to −, called *conventional current*. In a real wire, electrons move the other way.
- **Speed:** more current means faster beads, but not in proportion. The app uses a logarithm, so both 1 mA and 1 A are easy to see:

  > speed = 1.6 + 2.4 × log₁₀(1 + milliamps), and never above 16

  | Current | Bead speed |
  |---|---|
  | 1 mA | 2.3 |
  | 20 mA | 4.8 |
  | 100 mA | 6.4 |
  | 1 A | 8.8 |

- **When they appear:** above 0.2 mA. In a circuit that blinks by itself they appear from 0.005 mA, so you can see the tiny timing currents.
- **Spacing:** each wire holds a whole number of beads, about 4 units apart. Wires with the same current move in time with each other, so a bead leaving one wire seems to continue in the next.
- **Glow:** the wire itself glows more with more current.
- **Blinking circuits:** the beads use the average current over one whole blink, so they run smoothly.

The beads show how much current flows and which way. They are not real electrons, which drift far more slowly.

## How the 3D picture is drawn

`animate()` in `main.js` runs before every new frame, usually 60 times a second. It:

1. moves the clock of circuits with capacitors;
2. moves each part towards its reading: LED brightness, motor speed, servo angle, display digits;
3. moves the beads, the smoke and the camera;
4. draws the scene, adds a soft glow around bright things (*bloom*), and puts the labels on top.

Solving and drawing are separate. A circuit without capacitors or changing code is not solved again in every frame, only drawn.

Each part is a `.glb` model with named points for its pins and named moving pieces, such as a knob or a motor shaft. [How to make each part](making-parts.md) describes them.

## How Arduino code runs

```mermaid
flowchart LR
  A[Your sketch<br>C++ text] --> B[sketch.js<br>translates it to JavaScript]
  B --> C[arduino.js<br>runs setup, then loop]
  C -- digitalWrite --> D[Pin modes change]
  D --> E[The circuit is<br>solved again]
  E -- analogRead, digitalRead --> C
```

1. **Translate:** [`sketch.js`](../web/js/sketch.js) reads the sketch and writes JavaScript that behaves the same. It keeps the Arduino's rules: on an Uno an `int` has 16 bits and wraps around, and `7 / 2` is `3`. A mistake is reported with its line number.
2. **Run:** [`arduino.js`](../web/js/arduino.js) runs `setup()` once and `loop()` again and again. `delay(1000)` waits one real second. The sketch pauses often, so the page never freezes.
3. **Write to pins:** `digitalWrite(13, HIGH)` turns pin 13 into a 5 V source with 40 Ω. LOW connects it almost directly to GND. An input hardly takes any current.
4. **Read from pins:** `digitalRead` and `analogRead` use the voltage the solver found on that pin.

`analogWrite` really switches a pin on and off very quickly. Here the pin gives the average voltage instead. Motor drivers are told how much of the time the pin is on.

Several boards can each run their own sketch at the same time.

## Modes and views

Two separate choices decide what you see. The **mode** says whether the power is on. The **view** says how the circuit is drawn. You can simulate in any view.

### Building and simulating

```mermaid
stateDiagram-v2
  direction LR
  [*] --> Building
  Building --> Simulating: Simulate
  Simulating --> Building: Stop or Esc
```

| | Building | Simulating |
|---|---|---|
| Batteries, supplies and boards | off | on |
| Moving, wiring and deleting | allowed | blocked |
| Switches, buttons and knobs | can be set | work by hand |
| Arduino sketches | stopped | running |
| Cars and drones | stand still | drive and fly |
| Capacitors | empty | charge and discharge |

`setSimMode(on)` in `main.js` makes the switch. When you press **Simulate**, it:

1. cancels anything half finished, such as a wire you were drawing, and clears the selection;
2. sets `simMode` to true and adds the class `sim` to the page, which changes the buttons and panels through CSS;
3. gets the cars, the drones and the remote control ready;
4. starts the sketch of every board;
5. calls `runSim()`, which now includes the batteries, and redraws the schematic.

Stopping does the reverse: vehicles return to their places, sketches stop, and the circuit is solved without power. No parts are added or removed by either switch. While you build, `runSim()` leaves out the power sources, which is why nothing lights up.

### The views

| View | What it is | What happens when you switch |
|---|---|---|
| **3D** | The normal view | Your last camera position comes back |
| **2D** | The same 3D scene seen from straight above | The 3D camera position is stored, turning is locked, the lens is changed so things look flat, and shadows and glow go off |
| **2D schematic** | A circuit diagram with standard symbols | A separate drawing (SVG) is laid over the 3D scene |
| **Split** | The board and the schematic side by side | Both are shown, and you can drag the bar between them |

`setBench('3d' | 'flat' | '2d')` switches the first three, and `setSplit(on)` opens the split view. Neither changes the circuit. They only change what is drawn, so switching back and forth is always safe.

The schematic is made from the same parts and wires. [`layout.js`](../web/js/schematic/layout.js) works out which pins are joined, arranges the symbols, and draws the lines with square corners. Moving a symbol there only changes the drawing. Joining two pins there adds a real wire.

### Other modes

| Mode | What it does | Where |
|---|---|---|
| **Animate** | Borrows the scene to show the circuit being built, by falling parts, the robot or the drone. Gives the scene back when you press Done. | `animate.js`, `robot.js` |
| **Placing and wiring** | Short modes while you hold a new part or draw a wire. `Esc` cancels them. | `cancelModes()` in `main.js` |
| **Looking only** | For people who may not edit a circuit. They can turn the camera and simulate. | `readOnly` in `main.js` |
| **Dark mode** | Changes the colors and dims the room. Kept in this browser. | `applyDark()`, `dark.js` |
| **Debug** | Looks for loose wires and parts that cannot work, and says why. | `debug.js` |

## Game controllers

An Xbox or PlayStation controller works by USB or Bluetooth. Windows connects it, and the browser hands it to the page through its built-in Gamepad API. There is nothing to install, and nothing to add to the Arduino code.

[`gamepad.js`](../web/js/gamepad.js) reads the sticks and buttons once per frame. The browser only shows a controller to the page after you press a button on it. What the sticks do then depends on the circuit:

- **Building:** the left stick moves a yellow pointer that sends the same events as a mouse, so it can click and drag everything. The right stick turns the camera.
- **Simulating with an RC receiver that is wired up:** the sticks become the remote control of the car or drone.

### The border of the table

A car or drone cannot leave the table. Near the edge a red wall of hexagons begins to glow. At the edge the vehicle stops, a ring runs over the wall and the screen gets a red rim. A drone bounces off a little, and has the same limit above it, 70 units high. The rim goes away when you stop pushing. The distance sensors of the car do not see the wall, because it is only light. All of this is in `web/js/drive.js`.

### From the stick to the wheels

| Step | What happens | Where |
|---|---|---|
| 1 | The browser gives each stick as a number from -1 to 1. Very small movements are ignored. | `readPad()` in `gamepad.js` |
| 2 | The number becomes a channel from 0 to 100 %, with 50 % as the middle. | `steer()` in `drive.js` |
| 3 | The RC receiver part puts that on its channel pin as 0 to 5 V, so the middle is 2.5 V. | `rcreceiver` in `more-parts.js` |
| 4 | A wire carries the voltage to an analog pin of the Arduino. | the circuit solver |
| 5 | The sketch reads it with `analogRead()`, from 0 to 1023 with about 512 as the middle, and sets the motors. | your Arduino code |

So the sketch never knows there is a controller. It only sees a voltage, and the on-screen sticks and the keyboard work the same way. Without an RC receiver wired to the Arduino, or without a sketch that reads it, the controller cannot drive anything.

| Channel | Car | Drone |
|---|---|---|
| `CH1` | Left stick, sideways: steer | Right stick, sideways |
| `CH2` | Right and left trigger: forwards and backwards | Right stick, forwards and back |
| `CH3` | Not used | Left stick, up and down |
| `CH4` | Not used | Left stick, sideways: turn |

This is a simplification. A real receiver usually sends pulses of 1 to 2 milliseconds, which a sketch reads with `pulseIn()`, and a real controller would not reach the Arduino through the browser.

## Saving, accounts and working together

- **Undo:** before each change, the app stores the whole circuit as text. Undo loads the last one. It keeps 80 steps.
- **Draft:** 0.3 seconds after a change, the circuit is saved in this browser, so closing the tab does not lose it.
- **Saved circuits:** a circuit saved in this browser or in your account saves itself about 0.7 seconds after you stop changing it, and at least every 2 seconds while you keep going. If the internet drops, it tries again every 8 seconds.
- **Online:** in Firestore, every part and every wire is its own small record. Only the records that changed are sent, so two people can work on different parts of one circuit at the same time.
- **Live changes:** Firestore tells every open browser about a change. The app waits until you finish dragging, checks the new data, and then loads it.
- **Safety:** [`firestore.rules`](../firestore.rules) decides on Google's side who may read or write each record. Anything that arrives is also checked in the browser before it is loaded.
- **Voice:** sound goes directly between browsers. Firestore only carries the short messages they need to find each other.

The database code is kept in `web/js/platform/`, apart from the simulator. The simulator also works with no account and no cloud.

### Signing in with Google

Google's sign-in window says "to continue to circuitdynamix.com". That name comes from `authDomain` in `web/js/platform/config.js`. The address must also be allowed in the Google Cloud console, under **Google Auth Platform > Clients**. Google shows the name "Circuit Dynamix" there only after it has verified the site; until then it shows the address. [`privacy.html`](../web/privacy.html) tells visitors what is saved about them, and Google requires that page.

### The admin page

Anyone can type the address of this page, so the address is not what protects it. Two things do:

1. **The database** is the real lock. `firestore.rules` gives the admin data only to accounts in the `admins` collection, and nobody can add themselves to it. Somebody who downloads the page gets an empty form and no data.
2. **The page stays blank** until the database has said that the visitor is an admin. Everyone else is sent to the home page straight away (`web/js/admin-page.js`).

`/admin` leads to the same page. Search engines are told to leave it out, and other sites cannot show it inside a frame (`firebase.json`). The weakest point left is the admin's own Google account, so that account should use 2-step verification.

`admin.html` is for the people who run the site. It lists everyone with an account, every circuit saved online and the gallery comments. Under **People** each person has three buttons:

| Button | What it stops | When it ends |
|---|---|---|
| **Mute** | Comments, chat and voice | When an admin clicks Unmute |
| **Time out** | The same, and also liking, publishing, joining and saving online | By itself, after 10 minutes, 1 hour, 1 day, 1 week or 30 days |
| **Ban** | The same as a time-out | When an admin clicks Unban |

Each one is a document in the `restrictions` collection, named after the person's user ID. `firestore.rules` checks it on every write, so changing the page in the browser does not get around it. Only admins can write there, and an admin cannot be muted or banned.

The person sees a message with the reason (`web/js/platform/standing.js`). They can still look around, build, save files on their own computer and delete their own things. A ban is for one account: somebody can still make a new account, or open a share link as a guest.

## Diagrams and the robot

**A picture of a diagram** is sent to `server.py`. Python code finds the lines, symbols and words, and returns a *netlist*: a list of parts and which pins are joined. [`autobuild.js`](../web/js/autobuild.js) then places the parts on breadboards and adds the wires. By default this uses image processing, not AI.

**The look of the robot:** in light mode the robot and the drone are silver with yellow. In dark mode the robot is yellow and the drone is white (`web/js/robot-figure.js`).

**The robot** follows written rules. [`robot-words.js`](../web/js/robot-words.js) mends spelling and turns everyday ideas, such as "christmas lights", into parts, colors and a light pattern. [`robot-builder.js`](../web/js/robot-builder.js) looks for words it knows, such as "button", "red LED" or "hotter than 25", chooses the parts, and uses the same `autobuild.js` to lay them out. [`robot-code.js`](../web/js/robot-code.js) writes the Arduino code. For something too big to put together, it picks the closest gallery project.

**Every part in the parts list** is in [`robot-parts.js`](../web/js/robot-parts.js), with the names people use for it. Each part is used in one of these ways:

| In `robot-parts.js` | What the robot does with it |
|---|---|
| `SENSE` | Sensors. The robot wires one to the Arduino and writes code that reads it, so it can control LEDs, a buzzer, a servo, a pump or a screen. |
| `STANDIN` | Parts that do the job of a basic one, such as a tilt switch for a button, a pump for a motor, or an ESP32 for the Arduino. |
| `SIMPLE`, `SKETCH` | Parts shown in a small circuit of their own, such as a logic chip or a motor driver. They cannot be combined with other parts of the sentence, and the robot says so. |
| The rest | Modules that are only powered, and boards that are only put on the table. |

Asked "what is a relay?", the robot answers with the texts from [`parts-guide.js`](../web/js/parts-guide.js). When you add a part to the parts list, add it to `robot-parts.js` too.

The fine print under the message box says that the robot only understands some things, that it makes mistakes when you ask for something complicated, which AI it uses, and that what you type stays on the computer. On a phone only the warning stays under the box; the rest scrolls with the chat. If the model ever changes, change that text too (`about` in `robot-chat.js`, and both files in `web/js/i18n`).

**The chat with the robot** adds an optional small AI, Qwen3.5-2B, which runs in the browser on the graphics chip. It never draws a wire or writes code. It only fills in a short form, and the same written rules build from that form:

1. [`robot-chat.js`](../web/js/robot-chat.js) is the window. It writes the answers about what was built itself, from the parts that are really on the table.
2. [`robot-agent.js`](../web/js/robot-agent.js) decides what a sentence means. Plain commands such as "undo" or "remove the buzzer" need no AI. For the rest it asks the AI for a form such as `{"do":"change","colors":["blue"],"speed":"faster"}`, then corrects what the sentence plainly contradicts. Requests for wall power are refused before the AI sees them.
3. [`robot-brain.js`](../web/js/robot-brain.js) downloads, starts, stops and removes the model with [WebLLM](https://github.com/mlc-ai/web-llm), in a worker so the page does not freeze. The engine is our own copy in `web/vendor/webllm`, built by `tools/webllm-bundle`.
4. The `bench` object in [`main.js`](../web/js/main.js) is all the agent can touch: look, build, write code, simulate, check and undo.

Without the AI, steps 1, 2 and 4 work the same with the rules alone.

## How it gets online

1. `node tools/stamp.mjs` gives each script and style file a version made from its content, so browsers never mix old and new files. It also lists the files needed offline.
2. `firebase deploy --only hosting` sends the `web/` folder to Firebase Hosting.
3. Requests to `/api/` are passed on to the Python server on Cloud Run.

With internet, the browser always gets the newest files. Without it, the service worker ([`sw.js`](../web/sw.js)) gives it the saved copies. The steps and the setup are in [Running and changing it](development.md).

## What it leaves out

The simulator is made for learning, and it simplifies some things:

- An LED has a fixed turn-on voltage. In a real one the voltage rises a little with the current.
- Transistors and MOSFETs are either on or off, with nothing in between, so they cannot work as amplifiers.
- A coil (inductor) acts as a plain wire.
- `analogWrite` gives an average voltage, not real pulses.
- Parts do not warm up slowly, pick up noise or differ from each other, and wires of any length have the same resistance.
- Some signals are replaced by something simpler. A servo, for example, can follow the voltage on its signal pin.

Check a circuit against the datasheets before you build it for real.

## Where to find things in the code

| To change this | Look here |
|---|---|
| The equations | `solveNetwork()` in `web/js/sim.js` |
| Resistances, voltages and limits | `SPECS` in `web/js/sim.js`, and `web/js/burn.js` |
| How a part behaves | `runSim()` in `web/js/main.js`, or `web/js/more-parts.js` for the newer parts |
| Bead speed | `updateFlow()` in `web/js/main.js` |
| Bead movement and size | `web/js/flow.js` |
| Simulate on and off | `setSimMode()` in `web/js/main.js` |
| 3D, 2D and schematic | `setBench()` and `setSplit()` in `web/js/main.js`, and `web/js/schematic/` |
| Arduino language | `web/js/sketch.js` |
| Arduino pins, time and libraries | `web/js/arduino.js` |
| Xbox and PlayStation controllers | `web/js/gamepad.js` |
| Saving and sharing | `web/js/platform/` |
| Who may do what online | `firestore.rules` |
| The admin page | `web/js/admin-page.js`, and `web/js/platform/admin.js` for its database code |
| The message a muted or banned person sees | `web/js/platform/standing.js` |
| The counting machines of the gallery | `tools/gallery/logic.mjs` and `tools/gallery/boards.mjs` |
| The header and its menu button | `web/site.css` and `web/js/site-menu.js`; on the home page `web/landing/css/style.css` and `web/landing/js/main.js` |
| 3D models | `blender/remodel_parts.py` |
| The home page | `web/index.html` and `web/landing/` |

`main.js` is by far the largest file, with more than 8,000 lines. It ties everything together, so start there.

## Words used here

| Word | Meaning |
|---|---|
| **Voltage** | The push that makes current flow, in volts (V) |
| **Current** | How much charge flows each second, in amps (A) |
| **Resistance** | How strongly something holds current back, in ohms (Ω) |
| **Conductance** | 1 ÷ resistance: how easily current flows, in siemens (S) |
| **Net** or **node** | Everything joined by metal, all at the same voltage |
| **Nodal analysis** | Finding every voltage by balancing the current at each net |
| **Kirchhoff's current law** | The current into a point equals the current out of it |
| **Frame** | One picture of the animation |
| **Netlist** | A list of parts and which pins are joined |

## Changes

Newest first. Every change to the project gets a line here, and the section above it that describes the same thing is corrected at the same time.

### 2 January 2027

- **23 new projects:** a full adder, adders from 2 to 8 bits, a half and a full subtractor, add and subtract machines from 2 to 8 bits, ALUs of 1, 4 and 8 bits, processors of 4 and 8 bits, and a calculator with a keypad, two displays and 206 transistors. The gallery now has 66 ready-made projects (`tools/gallery/logic.mjs`, `tools/gallery/boards.mjs`). The robot opens them when you ask for one.
- **Faster simulation:** a new way to solve the equations, and no repeated work on positions. The largest circuit opens in under a second instead of more than three, and a key press takes about 0.01 to 0.02 seconds instead of 0.1 (`web/js/sim.js`, `web/js/main.js`).
- **Chips no longer get false pulses.** Logic chips used to forget their state at every calculation, so a counter behind a gate could count too far. Two memory chips on one clock now look at the same moment (74HC574 and 74HC165 in `web/js/more-parts.js`).
- **Transistors** open again when the current would run backwards through them.
- **4×4 keypad:** the panel shows the keys as they are printed, 1 to D. During a simulation a key is down for as long as you hold it.
- **Opening view:** the camera comes closer to circuits with several breadboards.
- **Gallery:** circuit diagrams are drawn when you look at one, not all at once. The largest circuits only have a 3D picture.
- **Border for cars and drones:** a red wall and a red screen rim stop them at the edge of the table. Before, they just stopped (`web/js/drive.js`, `web/editor.css`).
- **Robot and drone** are silver and yellow in light mode.
- **Seven new projects** build logic gates from transistors, without chips: NOT, AND, OR, NAND, NOR, XOR and a half adder. That made 43 ready-made projects. They are made by `tools/gallery/projects.mjs`, and the robot builds them when you ask for a gate.
- **Admin page:** visitors who are not admins are sent to the home page and see nothing of it.
- **Google sign-in** uses circuitdynamix.com instead of the old Firebase address. The project, and the sender of password emails, are now called Circuit Dynamix.
- **Privacy page** (`web/privacy.html`), linked at the bottom of every page.
- **GitHub page** rewritten, with new videos and pictures in `docs/screenshots/`.
- **Robot and parts:** the robot knows every part in the parts list by name. It builds with it, shows it in a small circuit, or explains it (new file `web/js/robot-parts.js`). Before, it only knew the basic parts.
- **Robot chat:** the fine print now says that the robot only understands some things and makes mistakes with complicated requests.
- **Mistake checker:** thermal cameras and the Peltier cooler are no longer reported as overheating resistors (`web/js/debug.js`).
- **Robot chat:** fine print under the message box: the robot can make mistakes, and its optional AI is Qwen3.5-2B, running on your own computer.
- **Arduino code button:** pointing at it while a sketch runs no longer covers the icon with a green blob. The small green dot means the code is running (`web/editor.css`).
- **This document** now explains how game controllers work.
- **Menu button:** the page links, the GitHub link and the language are behind one button with three lines, on every page and at every window size.
- **Mute, time out and ban** on the admin page, with new database rules and a message for the person.
- **Header:** the Launch Editor button is no longer cut off in narrow windows.

### Earlier

- **Admin page** with the number of accounts, all circuits and all gallery comments.
- **Robot:** you can chat with it, and it can use an optional AI that runs in your own browser. Clicking the robot swaps it for the drone.
- **Xbox and PlayStation controllers** drive the car and the drone, by USB or Bluetooth.
- **9 V battery:** smaller rings on the terminals, and smaller plus and minus signs.
- **Learning notice:** moves to the top while the on-screen sticks show.
- **New name:** Circuit Dynamix, at circuitdynamix.com.
