# Running and changing Circuit Dynamix

[Back to the README](../README.md)

## Requirements

| What | Needed for | Notes |
|---|---|---|
| **Windows 10 or 11** | the `.bat` launchers | On macOS or Linux run `python server.py`; words on diagrams are then read with Tesseract. |
| **Python 3.9 or newer** (tested with 3.14) | the local server | Standard library only — nothing else to install to run the app. |
| **A browser with WebGL** (Edge, Chrome, Firefox) | the 3D view | three.js r170 is bundled in `web/vendor`, so no internet is needed. |
| `pip install opencv-python-headless pillow` | reading diagrams from pictures | One-time. numpy comes with OpenCV. Pillow draws the reference letters for the text reader. |
| **Blender 5.3** | rebuilding the 3D models | Optional — the models are already built and included. |

No API keys are needed.

## Run it

Double-click **`start.bat`**. It starts the local server and opens <http://localhost:8000>.

Or from a terminal:

```
python server.py
```

Opening `web/app.html` directly does **not** work: browsers refuse to load 3D models and JavaScript modules from `file://`. If you don't need the diagram reader, any static server works too, for example `python -m http.server` inside `web/`.

The port can be changed by setting `PORT` before starting, for example `set PORT=9000` in the Command Prompt. Your circuit is saved in the browser automatically, and **Save file** / **Open** in the gear menu export and import it as a `.json` file.

## Accounts and sharing

### Firebase setup

Accounts, cloud saving, sharing and the gallery use the Firebase project `circuitforge-3d-517302`.

