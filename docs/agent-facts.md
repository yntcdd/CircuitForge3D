# CircuitForge 3D: shared facts for AI agents

Every agent reads this file first. If something here is wrong, say so instead of working around it.

## What the app is
A 3D breadboard simulator for a science fair. Plain HTML + JavaScript modules (no build step, no npm test),
Three.js for 3D, a small Python server (`server.py`) that serves `web/` and reads circuit diagrams.
Run it locally with `python server.py`, then open http://localhost:8000.

## Folders and who owns them
| Folder / file | Owner agent |
|---|---|
| `web/js/sim.js` (the solver and part electrical specs, `SPECS`) | circuit-engine |
| `web/js/autobuild.js` (netlist to breadboard layout) | board-layout |
| `server.py`, `schematic_reader.py`, `schematic_generic.py`, `glyph_reader.py`, `tinkercad_import.py`, `Dockerfile`, `requirements.txt` | diagram-reader |
| `blender/build_parts.py`, `web/assets/models/`, `web/assets/thumbs/` | parts-3d |
| `web/js/main.js`, `web/index.html`, `web/gallery.html`, `web/style.css`, `web/js/schematic/`, `web/js/i18n*` | editor-ui |
| `web/js/platform/`, `firestore.rules`, `firestore.indexes.json`, `firebase.json` | cloud-platform |
| everything, read only | qa-reviewer |

`web/js/main.js` is one big file that everything plugs into. Only editor-ui edits it. Other agents
write down the exact change they need in main.js and hand it to editor-ui.

## Breadboard rules (true to a real full-size board)
- 1 unit = 2.54 mm = one hole pitch. Parts are real size.
- 60 columns. Rows a–e are one half, f–j the other, with the centre gap between e and f.
- Each column's a–e holes are connected; each column's f–j holes are connected. Nothing crosses the gap.
- Four power rails: near + (`Np`), near − (`Nn`), far + (`Fp`), far − (`Fn`). Each rail runs the whole length.
  Rail holes come in groups of five (every sixth column has no rail hole).
- Hole names: `a1`..`j60`, `Np1`, `Fn12`, etc. Board geometry lives in `web/assets/models/parts.json`.

## Electrical rules (see `SPECS` in `web/js/sim.js`)
- DC nodal analysis. Every element is a voltage E in series with a conductance G.
- LEDs, diodes and transistors are switched on/off iteratively until stable.
- Logic chips need at least 4 V between VCC and GND; an input above 1.4 V reads HIGH; a floating input reads HIGH.
- Capacitors block DC (no time-based simulation yet).

## Hard rules for everyone
- Diagram reading is plain code (OpenCV / OCR). No AI services, no API keys, no tokens.
- Don't break saved circuits: the save format is `version: 3`; old files must still open.
- Don't edit files another agent owns. Don't commit or push unless the user asks.

## How to check your work ("done")
There is no automated test suite. Do all that apply:
1. `node --check <file>` on every JavaScript file you changed.
2. Start `python server.py`, open http://localhost:8000, confirm no errors in the browser console.
3. Layout / simulation changes: in the console, `circuitforge.buildFromNetlist(...)` a sample circuit and confirm
   `circuitforge.verifyBuild(...)` reports no problems, and the readings are what a hand calculation gives.
4. 3D model changes: run `build_models.bat` and look at the new thumbnails in `web/assets/thumbs/`.
