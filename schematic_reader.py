"""Read a clean circuit schematic image into a Circuit Dynamix netlist — no AI.

How it works
------------
1. Threshold the picture to ink.
2. Find the component bodies: the big rectangles are the IC and the 7-segment
   display; the seven small zigzags are resistors.
3. Find every wire that touches a body edge (the pins) using long-line masks,
   so printed numbers and letters next to the wires are ignored.
4. Cut the wires at the component bodies, label the remaining wire pixels with
   connected components, and group the pins that share a wire.  Each group is
   one net.
5. Name the pins from the 74LS47 / 7-segment symbol order and emit the same
   netlist format the auto-builder already understands.

It is meant for printed, orthogonal schematics (straight wires, right-angle
corners) using the parts Circuit Dynamix supports.  It will refuse a picture it
cannot make sense of instead of inventing connections.

Needs: opencv-python-headless.  OCR uses the OCR engine built into Windows
(tools/ocr_windows.ps1).  No network, no model, no tokens.
"""
import json
import os
import re
import subprocess
import sys
import tempfile
from collections import Counter

import cv2
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
OCR_SCRIPT = os.path.join(HERE, "tools", "ocr_windows.ps1")
CHIPS = ("74LS47",)


class SchematicError(Exception):
    """The picture could not be read as a supported schematic."""


# --------------------------------------------------------------------- OCR
_OCR_CACHE = {}


def _ocr_words(gray):
    """Words on the page with pixel boxes, via the Windows OCR engine (or pytesseract)."""
    key = (gray.shape, hash(gray.tobytes()))
    if key in _OCR_CACHE:
        return _OCR_CACHE[key]
    words = _ocr_words_uncached(gray)
    _OCR_CACHE.clear()
    _OCR_CACHE[key] = words
    return words


def _ocr_words_uncached(gray):
    words = _ocr_windows(gray)
    if words is None:
        words = _ocr_tesseract(gray)
    return words or []


def _ocr_windows(gray):
    if os.name != "nt" or not os.path.isfile(OCR_SCRIPT):
        return None
    big = cv2.resize(gray, None, fx=3, fy=3, interpolation=cv2.INTER_CUBIC)
    tmp = tempfile.NamedTemporaryFile(suffix=".png", delete=False)
    tmp.close()
    try:
        cv2.imwrite(tmp.name, big)
        out = subprocess.run(
            ["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", OCR_SCRIPT, "-Path", tmp.name],
            capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=60,
        )
        if out.returncode != 0 or not out.stdout.strip():
            return None
        raw = json.loads(out.stdout)
        if isinstance(raw, dict):
            raw = [raw]
        return [{**w, "x": w["x"] / 3, "y": w["y"] / 3, "w": w["w"] / 3, "h": w["h"] / 3} for w in raw]
    except (OSError, ValueError, subprocess.SubprocessError):
        return None
    finally:
        try:
            os.unlink(tmp.name)
        except OSError:
            pass


def _ocr_tesseract(gray):
    try:
        import pytesseract
    except ImportError:
        return None
    try:
        data = pytesseract.image_to_data(gray, output_type=pytesseract.Output.DICT)
    except Exception:
        return None
    words = []
    for i, text in enumerate(data["text"]):
        if text.strip():
            words.append({"text": text, "x": data["left"][i], "y": data["top"][i],
                          "w": data["width"][i], "h": data["height"][i]})
    return words


# ------------------------------------------------------------------ geometry
def _clusters(arr, min_gap=3):
    """Contiguous runs of >0 in a 1-D array, merging gaps smaller than min_gap."""
    runs, start, last = [], None, None
    for i, v in enumerate(arr):
        if v > 0:
            if start is None:
                start = i
            last = i
        elif start is not None and i - last > min_gap:
            runs.append((start, last))
            start = None
    if start is not None:
        runs.append((start, last))
    return runs


