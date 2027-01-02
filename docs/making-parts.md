# How to make each part

[Back to the README](../README.md)

A part in Circuit Dynamix is five things that must agree: a 3D model, a set of pins, a description, a behavior and a schematic symbol. They share one short id, such as `resistor` or `dht22`, which is used in every file below.

## What a part is made of

| Piece | File | What it holds |
| --- | --- | --- |
| Pin positions | `blender/part_pins.json` | The model name, its kind, and x, y, z for every pin |
| 3D model | `blender/remodel_parts.py` | One Python function that builds the shape |
| Circuit board, if it has one | `blender/part_boards.py` | Board size, color, pins, small components and printed text |
| Name and summary | `web/js/parts-catalog.js` | `INFO` (name, one-line spec) and `PART_GROUPS` (where it is listed) |
| Description | `web/js/parts-guide.js` | `PART_ABOUT` (what it does) and `PART_USE` (how to use it) |
| Pinout | `web/js/pinouts.js` | The id, printed name and purpose of every pin |
| Pinout drawing | `web/js/pinout-art.js` | A flat drawing of the part, with its pins where they really are. The shape must show how to hold it. `pinout-draw.js` adds the labels |
| Behavior | `web/js/more-parts.js` | How it acts in a circuit, its panel, its limits and its movement |
| Schematic symbol | `web/js/schematic/symbols.js` | The flat drawing |

The scripts write three more files: `web/assets/models/<id>.glb`, `web/assets/thumbs/<id>.png` and `web/js/schematic/geom-data.js`. Never edit those by hand.

## Steps to add a part

Work from the real part to the model, then to the code. Pins come first, because everything else is checked against them.

1. **Find the real part.** Get its datasheet, a clear photo from the front and from above, and its size in millimeters.
2. **Write the pins** in `blender/part_pins.json`, one unit per breadboard hole (2.54 mm).
3. **Describe the board** in `blender/part_boards.py`, if the part sits on one. Then draw its picture: `python blender/part_art.py dht22`.
4. **Build the shape** in `blender/remodel_parts.py`: a function marked `@builds("dht22")`.
5. **Export it.** This writes the model and its picture: `blender -b --factory-startup --python blender/remodel_parts.py -- dht22`
6. **Look at the picture** in `web/assets/thumbs/` beside your photo. Fix the shape before going on.
7. **Add the texts:** `parts-catalog.js`, `parts-guide.js` and `pinouts.js`. Then draw the part in `pinout-art.js`.
8. **Add the behavior** in `more-parts.js` and the symbol in `schematic/symbols.js`.
9. **Measure the pins.** With `python server.py` running, run `node tools/gallery/geom.mjs`.
10. **Check the pinout:** `node tools/check_pinouts.mjs`. It must end with “All good”.
11. **Try it in the editor,** using the checklist at the end of this document.
12. **Finish up.** Run `node tools/stamp.mjs` so browsers load the new scripts. Run `node tools/i18n_missing.mjs <code>` to see which texts still need translating.

A part listed in `more-parts.js` is loaded by the editor automatically. When you change a model that already exists, also raise the `?v=` number in `loadPart` in `web/js/main.js`, so browsers do not keep the old one.

## Part information and pinouts

Copy the pinout from the manufacturer’s datasheet, for the exact package you are modeling. A wrong pin order is the worst mistake a part can have, because someone may wire a real one from it.

### What to collect

| Fact | Where it goes | Example (TMP36) |
| --- | --- | --- |
| Name and one-line spec | `INFO` | TMP36 Temperature Sensor, “Analog · 0.01 V per °C” |
| What it does | `PART_ABOUT` | Two or three short sentences |
| How to use it | `PART_USE` | What to wire it to, and what to watch for |
| Every pin | `PINOUT` | `['out', 'OUT', 'what it does']` |
| Which way to hold it | `PIN_NOTE` | “Left to right, with the flat face towards you.” |
| Supply limits | `fed` or `burn` | Above 7 V it burns out |

### Pin order

- **One row of legs:** list them left to right, seen from the front. The checking script enforces this.
- **Chips:** number them seen from above with the notch at the top. Pin 1 is top left; count down the left side and back up the right.
- **TO-92 parts** (small transistors): left to right with the flat face towards you.
- **TO-220 parts** (regulators, TIP120): left to right with the writing towards you.
- **Modules:** makers use different orders. Pick a common one, print the names on the board, and say in `PIN_NOTE` to follow the real one’s letters.

### Rules for the texts

- Every pin needs an id, a printed name and a sentence saying what it does.
- Ids are short and lowercase, such as `vcc`, `gnd`, `out`. Chips use their pin numbers.
- Use the same ids in the pins file, the pinout, the behavior and the symbol.
- Where the editor differs from the real part, say so. The ESP32 here has Uno-style pin names, and its note tells people to look up the real pinout.

### Which documentation to trust

1. The manufacturer’s datasheet
2. The official page of the board or module maker
3. A guide from a well-known shop, such as Adafruit or SparkFun

Do not take a pinout from a picture search alone.

## Modeling style

The style is **clean realism**: a brand-new part, recognizable at a glance, with real proportions, soft edges and correct printing. No dirt, scratches, cartoon outlines or exaggerated shapes.

### What makes a part look right

1. **Outline first.** Someone should know the part from its silhouette alone: the TO-92’s flat face, the LED’s dome and rim, the electrolytic’s tall can.
2. **Then the detail people use to identify it.** This means the pin 1 notch, the diode band, the − stripe, the longer LED leg and the printed name.
3. **Then small touches** that catch light, such as a groove, a screw or a solder joint.
4. **Leave out what nobody can see,** such as the inside of a closed case.

### Scale and position

| Rule | Value |
| --- | --- |
| Unit | 1 = 2.54 mm, one breadboard hole. Divide millimeters by 2.54 |
| Directions | x to the right, y to the back, z up. The front faces −y |
| Pins | On whole-hole spacing, so legs line up with the breadboard |
| Leg tips on new parts | z = 0 |
| Top of a flat module’s board | z = 1.64 (`ZT`), above its pin strip |
| Large bodies | Set back in +y, with leads coming forward to the pins |

Legs must fit the holes even when the real part’s legs are closer together. Bend the legs outward, as on the TO-92, instead of stretching the body.

### Shapes

The basic shapes are in `blender/kit.py`. The last two rows, for boards and standard cases, are in `blender/remodel_parts.py`. Each part collects its shapes with `p.add(material, shape)`; `module` and `stand` start the part for you.

| Tool | Use it for |
| --- | --- |
| `box`, `slab` | Cases and blocks with rounded edges |
| `lathe`, `cyl` | Anything round: cans, knobs, domes, lenses |
| `prism` | A flat outline pushed up: tabs, TO-92 bodies, plates |
| `tube` | Wires and bent legs; `flat=` makes a metal strip |
| `helix` | Springs, coils and filaments |
| `holed` | A plate with a real hole through it |
| `text` | Printed letters, laid just above the surface |
| `module`, `stand` | A whole board on pins, lying flat or standing up |
| `dip_shapes`, `to92` | Standard chip and transistor cases |

- **Round every visible edge.** Use a radius of 0.02 to 0.1 on small pieces, and up to 0.5 on large cases. A perfectly sharp edge looks fake.
- **Use enough sides on round shapes:** about 10 for wires, 28 for small bodies and 44 to 60 for large ones.
- **Keep surfaces from touching exactly.** Lift printing by 0.002 to 0.004 units, or the two surfaces flicker.
- **Reuse a case.** The 7805, LM317 and TIP120 share one function and differ only in their printing.

### Colors and materials

Take materials from the shared list `M`, so all parts look like one set. Add a new one only when a part has a color of its own, like the blue of a DHT11.

| Surface | Material | Look |
| --- | --- | --- |
| Legs | `tin` | Bright metal, roughness 0.28 |
| Header pins and contacts | `gold` | Warm metal, roughness 0.26 |
| Metal cans and shields | `brushed`, `steel`, `nickel` | Roughness 0.42, 0.30 and 0.16 |
| Chip cases | `epoxy` | Very dark gray, matte, roughness 0.62 |
| Plastic cases and headers | `black`, `white`, `blue` and others | Roughness 0.36 to 0.5 |
| Shiny screens and lenses | `gloss` | Roughness 0.18 |
| Rubber | `rubber` | Roughness 0.85 |
| Glass and clear plastic | `glass`, `clear`, `smoke` | See-through, almost mirror smooth |
| Print on chips | `laser` | Dull gray |
| Print on cases | `ink`, `inkd`, `inkr` | White, dark, red |
| Openings | `slot` | Nearly black, to suggest depth |

- Never use pure black or pure white. The darkest plastics are about 0.02 and the whites about 0.84.
- A material is either metal (1) or not (0). Values between are only for coated or oxidized surfaces.
- Wires follow habit: red for +, black for −, and other colors for signals.

### Printing and boards

Print the real marking (`NE555P`, `L7805CV`, `103`) in Arial Bold, small enough to look printed. Circuit boards get a picture drawn by `part_art.py`, showing tracks, pads and pin names. The small components on top are real 3D shapes in the same spots. Both come from `part_boards.py`, so they always match.

### Moving pieces and special names

A piece that moves goes on its own node: `p.node("Trimmer_Screw", position, role="knob")`. Put the node on the axis it turns around. The editor finds pieces by these names, so spell them exactly.

| Kind | Names |
| --- | --- |
| Roles | `knob`, `slider`, `plunger`, `lever1`…, `rotor`, `horn`, `flap`, `can`, `magnet` |
| Lenses that light up | `LED_Epoxy`, `RGB_Epoxy`, `NeoPixel_LED` |
| Screens | `Display_Screen` |
| Display segments and bars | `Seg_a` to `Seg_g`, `Seg_dp`, `Bar_1` to `Bar_10` |
| Resistor | `Resistor_Body`, `Band1` to `Band4` |
| Bulb wire | `Bulb_Filament` |

Breadboards, LED lenses and thin wire legs are redrawn by the editor (`web/js/parts-look.js`). To change those, change that file too.

### Level of detail

The editor loads every model at the start, so each one has to stay small. Outside the breadboards and development boards, today’s typical part has about 1,800 triangles and a 70 KB file. Aim for under 5,000 triangles and 150 KB; the largest of these parts, the brushless motor, has about 8,100.

### The catalog picture

The export script makes it: 320 × 240 pixels, transparent background, no perspective, seen from the front right and above. Every part gets the same light and angle, so do not make one by hand.

### A complete small example

This is the whole trimmer potentiometer: a blue case, a dark recess, a white screw that turns, its printing and three legs.

```python
@builds("trimpot")
def trimpot(k):
    p = part(k)                                   # reads the pins
    p.add(M["blue"], box(2.8, 2.6, 1.55, 0, 0, 1.08, 0.08, 2),
          *[box(0.3, 2.3, 0.12, a, 0, 0.3, 0.02, 1) for a in (-0.5, 0.5)])
    p.add(M["slot"], lathe([(1.02, 1.862), (0, 1.862)], seg=36))
    kn = p.node("Trimmer_Screw", (0, 0, 1.9), role="knob")
    p.add(M["white"], cyl(0.92, 0.28, 0, 0, 1.74, seg=36, b=0.04), on=kn)
    p.add(M["slot"], box(1.3, 0.2, 0.01, 0, 0, 2.026),
          box(0.2, 0.62, 0.012, 0, 0.32, 2.026), on=kn)
    p.add(M["ink"], text("103", 0.5, 0, -1.305, 1.1, "front"))
    p.add(M["tin"], *[pin(x, 0, 0, 0.42, 0.2) for x in (-1, 0, 1)])
    return p
```

⚠️ Build models with `remodel_parts.py`, or with `build_models.bat`, which runs it. Do not run the older `build_parts.py`, `build_catalog_upgrade.py` or `build_more_parts*.py`: they write their old models over the current ones.

## Behavior in a circuit

The simulator sees a part as resistors, voltages and diodes between its pins. Each one is a line: `[name, from pin, to pin, ohms, volts, diode]`. The line with an empty name is the main one, whose current the panel shows.

Add the part to `MORE` in `web/js/more-parts.js`. Use only the fields it needs.

| Field | What it does |
| --- | --- |
| `props` | Starting settings, such as `{ temp: 22 }` |
| `needs` | Pins that must be wired. **Debug** warns if they are not |
| `base` | The lines that are always there |
| `state0`, `next`, `live` | A state, how it changes, and the lines it adds. For chips and sensors that need power |
| `clock` | Reacts to pulses, for counters and shift registers |
| `read` | Works out the values to show |
| `panel`, `meter` | The side panel and the floating label |
| `burn`, `fed` | The most it can take before it burns out |
| `flip`, `press` | The setting a click changes, or that holding it down changes |
| `init`, `pose` | Finds the moving or glowing pieces, and moves them |

The simplest useful part is a light bulb: `base: () => [['', 'p1', 'p2', 60, 0]]`, which is a 60 Ω resistor. The TMP36 adds a voltage on its output, `0.5 + 0.01 × temperature`, but only while its supply is above 2.6 V.

Take limits from the datasheet and leave a little room, so a sensible circuit never burns out.

## Every part