1. In the [Firebase console](https://console.firebase.google.com) open the project, go to **Authentication → Get started**, and enable **Email/Password**, **Google** and **Anonymous** (Anonymous is what lets people share and edit without an account; without it, Share asks them to sign in). Add `circuitdynamix.com`, `www.circuitdynamix.com`, `circuitforge-3d.web.app` (and `localhost`) under **Settings → Authorized domains**.
   Google sign-in opens on `circuitdynamix.com` (`authDomain` in `web/js/platform/config.js`). For that, the web client in the Google Cloud console (**Google Auth Platform > Clients**) needs `https://circuitdynamix.com/__/auth/handler` as a redirect URI. If the domain changes, add the new one there first, or Google refuses with `redirect_uri_mismatch`.
2. Publish the security rules and indexes:
   ```
   firebase deploy --only firestore:rules,firestore:indexes
   ```

Without step 1 the simulator, the 2D view and saving in the browser all still work; only sign-in is unavailable.

### The admin page

`admin.html` sends everyone who is not an admin to the home page. For admins it shows how many people have an account, every circuit saved online and the gallery comments. An admin can take a circuit out of the gallery, delete circuits and comments, and mute, time out or ban people (see [how it works](how-it-works.md#the-admin-page)). The database decides who is an admin, in `firestore.rules`: whoever has a document in the `admins` collection. Nobody can add themselves from the website.

To add someone: sign in on the site once, copy the user ID from **Authentication > Users** in the Firebase console, then under **Firestore** make a collection `admins` with an empty document whose ID is that user ID. Delete the document to take the right away. Admins see an **Admin page** button on their own profile.

"Accounts" counts profiles, so a login deleted in the Firebase console still counts until its document in `users` is deleted too. Email addresses are not in the database, so the page does not show them.

The page is plain HTML and JavaScript and works on any web host. All its database code is in `web/js/platform/admin.js`: rewrite that file if the site moves to another database.

## Put it online (Google Cloud Run)
The repo has a [`Dockerfile`](../Dockerfile), so Google Cloud Run can run the server and give it a public web address.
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
- [`.gcloudignore`](../.gcloudignore) keeps the upload small (it leaves out the Blender files, `.git` and other folders the app doesn't use).

### Short address (Firebase)

`firebase.json` serves the static site in `web/` from Firebase Hosting's CDN at **https://circuitdynamix.com** (and still at its first address, https://circuitforge-3d.web.app), and rewrites `/api/**` (the diagram reader) to Cloud Run. Deploy the web files with `firebase deploy --only hosting`; deploy the Python server with `gcloud run deploy` when its code changes.
To set it up again: `firebase login`, `firebase projects:addfirebase circuitforge-3d-517302`, `firebase hosting:sites:create circuitforge-3d`, then `firebase deploy --only hosting`.

## Rebuild the 3D models in Blender

Double-click **`build_models.bat`** to rebuild every part. To rebuild only some, name them:

```
.\build_models.bat led nano
```

It runs [`blender/remodel_parts.py`](../blender/remodel_parts.py), which you can also start yourself:

```
"C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --factory-startup --python blender\remodel_parts.py -- led nano
```

Add `--out=C:/some/folder` after the `--` to write there instead of `web/assets`, so you can look at the result first.

This regenerates:

- `web/assets/models/*.glb` (the 3D models)
- `web/assets/thumbs/*.png` (Eevee renders for the parts list)

The pins of every part are in `blender/part_pins.json`, and the circuit boards are described in `blender/part_boards.py`. After changing a board, draw its picture again before rebuilding the model (needs `pip install pillow numpy`):

```
python blender/part_art.py nano
```

If a pin moved, start the app and run `node tools/gallery/geom.mjs`, then `node tools/check_pinouts.mjs`. The first circuit of the home page is the gallery's `timer-555-two-leds`: after changing either, run `node tools/gallery/hero.mjs`, which lists what differs.

Do not run the older `build_parts.py`, `build_catalog_upgrade.py` or `build_more_parts*.py` for this: they write their old models over the current ones. `build_parts.py` is kept because it is the script that wrote `web/assets/models/parts.json` (where every breadboard hole is and which holes are connected).

The style, the steps and the facts for every part are in [How to make each part](making-parts.md).

Units: 1 Blender unit = 2.54 mm, the spacing between breadboard holes. That's why the legs always line up with the holes. Every pin is an empty with a `pin` property, and moving parts (switch slider, DIP levers, button plunger, knob, motor rotor, servo horn) are empties with a `role` property — the app finds them by name.

## Project layout

How these pieces work together is explained in [How Circuit Dynamix works](how-it-works.md).

```
circuitsimulation/
├─ start.bat                  start the server and open the app
├─ build_models.bat           rebuild the 3D models with Blender
├─ server.py                  local web server + POST /api/diagram
├─ schematic_reader.py        74LS47 → 7-segment diagram reader
├─ schematic_generic.py       general schematic reader
├─ glyph_reader.py            letter/number template matcher
├─ tinkercad_import.py        Tinkercad .brd importer
├─ tools/backdrops/          the wood, earth, rock and bark textures of the Animate places, from Poly Haven (CC0)
├─ tools/stamp.mjs           run after changing web files: version numbers, and offline.json for offline use
├─ tools/ocr_windows.ps1      OCR with the engine built into Windows
├─ blender/
│  ├─ places.py, places_kit.py  the places behind the circuit, with their light baked in
│  ├─ remodel_parts.py        builds every part, exports GLB + thumbnails
│  ├─ kit.py                  the shape tools it uses
│  ├─ part_pins.json          where the pins of every part are
│  ├─ part_boards.py          what is on every circuit board
│  ├─ part_art.py             draws the board pictures and labels
│  ├─ build_parts.py          older; wrote parts.json
│  └─ circuit_parts.blend     all the parts, laid out
├─ web/
│  ├─ index.html, app.html    landing page and editor
│  ├─ course.html             the beginner's course
│  ├─ style.css, editor.css   editor and gallery styles
│  ├─ landing/                home page styles, scripts and pictures
│  ├─ gallery.html            the circuit gallery page
│  ├─ js/main.js              3D view, placing, wiring, simulation, side panels
│  ├─ js/sim.js               circuit solver and part specifications
│  ├─ js/photo-scan.js        squares up a photographed diagram
│  ├─ js/autobuild.js         lays a netlist out on breadboards
│  ├─ js/saved_circuits.js    the ready-made circuits
│  ├─ js/project-tutorial.js  tutorials people write about their own circuit
│  ├─ js/gallery-page.js      gallery page: search, filters, sorting, likes, copying
│  ├─ js/gallery_examples.js  built-in Arduino gallery examples with sketches
│  ├─ js/schematic/           the 2D schematic view (symbols, drawing, editing, thumbnails)
│  ├─ js/platform/            accounts, cloud and local saving, collaboration, gallery, dialogs
│  ├─ assets/models/          *.glb models and parts.json
│  ├─ assets/thumbs/          part thumbnails
│  ├─ vendor/three/           three.js r170 (bundled)
│  ├─ vendor/webllm/          the engine of the robot's AI (Apache 2.0, built by tools/webllm-bundle; not in offline.json)
│  └─ vendor/firebase/        the Firebase SDK functions the app uses (bundled)
├─ firestore.rules            who may read and write each circuit
├─ firestore.indexes.json     the indexes the gallery and sharing queries need
└─ docs/                      the guides and their pictures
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