def _contacts(hline, vline, rect, side):
    """Points where a wire touches one side of a rectangle, in image pixels."""
    x, y, w, h = rect
    x1, y1 = x + w, y + h
    # stay a few pixels clear of the outline strokes: at some scan resolutions
    # the border itself reaches 3-4 px past the bounding box
    if side == "left":
        runs = _clusters(hline[y:y1 + 1, x - 6:x - 4].max(axis=1))
        return [(x - 6, y + (a + b) // 2) for a, b in runs]
    if side == "right":
        runs = _clusters(hline[y:y1 + 1, x1 + 4:x1 + 6].max(axis=1))
        return [(x1 + 6, y + (a + b) // 2) for a, b in runs]
    if side == "top":
        runs = _clusters(vline[y - 6:y - 4, x:x1 + 1].max(axis=0))
        return [(x + (a + b) // 2, y - 6) for a, b in runs]
    runs = _clusters(vline[y1 + 4:y1 + 6, x:x1 + 1].max(axis=0))
    return [(x + (a + b) // 2, y1 + 6) for a, b in runs]


def _rectangles(bw):
    """Closed four-sided outlines, largest first: [(area, x, y, w, h)]."""
    contours, _ = cv2.findContours(bw, cv2.RETR_LIST, cv2.CHAIN_APPROX_SIMPLE)
    found = []
    for c in contours:
        area = cv2.contourArea(c)
        if area < 4000:
            continue
        peri = cv2.arcLength(c, True)
        approx = cv2.approxPolyDP(c, 0.02 * peri, True)
        if len(approx) != 4:
            continue
        x, y, w, h = cv2.boundingRect(c)
        if w < 40 or h < 40:
            continue
        found.append((area, x, y, w, h))
    found.sort(reverse=True)
    boxes = []
    for item in found:                      # drop the same outline found twice
        _, x, y, w, h = item
        if any(abs(x - b[1]) < 6 and abs(y - b[2]) < 6 and abs(w - b[3]) < 6 and abs(h - b[4]) < 6 for b in boxes):
            continue
        boxes.append(item)
    return boxes


def _resistors(bw):
    """Zigzag symbols: small, wide, short components left after removing straight lines."""
    horiz = cv2.morphologyEx(bw, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_RECT, (14, 1)))
    vert = cv2.morphologyEx(bw, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_RECT, (1, 14)))
    straight = cv2.bitwise_or(horiz, vert)
    rest = cv2.subtract(bw, cv2.dilate(straight, np.ones((3, 3), np.uint8)))
    n, _, stats, _ = cv2.connectedComponentsWithStats(rest, connectivity=8)
    out = []
    for i in range(1, n):
        x, y, w, h, area = (int(v) for v in stats[i])
        if area >= 80 and 25 <= w <= 95 and 7 <= h <= 28 and w / max(h, 1) >= 1.8:
            out.append((x, y, w, h))
    out.sort(key=lambda r: r[1])
    return out


def _label_at(labels, keep, point, radius=5):
    x, y = point
    win = labels[max(0, y - radius):y + radius + 1, max(0, x - radius):x + radius + 1]
    vals = [int(v) for v in win.ravel() if int(v) in keep]
    return Counter(vals).most_common(1)[0][0] if vals else 0


def _word_center(word):
    return word["x"] + word["w"] / 2, word["y"] + word["h"] / 2


def _parse_ohms(text):
    m = re.fullmatch(r"([0-9]+(?:\.[0-9]+)?)\s*([kKmM]?)\s*(?:OHM|Ω|R)?", text.strip())
    if not m:
        return 0
    digits, unit = m.group(1), m.group(2).lower()
    # a bare 1-2 digit number is a pin number, not a value ("330", "1k", "4.7k" are values)
    if not unit and "." not in digits and len(digits) < 3:
        return 0
    value = float(digits)
    return int(value * {"": 1, "k": 1e3, "m": 1e6}[unit])


# --------------------------------------------------------------- netlist
def _read_74ls47(image_bytes):
    """The original reader: a 74LS47 logic symbol driving a 7-segment display."""
    arr = np.frombuffer(image_bytes, np.uint8)
    gray = cv2.imdecode(arr, cv2.IMREAD_GRAYSCALE)
    if gray is None:
        raise SchematicError("That file isn't an image I can open.")
    if max(gray.shape) > 1100:                    # one working size keeps the pixel rules below valid
        k = 1100 / max(gray.shape)
        gray = cv2.resize(gray, None, fx=k, fy=k, interpolation=cv2.INTER_AREA)
    # ink must be clearly darker than Otsu's midpoint: the 20-level margin keeps
    # anti-aliased/JPEG haze between near-touching lines from welding them together
    otsu = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)[0]
    bw = cv2.threshold(gray, max(0, int(otsu) - 20), 255, cv2.THRESH_BINARY_INV)[1]

    words = _ocr_words(gray)
    rects = _rectangles(bw)
    if len(rects) < 2:
        raise SchematicError("I couldn't find the chip and the display in this picture. "
                             "Try a clean, straight-on scan of a printed schematic.")
    ic = rects[0][1:]
    display = rects[1][1:]

    hline = cv2.morphologyEx(bw, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_RECT, (10, 1)))
    vline = cv2.morphologyEx(bw, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_RECT, (1, 10)))

    ic_left = _contacts(hline, vline, ic, "left")
    ic_right = _contacts(hline, vline, ic, "right")
    ic_top = _contacts(hline, vline, ic, "top")
    ic_bottom = _contacts(hline, vline, ic, "bottom")
    ds_left = _contacts(hline, vline, display, "left")
    ds_top = _contacts(hline, vline, display, "top")

    # A 74LS47 drawn as a logic symbol: 7 pins each side, VCC on top, GND below.
    if len(ic_left) != 7 or len(ic_right) != 7 or not ic_top or not ic_bottom:
        raise SchematicError("The big part doesn't look like a 74LS47 decoder symbol "
                             "(expected 7 pins on each side, power on top). "
                             "This reader currently understands 74LS47 -> 7-segment diagrams.")
    if len(ds_left) < 7:
        raise SchematicError("I found the display but not its 7 segment inputs. "
                             "Try a cleaner scan, straight-on.")

    resistors = _resistors(bw)
    if not resistors:
        raise SchematicError("I couldn't find any resistors in the picture.")

    # Cut the bodies out of the wire layer so each wire becomes its own piece.
    wire = bw.copy()
    for x, y, w, h in (ic, display):
        cv2.rectangle(wire, (x, y), (x + w, y + h), 0, 3)
    for x, y, w, h in resistors:
        cv2.rectangle(wire, (x - 1, y - 1), (x + w + 1, y + h + 1), 0, cv2.FILLED)
    n, labels, stats, _ = cv2.connectedComponentsWithStats(wire, connectivity=8)
    keep = {i for i in range(1, n) if max(stats[i][2], stats[i][3]) >= 25 and stats[i][4] >= 20}

    # Pin names, top to bottom as the 74LS47 symbol and a-e display are drawn.
    ic_pins = {
        "left": ["7", "1", "2", "6", "4", "5", "3"],
        "right": ["13", "12", "11", "10", "9", "15", "14"],
        "top": ["16"], "bottom": ["8"],
    }
    ds_pins = {"left": ["a", "b", "c", "d", "e", "f", "g"], "top": ["com"]}

    terminals = []
    for side, points in (("left", ic_left), ("right", ic_right), ("top", ic_top), ("bottom", ic_bottom)):
        for pin, pt in zip(ic_pins[side], points):
            terminals.append((f"U1.{pin}", pt, _label_at(labels, keep, pt)))
    for side, points in (("left", ds_left), ("top", ds_top)):
        for pin, pt in zip(ds_pins[side], points):
            terminals.append((f"DS1.{pin}", pt, _label_at(labels, keep, pt)))

    resistor_refs = []
    for i, (x, y, w, h) in enumerate(resistors, 1):
        yc = y + h // 2
        for pin, pt in (("1", (x - 3, yc)), ("2", (x + w + 3, yc))):
            terminals.append((f"R{i}.{pin}", pt, _label_at(labels, keep, pt, 6)))
            resistor_refs.append(f"R{i}.{pin}")

    groups = {}
    for ref, pt, lbl in terminals:
        if lbl:
            groups.setdefault(lbl, []).append((ref, pt))
    if not groups:
        raise SchematicError("The wires and pins didn't touch in the picture, so there was nothing to connect. "
                             "Try a sharper scan.")

    assigned = {ref for items in groups.values() for ref, _ in items}
    if any(ref not in assigned for ref in resistor_refs):
        raise SchematicError("A resistor's lead didn't reach its wire. Try a sharper scan.")

    # ---- assemble nets
    input_by_pin = {"7": "A", "1": "B", "2": "C", "6": "D"}
    nets, power_refs, ground_refs = [], [], []
    for refs in groups.values():
        names = [r for r, _ in refs]
        if any(r in ("U1.16", "DS1.com") for r in names):
            power_refs += names
            continue
        if "U1.8" in names:
            ground_refs += names
            continue
        if len(names) == 1 and names[0].startswith("U1.") and names[0][3:] in input_by_pin:
            nets.append({"name": input_by_pin[names[0][3:]], "role": "input", "pins": names})
            continue
        if any(r.startswith(("U1.", "DS1.")) for r in names) and len(names) >= 2:
            nets.append({"name": "", "role": "signal", "pins": names})
        # a single floating pin needs no net

    # name the resistor nets after the segment they drive
    seg_of_net = {}
    for net in nets:
        for ref in net["pins"]:
            if ref.startswith("DS1."):
                seg_of_net[id(net)] = ref.split(".", 1)[1]
    for net in nets:
        seg = seg_of_net.get(id(net))
        if seg:
            net["name"] = f"seg {seg}"
    for net in nets:
        if net["name"]:
            continue
        u = next((r for r in net["pins"] if r.startswith("U1.")), None)
        r = next((r for r in net["pins"] if r.startswith("R")), None)
        if u and r:
            other = next(n for n in nets if n is not net and any(p.startswith(r.split(".")[0] + ".") for p in n["pins"]))
            seg = seg_of_net.get(id(other), "?")
            net["name"] = f"{seg} out"
        elif u:
            net["name"] = "LT/BI/RBI" if set(net["pins"]) >= {"U1.3", "U1.4", "U1.5"} else ""
        else:
            net["name"] = ""            # unnamed: the builder must not merge it with other unnamed nets

    # ---- text hints
    text = " ".join(w["text"] for w in words)
    chip = next((c for c in CHIPS if c.lower() in text.lower().replace(" ", "")), None)
    if chip is None:
        chip = "74LS47"
        assumed_chip = True
    else:
        assumed_chip = False
    common = "cathode" if re.search(r"cathode", text, re.I) else "anode"

    # resistor values printed beside a zigzag, when the diagram has them
    resistor_values = []
    for x, y, w, h in resistors:
        value = 0
        cx, cy = x + w / 2, y + h / 2
        for word in words:
            wx, wy = _word_center(word)
            if abs(wy - cy) <= 45 and abs(wx - cx) <= 140:
                value = _parse_ohms(word["text"]) or value
        resistor_values.append(value)

    notes = []
    if assumed_chip:
        notes.append("The chip number wasn't clear, so it's treated as a 74LS47.")
    if common == "anode":
        notes.append("Display treated as common anode (74LS47 output is active low).")
    if len(resistors) < 7:
        notes.append(f"Only {len(resistors)} resistor(s) were found.")
    if any(resistor_values):
        notes.append("Resistance values were read from the diagram — check they look right.")
    else:
        notes.append("Resistor values not printed on the diagram: 330 Ω is used for each; "
                     "edit any resistor to change it.")

    # +5V and GND symbols are separate drawing elements but one supply each
    if power_refs:
        nets.append({"name": "+5V", "role": "power", "pins": list(dict.fromkeys(power_refs))})
    if ground_refs:
        nets.append({"name": "0V", "role": "ground", "pins": list(dict.fromkeys(ground_refs))})

    components = [{"id": "U1", "kind": "ic", "part": chip, "value": 0, "color": "none", "common": "none"},
                  {"id": "DS1", "kind": "seven_segment", "part": "", "value": 0, "color": "red", "common": common}]
    for i, (x, y, w, h) in enumerate(resistors, 1):
        components.append({"id": f"R{i}", "kind": "resistor", "part": "", "value": resistor_values[i - 1],
                           "color": "none", "common": "none"})

    return {
        "title": f"{chip} BCD to 7-segment decoder (from image)",
        "notes": " ".join(notes),
        "unsupported": [],
        "components": components,
        "nets": nets,
    }


def flatten_to_bgr(img):
    """Any decoded image -> 3-channel BGR. A see-through PNG (black lines on a transparent
    background, as many drawing tools export) is laid on white; otherwise its hidden
    black background would swallow the lines."""
    if img.ndim == 2:
        return cv2.cvtColor(img, cv2.COLOR_GRAY2BGR)
    if img.dtype != np.uint8:                    # 16-bit PNGs
        img = (img / 257).astype(np.uint8)
    if img.shape[2] == 4:
        a = img[..., 3:4].astype(np.float32) / 255.0
        img = (img[..., :3].astype(np.float32) * a + 255.0 * (1 - a)).astype(np.uint8)
    return img


def read_netlist(image_bytes):
    """Return a netlist dict ({title, notes, unsupported, components, nets}) for the picture.

    A 74LS47 -> 7-segment schematic goes to the dedicated reader (verified end to end);
    every other schematic goes to the general reader in schematic_generic.py.
    """
    from schematic_generic import read_generic, looks_like_breadboard_photo   # uses the helpers above
    arr = np.frombuffer(image_bytes, np.uint8)
    color = cv2.imdecode(arr, cv2.IMREAD_UNCHANGED)
    if color is None:
        raise SchematicError("That file isn't an image I can open.")
    color = flatten_to_bgr(color)
    image_bytes = cv2.imencode(".png", color)[1].tobytes()   # the 74LS47 reader decodes its own copy
    try:
        return _read_74ls47(image_bytes)
    except SchematicError:
        pass
    # a colourful breadboard picture gets a pointer to Tinkercad's Schematic view, not a half-read circuit
    reason = looks_like_breadboard_photo(color)
    if reason:
        raise SchematicError(reason)
    return read_generic(color)


if __name__ == "__main__":                       # handy command-line test
    path = sys.argv[1]
    with open(path, "rb") as fh:
        print(json.dumps(read_netlist(fh.read()), indent=1))
