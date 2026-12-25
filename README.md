# CircuitForge 3D

Build circuits on a 3D breadboard, switch them on, and see what the current does. It runs in the browser, on a computer or a phone, and you don't need an account.

### [Open the app](https://circuitforge-3d.web.app)

If you like it, please give it a ⭐ star at the top of this page. It helps other people find the project.

![Following a guided build: placing a battery, resistor and LED, wiring them, and pressing Simulate to light the LED](docs/screenshots/demo.gif)

## What you can do

- **Build on a real layout.** Every hole, rail and leg matches a real breadboard, so a layout that works here can be copied to your desk. There are more than 90 parts, from resistors and LEDs to logic chips, sensors, motors and Arduino boards.
- **Simulate it properly.** The solver uses nodal analysis, the method SPICE uses. LEDs burn out without a resistor, short circuits are flagged, and beads show where current flows.
- **Write Arduino code.** Run a sketch on the board while the circuit simulates, with a Serial monitor.
- **Build together.** Share a link and everyone with it works on the same board, live. Links can be view only.
- **Turn a diagram into a circuit.** Photograph a printed schematic, or open a screenshot or a Tinkercad `.brd` file, and it is wired up on a breadboard beside what you already have.
- **Learn as you go.** Fifteen guided builds mark where every part and wire goes and check your work. A twelve-lesson beginner's course explains the ideas.
- **Borrow from others.** Open circuits from the gallery, or import one next to your own.

## Follow a guided build

![The 555 timer build: two numbered markers show which points to connect, and a card explains why](docs/screenshots/guided-build.png)

Each step is one action, with the exact spot marked on the bench. Stuck? **Do it for me** finishes the step. Good ones to start with:

- [Light your first LED](https://circuitforge-3d.web.app/app.html?tutorial=first-led)
- [Your first breadboard circuit](https://circuitforge-3d.web.app/app.html?tutorial=breadboard-basics)
- [Meet the 555 timer](https://circuitforge-3d.web.app/app.html?tutorial=course-555)

## Build bigger circuits

![A 74LS47 decoder driving a 7-segment display on two breadboards, with yellow beads showing the current](docs/screenshots/app.png)

## Build together

Press **Share**, create a link and send it. Nobody needs to sign in.

| Your screen | Your friend's screen |
|---|---|
| ![The editor with an Arduino traffic light circuit](web/landing/images/together-1.webp) | ![The same circuit open in another browser, seen from another angle](web/landing/images/together-2.webp) |

## Photograph a diagram

<img src="docs/screenshots/photo-to-circuit.png" width="260" align="right" alt="The phone view: a photographed schematic with four corner handles around the page">

1. Press the camera button and choose **Take a photo**.
2. Drag the corners so they frame just the circuit.
3. Press **Add to my circuit**.

The photo is squared up and cleaned of shadows in your browser. Then ordinary code, not an AI model, follows the lines to find the parts and wires.

Diagrams should use standard schematic symbols, US style (IEEE 315) or international (IEC 60617), printed with dark lines on light paper. Hand-drawn ones often can't be read. The [guide](docs/guide.md#build-a-circuit-from-a-diagram) lists the symbols it knows.

<br clear="right">

## Run it on your own computer

You need [Python](https://www.python.org/downloads/) 3.9 or newer.

```
git clone https://github.com/yntcdd/CircuitForge3D.git
cd CircuitForge3D
python server.py
```

Then open <http://localhost:8000>. On Windows you can double-click `start.bat` instead.

To read diagrams from pictures, also run `pip install opencv-python-headless pillow` once.

## More

- [Using CircuitForge 3D](docs/guide.md): controls, wiring, Arduino code, sharing, every common part and how each one is simulated
- [Running and changing it](docs/development.md): requirements, Firebase and Cloud Run setup, rebuilding the 3D models, project layout, troubleshooting

Built with [three.js](https://threejs.org), Blender, Python and Firebase.

## License

[MIT](LICENSE) © 2026 Michael Zhang
