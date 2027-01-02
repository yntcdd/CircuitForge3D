<div align="center">

<img src="web/landing/images/logo.svg" width="72" alt="">

# Circuit Dynamix

**Build circuits on a 3D breadboard, switch them on, and watch the current flow.**

Free, in your browser, on a computer or a phone. No account needed.

### [Open the app](https://circuitdynamix.com)

[Gallery](https://circuitdynamix.com/gallery.html) · [Course](https://circuitdynamix.com/course.html) · [Parts](https://circuitdynamix.com/parts.html) · [Documentation](https://circuitdynamix.com/docs.html)

<img src="docs/screenshots/robot.webp" width="820" alt="A small silver and yellow robot builds an Arduino traffic light: it places the parts, draws the wires, and cheers when the LED lights up">

</div>

If you like it, please give it a ⭐ star at the top of this page. It helps other people find the project.

## At a glance

| | |
|---|---|
| **400 parts** | LEDs, chips, sensors, motors, batteries, Arduino boards. Every hole and leg sits where it does in real life. |
| **Real simulation** | Solved with nodal analysis, the method SPICE uses. Overload a part and it burns out. |
| **Arduino code** | Uno, Mega, Nano, Leonardo, ESP32, ESP8266 and Pico, with a Serial monitor. |
| **66 ready-made projects** | From a blinking LED to an 8-bit CPU and a calculator made of 206 transistors. Open one in the [gallery](https://circuitdynamix.com/gallery.html) and change it. |
| **15 guided builds** | Each one shows where every part and wire goes, and checks your work. |
| **3 views** | 3D, a flat 2D board and a schematic. |
| **38 languages** | And it works offline once saved. |

## Your first circuit in one minute

<img src="docs/screenshots/demo.webp" width="820" alt="Following a guided build: placing a battery, resistor and LED, wiring them, and pressing Simulate to light the LED">

Every step is one action, marked on the bench. Stuck? **Do it for me** finishes the step.
[Light your first LED](https://circuitdynamix.com/app.html?tutorial=first-led) · [Your first breadboard circuit](https://circuitdynamix.com/app.html?tutorial=breadboard-basics) · [Meet the 555 timer](https://circuitdynamix.com/app.html?tutorial=course-555)

## Drive a car, fly a drone

<img src="docs/screenshots/drive.webp" width="820" alt="A radio-controlled car drives to the edge of the table, hits a glowing red wall of hexagons, and drives back">

The car and the drone are real circuits: your Arduino sketch reads the joystick and turns the motors. Use the keyboard, the screen, or an Xbox or PlayStation controller over USB or Bluetooth. At the edge of the table a red wall stops you.

[Drive the car](https://circuitdynamix.com/app.html?example=radio-car) · [Fly the drone](https://circuitdynamix.com/app.html?example=quadcopter)

## Logic gates from transistors

<img src="docs/screenshots/gate.webp" width="820" alt="An XOR gate made of five transistors: two switches are flipped, and the blue LED is lit only while they differ">

What is inside a logic chip? Build it yourself, with transistors and resistors and no chip at all. Flip the switches and watch the LED follow the rule.

<table>
<tr><td align="center"><a href="https://circuitdynamix.com/app.html?example=gate-not"><img src="web/assets/gallery/gate-not.webp" width="260" alt="NOT gate built from transistors on a breadboard"></a><br><b>NOT</b></td><td align="center"><a href="https://circuitdynamix.com/app.html?example=gate-and"><img src="web/assets/gallery/gate-and.webp" width="260" alt="AND gate built from transistors on a breadboard"></a><br><b>AND</b></td><td align="center"><a href="https://circuitdynamix.com/app.html?example=gate-or"><img src="web/assets/gallery/gate-or.webp" width="260" alt="OR gate built from transistors on a breadboard"></a><br><b>OR</b></td></tr>
<tr><td align="center"><a href="https://circuitdynamix.com/app.html?example=gate-nand"><img src="web/assets/gallery/gate-nand.webp" width="260" alt="NAND gate built from transistors on a breadboard"></a><br><b>NAND</b></td><td align="center"><a href="https://circuitdynamix.com/app.html?example=gate-nor"><img src="web/assets/gallery/gate-nor.webp" width="260" alt="NOR gate built from transistors on a breadboard"></a><br><b>NOR</b></td><td align="center"><a href="https://circuitdynamix.com/app.html?example=gate-xor"><img src="web/assets/gallery/gate-xor.webp" width="260" alt="XOR gate built from transistors on a breadboard"></a><br><b>XOR</b></td></tr>
</table>

Then join them into a [half adder](https://circuitdynamix.com/app.html?example=half-adder), which adds two bits.

## Tell the robot what to build

<img src="docs/screenshots/chat.webp" width="820" alt="A chat with the robot: after the request for only when I press a button, the string of Christmas lights on the breadboard has a button">

Type "christmas lights", then "make it faster", then "only when I press a button". The robot picks the parts, wires them and writes the code. Or let it build what you already have, as the silver robot or as a drone, and save a video in up to 4K.

It works from fixed rules, and can use a small free AI that runs on your own computer if you choose to download it. It only understands some things, so check what it makes.

## Program an Arduino

<img src="docs/screenshots/app.webp" width="820" alt="A mini weather station: an Arduino Uno with a temperature sensor, a screen and a warning LED, and its sketch running in the code editor beside it">

This is the [mini weather station](https://circuitdynamix.com/app.html?example=weather-station). Open it, change the code and press **Run sketch**.

## Build together

<img src="docs/screenshots/together.webp" width="820" alt="Illustration: two people's views of the same Arduino circuit, each showing the other person's pointer, with chat messages and a voice call">

Press **Share** and send the link. Everyone works on the same board, live, with chat and voice, and nobody needs to sign in. You choose whether they can edit, comment or only look.

## Photograph a diagram

<img src="docs/screenshots/photo-to-circuit.png" width="240" align="right" alt="The phone view: a photographed schematic with four corner handles around the page">

1. Press the camera button and choose **Take a photo**.
2. Drag the corners so they frame just the circuit.
3. Press **Find the parts** and check the list against your diagram.
4. Press **Add to my circuit**.

Ordinary code, not an AI model, follows the lines to find the parts and wires. Screenshots and Tinkercad `.brd` files work too.

Diagrams should use standard symbols, printed with dark lines on light paper. Hand-drawn ones often can't be read. The [guide](docs/guide.md#build-a-circuit-from-a-diagram) lists the symbols it knows.

<br clear="right">

## Run it on your own computer

You need [Python](https://www.python.org/downloads/) 3.9 or newer.

```
git clone https://github.com/yntcdd/CircuitDynamix.git
cd CircuitDynamix
python server.py
```

Then open <http://localhost:8000>. On Windows you can double-click `start.bat` instead.

To read diagrams from pictures, also run `pip install opencv-python-headless pillow` once.

## Read more

- [Using Circuit Dynamix](docs/guide.md): controls, wiring, Arduino code, sharing, and how each part is simulated
- [How it works](docs/how-it-works.md): the framework, how the current is calculated and drawn, the modes and views
- [Running and changing it](docs/development.md): setup, project layout, troubleshooting
- [How to make each part](docs/making-parts.md): modeling style and pinouts
- The recordings above as video: [robot](docs/screenshots/robot.mp4), [first circuit](docs/screenshots/demo.mp4), [car](docs/screenshots/drive.mp4), [XOR gate](docs/screenshots/gate.mp4)

## Made by

Michael Zhang, with help from these AI coding tools: Qoder, ZCode, Claude Code, MiniMax, DeepSeek and opencode.

Built with [three.js](https://threejs.org), Blender, Python and Firebase.

## License

[MIT](LICENSE) © 2026 Michael Zhang
