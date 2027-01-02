# 10 Best Circuit Simulators: script

## Intro (0:00)

Want to build a circuit without buying a single part, or burning one out? You can, right in your browser.

I opened ten circuit simulators, ran real circuits on every one of them, and ranked them from ten down to one.

Some of them teach you the basics. Some run real Arduino code. And one of them has a tiny robot that builds the circuit for you. The order is my own opinion, so tell me yours in the comments. Let's start with number ten.

## #10 CircuitVerse (0:25)

Number ten is CircuitVerse. It's free, it's open source, and it does one job well: digital logic.

There are no batteries or resistors here. You work with gates, flip-flops and displays, and you watch ones and zeros travel through the wires.

This is a tic-tac-toe game that somebody built completely out of logic. There's no code behind it. It has its own memory, a player selector, and a circuit that checks who won.

And this one is Conway's Game of Life. Every square on the board is its own small circuit, and each one keeps count of its neighbours.

To make your own, open the simulator and you get an empty grid. The parts are all in the menu on the side, and you wire them together by dragging from one dot to the next.

CircuitVerse can also build a circuit for you from a truth table, draw timing diagrams, and export your work as an image.

The catch is that it's only logic. There's no voltage, no current, and no breadboard. If you want to understand how a computer works, start here. If you want to light up an LED, keep watching.

## #9 PhET (1:29)

Number nine is the Circuit Construction Kit from PhET. That's the free, non-profit science project from the University of Colorado Boulder.

If you have never built a circuit before, this is the gentlest place to begin. You drag out a battery, a light bulb, and some wire.

Then you join the ends together. As soon as the loop is closed, the bulb lights up, and you can see the electrons moving around the wires.

Turn on the values, and every part shows its numbers. That makes it really good for learning Ohm's law, and series and parallel circuits.

It also lets you make mistakes. Put a wire straight across a battery, and the battery catches fire. It's a safe way to learn why a short circuit is a bad idea.

It runs on computers, iPads and Chromebooks, with no account. But the parts list is short. There are no chips, no transistors and no Arduino, so you will outgrow it.

## #8 EEcircuit (2:24)

Number eight is EEcircuit, and this one is a hidden gem. It takes ngspice, a serious open source simulation engine, and runs it completely inside your browser.

You start with a schematic. This example is a transistor with a resistor on top, which makes a simple inverter.

Press simulate, and your drawing turns into a netlist. That's the text description that SPICE programs read. On the right you choose the type of analysis: DC, AC, transient, or noise.

Run it, and you get a proper plot. You can see the output fall as the input rises, and that's exactly what an inverter should do.

You can pick which signals to show, and download the results as a file to use somewhere else.

It's free, it's open source, and there's nothing to install. But nothing moves or lights up, and it expects you to know what a DC sweep is. So it's great for engineering students, and tough for beginners.

## #7 CircuitLab (3:24)

Number seven is CircuitLab. It has been around for years, and it's one of the cleanest schematic editors on the web.

This is the demo circuit that it opens with. A sine wave goes through a diode and into a capacitor, which turns AC into something close to DC.

Click simulate, choose time domain, and press run. A moment later you get sharp graphs of the voltages and the current.

You can see the capacitor holding the voltage up between the peaks. This is the kind of graph that you can put straight into a lab report.

There's also a big set of examples, from a 555 timer to audio amplifiers, and each one opens in a click. There's even a free electronics textbook on the same site.

The downside is the price. You can try it for free, but for hobbyists, the memberships start at seventy nine dollars a year. And there's no Arduino here. This one is for analog circuits.

## #6 Cirkit Designer (4:19)

Number six is Cirkit Designer. That's Cirkit with a K. It feels a lot like a modern design app, but for electronics.

You get realistic drawings of real parts, like Arduino boards, ESP32s, screens, motors and sensors. You wire them up on a big canvas.

This is a reaction time game from their own examples. An Arduino Uno, a button, a light, and a small screen.

Press simulate, and the code runs on a simulated board. The screen turns on, and the game actually starts.

It also has AI built in. You can describe a project, and it picks the parts, wires them up, and writes the code. I'd still check its work before buying anything.

The free plan gives you unlimited simulations, but your projects are public. Private ones start at five dollars a month. And it's more about boards and code than about seeing what the electricity is doing.

## #5 EveryCircuit (5:14)

Number five is EveryCircuit, and it might be the best looking one on this list.

Everything is animated. The moving dots are the current, and the colours show the voltage. The graph at the top draws itself live, like an oscilloscope.

On the left there's a set of examples, and each one comes with a short lesson. You click on one, and it starts running.

So you can jump from an oscillator, to a rectifier, to a blinking LED, and see how each one behaves in a few seconds.

You can also change things while it runs. Flip a switch, or turn a value up, and the circuit reacts right away. There's a big community too, with around three million circuits made so far.

It works in the browser, on Android, and on iPhone. But in the free version, your own circuits are limited to five parts each. After that, it's five dollars a month.

## #4 Falstad (6:04)

Number four is a classic: the Falstad circuit simulator. No sign up, no price, no loading screen. You open the page, and a circuit is already running.

The yellow dots are the current, green means positive voltage, and grey means ground. After a minute with it, you start to understand circuits just by looking at them.

Here's a 555 timer making a square wave. At the bottom, you can watch the capacitor charge and discharge while the output switches on and off.

This is a full wave rectifier. Watch the dots, and you can see the diodes taking turns, so that the current through the load always goes the same way.

