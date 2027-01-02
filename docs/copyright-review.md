# Copyright and trademark review of the parts

[Back to the README](../README.md)

Checked on 31 December 2026. This is a careful look by a non-lawyer, not legal advice. It covers the part models, their names and
printing, and the other files the site gives to visitors.

**In short:** no copied artwork or company logo was found in the parts that were looked at. The points that stood out were fixed on the
same day: the batteries are blue and silver, three parts have plain names, and the missing licence files are there.
Still open: write down where the pictures of people on the home page come from.

## What was checked

30 part pictures and 8 printed textures by eye (all boards with a processor, batteries, screens and radio modules among them), the
names of all parts, the text that `blender/part_boards.py` prints, and the licences of the fonts, libraries and photo textures.
The other parts were checked by name only. No trademark register was searched.

## Copyright

| What | Where it comes from | Risk |
|---|---|---|
| 3D part models | Made by the scripts in `blender/` | Low. Size, pin order and function are facts, which copyright does not protect |
| Board printing | Drawn by `blender/part_art.py` and `part_boards.py`; the traces are invented, not a copy of a real board | Low |
| Datasheets | Linked in `docs/making-parts.md`, not copied | Low |
| Backgrounds | Modelled by `blender/places.py`; wood, earth and rock textures from Poly Haven (CC0) | None known |
| three.js | MIT; its licence is in `web/vendor/three/LICENSE` | None |
| Firebase | Apache 2.0; its licence is in `web/vendor/firebase/LICENSE` | None |
| IBM Plex and Outfit fonts | Open Font License; its text and the copyright lines are in `web/assets/fonts/LICENSE.txt` ([FAQ](https://openfontlicense.org/ofl-faq/)) | None |
| Pictures of people on the home page | **Origin not written down** | Write down who or what made them |

## Trademarks

Names are the larger question. Using a name to say what something *is* ("Arduino Uno") is normally allowed. Making it look as if the company
made or approved this site is not.

| Part | What could go wrong | Risk | What was done, or can be |
|---|---|---|---|
| 9 V battery | It is black with a yellow end, chosen by the owner to look like the old classic batteries. Black with a *copper* end is the registered look of Duracell, and black with yellow comes near it | Low to medium | The end is yellow, not copper, and our own name is printed on it. Keep it that way: never make the end copper, orange or gold metal |
| AA batteries | They were black with a copper end, the well-known look of Duracell | Was medium | **Done:** blue with a silver end |
| Arduino Uno, Mega, Leonardo | The word ARDUINO is printed on the model. Arduino allows its name to describe its products, but not on somebody else's product ([policy](https://arduino.cc/en/trademark)). A drawing in a simulator is neither clearly one nor the other. The logo is not used, which is good | Low to medium | Keep the name in the parts list with the notice below. To be safest, print only UNO, MEGA and LEONARDO |
| Raspberry Pi Pico | The name is registered. The company asks for the line "Raspberry Pi is a trademark of Raspberry Pi Ltd" ([rules](https://www.raspberrypi.com/trademark-rules/)). The raspberry logo is not used | Low | The line is now on the documentation page |
| NeoPixel Strip | NeoPixel is Adafruit's brand for these LEDs | Was low to medium | **Done:** now "RGB LED Strip (WS2812)". `Adafruit_NeoPixel` stays in sketches: it is the real name of the library |
| Nokia 5110 LCD | Everyone calls it that, but Nokia is a brand | Was low to medium | **Done:** now "84×48 LCD (PCD8544)" |
| Pulse Sensor Amped | The product name of one company, and the model had its heart on a round board | Was low to medium | **Done:** now "Pulse Sensor", on a plain square board |
| ESP8266 NodeMCU, HC-05, NEO-6M, MH-Z19B | Product and model names, used to say what the part is | Low | Keep |
| Chips such as 7805, LM358, 74LS47, ATmega328P | Type numbers, used to say what the part is | Low | Keep |

## Profile pictures of scientists

These are own drawings. The names and likenesses of some famous people are still managed by heirs or foundations, Einstein's being the
best-known case, and Katherine Johnson died only in 2020. Free use in a school project is unlikely to matter. For anything sold, leave
those two out.

## Before earning money with it

A free, open-source school project is a small target, but being free is not a defence by itself. Before selling anything, ask a
lawyer or the companies about the board names.

## The notice on the site

> Circuit Dynamix is independent. It is not made or approved by Arduino, Raspberry Pi or any other company named here. Arduino is a
> registered trademark of Arduino SA. Raspberry Pi is a trademark of Raspberry Pi Ltd. Other names belong to their owners and are used
> only to say what a part is.