The tables list all 400 parts in the order of the Components panel. **Pins** are the ones the editor uses, in the order explained under “Pin order”. **Size** is the finished model in millimeters, legs included: width × depth × height. What each pin does is in `web/js/pinouts.js` and on the [Parts page](https://circuitdynamix.com/parts.html).

Datasheet links are for the part or the main chip on the module. No link means none was checked; look one up for your exact version.

### Development boards

The seven boards from the Uno to the Pico share the same 24 pins here: 3V3, 5V, GND, VIN, A0–A5, D0–D13. Real boards have more pins, in another order. All are built as a printed board with real components on top.

| Part | Know this | Size | How to model it | Docs |
| --- | --- | --- | --- | --- |
| Arduino Uno `arduino` | 5 V logic | 74.1 × 53.1 × 9.1 | Teal board, black socket strips with open holes, big DIP chip, USB-B and power jack | [Arduino](https://docs.arduino.cc/hardware/uno-rev3/) |
| Arduino Mega 2560 `m2560` | 5 V logic, runs the same code | 78.1 × 26.9 × 7.5 | Longer board on four feet, square chip in the middle | [Arduino](https://docs.arduino.cc/hardware/mega-2560/) |
| Arduino Nano `nano` | 5 V logic, fits a breadboard | 33.2 × 12.2 × 5.6 | Slim blue board, chip turned 45°, mini USB, pin strips above and below | [Arduino](https://docs.arduino.cc/hardware/nano/) |
| Arduino Leonardo `leonardo` | 5 V logic, ATmega32U4 | 54.3 × 21.8 × 6.6 | Socket strips and one square chip | [Arduino](https://docs.arduino.cc/hardware/leonardo/) |
| ESP32 DevKit `esp32` | 3.3 V logic, Wi-Fi and Bluetooth | 55.2 × 24.4 × 5.6 | Black board, silver radio module, two buttons | [Espressif](https://documentation.espressif.com/esp32_datasheet_en.pdf) |
| ESP8266 NodeMCU `esp8266` | 3.3 V logic, Wi-Fi | 53.3 × 21.8 × 5.6 | Navy board, silver radio module, two buttons | [Espressif](https://www.espressif.com/sites/default/files/documentation/0a-esp8266ex_datasheet_en.pdf) |
| Raspberry Pi Pico `pico` | 3.3 V logic, RP2040 | 48.3 × 17.8 × 5.6 | Green board, half-round edge pads, white button | [Raspberry Pi](https://datasheets.raspberrypi.com/pico/pico-datasheet.pdf) |
| ATmega328P `atmega328p` | The Uno’s chip. Burns above 6 V | 34.8 × 8.6 × 4.9 | 28-leg DIP case with notch and pin 1 dot | [Microchip](https://ww1.microchip.com/downloads/en/DeviceDoc/Atmel-7810-Automotive-Microcontrollers-ATmega328P_Datasheet.pdf) |

ATmega328P pins 1–28: RESET, PD0, PD1, PD2, PD3, PD4, VCC, GND, XTAL1, XTAL2, PD5, PD6, PD7, PB0, PB1, PB2, PB3, PB4, PB5, AVCC, AREF, GND, PC0, PC1, PC2, PC3, PC4, PC5.

### Breadboards and wires

| Part | Holes or pins | Size | How to model it |
| --- | --- | --- | --- |
| Breadboard `breadboard` | 60 columns; a–e and f–j joined; + and − rails | 157.5 × 53.3 × 8.4 | Off-white block, square holes with sloped rims, center channel, red and blue rail lines. The rail holes sit half a step beside the columns. Dovetail tabs in front (3) and on the right (2), matching slots behind and on the left, as separate `Body_Edges` and `Body_Slots` meshes |
| Half-Size Breadboard `halfboard` | 30 columns, with rails | 81.3 × 53.8 × 8.4 | Same function, shorter, with the same tabs and slots |
| Mini Breadboard `miniboard` | 17 columns, no rails | 50.8 × 33 × 8.4 | Same function, no rails; tabs in front (2) and on the right (1) |
| Solderable Breadboard `solderboard` | None; nothing conducts | 50.8 × 27.9 × 0.6 | Tan board, copper strips, tinned pads |
| Perfboard `perfboard` | None; nothing conducts | 38.1 × 24.1 × 0.6 | Brown board, separate copper pads |
| PCB Prototype Board `protoboard` | None; nothing conducts | 40.6 × 25.4 × 0.6 | Blue board, gold pads, printed row letters |
| Breadboard Power Supply `bbps` | GND, 3V3, 5V | 17.6 × 9.3 × 8.5 | Black module, power jack, USB socket, two regulators |
| Jumper Wire `wire` | 1, 2 | Any length | Drawn by the editor, not in Blender |
| Jumper Cable `cable` | 1, 2 | Any length | Drawn by the editor: soft wire with a plug on each end |

### Connectors & sockets

| Part | Know this | Pins | Size | How to model it |
| --- | --- | --- | --- | --- |
| JST-XH 2-Pin Cable `jst2` | 2-pin JST-XH plug to socket lead | P1, P2, Q1, Q2 | 9.5 x 3.8 x 3.8 | P1 passes to Q1 and P2 to Q2 through red and black wires, metal pins at the ends |
| Alligator Test Leads `alligator` | Two clip test leads, red and black | R1, R2, K1, K2 | 9.4 x 2.9 x 2.8 | Two flat spring clips per lead on a flexible wire, coloured boots, steel jaws |
| Inline Fuse Holder `fuseholder` | Inline 5 x 20 mm fuse holder, 5 A fuse | P1, P2 | 8.1 x 2.3 x 3.6 | Black capsule holder, clear glass fuse with metal caps and wire element |
| 8-Pin Male Header `header8` | 2.54 mm pin header, 1 x 8 male | 1, 2, 3, 4, 5, 6, 7, 8 | 21.3 x 2.7 x 5.0 | Black 1 x 8 pin strip, eight square gold pins |
| 8-Pin Female Socket `header_female8` | 2.54 mm socket header, 1 x 8 female | 1, 2, 3, 4, 5, 6, 7, 8 | 21.3 x 2.7 x 3.0 | Black 1 x 8 socket strip with eight round holes and gold legs |
| 2-Pin Screw Terminal `screwterm2` | 5.08 mm pitch 2-way PCB screw terminal block | 1, 2 | 7.2 x 4.5 x 3.8 | Blue two-way terminal block with two steel screws and clamp plates |
| 3-Pin Screw Terminal `screwterm3` | 5.08 mm pitch 3-way PCB screw terminal block | 1, 2, 3 | 10.1 x 4.5 x 3.8 | Blue three-way terminal block with three steel screws |
| RJ45 Ethernet Jack `rj45` | 8P8C shielded RJ45 socket with 8 breakout pins | 1, 2, 3, 4, 5, 6, 7, 8 | 20.8 x 10.7 x 5.9 | Shielded steel RJ45 jack with eight gold contacts at the front |
| 3.5mm Audio Jack `audiojack3` | TRS stereo 3.5 mm jack breakout, 3 pins | TIP, RING, SLEEVE | 6.3 x 9.3 x 4.1 | Black body with nickel 3.5 mm barrel and three solder legs |
| USB-A Female Breakout `usba_breakout` | USB-A socket to 4 solder pins | VBUS, D-, DP, GND | 16.3 x 10.2 x 6.2 | Blue board with steel USB-A socket, capacitors and four header pins |
| Micro-USB Breakout `microusb_breakout` | Micro-USB B female socket to 5 solder pads | VBUS, D-, DP, ID, GND | 17.3 x 10.2 x 5.5 | Blue board with small steel Micro-USB socket and capacitors |
| SMA Connector Breakout `sma_breakout` | Female SMA edge connector to signal and ground pins | SIG, GND | 11.7 x 12.4 x 6.9 | Blue board with threaded nickel SMA barrel and ceramic capacitors |
| BNC Connector Breakout `bnc_breakout` | Female BNC socket to signal and ground pins | SIG, GND | 12.7 x 14.1 x 7.6 | Blue board with nickel BNC bayonet barrel and two lugs |
| 2x5 Box Header `header2x5` | 10-pin 2x5 IDC box header, 2.54 mm | 1, 3, 5, 7, 9, 2, 4, 6, 8, 10 | 14.5 x 11.6 x 5.0 | Black 2x5 shrouded IDC box header with notch and gold pins |
| Banana Socket Pair `banana_jack` | Red and black 4 mm binding posts | +, - | 11.1 x 5.1 x 5.0 | Black base with red and black 4 mm binding posts |


### Passives

| Part | Know this | Pins | Size | How to model it |
| --- | --- | --- | --- | --- |
| Resistor `resistor` | 330 Ω to start. Burns above 1 W | 1, 2 | 10.5 × 2.7 × 6.8 | Turned “dog bone” body, four color bands, axial wires |
| Potentiometer `pot` | 10 kΩ | End 1, Wiper, End 2 | 9.4 × 8.9 × 9.7 | Blue base, fluted black knob with a white mark; the knob turns |
| Trimmer `trimpot` | 10 kΩ, burns above 0.5 W | 1, Wiper, 3 | 7.1 × 6.6 × 5.2 | Small blue block, white slotted screw that turns |
| Slide Potentiometer `slidepot` | 10 kΩ | 1, Wiper, 3 | 35.1 × 6.6 × 9.6 | Long metal case, dark slot, scale, black cap that slides |
| Capacitor `capacitor` | 100 µF, burns above 25 V or backwards | −, + | 5.1 × 5.1 × 13.7 | Tall can, printed sleeve with − stripe, vent lines on top |
| Ceramic Capacitor `ceramic` | 100 nF, no direction | 1, 2 | 5.7 × 1.5 × 8.6 | Orange dipped disc printed 104, resin running down the legs |
| Inductor `inductor` | 10 mH, burns above 3 A | 1, 2 | 6.7 × 6.5 × 8.5 | Dark ferrite drum with visible copper turns, printed 103 |
| Transformer `transformer` | Works on AC only | PRI 1, PRI 2, SEC 1, SEC 2 | 12.2 × 9.4 × 13.2 | Stack of steel sheets, yellow tape, copper windings |
| Crystal `crystal` | 16 MHz, open to steady current | 1, 2 | 7.9 × 3.4 × 7.4 | Low oval metal can with a base rim, printed 16.000 |

| Varistor 10D471K `varistor` | Metal-oxide varistor · clamps above 470 V | 1, 2 | 7.9 x 1.3 x 9.9 | Yellow-orange disc printed 10D471K and MOV, two bent leads on 2-hole spacing |  |
| Ferrite Bead `ferritebead` | Axial ferrite bead · high-frequency noise filter | 1, 2 | 10.6 x 3.3 x 4.3 | Black ferrite cylinder on a tinned axial wire printed FB |  |
| 5W Ceramic Resistor `powerresistor` | 10 ohm, 5 W ceramic power resistor | P1, P2 | 10.6 x 3.7 x 4.2 | White ceramic block with raised ends and axial leads |
| Current Shunt 0.01Ω `shunt` | 0.01 ohm precision current shunt, 5 W | P1, P2 | 8.3 x 2.9 x 3.9 | Black base, folded brass strip and two heavy solder terminals |
| PTC Resettable Fuse `ptc` | Resettable polyfuse, holds 0.5 A | P1, P2 | 5.5 x 1.0 x 5.2 | Yellow disc body on two bent wire leads |
| Resistor Network 8x10k `resnet` | Eight 10 kohm resistors in a 9-pin SIP package | 1, 2, 3, 4, 5, 6, 7, 8, 9 | 23.9 x 3.2 x 4.4 | Orange body, row of legs, pin 1 dot and printed value |
| 32.768 kHz Crystal `crystal32` | 32.768 kHz watch crystal | P1, P2 | 5.4 x 2.7 x 6.3 | Small metal can on two leads, printed frequency on top |
| Common-Mode Choke `choke` | Common-mode choke, 2 x 10 mH, 1 A | 1, 2, 3, 4 | 11.9 x 7.0 x 7.2 | Ferrite ring with copper windings on both sides and four leads |
| 10-Turn Trimmer 10k `trimpot_multi` | 10 kΩ multi-turn cermet trimmer potentiometer | E1, WIPER, E2 | 7.4 x 6.4 x 5.7 | Blue cermet trimmer block with brass screw and three legs |
| 10uH Power Inductor `ind_power` | 10 µH shielded power inductor, 3 A | 1, 2 | 6.0 x 6.0 x 5.3 | Grey shielded inductor cube with black top and two leads |
| 4x10k Isolated Network `resnet_iso` | 8-pin isolated resistor array, four 10 kΩ resistors | 1, 2, 3, 4, 5, 6, 7, 8 | 9.2 x 12.7 x 4.9 | Orange 8-pin isolated resistor network with four 10k elements |
| Dual Gang Potentiometer `pot_dual` | 10 kΩ dual-gang rotary potentiometer, 6 pins | E1, W1, E2, E3, W2, E4 | 10.7 x 8.7 x 7.9 | Blue dual-gang pot with two sections sharing one fluted knob |
| 50A Current Shunt `shunt_50a` | 0.001 Ω · 10 W metal-strip current shunt | 1, 2 | 8.3 x 3.2 x 3.9 | Black base with brass strip shunt and two heavy terminals |
| 1uF Film Capacitor `capacitor_film` | 1 µF 63 V metallized film capacitor | 1, 2 | 8.1 x 2.9 x 4.4 | Red box film capacitor with printed value and two legs |
| 275VAC MOV `mov_275` | 14 mm metal-oxide varistor, 275 V AC | 1, 2 | 6.1 x 1.2 x 6.5 | Yellow 14 mm varistor disc with printed 275V and two wire legs |
| 1mH Axial Choke `inductor_axial` | 1 mH axial inductor, 20 mA | 1, 2 | 10.6 x 2.2 x 3.5 | Brown axial choke with four colour bands and bent leads |


### Diodes, LEDs and fuses

| Part | Know this | Pins | Size | How to model it | Docs |
| --- | --- | --- | --- | --- | --- |
| LED `led` | 5 mm, burns above 50 mA | Cathode −, Anode + | 5.2 × 5.4 × 17.5 | Clear dome, rim with a flat side at the cathode, cup and post inside, longer + leg |  |
| RGB LED `rgbled` | Common cathode, a resistor per color | G, K, R, B | 8.1 × 5.4 × 17.5 | LED shape with a milky lens and four legs, K the longest |  |
| LED Bar Graph `bargraph` | 10 separate LEDs | 1–10: A1 to A10. 11–20: K10 to K1 | 26.2 × 9.9 × 6.1 | White block, dark face, ten named bars |  |
| Light Bulb `bulb` | 3 to 9 V, burns above 13 V | 1, 2 | 9.1 × 9.1 × 16.5 | Black socket, screw thread, thin glass, coiled filament |  |
| Infrared LED `irled` | About 1.2 V, light is invisible | Cathode −, Anode + | 5.2 × 5.4 × 17.5 | LED shape, violet-tinted lens |  |
| Laser Module `laser` | 650 nm red laser, 5 V | S, NC, GND | 18.3 x 11.2 x 7.8 | Red board, brass laser barrel with red lens, printed KY-008 | [KY-008](https://arduinomodules.info/ky-008-laser-transmitter-module) |
| Photodiode `photodiode` | Current follows light | Cathode −, Anode + | 5.2 × 5.4 × 17.5 | LED shape, nearly black lens |  |
| Diode `diode` | 1N4001, 1 A, 0.7 V drop | Anode +, Cathode − | 10.6 × 2.6 × 6.4 | Black cylinder, light band at the cathode | [Vishay](https://www.vishay.com/docs/88503/1n4001.pdf) |
| Zener Diode `zener` | Holds 5.1 V in reverse | Anode +, Cathode − | 10.6 × 2 × 6.1 | Small orange glass body, black band, metal inside |  |
| Schottky Diode `schottky` | 1N5819, 0.3 V drop | Anode +, Cathode − | 10.6 × 2.6 × 6.4 | Same as the diode, with a white band | [Vishay](https://www.vishay.com/docs/88525/1n5817.pdf) |
| Bridge Rectifier `bridge` | KBP206, 2 A | +, \~, \~, − | 14 × 3.2 × 11.9 | Flat black block with one cut corner, marks above the legs |  |
| Fuse `fuse` | Melts above 0.5 A | 1, 2 | 11.8 × 3.5 × 5.6 | Glass tube, metal end caps, thin wire inside |  |

| TVS Diode 1.5KE15A `tvs` | 1500 W transient-voltage suppressor · 15 V breakdown, 12.8 V standoff | Anode +, Cathode − | 10.6 x 3.4 x 5 | Black axial epoxy body printed 1.5KE15A, silver band and thick leads |  |
| White LED 1 W `led1w` | 1 W white power LED on a star board · 3.2 V | Anode +, Cathode − | 15.2 x 15.2 x 2.8 | Star-shaped aluminium board, white LED package with a clear yellow-phosphor dome, red and black leads |  |
| Red/Green LED `bicolorled` | 3-pin common-cathode red and green LED | R, K, G | 5.6 x 5.3 x 16.9 | Clear 5 mm LED lens with three legs and a flat rim; red and green dies inside |  |
| Phototransistor `phototransistor` | NPN phototransistor in a clear 3 mm lens | c, e | 2.8 x 2.8 x 4.3 | Clear LED-like lens with a visible die and two legs |  |
| UV LED 395 nm `uvled` | 395 nm UV LED, about 3.2 V at 20 mA | A, K | 2.8 x 2.8 x 4.3 | Small clear lens, purple die inside, anode the long leg |  |
| WS2812B RGB LED `ws2812` | Single addressable RGB LED on a 4-pin breakout | VCC, GND, DIN, DOUT | 13.2 x 10.1 x 5.6 | Black board, white 5050 LED package and milky lens |  |
| Bidirectional TVS 15V `tvsbidir` | Bidirectional 15 V TVS, 600 W surge | P1, P2 | 10.5 x 2.5 x 3.2 | Black SMB body with metal end caps and printed SMBJ15CA |  |
| RGB LED Common Anode `rgbled_ca` | 4-pin RGB LED with common anode | r, g, b, a | 7.9 x 3.8 x 6.4 | Milky lens with three visible dies and four separate legs |  |
| RGB LED Common Cathode `rgbled_cc` | 4-pin red/green/blue LED with shared negative leg | r, G, B, K | 7.9 x 3.8 x 6.4 | Clear 4-leg RGB LED lens with three visible colour dies |  |
| 1N4148 Signal Diode `diode_4148` | Small-signal fast diode · 100 V · 200 mA | A, K | 10.5 x 1.7 x 2.9 | Orange glass axial diode with black band and two leads |  |
| 1N5408 Power Diode `diode_power` | 3 A 1000 V silicon rectifier diode | A, K | 11.7 x 2.9 x 4.0 | Black plastic axial power diode with silver band and heavy leads |  |
| Unidirectional TVS 15V `tvs_unidir` | SMBJ15A · 600 W unidirectional surge diode | K, A | 10.5 x 2.5 x 3.2 | Black SMB TVS body with metal end caps and printed SMBJ15A |  |
| Blade Fuse 10A `fuse_blade` | Standard automotive blade fuse · 10 A | 1, 2 | 8.9 x 1.6 x 5.9 | Yellow automotive blade fuse with clear window and two metal blades |  |
| 5V ESD Protection Diode `tvs_5v` | PESD5V0S1UL · 5 V unidirectional ESD diode | 1, 2 | 8.0 x 1.4 x 2.6 | Small black axial ESD diode with metal end caps |  |
| 4-Channel ESD Array `tvs_array` | USBLC6-4SC6 · 4-channel 5 V ESD protection array | IO1, GND, IO2, IO3, VCC, IO4 | 22.9 x 9.7 x 4.9 | Purple board with 6-pin SOT-23-6 protection array and passives |  |


### Sensors

Most are modules: a small printed board on a pin strip, with one recognizable sensor on top. Start with `module(key)` and add that sensor.

| Part | Know this | Pins | Size | How to model it | Docs |
| --- | --- | --- | --- | --- | --- |
| Photoresistor `ldr` | Resistance falls in light | 1, 2 | 6.6 × 7.2 × 4.7 | Pale disc with two flat sides and a red zigzag track under a clear coat |  |
| Thermistor `thermistor` | NTC, 10 kΩ at 25 °C | 1, 2 | 5.5 × 1.9 × 8.5 | Dark dipped disc printed 103 |  |
| TMP36 `tmp36` | 0.5 V at 0 °C, plus 0.01 V per °C | +V, OUT, GND | 5.9 × 4.6 × 7.5 | TO-92 case | [Adafruit](https://learn.adafruit.com/tmp36-temperature-sensor) |
| LM35 `lm35` | Analog, 10 mV per °C | VCC, OUT, GND | 5.9 x 4.6 x 7.5 | TO-92 case printed LM35 / DZ | [TI](https://www.ti.com/lit/ds/symlink/lm35.pdf) |
| PIR Motion Sensor `pir` | HIGH on motion | VCC, OUT, GND | 12.4 × 13.2 × 8.4 | Green board, white dome of small flat panes | [Adafruit](https://learn.adafruit.com/pir-passive-infrared-proximity-motion-sensor) |
| HC-SR501 `hcsr501` | HIGH on motion | VCC, OUT, GND | 12.4 × 13.2 × 9 | Same, larger dome and two orange trimmers | [Adafruit](https://learn.adafruit.com/pir-passive-infrared-proximity-motion-sensor) |
| IR Obstacle Sensor `ir` | LOW when something is close | VCC, GND, OUT | 11.7 × 9.6 × 6.7 | One clear and one dark LED facing forward, black wall between |  |
| IR Receiver `irreceiver` | 38 kHz remote receiver, output LOW while receiving | OUT, GND, VCC | 6.3 × 5.6 × 10.4 | Black three-leg receiver with a dark round lens, printed 1838 | [VS1838B](https://radiolux.com.ua/files/pdf/VS1838B.pdf) |
| Line Tracking Sensor `linefinder` | TCRT5000 infrared reflectance, analog + digital outputs | VCC, GND, DO, AO | 12.7 x 10.7 x 5.7 | Blue board, black dual-lens sensor facing forward, LM393 comparator and trimmer | [TCRT5000](https://www.vishay.com/docs/83760/tcrt5000.pdf) |
| Sound Sensor `sound` | Analog, follows loudness | VCC, GND, OUT | 12.4 × 9.9 × 6.6 | Red board, round metal microphone with a felt face |  |
| Soil Moisture `soil` | Analog, follows moisture | VCC, GND, OUT | 12.4 × 14.8 × 4.8 | Two pointed gold prongs at the front |  |
| Water Level `water` | Analog, 0 to 4 cm | VCC, GND, SIG | 13.7 × 25.8 × 4.8 | Long red board with ten gold stripes |  |
| Rain Sensor `rain` | Analog falls as it gets wetter, DO LOW in rain | VCC, GND, DO, AO | 12.7 × 21.1 × 5.8 | Blue LM393 board and a separate comb plate on two wires | [FC-37](https://mantech.co.za/datasheets/products/170689_BG.pdf) |
| Turbidity Sensor `turbidity` | Analog water clarity, falls in cloudy water | VCC, GND, SIG | 12.7 x 20.6 x 6.2 | Blue board, optical probe on a short cable with two clear prongs | [DFRobot](https://media.digikey.com/pdf/data%20sheets/dfrobot%20pdfs/sen0189_web.pdf) |
| TDS Sensor `tds` | Analog, 0 to 1000 ppm | VCC, GND, SIG | 12.7 x 21.3 x 5.9 | Blue board and white probe with two steel electrodes | [DFRobot](https://mm.digikey.com/Volume0/opasdata/d220001/medias/docus/2309/SEN0244_Web.pdf) |
| pH Sensor Module `ph` | PH-4502C analog pH, 0 to 14 | TO, DO, PO, GND, GND, VCC | 20.3 x 22.6 x 7.1 | Blue board, two trimmers, BNC socket and black probe with glass bulb | [PH-4502C](https://uelectronics.com/wp-content/uploads/2019/10/ph-sensor-ph-4502c.pdf) |
| Hall Effect `hall` | LOW near a magnet | VCC, GND, OUT | 11.2 × 9.1 × 7.7 | Small three-leg sensor standing up, printed 44E |  |
| SW-420 Vibration `vibration` | Digital, HIGH when shaken | VCC, GND, DO | 13.7 x 9.3 x 6.2 | Blue board, blue spring tube with metal ends and trimmer | [Manual](https://shillehtek.com/blogs/shillehtek-product-manuals/vibration-sensor-sw-420-arduino-module-manual) |
| MQ-2 Gas `mq2` | Digital and analog outputs | VCC, GND, DO, AO | 14.2 × 12.4 × 8.9 | Black base and a round can of steel mesh |  |
| MQ-135 Air Quality `mq135` | Analog rises with pollution, DO alarm | VCC, GND, DO, AO | 14.2 x 12.4 x 8.9 | Blue board and round steel-mesh gas can, printed MQ-135 | [Joy-IT](https://www.joy-it.net/files/files/Produkte/SEN-MQ135-V2/SEN-MQ135-V2_Datasheet-EN_2026-01-15.pdf) |
| MH-Z19B CO₂ `mhz19` | NDIR CO₂, 400 to 5000 ppm | VIN, GND, TX, RX, PWM, HD, VO | 26.9 x 14.1 x 10.1 | Cream box with gold mesh top and 7 pins | [Winsen](https://files.rct.ru/pdf/sensor/mh-z19b.pdf) |
| Flame `flame` | DO goes LOW and AO falls near fire | VCC, GND, DO, AO | 12.7 × 13.8 × 7 | Red board, dark LED lying over the front edge |  |
| HC-SR04 `hcsr04` | Distance by sound | VCC, TRIG, ECHO, GND | 23.9 × 6.4 × 11.3 | Standing blue board, two mesh-topped cans marked T and R | [SparkFun](https://cdn.sparkfun.com/datasheets/Sensors/Proximity/HCSR04.pdf) |
| DHT11 `dht11` | Temperature and humidity | VCC, DATA, GND | 13.7 × 9.1 × 6.6 | Blue case with a real slotted grille | [Adafruit](https://learn.adafruit.com/dht) |
| DHT22 `dht22` | −40 to 80 °C, 0.1° steps | VCC, DATA, GND | 13.7 × 9.1 × 7.3 | Larger white case, finer grille | [Adafruit](https://learn.adafruit.com/dht) |
| DS18B20 `ds18b20` | Digital thermometer | GND, DQ, VDD | 5.9 × 4.6 × 7.5 | TO-92 case | [Datasheet](https://cdn-shop.adafruit.com/datasheets/DS18B20.pdf) |
| Flex Sensor `flex` | 25 kΩ flat, 100 kΩ bent | 1, 2 | 4.8 × 35.8 × 2.8 | Long thin brown film with dark pads | [Datasheet](https://cdn.sparkfun.com/datasheets/Sensors/ForceFlex/FLEX%20SENSOR%20DATA%20SHEET%202014.pdf) |
| Force Sensor `fsr` | FSR402, resistance falls when pressed | 1, 2 | 14 × 26 × 2.6 | Thin film: round pad on a narrow tail | [Interlink](https://www.interlinkelectronics.com/fsr-402) |
| BMP280 `bmp280` | Air pressure, I²C | VCC, GND, SDA, SCL | 10.2 × 8.1 × 5.1 | Purple board, tiny metal can with a pinhole | [Adafruit](https://learn.adafruit.com/adafruit-bmp280-barometric-pressure-plus-temperature-sensor-breakout) |
| BME280 Environment `bme280` | Temperature, humidity and pressure, I²C | VCC, GND, SDA, SCL | 10.2 x 8.1 x 5.1 | Blue board, tiny metal can with a pinhole | [Adafruit](https://learn.adafruit.com/adafruit-bme280-humidity-barometric-pressure-sensor-breakout) |
| ADXL335 `adxl335` | 3-axis accelerometer, ±3 g, analog outputs | VCC, X, Y, Z, GND, ST | 15.2 × 10.8 × 5.0 | Blue board, square chip, two capacitors and printed pin names | [Analog Devices](https://www.analog.com/media/en/technical-documentation/data-sheets/adxl335.pdf) |
| MPU6050 Gyro `mpu6050` | GY-521 6-axis accelerometer + gyroscope, I²C | VCC, GND, SCL, SDA, XDA, XCL, AD0, INT | 20.3 x 14.2 x 5.0 | Blue board, square chip, small regulator and eight printed pins | [TDK](https://invensense.tdk.com/wp-content/uploads/2015/02/MPU-6000-Datasheet1.pdf) |
| TCS34725 Colour `tcs34725` | RGB + clear light, I²C | VCC, GND, SDA, SCL, INT, LED | 17.8 x 11.2 x 6.6 | Purple board, clear domed lens and four white LEDs | [ams](https://cdn-shop.adafruit.com/datasheets/TCS34725.pdf) |
| Pulse Sensor `pulse` | Heart-rate sensor, analog | VCC, GND, SIG | 15.7 x 15.7 x 4.7 | Plain square blue board, green LED and printed pads | [PulseSensor](https://cdn-shop.adafruit.com/product-files/1093/PulseSensorAmpedGettingStartedGuide.pdf) |
| ACS712 Current `acs712` | Hall current sensor, ±20 A | IP+, IP-, VCC, OUT, GND | 16.8 x 11.7 x 7.4 | Blue board, green screw terminal and wide SOIC chip | [Datasheet](https://www.sparkfun.com/datasheets/BreakoutBoards/0712.pdf) |
| Rotary Encoder `rotaryencoder` | Turns without end, has a push switch | VCC, GND, CLK, DT, SW | 12.7 × 10.2 × 10.1 | Steel body, fluted black knob |  |
| Joystick `joystick` | Two analog axes and a switch | VCC, GND, VRX, VRY, SW | 14.2 × 12.4 × 10.2 | Steel box, black boot and thumb cap |  |
| RFID RC522 `rfid` | 13.56 MHz, SPI, 3.3 V | 3.3V, GND, SDA, SCK, MOSI, MISO, IRQ, RST | 21.3 × 14.5 × 5.2 | Blue board with a printed square antenna coil |  |

| SHT31 Temp & Humidity `sht31` | I2C temperature and humidity · ±2% RH | VCC, GND, SDA, SCL | 14.2 x 11.2 x 5.3 | Blue board, white sensor cap with a small window, regulator and pull-ups |  |
| BH1750 Light Sensor `bh1750` | I2C light sensor · 1 to 65535 lux | VCC, GND, SCL, SDA, ADDR | 15.7 x 11.4 x 5.1 | Purple GY-302 board, clear domed lens over the sensor, five printed pins |  |
| VL53L0X ToF Distance `vl53l0x` | Laser time-of-flight · 30 to 2000 mm | VCC, GND, SDA, SCL, XSHUT, GPIO | 18.8 x 12.6 x 5.4 | Purple board, steel optical module with two glass lenses, six printed pins |  |
| MAX30102 Pulse Oximeter `max30102` | I2C heart-rate and SpO2 sensor | VCC, GND, SDA, SCL, INT | 16.3 x 11.8 x 4.8 | Purple board, black glass window over the red and IR LEDs, five pins |  |
| MLX90614 IR Thermometer `mlx90614` | Non-contact infrared thermometer · I2C | VCC, GND, SDA, SCL | 14.2 x 11.7 x 6.8 | Blue GY-906 board, metal TO-39 can with dark IR window, four pins |  |
| SGP30 Air Quality `sgp30` | I2C VOC and equivalent CO2 sensor | VCC, GND, SDA, SCL | 14.2 x 11.2 x 5.8 | Blue board, metal sensor can with a small vent hole, four pins |  |
| HMC5883L Compass `hmc5883l` | GY-271 3-axis magnetometer · I2C | VCC, GND, SCL, SDA, DRDY | 16.3 x 11.7 x 4.9 | Blue GY-271 board, small HMC chip, gold compass arrows printed on the silkscreen |  |
| APDS9960 Gesture Sensor `apds9960` | I2C proximity, colour and gesture sensor | VCC, GND, SDA, SCL, INT | 15.7 x 11.3 x 4.9 | Blue board, clear rectangular window over the sensor chip, five pins |  |
| MQ-3 Alcohol Sensor `mq3` | Alcohol vapour sensor · analog + digital | VCC, GND, DO, AO | 14.2 x 12.4 x 8.9 | Blue LM393 board, steel-mesh gas can, red and green LEDs, blue trimmer |  |
| MQ-7 Carbon Monoxide `mq7` | CO gas sensor · analog + digital | VCC, GND, DO, AO | 14.2 x 12.4 x 8.9 | Blue LM393 board, steel-mesh gas can, red and green LEDs, blue trimmer |  |
| GUVA-S12SD UV Sensor `uv` | Analog ultraviolet light sensor · UV index | VCC, GND, OUT | 12.2 x 9.8 x 5.6 | Small blue board, metal UV photodiode with a clear dome, three pins |  |
| GP2Y1010 Dust Sensor `dust` | Optical dust sensor · 0 to 500 µg/m³ | VLED, LEDG, LED, GND, OUT, VCC | 18.8 x 11.9 x 6 | Black board with a black optical block, two round lenses and a steel shield |  |
| INA219 Power Monitor `ina219` | I2C current, voltage and power monitor · ±3.2 A | VCC, GND, SDA, SCL, IN+, IN− | 17.8 x 12.2 x 7.4 | Purple board, SOIC chip, 0.1 Ω shunt and green two-way screw terminal |  |
| Voltage Sensor 25 V `voltagesensor` | 0 to 25 V resistive divider module | VCC, GND, SIG, GND2 | 14.2 x 12.1 x 7.4 | Blue board, two axial resistors, green terminal and plated holes |  |
| HX711 Load Cell Amp `hx711` | 24-bit load-cell amplifier · 10 Hz | VCC, GND, DT, SCK | 18.8 x 11.7 x 4.9 | Red board, SOP-16 HX711 chip, capacitors and four gold load-cell pads |  |
| Capacitive Soil Sensor `soilcap` | Capacitive moisture sensor v1.2 · analog | VCC, GND, OUT | 9.1 x 28.9 x 2.1 | Long black probe board with gold capacitive traces, small chip and three-pin header |  |
| Water Flow Sensor `waterflow` | YF-S201 hall-effect flow meter · 1 to 30 L/min | VCC, GND, SIG | 13.9 x 9.4 x 6.2 | Black plastic body with brass threaded ports, red paddle wheel and three coloured wires |  |
| AMG8833 Thermal Camera `amg8833` | 8×8 infrared thermal array · I2C | VCC, GND, SDA, SCL, INT | 15.7 x 11.8 x 5.5 | Purple board, square metal thermal sensor can with a dark lens, five pins |  |
| MQ-4 Methane Sensor `mq4` | Methane / natural gas sensor, analog and digital | VCC, GND, DO, AO | 14.7 x 12.7 x 8.9 | Blue board with steel mesh gas sensor and trimmer |  |
| MQ-5 LPG Sensor `mq5` | LPG / natural gas sensor, analog and digital | VCC, GND, DO, AO | 14.7 x 12.7 x 8.9 | Same board with mesh sensor marked MQ-5 |  |
| MQ-8 Hydrogen Sensor `mq8` | Hydrogen sensor, analog and digital | VCC, GND, DO, AO | 14.7 x 12.7 x 8.9 | Same board with mesh sensor marked MQ-8 |  |
| Sharp Distance 10-80cm `sharp` | GP2Y0A21 infrared distance sensor, 10-80 cm | VCC, GND, OUT | 15.7 x 11.5 x 6.5 | Black housing with two round IR lenses on a blue board |  |
| US-100 Ultrasonic `us100` | Waterproof ultrasonic distance sensor, 2-450 cm | VCC, GND, TRIG, ECHO | 15.7 x 14.0 x 6.3 | Blue board with large metal mesh transducer can |  |
| PMS5003 PM2.5 Sensor `pms5003` | Laser particulate sensor, PM1.0 / PM2.5 / PM10 | VCC, GND, TXD, RXD, SET | 19.3 x 15.7 x 9.0 | Black box with inlet slots and lid on a black board |  |
| SCD30 CO2 Sensor `scd30` | NDIR CO2, temperature and humidity sensor | VCC, GND, SDA, SCL | 18.3 x 13.4 x 6.6 | Gold metal can on a green board with printed label |  |
| MAX6675 Thermocouple `max6675` | K-type thermocouple amplifier over SPI | GND, VCC, SCK, CS, SO | 19.0 x 11.7 x 7.4 | Blue board with SOIC chip, passives and screw terminal |  |
| MAX31865 RTD Amp `max31865` | PT100 / PT1000 RTD amplifier over SPI | VIN, GND, SCK, SDO, SDI, CS | 21.1 x 12.2 x 7.4 | Blue board with SOIC chip and green screw terminal |  |
| MPU9250 9-Axis IMU `mpu9250` | 9-axis accelerometer, gyroscope and magnetometer | VCC, GND, SCL, SDA, XDA, XCL, AD0, INT | 24.9 x 11.7 x 5.0 | Purple board with QFP sensor and passives |  |
| ICM-20948 9-Axis IMU `icm20948` | Low-power 9-axis IMU | VCC, GND, SDA, SCL, INT, FSYNC, AD0, NCS | 24.9 x 11.7 x 5.0 | Purple board with QFP sensor and passives |  |
| MS5611 Barometer `ms5611` | High-resolution barometric pressure sensor | VCC, GND, SDA, SCL | 15.7 x 11.2 x 4.9 | Blue board with metal-lidded sensor and vent hole |  |
| BMP390 Barometer `bmp390` | Precise barometric pressure and temperature sensor | VCC, GND, SDA, SCL, INT | 15.7 x 11.2 x 5.1 | Purple board with metal lid and small vent hole |  |
| BME680 Environment `bme680` | Temperature, humidity, pressure and VOC sensor | VCC, GND, SDA, SCL | 15.7 x 11.2 x 5.8 | Blue board with metal-lidded sensor package |  |
| AHT20 Temp & Humidity `aht20` | I2C temperature and humidity sensor | VCC, GND, SDA, SCL | 15.2 x 10.7 x 5.3 | Blue board with white sensor package and vent |  |
| SHT40 Temp & Humidity `sht40` | High-accuracy temperature and humidity sensor | VCC, GND, SDA, SCL | 15.2 x 10.7 x 5.3 | Purple board with white sensor package and vent |  |
| TMP117 Temp Sensor `tmp117` | Precision digital thermometer | VCC, GND, SDA, SCL | 14.7 x 10.7 x 4.8 | Purple board with small black sensor package |  |
| TSL2591 Light Sensor `tsl2591` | High-dynamic-range light sensor | VCC, GND, SDA, SCL, INT | 16.8 x 11.7 x 4.9 | Purple board with black optical window over the sensor |  |
| ADXL345 Accelerometer `adxl345` | 3-axis digital accelerometer | VCC, GND, SDA, SCL, CS, INT | 18.8 x 11.7 x 5.0 | Blue board with QFP accelerometer and passives |  |
| VL53L1X ToF 4m `vl53l1x` | Long-range laser time-of-flight distance sensor | VCC, GND, SDA, SCL, XSHUT, INT | 18.8 x 12.6 x 5.4 | Purple board with steel optical can and two lenses |  |
| AS5600 Magnetic Encoder `as5600` | Contactless magnetic rotary encoder | VCC, GND, SDA, SCL, OUT, DIR | 19.3 x 12.2 x 5.0 | Purple board with QFP sensor and printed magnet circle |  |
| RCWL-0516 Radar `rcwl0516` | 3.2 GHz radar motion sensor | VCC, GND, OUT, CDS, V33 | 19.3 x 12.2 x 4.9 | Red board with shielding can and printed antenna |  |
| Knock Sensor Module `knock` | Piezo knock sensor module | VCC, GND, OUT | 14.2 x 11.6 x 5.7 | Blue board with large round piezo disc and trimmer |  |
| MAX4466 Mic Amp `max4466` | Electret microphone amplifier | VCC, GND, OUT | 14.7 x 10.7 x 5.9 | Blue board with round electret capsule and trimmer |  |
| AD8232 ECG Sensor `ad8232` | Single-lead ECG front end | GND, VCC, OUT, LO-, LO+, SDN | 21.8 x 12.2 x 4.9 | Blue board with SOIC chip and printed ECG label |  |
| TF-Luna LiDAR `tfmini` | TF-Luna single-point LiDAR | VCC, GND, TXD, RXD | 17.3 x 12.3 x 5.9 | Blue board with steel two-lens optical housing |  |
| Load Cell 20kg `loadcell` | 20 kg bar load cell, four-wire bridge | E+, E-, A+, A- | 8.2 x 15.2 x 5.1 | Aluminium bar with mounting holes, four strain gauges and coloured wires |  |
| LCD 16x2 3.3V `lcd1602_3v3` | 16 x 2 LCD for 3.3 V boards | VCC, GND, SDA, SCL | 21.3 x 2.3 x 14.0 | Green upright board, black bezel and screen area |  |
| DS18B20 Waterproof Probe `ds18b20_probe` | Stainless steel DS18B20 1-Wire temperature probe · 1 m cable | VCC, GND, DATA | 5.4 x 19.2 x 4.2 | Stainless steel probe on a white tag with three coloured leads |  |
| PT100 RTD Probe `pt100` | PT100 platinum resistance thermometer · 2-wire probe | 1, 2 | 5.4 x 11.1 x 3.8 | Stainless steel RTD probe on a white tag with two red leads |  |
| MQ-9 CO / Gas Sensor `mq9` | Carbon monoxide and combustible gas sensor · analog + digital | VCC, GND, DO, AO | 14.7 x 12.7 x 8.4 | Blue board with steel-mesh gas sensor, trimmer and four pins |  |
| MQ-131 Ozone Sensor `mq131` | Ozone (O3) gas sensor · analog + digital | VCC, GND, DO, AO | 14.7 x 12.7 x 8.4 | Blue board with steel-mesh ozone sensor, trimmer and four pins |  |
| MPX5010 Pressure Sensor `mpx5010` | 0-10 kPa differential pressure sensor · 0.2-4.7 V output | VCC, GND, OUT | 16.3 x 12.5 x 6.3 | Blue board with white two-port pressure sensor and three pins |  |
| ACS758 50A Current Sensor `acs758` | ACS758LCB-050B Hall current sensor · 50 A bidirectional | VCC, GND, OUT | 22.9 x 13.2 x 5.0 | Blue board with copper current bar, sensor chip and three pins |  |
| INA226 Current Monitor `ina226` | INA226 36 V 16-bit I2C current/power monitor with shunt | VCC, GND, SDA, SCL, IN+, IN-, ALERT | 23.9 x 12.2 x 4.9 | Purple board with green shunt terminal, monitor chip and seven pins |  |
| ZMPT101B AC Voltage `zmpt101b` | ZMPT101B AC voltage sensor module · 0-250 V AC | VCC, GND, OUT | 17.3 x 12.2 x 6.9 | Blue board with blue transformer, trimmer and three pins |  |
| SCT-013 AC Current Clamp `sct013` | SCT-013-000 100 A split-core current transformer with burden board | VCC, GND, OUT | 16.3 x 11.2 x 11.4 | Blue burden board with black split-core current transformer and three pins |  |
| PZEM-004T AC Energy Meter `pzem004t` | PZEM-004T V3 AC energy meter module · 100 A · UART | VCC, GND, TXD, RXD | 19.8 x 14.2 x 7.2 | Black board with transformer, CT coil, terminal block and four pins |  |
| AS7341 11-Channel Spectrometer `as7341` | AS7341 11-channel visible + near-IR spectral sensor · I2C | VCC, GND, SDA, SCL, INT | 16.3 x 11.2 x 4.8 | Purple board with black optical sensor window and five pins |  |
| PMW3901 Optical Flow `pmw3901` | PMW3901 optical flow sensor module · SPI · drone position hold | VCC, GND, CS, SCK, MOSI, MISO, INT | 21.8 x 11.2 x 5.2 | Blue board with black optical-flow camera lens and seven pins |  |
| 8-Channel Line Array `linearray8` | 8-channel infrared line tracking sensor array · digital outputs | VCC, GND, S1, S2, S3, S4, S5, S6, S7, S8 | 32.5 x 9.7 x 5.0 | Black board with row of eight IR emitter-receiver pairs and ten pins |  |
| 49E Linear Hall Sensor `hall_linear` | SS49E ratiometric linear Hall-effect sensor · TO-92 | VCC, GND, OUT | 5.6 x 4.4 x 11.6 | TO-92 plastic case, printed 49E and HALL |  |
| EMG Muscle Sensor `emg` | MyoWare-compatible electromyography muscle sensor module | VCC, GND, OUT | 16.3 x 11.2 x 5.0 | Red board with three round snap electrode pads, amplifier chip and three pins |  |
| GSR Skin Response Sensor `gsr` | Galvanic skin response sensor module · 3.3-5 V | VCC, GND, OUT | 16.3 x 12.1 x 4.9 | Blue board with two steel finger pads with gold traces and three pins |  |
| LD2410 24GHz Radar `ld2410` | HLK-LD2410 24 GHz human presence radar module · UART | VCC, GND, TXD, RXD, OUT | 16.8 x 12.2 x 5.4 | Blue board with steel radar shield can, antenna trace and five pins |  |
| Wind Speed Anemometer `anemometer` | 3-cup wind speed sensor · 0-60 m/s · analog output | VCC, GND, OUT | 8.2 x 8.6 x 7.8 | White base with steel mast and spinning three-cup rotor, three pins |  |
| Wind Direction Vane `windvane` | Wind direction vane sensor · 0-360 degrees · analog output | VCC, GND, OUT | 11.9 x 4.8 x 7.2 | White base with steel mast, red fin, white tail and three pins |  |
| Tipping Bucket Rain Gauge `raingauge` | Rain gauge with tipping bucket · 0.2 mm per tip · analog output | VCC, GND, OUT | 9.9 x 11.2 x 7.8 | White and black tipping-bucket gauge with funnel and three pins |  |
| MLX90640 Thermal Camera `mlx90640` | MLX90640 32x24 IR thermal array · I2C | VCC, GND, SDA, SCL, INT | 16.8 x 11.7 x 4.9 | Purple board with black thermal camera window and five pins |  |


### Transistors

| Part | Know this | Pins | Size | How to model it | Docs |
| --- | --- | --- | --- | --- | --- |
| NPN `npn` | 2N2222, burns above 0.6 A | Emitter, Base, Collector | 5.9 × 4.6 × 10 | TO-92: round back, flat printed face, legs bent outward |  |
| PNP `pnp` | 2N3906, switches the + side | Emitter, Base, Collector | 5.9 × 4.6 × 10 | Same case, other print | [onsemi](https://www.onsemi.com/pdf/datasheet/2n3906-d.pdf) |
| TIP120 `tip120` | Darlington, up to 5 A | Base, Collector, Emitter | 7.1 × 2.3 × 13.3 | TO-220: black block, metal tab with a hole | [onsemi](https://www.onsemi.com/pdf/datasheet/tip120-d.pdf) |
| MOSFET `mosfet` | 2N7000, on above 2 V at the gate | Source, Gate, Drain | 5.9 × 4.6 × 10 | TO-92 | [onsemi](https://www.onsemi.com/pdf/datasheet/nds7002a-d.pdf) |
| Optocoupler `optocoupler` | PC817, signal by light | 1 Anode, 2 Cathode, 3 Emitter, 4 Collector | 4.6 × 7.8 × 4.9 | Four-leg DIP case |  |

| IRFZ44N MOSFET `irfz44n` | N-channel power MOSFET · 55 V, 49 A | G, D, S | 7.1 x 2.3 x 13.3 | TO-220 black body, metal tab with hole, printed IRFZ44N / N-CH 55V |  |
| IRF9540 P-MOSFET `irf9540` | P-channel power MOSFET · −100 V, −23 A | G, D, S | 7.1 x 2.3 x 13.3 | Same TO-220 case, printed IRF9540 / P-CH 100V |  |
| TIP31 NPN Transistor `tip31` | NPN power transistor · 40 V, 3 A | B, C, E | 7.1 x 2.3 x 13.3 | Same TO-220 case, printed TIP31C / NPN 3A |  |
| TIP32 PNP Transistor `tip32` | PNP power transistor, 40 V, 3 A | b, c, e | 7.1 x 2.3 x 13.3 | TO-220 case, metal tab with hole, printed TIP32C and PNP 3A |  |
| TIP122 Darlington `tip122` | NPN Darlington, 60 V, 5 A | b, c, e | 7.1 x 2.3 x 13.3 | Same TO-220 case, printed TIP122 and NPN DARL 5A |  |
| TIP127 Darlington `tip127` | PNP Darlington, 60 V, 5 A | b, c, e | 7.1 x 2.3 x 13.3 | Same case, printed TIP127 and PNP DARL 5A |  |
| IGBT 20A 600V `igbt` | N-channel IGBT, 20 A, 600 V | g, c, e | 7.1 x 2.3 x 13.3 | TO-220 case, printed IRG4BC20U and IGBT 600V |  |
| JFET 2N5457 `jfet` | N-channel JFET, 2N5457 | d, g, s | 5.9 x 4.6 x 10.0 | TO-92 case with flat printed face and three bent legs |  |
| BD139 NPN Transistor `bd139` | Medium-power NPN, 80 V, 1.5 A | e, c, b | 6.0 x 2.1 x 11.5 | Smaller plastic TO-126 case with a screw hole through the body |  |
| TIP41 NPN Transistor `tip41` | NPN power transistor · 100 V, 6 A · TO-220 | B, C, E | 7.1 x 2.3 x 13.3 | TO-220 case with metal tab, printed TIP41C and NPN 6A |  |
| TIP42 PNP Transistor `tip42` | PNP power transistor · 100 V, 6 A · TO-220 | B, C, E | 7.1 x 2.3 x 13.3 | TO-220 case with metal tab, printed TIP42C and PNP 6A |  |
| BD140 PNP Transistor `bd140` | Medium-power PNP transistor · 80 V, 1.5 A · TO-126 | E, C, B | 6.0 x 2.1 x 11.5 | Plastic TO-126 case with a screw hole through the body, printed BD140 and PNP 1.5A |  |
| IRF4905 P-MOSFET `irf4905` | P-channel power MOSFET · -55 V · -74 A · TO-220 | G, D, S | 7.1 x 2.3 x 13.3 | TO-220 case with metal tab, printed IRF4905 and P-CH 55V |  |
| BT136 Triac `triac` | 600 V 4 A triac · TO-220 | MT1, MT2, G | 7.1 x 2.3 x 13.3 | TO-220 case with metal tab, printed BT136 and TRIAC 600V |  |
| 2N5060 SCR `scr` | Sensitive-gate silicon controlled rectifier · TO-92 | K, G, A | 5.9 x 4.6 x 10.0 | TO-92 plastic case with flat printed face and three bent legs |  |
| MOC3021 Opto-Triac `optotriac` | Optoisolated triac driver · DIP-6 | 1 to 6 | 6.7 x 7.8 x 4.9 | DIP-6 black case with notch, pin 1 dot and printed MOC3021 |  |


### Logic and analog chips

All use `dip_shapes`: a matte black case with slightly sloped sides, a notch, a pin 1 dot, stamped legs and the real part number. Only the number of legs and the print change. Pins are listed from 1 up.

| Part | Know this | Pins, from 1 | Size | Docs |
| --- | --- | --- | --- | --- |
| 555 Timer `timer555` | Burns above 18 V | GND, TRIG, OUT, RESET, CTRL, THRES, DISCH, VCC | 9.2 × 7.1 × 4.9 | [TI](https://www.ti.com/lit/ds/symlink/ne555.pdf) |
| Logic Chip `ic14` | 7400 family. The 7402 has its outputs first | Gates on 1–6 and 8–13, 7 GND, 14 VCC | 16.8 × 7.8 × 6.8 | [TI, 74LS00](https://www.ti.com/lit/ds/symlink/sn74ls00.pdf) |
| 74LS47 Decoder `ic16` | Drives a 7-segment display | B, C, LT, BI/RBO, RBI, D, A, GND, e, d, c, b, a, g, f, VCC | 19.4 × 7.8 × 6.8 | [TI](https://www.ti.com/lit/ds/symlink/sn74ls47.pdf) |
| 7474 Flip-Flop `dff7474` | Remembers two bits | 1CLR, 1D, 1CLK, 1PRE, 1Q, 1Q̄, GND, 2Q̄, 2Q, 2PRE, 2CLK, 2D, 2CLR, VCC | 16.8 × 7.8 × 4.9 | [TI](https://www.ti.com/lit/ds/symlink/sn74ls74a.pdf) |
| 74LS283 Adder `adder7483` | Adds two 4-bit numbers | S2, B2, A2, S1, A1, B1, C0, GND, C4, S4, B4, A4, S3, A3, B3, VCC | 19.4 × 7.8 × 4.9 | [TI](https://www.ti.com/lit/ds/symlink/sn74ls283.pdf) |
| 74HC595 Shift Register `shift595` | 8 outputs from 3 pins | QB, QC, QD, QE, QF, QG, QH, GND, QH′, SRCLR, SRCLK, RCLK, OE, SER, QA, VCC | 19.4 × 7.8 × 4.9 | [TI](https://www.ti.com/lit/ds/symlink/sn74hc595.pdf) |
| CD4017 Counter `counter4017` | One of 10 outputs at a time | Q5, Q1, Q0, Q2, Q6, Q7, Q3, GND, Q8, Q4, Q9, CO, EN, CLK, RESET, VDD | 19.4 × 7.8 × 4.9 | [TI](https://www.ti.com/lit/ds/symlink/cd4017b.pdf) |
| L293D Motor Driver `l293d` | Two H-bridges | 1,2EN, 1A, 1Y, GND, GND, 2Y, 2A, VCC2, 3,4EN, 3A, 3Y, GND, GND, 4Y, 4A, VCC1 | 19.4 × 7.8 × 4.9 | [TI](https://www.ti.com/lit/ds/symlink/l293d.pdf) |
| ULN2003 Driver `uln2003` | 7 strong switches | IN1–IN7, GND, COM, OUT7–OUT1 | 19.4 × 7.8 × 4.9 | [TI](https://www.ti.com/lit/ds/symlink/uln2003a.pdf) |
| LM358 Op-Amp `lm358` | Two amplifiers. Burns above 32 V | OUT1, IN1−, IN1+, V−, IN2+, IN2−, OUT2, V+ | 12.7 × 9.4 × 4.9 | [TI](https://www.ti.com/lit/ds/symlink/lm358.pdf) |
| LM393 Comparator `lm393` | Two open-collector comparators | OUT1, IN1−, IN1+, GND, IN2+, IN2−, OUT2, VCC | 9.2 x 7.1 x 4.9 | DIP-8 case printed LM393P / DUAL COMPARATOR | [TI](https://www.ti.com/lit/ds/symlink/lm393.pdf) |

| LM741 Op-Amp `lm741` | Single operational amplifier · DIP-8 | 1:Offset null, 2:Inverting input, 3:Non-inverting input, 4:V−, negative supply or GND, 5:Offset null, 6:Output, 7:V+, positive supply, 8:Not connected | 9.2 x 7.8 x 4.9 |  |
| LM324 Quad Op-Amp `lm324` | Four operational amplifiers · DIP-14 | 1:Output 1, 2:Inverting input 1, 3:Non-inverting input 1, 4:V+, positive supply, 5:Non-inverting input 2, 6:Inverting input 2, 7:Output 2, 8:Output 3, 9:Inverting input 3, 10:Non-inverting input 3, 11:V−, ground, 12:Non-inverting input 4, 13:Inverting input 4, 14:Output 4 | 16.8 x 7.8 x 4.9 |  |
| LM386 Audio Amp `lm386` | Low-voltage audio power amplifier · DIP-8 | 1:Gain control, 2:Inverting input, 3:Non-inverting input, 4:Ground, 0 V, 5:Output, 6:Supply, 4 to 12 V, 7:Bypass, 8:Gain control | 9.2 x 7.8 x 4.9 |  |
| CD4051 Mux `cd4051` | 8-channel analog multiplexer · DIP-16 | 1:Channel X4, 2:Channel X6, 3:Common input/output X, 4:Channel X7, 5:Channel X5, 6:Inhibit, 7:VEE, negative supply for AC signals; use GND for single-supply, 8:VSS, ground, 9:Address C, 10:Address B, 11:Address A, 12:Channel X3, 13:Channel X0, 14:Channel X1, 15:Channel X2, 16:VDD, positive supply | 19.4 x 7.8 x 4.9 |  |
| 74HC138 Decoder `hc138` | 3-to-8 line decoder · DIP-16 | 1:Address A, 2:Address B, 3:Address C, 4:Enable E1, active low, 5:Enable E2, active low, 6:Enable E3, active high, 7:Output Y7, 8:Ground, 0 V, 9:Output Y6, 10:Output Y5, 11:Output Y4, 12:Output Y3, 13:Output Y2, 14:Output Y1, 15:Output Y0, 16:VCC, +5 V | 19.4 x 7.8 x 4.9 |  |
| ADS1115 16-bit ADC `ads1115` | I2C 16-bit analog-to-digital converter · 4 inputs | VDD, GND, SCL, SDA, ADDR, ALRT, A0, A1, A2, A3 | 26.4 x 12.2 x 4.9 |  |
| MCP4725 12-bit DAC `mcp4725` | I2C 12-bit digital-to-analog converter | VCC, GND, SDA, SCL, OUT | 15.2 x 10.7 x 4.9 |  |
| LM339 Quad Comparator `lm339` | Four open-collector comparators. Model: DIP-14 black case with notch, pin 1 dot and printed LM339N | 1 to 14 | 16.8 x 7.8 x 4.9 |  |
| LM311 Comparator `lm311` | Single comparator with strobe. Model: DIP-8 case, printed LM311N | 1 to 8 | 9.2 x 7.8 x 4.9 |  |
| TL072 Dual Op-Amp `tl072` | Low-noise dual JFET op-amp. Model: DIP-8 case, printed TL072CP | 1 to 8 | 9.2 x 7.8 x 4.9 |  |
| TL081 Op-Amp `tl081` | Single JFET op-amp. Model: DIP-8 case, printed TL081CP | 1 to 8 | 9.2 x 7.8 x 4.9 |  |
| CD4052 Dual 4-Ch Mux `cd4052` | Dual 4-channel analog mux. Model: DIP-16 case, printed CD4052BE | 1 to 16 | 19.4 x 7.8 x 4.9 |  |
| CD4066 Quad Switch `cd4066` | Four bidirectional analog switches. Model: DIP-14 case, printed CD4066BE | 1 to 14 | 16.8 x 7.8 x 4.9 |  |
| 74HC165 Shift-In `hc165` | 8-bit parallel-in serial-out shift register. Model: DIP-16 case, printed SN74HC165N | 1 to 16 | 19.4 x 7.8 x 4.9 |  |
| 74HC245 Transceiver `hc245` | Octal bidirectional bus transceiver. Model: DIP-20 case, printed SN74HC245N | 1 to 20 | 24.4 x 7.8 x 4.9 |  |
| 74HC573 Octal Latch `hc573` | Octal transparent latch. Model: DIP-20 case, printed SN74HC573N | 1 to 20 | 24.4 x 7.8 x 4.9 |  |
| ULN2803 Driver `uln2803` | Eight Darlington sink drivers. Model: DIP-18 case, printed ULN2803A | 1 to 18 | 21.9 x 7.8 x 4.9 |  |
| SN754410 Motor Driver `sn754410` | Quad half-H motor driver, 1 A. Model: DIP-16 case, printed SN754410NE | 1 to 16 | 19.4 x 7.8 x 4.9 |  |
| MCP3008 8-ch ADC `mcp3008` | 8-channel 10-bit SPI ADC. Model: DIP-16 case, printed MCP3008N | 1 to 16 | 19.4 x 7.8 x 4.9 |  |
| MAX232 RS-232 `max232` | Dual RS-232 driver/receiver. Model: DIP-16 case, printed MAX232N | 1 to 16 | 19.4 x 7.8 x 4.9 |  |
| MAX485 RS-485 `max485` | Half-duplex RS-485 transceiver. Model: DIP-8 case, printed MAX485N | 1 to 8 | 9.2 x 7.8 x 4.9 |  |
| PCF8574 I/O Expander `pcf8574` | 8-bit I2C I/O expander. Model: DIP-16 case, printed PCF8574N | 1 to 16 | 19.4 x 7.8 x 4.9 |  |
| A4988 Stepper Driver `a4988` | Stepper driver module, 1 A, 8-35 V. Model: Red carrier board, two rows of pins, QFP chip and two trim pots | E-, MS1, MS2, MS3, RST, SLP, STEP, DIR, VMOT, GND, 2B, 2A, 1A, 1B, VDD, GND2 | 23.9 x 12.2 x 5.7 |  |
| TB6612FNG Driver `tb6612` | Dual DC motor driver module, 1.2 A per channel. Model: Purple carrier board, two rows of pins and central driver chip | VM, VCC, GND, AO1, AO2, BO2, BO1, GND2, PWMA, AIN2, AIN1, STBY, BIN1, BIN2, PWMB, GND3 | 23.9 x 11.7 x 4.9 |  |
| TL431 Reference `tl431` | Adjustable 2.5 V shunt reference. Model: TO-92 case, printed TL431 and 2.5V | REF, A, K | 5.9 x 4.6 x 10.0 |  |
| LM3914 Bar Driver `lm3914` | 10-step linear LED dot/bar driver. Model: DIP-18 case, printed LM3914N | 1 to 18 | 21.9 x 7.8 x 4.9 |  |
| OP07 Precision Op-Amp `op07` | Precision low-offset op-amp. Model: DIP-8 case, printed OP07CP | 1 to 8 | 9.2 x 7.8 x 4.9 |  |
| DS1307 RTC `ds1307` | I2C real-time clock with backup input. Model: DIP-8 case, printed DS1307N | 1 to 8 | 9.2 x 7.8 x 4.9 |  |
| TC4427 MOSFET Driver `tc4427` | Dual 1.5 A MOSFET gate driver. Model: DIP-8 case, printed TC4427N | 1 to 8 | 9.2 x 7.8 x 4.9 |  |
| 74HC00 Quad NAND `hc00` | Four 2-input NAND gates · DIP-14 | 1 to 14 | 16.8 x 7.8 x 4.9 |  |
| 74HC04 Hex Inverter `hc04` | Six independent inverters · DIP-14 | 1 to 14 | 16.8 x 7.8 x 4.9 |  |
| 74HC08 Quad AND `hc08` | Four 2-input AND gates · DIP-14 | 1 to 14 | 16.8 x 7.8 x 4.9 |  |
| 74HC32 Quad OR `hc32` | Four 2-input OR gates · DIP-14 | 1 to 14 | 16.8 x 7.8 x 4.9 |  |
| 74HC86 Quad XOR `hc86` | Four 2-input XOR gates · DIP-14 | 1 to 14 | 16.8 x 7.8 x 4.9 |  |
| 74HC151 8:1 Mux `hc151` | 8-to-1 digital multiplexer · DIP-16 | 1 to 16 | 19.4 x 7.8 x 4.9 |  |
| 74HC574 Octal D Flip-Flop `hc574` | Octal D-type flip-flop with 3-state outputs · DIP-20 | 1 to 20 | 24.4 x 7.8 x 4.9 |  |
| 74HC125 Quad Buffer `hc125` | Four 3-state buffers, active-low enable · DIP-14 | 1 to 14 | 16.8 x 7.8 x 4.9 |  |
| CD40106 Schmitt Inverter `cd40106` | Hex Schmitt-trigger inverter · DIP-14 | 1 to 14 | 16.8 x 7.8 x 4.9 |  |
| CD4093 Schmitt NAND `cd4093` | Quad 2-input Schmitt NAND · DIP-14 | 1 to 14 | 16.8 x 7.8 x 4.9 |  |
| CD4013 Dual D Flip-Flop `cd4013` | Dual D flip-flop with set and reset · DIP-14 | 1 to 14 | 16.8 x 7.8 x 4.9 |  |
| MCP23008 I/O Expander `mcp23008` | 8-bit I2C GPIO expander with interrupt · DIP-18 | 1 to 18 | 21.9 x 7.8 x 4.9 |  |
| NE5532 Dual Op-Amp `ne5532` | Low-noise dual audio op-amp · DIP-8 | 1 to 8 | 9.2 x 7.8 x 4.9 |  |
| TL074 Quad Op-Amp `tl074` | Quad JFET-input op-amp · DIP-14 | 1 to 14 | 16.8 x 7.8 x 4.9 |  |
| L9110S Motor Driver `l9110s` | Dual H-bridge motor driver module - 800 mA per channel | VCC, GND, IA1, IB1, IA2, IB2, OA1, OB1, OA2, OB2 | 21.3 x 14.7 x 4.9 |  |
| DRV8825 Stepper Driver `drv8825` | Bipolar stepper driver module · 2.5 A · 8.2-45 V | 16 pins, two rows | 23.9 x 12.2 x 5.7 |  |


### Displays

Except for the 7-segment digit and the two panel meters, displays stand upright on a bent pin row: start with `stand(key)`, add a frame and call `screen()`. The editor paints the picture on the `Display_Screen` material.

| Part | Know this | Pins | Size | How to model it | Docs |
| --- | --- | --- | --- | --- | --- |
| 7-Segment `sevenseg` | One digit, a resistor per segment | 1–10: E, D, COM, C, DP, B, A, COM, F, G | 12.6 × 19.2 × 10.8 | White block, black face, slanted segments, each its own material |  |
| 4-Digit 7-Segment `seg4` | Four digits | D1–D4, A–G, DP | 33.5 × 2.3 × 13.6 | Wide white frame, one painted screen |  |
| 8×8 LED Matrix `matrix8x8` | 64 LEDs | R1–R8, C1–C8 | 42.2 × 2.8 × 19.3 | Square block with a chip on each side |  |
| 16×2 LCD `lcd1602` | 2 lines of 16, I²C | VCC, GND, SDA, SCL | 23.4 × 2.3 × 12.2 | Green board, thick black bezel with metal tabs | [HD44780](https://cdn.sparkfun.com/assets/9/5/f/7/b/HD44780.pdf) |
| 20×4 LCD `lcd2004` | 4 lines of 20, I²C | VCC, GND, SDA, SCL | 27.4 × 2.3 × 15 | Same, larger | [HD44780](https://cdn.sparkfun.com/assets/9/5/f/7/b/HD44780.pdf) |
| 0.96" OLED `oled096` | 128×64, one color | VCC, GND, SDA, SCL | 11.7 × 2.3 × 9.9 | Navy board, glossy black glass, brown ribbon | [SSD1306](https://cdn-shop.adafruit.com/datasheets/SSD1306.pdf) |
| 1.3" OLED `oled130` | 128×64, larger | VCC, GND, SDA, SCL | 11.7 × 2.3 × 10.8 | Same, taller |  |
| 2.4" TFT `tft24` | Color. A real one uses SPI and more pins | VCC, GND, SDA, SCL | 17.3 × 2.3 × 15.9 | Red board, glossy panel |  |
| 3.5" TFT Touch `tft35` | Color. A real one uses SPI and more pins | VCC, GND, SDA, SCL | 24.4 × 2.3 × 19.4 | Same, largest |  |
| 84×48 LCD (PCD8544) `nokia5110` | 84×48. A real one uses SPI and more pins | VCC, GND, SDA, SCL | 12.4 × 2.3 × 11.3 | Red board, steel frame around the screen |  |
| E-Paper `epaper` | Keeps its picture. A real one uses SPI | VCC, GND, SDA, SCL | 12.4 × 2.3 × 11.7 | White matte panel, orange ribbon |  |
| Digital Voltmeter `voltmeter` | Wire it across a part | +, − | 20.3 × 17.1 × 5.6 | Black panel case, red frame, two leads |  |
| Digital Ammeter `ammeter` | Wire it in series | +, − | 20.3 × 17.1 × 5.6 | Same, blue frame |  |

| TM1637 4-Digit Display `tm1637` | 4-digit 7-segment display module · 2-wire | VCC, GND, DIO, CLK | 26.9 x 13.7 x 4.9 | Black display board with a dark bezel, lit 4-digit screen, TM1637 chip and four pins |  |
| MAX7219 8-Digit Display `max7219seg` | 8-digit 7-segment display module · SPI | VCC, GND, DIN, CS, CLK | 35.6 x 14.4 x 4.9 | Long black board, lit 8-digit screen, MAX7219 chip plus capacitors and five pins |  |
| 128x64 Graphic LCD `lcd12864` | 128 x 64 pixel graphic LCD on SPI | VCC, GND, SCK, SDA, RST, DC, CS | 44.7 x 2.3 x 16.5 | Blue upright board, dark frame and screen area, 7 pins |  |
| HT16K33 14-Seg Display `ht16k33` | 4-character 14-segment display over I2C | VCC, GND, SDA, SCL | 15.7 x 12.1 x 4.9 | Black board, glossy bezel and screen area |  |
| TM1638 8-Digit Display `tm1638` | 8-digit 7-segment display with keys | VCC, GND, STB, CLK, DIO | 27.4 x 14.0 x 5.1 | Long black board, display window and three tactile keys |  |
| LCD 16x2 3.3V `lcd1602_3v3` | 16 x 2 character LCD made for 3.3 V | VCC, GND, SDA, SCL | 21.3 x 2.3 x 14.0 | Green upright board, black bezel and screen area |  |
| 128x32 I2C OLED `oled128x32` | 0.91 inch 128x32 monochrome OLED module · I2C | VCC, GND, SDA, SCL | 12.2 x 2.3 x 8.9 | Blue upright board with 0.91 inch OLED glass, bezel and four pins |  |
| 1.44in TFT ST7735 `tft144` | 1.44 inch 128x128 colour TFT module · SPI | VCC, GND, CS, RST, DC, MOSI, SCK, LED | 22.4 x 2.3 x 13.5 | Blue upright board with square 1.44 inch TFT glass, black bezel and eight pins |  |
| 1.8in TFT ST7735 `tft18` | 1.8 inch 128x160 colour TFT module · SPI | VCC, GND, CS, RST, DC, MOSI, SCK, LED | 22.4 x 2.3 x 15.0 | Red upright board with 1.8 inch TFT glass, black bezel and eight pins |  |
| 1602 LCD Parallel `lcd1602_par` | 16x2 character LCD · 16-pin parallel interface | VSS, VDD, V0, RS, RW, E, D0, D1, D2, D3, D4, D5, D6, D7, A, K | 45.7 x 2.3 x 15.5 | Green upright board with large blue-bezel 16x2 LCD and 16 pins |  |
| 2-Digit 7-Segment Display `seg2` | Two-digit red seven-segment LED display, common cathode | A, B, C, D, E, f, G, DP, COM1, COM2 | 30.0 x 12.2 x 4.9 | Black board with two red seven-segment digits and ten pins |  |


### Switches and inputs

| Part | Know this | Pins | Size | How to model it |
| --- | --- | --- | --- | --- |
| Slide Switch `switch` | Click to slide | Left, Common, Right | 8.9 × 3.9 × 8.9 | Metal frame, black knob on the `slider` role |
| Toggle Switch `toggle` | One of two sides | Left, Common, Right | 6.2 × 3 × 8.2 | Blue base, threaded collar, hex nut, tilted lever |
| Rotary Switch `rotary` | 4 positions | 1, 2, COM, 3, 4 | 12.7 × 11 × 9.6 | Round body, fluted knob, numbers printed around it |
| Switch Box `dipswitch` | 4 switches | S1–S4 in front, S4–S1 behind | 9.1 × 7.8 × 6.4 | Blue box, white levers, each on its own `lever` role |
| Long Switch Box `dipswitch8` | 8 switches | S1–S8 in front, S8–S1 behind | 19.3 × 7.8 × 6.4 | Same function, red |
| Pushbutton `pushbutton` | Hold to connect. Four legs, two sides | 1A, 1B, 2A, 2B | 7.5 × 8.4 × 9.2 | Black square, metal plate, red cap on the `plunger` role |
| Limit Switch `limit` | COM joins NC, or NO when pressed | COM, NO, NC | 19.6 × 6.1 × 15.3 | Black case, long metal lever with a white roller |
| Tilt Switch `tilt` | SW-520D, closed while upright | 1, 2 | 5 × 5 × 10.2 | Small metal can that leans over |
| Reed Switch `reed` | Closes near a magnet | 1, 2 | 10.6 × 5.9 × 3.6 | Greenish glass tube, two metal strips, red and blue magnet beside it |
| Capacitive Touch `captouch` | HIGH when touched | VCC, GND, OUT | 12.2 × 10.2 × 4.9 | Red board with a printed touch pad |
| 4×4 Keypad `keypad44` | 4 rows and 4 columns | R1–R4, C1–C4 | 20.3 × 16.8 × 3 | Flat printed sheet with 16 slightly raised keys |

| 3x4 Membrane Keypad `keypad43` | 4 rows × 3 columns membrane keypad | R1, R2, R3, R4, C1, C2, C3 | 16.5 x 21.6 x 2.7 | Flat dark membrane sheet with eleven blue keys and one red hash/star row, seven-pin header |
| Float Switch `floatswitch` | Liquid-level float switch · 2 wires | 1, 2 | 6.6 x 9.8 x 15.9 | Vertical steel stem, blue sliding float ring and black base with red/black leads |
| DPDT Toggle Switch `toggle6` | 6-pin DPDT toggle switch | 1, 2, 3, 4, 5, 6 | 7.1 x 9.3 x 7.3 | Metal base and bushing, hex nut, tilted lever and six legs |
| DPDT Slide Switch `slide6` | 6-pin DPDT slide switch | 1, 2, 3, 4, 5, 6 | 8.4 x 8.0 x 3.5 | Black body with steel cover, black slider knob and six legs |
| Foot Switch `footswitch` | Momentary foot pedal, normally open | P1, P2 | 13.0 x 9.1 x 4.8 | Cast base, hinged steel pedal and ribbed rubber grip |
| Key Switch `keyswitch` | 2-position key switch | P1, P2 | 5.6 x 4.9 x 4.4 | Round metal lock cylinder with slot and a black key |
| Illuminated Pushbutton `pushbutton_illum` | Panel pushbutton with green LED ring | 1A, 1B, 2A, 2B, LEDP, LEDN | 8.0 x 8.0 x 3.3 | Metal bezel, LED ring, black plunger and six solder lugs |
| Rocker Switch `rocker` | SPST 2-pin panel rocker switch, 10 A | 1, 2 | 6.1 x 6.4 x 3.5 | Black rectangular panel rocker with red mark and two legs |
| Latching Pushbutton `pushbutton_latch` | Panel pushbutton with push-on/push-off latching action | 1, 2 | 5.5 x 4.8 x 3.7 | Black round latching button in a nickel bezel with red centre |
| Microswitch `microswitch` | SPDT lever microswitch · 5 A 125 V | COM, NC, NO | 7.7 x 3.3 x 4.0 | Black switch body with steel lever, three terminals and mounting holes |
| SPDT Slide Switch `slide_spdt` | 3-pin SPDT slide switch, 0.3 A | 1, 2, 3 | 7.4 x 3.2 x 3.5 | Black slide switch with steel cover, black knob and three legs |
| 6-Way DIP Switch `dipswitch6` | 6-position SPST DIP switch, red, 12 pins | 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12 | 14.2 x 7.8 x 6.4 | Red 6-position DIP switch with six white levers and 12 pins |


### Motors and outputs

| Part | Know this | Pins | Size | How to model it | Docs |
| --- | --- | --- | --- | --- | --- |
| DC Motor `motor` | 3 to 9 V, burns above 13 V | +, − | 20.2 × 15.2 × 38 | Round can with two flat sides, orange propeller on the `rotor` role |  |
| Geared Motor + Wheel `gearmotor` | TT DC gear motor, drives robot cars | +, - | 14.5 x 7.8 x 7.4 | Yellow ribbed gearbox with screws, silver motor can, treaded rubber wheel on the `rotor` role |  |
| Micro Servo `servo` | 4.8 to 6 V, burns above 7.5 V | GND, VCC, SIG | 29.2 × 32.8 × 31.6 | Blue case with ears, white arm on the `horn` role |  |
| Stepper Motor `stepper` | 28BYJ-48, 4 coils | COM, A, B, C, D | 14.1 × 11.7 × 13 | Silver can, blue cap, shaft off center, five colored wires |  |
| Brushless Motor `bldc` | 3 phases, needs an ESC | A, B, C | 11.7 × 11.9 × 14.9 | Red metal bell, copper teeth showing below |  |
| Drone Motor + ESC `dronemotor` | Brushless motor with propeller, 7 to 17 V supply and 0 to 5 V signal | SIG, +, - | 12.7 x 11.4 x 6.7 | Green ESC board with capacitor, red vented brushless bell, swept two-blade propeller on the `rotor` role |  |
| Flight Controller `flightcontroller` | Quadcopter mixer, 4 motor outputs, 5 to 26 V supply | VCC, GND, SDA, SCL, M1, M2, M3, M4 | 20.3 x 14.2 x 5.4 | Blue board, STM32 chip, metal gyro shield, micro USB socket and eight printed pins |  |
| Vibration Motor `vibmotor` | 3 V, burns above 6 V | +, − | 6.4 × 7.6 × 3.5 | Flat steel coin, thin wires |  |
| Solenoid `solenoid` | 5 V, pulls its plunger in | +, − | 9.1 × 12.5 × 9.3 | Open metal frame, wrapped coil, plunger with a spring |  |
| Cooling Fan `fan` | 5 V, 0.12 A, one direction | +, − | 24.9 × 27 × 6.9 | Square frame, seven tilted blades on the `rotor` role |  |
| Water Pump `pump` | 3 to 6 V, one direction | +, − | 13.4 × 12.6 × 13.7 | White cylinder with a blue band and an outlet tube |  |
| Piezo Buzzer `buzzer` | Needs a changing signal | −, + | 11.8 × 11.8 × 10.4 | Black round case with a sound hole and a + mark |  |
| Active Buzzer `abuzzer` | Beeps on steady DC | −, + | 9.8 × 9.8 × 7 | Same, smaller, with a white “remove seal” sticker |  |
| Speaker `speaker` | 8 Ω, 0.5 W | +, − | 21.1 × 23.4 × 6.9 | Metal basket, dark paper cone, shiny dome |  |
| Relay Module `relay` | Switches a separate circuit | VCC, GND, IN, COM, NO, NC | 21.8 × 15 × 10.4 | Blue relay block and screw terminals on a blue board |  |
| RGB LED Strip (WS2812) `neopixel` | 8 RGB LEDs from one data pin | VCC, GND, DIN | 26.9 × 1.6 × 9.7 | Thin black strip, white square LEDs with round lenses | [Adafruit](https://learn.adafruit.com/adafruit-neopixel-uberguide) |
| L298N Motor Driver `l298n` | Two H-bridges | VCC, GND, ENA, IN1, IN2, ENB, IN3, IN4, OUT1–OUT4 | 30.7 × 16.8 × 10.8 | Red board, large finned black heatsink, screw terminals | [ST](https://www.st.com/resource/en/datasheet/l298.pdf) |

| Continuous Servo `servo360` | 360° continuous-rotation servo · 4.8 to 6 V | GND, VCC, SIG | 14 x 32.8 x 31.4 | Same blue micro-servo case and sticker, white round wheel on the rotor role |  |
| Linear Actuator `linearactuator` | 12 V DC linear actuator · 4 cm travel | +, − | 23.1 x 6.7 x 5.7 | Black gearbox and silver motor on the left, aluminium tube with extending steel rod |  |
| 2-Channel Relay Module `relay2` | Two 5 V relays with optocoupler inputs | VCC, GND, IN1, IN2, COM1, NO1, NC1, COM2, NO2, NC2 | 33.5 x 16.3 x 10.0 | Blue board, two blue relays, optocouplers and blue screw terminals |  |
| Solid State Relay 5A `ssr` | Solid state relay, 3-32 V DC control, 5 A | IN+, IN-, OUT1, OUT2 | 15.7 x 13.0 x 8.9 | Black box on a small board with silver label and four screws |  |
| Solenoid Water Valve `solenoidvalve` | 12 V normally-closed water valve | +, - | 14.7 x 6.5 x 10.1 | Black plastic body, brass threaded ports, coil tower and two leads |  |
| Geared Motor + Encoder `motor_encoder` | TT gear motor with Hall encoder | +, -, VCC, GND, a, b | 15.4 x 14.5 x 7.6 | Yellow gearbox and rubber wheel, green encoder board and six wires |  |
| NEMA 17 Stepper `stepper_nema17` | Bipolar NEMA 17 stepper, 1.8 degree steps | A1, A2, B1, B2 | 10.7 x 12.8 x 17.4 | Black square motor with steel end plates, brass boss and shaft |  |
| Peristaltic Pump `peristalticpump` | 12 V peristaltic pump, 100 ml/min | +, - | 13.8 x 11.2 x 6.1 | Motor can, round clear pump head with three rollers and tube loop |  |
| Alarm Siren 12V `siren` | 12 V electronic alarm siren, 110 dB | +, - | 8.7 x 10.0 x 8.7 | Red round horn with black grille and base |  |
| High-Torque Servo `servo_large` | 20 kg·cm metal-gear servo · 4.8-6.8 V | GND, SIG, VCC | 20.8 x 19.9 x 22.8 | Large blue servo case with gearbox, metal horn and three leads |  |
| Centrifugal Blower `blower` | 12 V 75 mm centrifugal blower fan | +, - | 12.6 x 8.3 x 10.0 | Grey centrifugal volute with side outlet, spinning rotor and two leads |  |
| 12V Electromagnet `electromagnet` | Small 12 V lifting electromagnet · 5 W | +, - | 9.2 x 9.9 x 6.2 | 12 V coil cylinder with copper windings, steel pole and two leads |  |
| Peltier Cooler `peltier` | TEC1-12706 thermoelectric cooler · 12 V 6 A | +, - | 7.4 x 9.4 x 6.0 | Two white ceramic plates with blue pellets between and red and black leads |  |
| Cabinet Lock Solenoid `lock_solenoid` | 12 V solenoid cabinet lock · 0.8 A | +, - | 7.4 x 10.0 x 6.8 | Black lock body with steel bolt, coil and two leads |  |


### Power

The Breadboard Power Supply is listed here too; it is described under Breadboards and wires.

| Part | Know this | Pins | Size | How to model it | Docs |
| --- | --- | --- | --- | --- | --- |
| 9V Battery `battery` | 9 V | +, − | 56.6 × 40.6 × 21.2 | Polished yellow metal block with the Circuit Dynamix logo on its top and both long sides (`python blender/part_art.py battery`) and a black end, on its side, snap cap with a visible gap, two curved wires |  |
| AA Battery Holder `aabattery` | 2 cells, 3 V | −, + | 31.8 × 12.7 × 7.8 | Open black tray, two printed cells, springs |  |
| 4×AA Battery Pack `aa4` | 4 cells, 6 V | −, + | 31.8 × 25.5 × 6.3 | Same, four cells in alternating directions |  |
| Coin Cell `coincell` | CR2032, 3 V, little current | −, + | 23 × 23 × 5.4 | Round black holder, shiny cell, metal clip |  |
| 18650 Cell `lipo` | 3.7 V, never short a real one | −, + | 41.7 × 11.8 × 8.1 | Blue-wrapped cell in a black tray |  |
| Solar Panel `solar` | 5.5 V mini panel, light slider | −, + | 26.0 × 13.2 × 26.1 | Blue-black cells on a black frame, tilted up, two leads |  |
| USB Power Supply `usbpower` | 5 V | −, + | 10.9 × 9.5 × 11.9 | White rounded wall plug with a USB socket |  |
| Power Supply `supply` | Adjustable | +, − | 38.1 × 28.1 × 20.9 | Gray bench box, screen, round knob, red and black posts |  |
| Current Source `isource` | Pushes a set current | +, − | 38.1 × 28.1 × 20.9 | Same function, tan case, printed AMPS |  |
| DC Barrel Jack `barreljack` | 5.5 × 2.1 mm, center + | Sleeve, Centre | 9.1 × 9.1 × 8.3 | Black block, round opening, metal pin inside |  |
| 7805 Regulator `regulator` | Holds 5 V, needs 2 V more at the input | IN, GND, OUT | 7.1 × 2.3 × 13.3 | TO-220, printed L7805CV | [ST](https://www.st.com/resource/en/datasheet/l78.pdf) |
| LM317 Regulator `lm317` | Adjustable voltage | ADJ, OUT, IN | 7.1 × 2.3 × 13.3 | TO-220, printed LM317T | [TI](https://www.ti.com/lit/ds/symlink/lm317.pdf) |
| Buck Converter `buck` | LM2596, steps a voltage down | IN+, IN−, OUT−, OUT+ | 25.4 × 13.7 × 8.5 | Blue board, copper ring coil, two capacitors, brass screw that turns | [TI](https://www.ti.com/lit/ds/symlink/lm2596.pdf) |
| Boost Converter `boost` | MT3608, steps 2–24 V up to 28 V | IN+, IN−, OUT−, OUT+ | 25.9 × 13.2 × 7.6 | Blue board, 4R7 inductor, SS34 diode, chip and brass screw that turns | [MT3608](https://components101.com/modules/mt3608-2a-dc-dc-step-up-power-module) |

| 2S LiPo 7.4 V `lipo2s` | 7.4 V 2-cell lithium-polymer pack · 2200 mAh | −, + | 29.3 x 16.2 x 8.8 | Black shrink-wrapped pack with yellow label, balance plug and red/black leads |  |
| 3S LiPo 11.1 V `lipo3s` | 11.1 V 3-cell lithium-polymer pack · 2200 mAh | −, + | 29.3 x 21.4 x 8.8 | Longer black pack with yellow label, balance plug and red/black leads |  |
| USB-C 5V Breakout `usbc` | USB-C power breakout board · 5 V output | −, + | 11.2 x 8.6 x 3.2 | Small blue breakout board, steel USB-C socket, ceramic capacitors and two-pin header |  |
| AMS1117 3.3V Regulator `ams1117` | 3.3 V 800 mA low-dropout regulator module | IN, GND, OUT | 13.7 x 10.7 x 5.2 | Blue board, SOT-223 AMS1117 chip, two capacitors, green LED and three pins |  |
| 4S LiPo 14.8 V `lipo4s` | 4-cell LiPo pack, 14.8 V, 5000 mAh | -, + | 29.3 x 26.6 x 8.8 | Four blue cells in black shrink wrap, yellow label and balance plug |  |
| 6S LiPo 22.2 V `lipo6s` | 6-cell LiPo pack, 22.2 V, 5000 mAh | -, + | 29.3 x 37.0 x 8.8 | Six blue cells in a longer black pack with yellow label |  |
| TP4056 Charger `tp4056` | 1S Li-ion charger module, USB-C input, 1 A | IN+, IN-, B+, B- | 15.7 x 11.2 x 5.5 | Blue board, USB-C socket, charger chip and two LEDs |  |
| 7809 9V Regulator `lm7809` | Fixed 9 V 1 A linear regulator | IN, GND, OUT | 7.1 x 2.3 x 13.3 | TO-220 case, printed L7809CV and 9V 1A |  |
| 7812 12V Regulator `lm7812` | Fixed 12 V 1 A linear regulator | IN, GND, OUT | 7.1 x 2.3 x 13.3 | TO-220 case, printed L7812CV and 12V 1A |  |
| 12V SLA Battery `sla12` | Sealed lead-acid battery, 12 V 7 Ah | -, + | 14.2 x 11.8 x 8.5 | Grey-black box with light label and two brass terminals |  |
| 12V Wall Adapter `wall12v` | 12 V 2 A DC wall adapter | -, + | 11.9 x 15.6 x 6.2 | Black brick with white label, two mains prongs and cable to barrel plug |  |
| Buck-Boost Converter `buckboost` | XL6009 adjustable buck-boost converter | IN+, IN-, OUT-, OUT+ | 21.8 x 12.5 x 6.8 | Purple board, two capacitors, toroidal inductor, trimmer and terminal pins |  |
| 7905 -5V Regulator `lm7905` | -5 V 1 A linear voltage regulator · TO-220 | GND, IN, OUT | 7.1 x 2.3 x 13.3 | TO-220 case, printed L7905CV and -5V 1A |  |
| 7912 -12V Regulator `lm7912` | -12 V 1 A linear voltage regulator · TO-220 | GND, IN, OUT | 7.1 x 2.3 x 13.3 | TO-220 case, printed L7912CV and -12V 1A |  |
| LM337 Negative Adj Reg `lm337` | Adjustable negative 1.5 A regulator · TO-220 | ADJ, IN, OUT | 7.1 x 2.3 x 13.3 | TO-220 case, printed LM337T and NEG ADJ |  |
| 12V Solar Panel `solar12` | 10 W 12 V solar panel · 18 V open circuit | -, + | 13.2 x 11.4 x 7.9 | Tilted solar panel with six dark-blue cells, frame and two leads |  |
| USB-C PD Trigger `usbpd` | USB-C PD voltage trigger module · 5/9/12/15/20 V | +, - | 15.7 x 10.7 x 5.6 | Blue USB-C PD trigger board with steel USB-C socket and two pins |  |
| 5V 3A UBEC `ubec5v` | 5 V 3 A switch-mode BEC / buck regulator module | IN+, IN-, OUT+, OUT- | 18.8 x 11.7 x 6.7 | Blue board with copper toroid, regulator chip, capacitors and four pins |  |
| LiFePO4 3.2V 6Ah `lifepo4` | 3.2 V 6000 mAh lithium iron phosphate cell | -, + | 8.4 x 13.0 x 6.5 | Blue prismatic LiFePO4 cell with white label and two leads |  |
| 4xAA NiMH 4.8V `nimh_pack` | 4.8 V 2000 mAh rechargeable NiMH battery pack | -, + | 10.7 x 14.4 x 5.6 | Black shrink pack with four green NiMH cells and two leads |  |
| USB Power Bank 5V `powerbank` | 5 V 10000 mAh USB power bank with USB-A and USB-C | -, + | 11.2 x 9.8 x 4.1 | Dark blue power bank with USB sockets, LED row and two leads |  |


### Communication and storage

All are modules: start with `module(key)`.

| Part | Know this | Pins | Size | How to model it | Docs |
| --- | --- | --- | --- | --- | --- |
| HC-05 Bluetooth `hc05` | Serial | VCC, GND, TXD, RXD, STATE, EN | 16 × 9.7 × 5.1 | Blue board carrying a smaller board with half-round edge pads |  |
| NRF24L01 Radio `nrf24` | 2.4 GHz, SPI, 3.3 V. A real one has two rows of four pins | GND, VCC, CE, CSN, SCK, MOSI, MISO, IRQ | 20.3 × 10.2 × 5.2 | Black board, square chip, zigzag antenna print | [Datasheet](https://cdn.sparkfun.com/assets/3/d/8/5/1/nRF24L01P_Product_Specification_1_0.pdf) |
| DS3231 Clock `ds3231` | Keeps time, I²C | 32K, SQW, SCL, SDA, VCC, GND | 15.2 × 11.4 × 5.5 | Navy board, coin cell in a holder | [Adafruit](https://learn.adafruit.com/adafruit-ds3231-precision-rtc-breakout) |
| MicroSD Card `microsd` | SPI | VCC, GND, CS, MOSI, CLK, MISO | 15.2 × 10.6 × 5.2 | Blue board, steel card slot, card sticking out |  |
| NEO-6M GPS `gps` | Serial GPS receiver, 3.3 V logic | VCC, RX, TX, GND | 20.3 x 15.2 x 5.7 | Blue board, white square ceramic antenna, coin cell and printed pins | [u-blox](https://www.u-blox.com/sites/default/files/NEO-6_DataSheet_%28GPS.G6-HW-09005%29.pdf) |
| RC Receiver 4-CH `rcreceiver` | 2.4 GHz radio receiver, 4 channels | VCC, GND, CH1, CH2, CH3, CH4 | 17.3 x 15.4 x 10.2 | Black board, receiver chip, crystal, bind button, two U.FL coax antennas and pin LEDs |  |

| AT24C256 EEPROM `eeprom` | I2C EEPROM · 256 Kbit (32 KB) | VCC, GND, SDA, SCL, WP | 14.7 x 11.2 x 4.9 | Blue board, SOIC-8 AT24C256 chip, gold address pads, capacitors and five pins |  |
| MCP2515 CAN Bus `canbus` | SPI CAN bus controller + transceiver module | VCC, GND, CS, SO, SI, SCK, INT | 21.8 x 14.2 x 7.4 | Blue board, MCP2515 and TJA1050 chips, crystal, green CAN terminal and seven pins |  |
| PN532 NFC Reader `pn532` | 13.56 MHz NFC/RFID reader · I2C | VCC, GND, SDA, SCL, IRQ, RST | 22.4 x 17.8 x 5.2 | Red board with a gold printed square antenna coil, QFN chip, crystal and six pins |  |
| USB-TTL Serial Adapter `usbttl` | USB-A to TTL serial adapter · CH340G · 5 V | −, CTS, +, TXD, RXD, DTR | 25 x 14.2 x 6.9 | Blue board with a large steel USB-A plug, CH340G chip, crystal, red and green LEDs |  |
| ESP-01 Wi-Fi Module `esp01` | ESP8266 Wi-Fi module, 3.3 V, 2x4 header | VCC, GND, TXD, RXD, CH_PD, RST, IO0, IO2 | 12.2 x 12.2 x 5.5 | Blue board with metal shield, antenna trace and two rows of four pins |  |
| HM-10 BLE Module `hm10` | Bluetooth 4.0 BLE serial module | VCC, GND, TXD, RXD, STATE, BRK | 16.8 x 11.2 x 5.2 | Blue board with daughter module and printed antenna |  |
| HC-06 Bluetooth `hc06` | Bluetooth 2.0 serial module | VCC, GND, TXD, RXD | 16.3 x 10.7 x 5.2 | Green board with metal-can Bluetooth module and antenna |  |
| SIM800L GSM Module `gsm` | SIM800L quad-band GSM module | VCC, GND, TXD, RXD, RST, RI | 17.8 x 13.7 x 8.6 | Red board with SIM holder, module can and nickel spring antenna |  |
| SX1278 LoRa 433MHz `lora` | SX1278 LoRa 433 MHz transceiver | VCC, GND, NSS, SCK, MOSI, MISO, DIO0, RST | 20.3 x 12.2 x 5.2 | Blue board with shield can, crystal and U.FL socket |  |
| R307 Fingerprint Sensor `fingerprint` | R307 optical fingerprint sensor | VCC, GND, TXD, RXD | 15.7 x 16.8 x 6.1 | Black board with round fingerprint window, bezel and red LED |  |
| W25Q64 SPI Flash `flash` | W25Q64 8 MB SPI flash module | VCC, GND, CS, CLK, MOSI, MISO, WP, HOLD | 20.3 x 11.7 x 4.9 | Purple board with SOIC flash chip and 8 pins |  |
| HC-12 433MHz Serial `hc12` | HC-12 long-range 433 MHz serial module · 100 mW | VCC, GND, TXD, RXD | 16.8 x 10.7 x 8.4 | Green board with shielded radio module, spring antenna and four pins |  |
| FRAM 256Kbit I2C `fram` | MB85RC256V 256 Kbit ferroelectric RAM module | VCC, GND, SDA, SCL, WP | 17.3 x 11.2 x 4.9 | Purple board with SOIC memory chip, passives and five pins |  |
| SIM7600 4G LTE Module `sim7600` | SIM7600E 4G LTE/GNSS module · UART · 5 V logic | VCC, GND, TXD, RXD, PWR, RI | 18.8 x 14.2 x 9.4 | Red board with SIM holder, shielded module, SMA socket and six pins |  |
| E32 LoRa UART 433MHz `e32` | EBYTE E32 433 MHz UART transceiver module · 1 W | VCC, GND, TXD, RXD, M0, M1, AUX | 21.8 x 12.2 x 5.6 | Blue board with shielded transceiver can, SMA socket and seven pins |  |
| PCF8523 RTC Module `rtc_pcf8523` | PCF8523 I2C real-time clock with backup battery | VCC, GND, SDA, SCL, INT | 16.8 x 11.8 x 5.2 | Purple board with CR1220 coin cell, RTC chip and five pins |  |


## Checklist before a part is done

Copy this list for each new part.

- [ ] The pin order matches the datasheet for this exact package
- [ ] `check_pinouts.mjs` ends with “All good”
- [ ] The catalog picture looks like the photo of the real part
- [ ] Every leg goes into a hole, with no gap and no overlap
- [ ] Text reads the right way round and does not flicker when you zoom out
- [ ] Moving pieces turn or slide around the right point
- [ ] It works in a simple circuit, with the voltage and current you expect
- [ ] It behaves sensibly unpowered, backwards and overloaded
- [ ] The 2D board and the schematic both show it correctly
- [ ] It is in the right group in the parts list, and its Parts page entry is complete
- [ ] An older saved circuit still opens