And this is a four bit counter, made from flip-flops. The circuits menu is full of examples like these, and you can change any part of them.

You can slow down time, speed up the current, and add a graph for almost any part. For understanding how a circuit works, it's hard to beat.

It does look dated, though, and it only shows schematics. So when you want to build it for real, you still have to work out the breadboard on your own.

## #3 Tinkercad Circuits (7:08)

Number three is Tinkercad Circuits, by Autodesk. For a lot of people, this is where electronics starts, and there's a good reason for that.

It's completely free, and it looks like the real thing. You get a breadboard, wires, batteries, and boards like the Arduino Uno and the micro:bit.

This project from the public gallery keeps an eye on the voltage of a battery. You press start simulation, the code runs, and the little screen lights up with the result.

You can program an Arduino with blocks, if you're new to code, or by typing it out. And the gallery has a huge number of projects that you can open and learn from.

It's made for classrooms too, with step by step lessons, and tools for teachers.

The downsides? You need an account to build anything. The view is flat, so you only ever see your board from above. And the list of parts is fairly small when your projects get bigger.

## #2 Wokwi (8:03)

Number two is Wokwi. If your project has code in it, this is probably the one you want.

The list of boards is amazing. Arduino Uno, Mega and Nano, the whole ESP32 family, STM32, and the Raspberry Pi Pico. It compiles your real code and runs it.

This is a Simon game. Your code is on the left, and the circuit is on the right. Press play, and it runs just like the real board would. You can even click the buttons and play it.

This one is a tunnel effect, on a grid of over a thousand LEDs. You really don't want to wire that by hand.

It can even simulate Wi-Fi, so an ESP32 can go online and fetch real data. You can use it inside VS Code as well.

It's free for public projects, and paid plans add private ones. The weak spot is the analog side. It's built to run code, so it's not the place to learn how the current flows through a transistor.

## Honourable mentions (9:00)

Before number one, a few honourable mentions. These are programs that you install on your computer, so I didn't rank them with the others.

LTspice is free, and it's a favourite of professional analog engineers. CRUMB is a paid breadboard simulator in 3D, and it has sold over a hundred thousand copies on Steam. And Proteus is a professional package, that can simulate a microcontroller and design the circuit board too.

All three are worth a look. But now, it's time for number one.

## #1 CircuitForge 3D (9:30)

Number one is CircuitForge 3D.

Full disclosure: I made this one, so of course I'm biased. But I made it because I wanted something that none of the others gave me. A real breadboard, in 3D, in the browser, for free.

This website is currently not indexed, so you won't find it by searching. But I've given the links to every project in the description.

This is a mini weather station. There's an Arduino, a temperature sensor, a screen, and a warning light. And you can turn it around, and look at it from any side.

Every hole and every leg matches a real breadboard. So if it works here, you can copy it to your desk, hole by hole.

You don't need to know anything to start. There are fifteen guided builds, and this is the first one. The yellow outline shows you exactly where each part goes.

First the battery, then the resistor, then the LED. If you get stuck, press do it for me, and it finishes the step.

Then you connect the wires, from marker one to marker two. And when the loop is complete, the light turns on.

There's also a free course, with twelve short lessons that explain the ideas behind it.

Now let's break something. This LED has a three hundred and thirty ohm resistor to protect it. I'll drop that down to just one ohm.

And it's gone. Almost every part in here can burn out if you overload it. It's a lot cheaper to learn that here than with real parts.

The small beads show where the current goes. And if something doesn't work, the debug button lists every loose wire, and every part that can't work, and tells you why.

It runs Arduino code too. This traffic light is running a real sketch, and you can program seven different boards, including the ESP32 and the Pico.

You can look at the same circuit in three ways. In 3D, as a flat breadboard, or as a proper schematic.

And this is one of my favourite parts. If you have a circuit diagram, it can read it, and build it on a breadboard for you. This is the built in sample: a decoder chip, driving a number display.

It does that with ordinary code, not with an AI model. You do need a clean, printed diagram, because it often can't read hand drawn ones.

And here's the robot that I promised you. Press animate with robot, and it takes the parts from a shelf, one at a time, and puts your circuit together.

This one is a two wheel robot car. So yes, a robot is building a robot. When it's done, you can download the whole thing as a video.

I think it's the most fun way to show somebody a circuit that you made.

There are more than a hundred and twenty parts, and a gallery with thirty six ready made projects that you can open and change. You can also share a link, and build together with a friend, live.

It's free, it's open source, it works on a phone, and you don't need an account. It's also available in thirty eight languages.

It's not perfect. If something blinks faster than about eight times a second, it only shows you the average, so it's not made for audio or radio circuits. For that, use Falstad or LTspice. But for learning, and for planning a real breadboard, it's my number one.

## Which one should you choose? (12:37)

So, which one should you choose? If you're brand new, start with PhET. To really understand circuits, use Falstad or EveryCircuit. For digital logic, it's CircuitVerse.

For lab reports and proper analysis, choose CircuitLab or EEcircuit. For code and microcontrollers, go with Wokwi or Cirkit Designer. For the classroom, it's Tinkercad.

And if you want a real breadboard in 3D, try CircuitForge 3D. Here are the pros and cons of all ten, so pause the video if you want to read them.

Every link is in the description. Tell me in the comments which one you use, and which one I missed. If this helped you, leave a like and subscribe. Thanks for watching, and I'll see you in the next one.
