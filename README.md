# Circuit Dynamix

Build circuits on a 3D breadboard, switch them on, and see what the current does. It runs in the browser, on a computer or a phone, and you don't need an account.

### [Open the app](https://circuitdynamix.com)

If you like it, please give it a ⭐ star at the top of this page. It helps other people find the project.

![Following a guided build: placing a battery, resistor and LED, wiring them, and pressing Simulate to light the LED](docs/screenshots/demo.gif)

## What you can do

- **Build on a real layout.** Every hole, rail and leg matches a real breadboard, so a layout that works here can be copied to your desk. There are 400 parts, from resistors and LEDs to logic chips, sensors, motors, batteries and Arduino boards. The [Parts page](https://circuitdynamix.com/parts.html) explains each one and shows its pins.
- **Simulate it properly.** The solver uses nodal analysis, the method SPICE uses. Almost every part can burn out if you overload it, short circuits are flagged, and beads show where current flows.
- **Find mistakes.** **Debug** lists loose wires and parts that can't work, with the reason. **Tidy wires** lays every wire again, straight and neat, without changing the connections.
- **Write Arduino code.** Run sketches on an Uno, Mega, Nano, Leonardo, ESP32, ESP8266 or Pico while the circuit simulates, with a Serial monitor.
- **Watch it being built.** The pieces fall into place, or a robot builds your circuit. Download it as a video or a picture.
- **Build together.** Share a link and everyone with it works on the same board, live, with chat and voice.
- **Turn a diagram into a circuit.** Photograph a printed schematic, or open a screenshot or a Tinkercad `.brd` file, and it is wired up on a breadboard beside what you already have.
- **See it your way.** Switch between 3D, a flat 2D board and a schematic. The app is available in 38 languages.
- **Learn as you go.** Fifteen guided builds mark where every part and wire goes and check your work. A [twelve-lesson beginner's course](https://circuitdynamix.com/course.html) explains the ideas.
- **Borrow from others.** Open one of the 36 ready-made projects in the [gallery](https://circuitdynamix.com/gallery.html) or a circuit someone published, or import one next to your own.

## Follow a guided build

![The 555 timer build: two numbered markers show which points to connect, and a card explains why](docs/screenshots/guided-build.png)

Each step is one action, with the exact spot marked on the bench. Stuck? **Do it for me** finishes the step. Good ones to start with:

- [Light your first LED](https://circuitdynamix.com/app.html?tutorial=first-led)
- [Your first breadboard circuit](https://circuitdynamix.com/app.html?tutorial=breadboard-basics)
- [Meet the 555 timer](https://circuitdynamix.com/app.html?tutorial=course-555)

## Program an Arduino

![A mini weather station: an Arduino Uno with a temperature sensor, a screen and a warning LED, and its sketch running in the code editor beside it](docs/screenshots/app.png)

This is the [mini weather station](https://circuitdynamix.com/app.html?example=weather-station) from the gallery. Open it, change the code and press **Run sketch**.

## Let a robot build it

![A small robot carries the parts of an Arduino traffic light from a shelf, draws the wires, and waves when the LEDs light up](docs/screenshots/robot.webp)

Or chat with it: "christmas lights", "make it faster", "only when I press a button". It works from fixed rules, and can use a small free AI that runs on your own computer if you choose to download it.

Press **Robot** in the top bar, then **Download video** to keep it, wide or tall, in up to 4K.

## Build together

![Two people's views of the same Arduino circuit, each showing the other person's pointer, with chat messages and a voice call](docs/screenshots/together.png)

Press **Share**, create a link and send it. Nobody needs to sign in. You choose whether people with the link can edit, only comment, chat and talk, or only look.

## Photograph a diagram

<img src="docs/screenshots/photo-to-circuit.png" width="260" align="right" alt="The phone view: a photographed schematic with four corner handles around the page">

1. Press the camera button and choose **Take a photo**.
2. Drag the corners so they frame just the circuit.
3. Press **Find the parts** and check the list against your diagram.
4. Press **Add to my circuit**.

The photo is squared up and cleaned of shadows in your browser. Then ordinary code, not an AI model, follows the lines to find the parts and wires.

Diagrams should use standard schematic symbols, US style (IEEE 315) or international (IEC 60617), printed with dark lines on light paper. Hand-drawn ones often can't be read. The [guide](docs/guide.md#build-a-circuit-from-a-diagram) lists the symbols it knows.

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

## More

- [Using Circuit Dynamix](docs/guide.md): controls, wiring, Arduino code, sharing, every common part and how each one is simulated
- [How it works](docs/how-it-works.md): the framework, how the current is calculated and drawn, the modes and views, Arduino code and saving
- [Running and changing it](docs/development.md): requirements, Firebase and Cloud Run setup, rebuilding the 3D models, project layout, troubleshooting
- [How to make each part](docs/making-parts.md): modeling style, pinouts, and a reference for every part

Built with [three.js](https://threejs.org), Blender, Python and Firebase.

## License

[MIT](LICENSE) © 2026 Michael Zhang
