"""General schematic reader: turns a clean circuit diagram into a Circuit Dynamix netlist. No AI.

It understands the usual textbook / Tinkercad "Schematic view" symbols:

  resistor          zigzag (any direction) or a small empty rectangle (IEC style)
  battery / cell    stacked long-short plates (long plate = +)
  capacitor         two equal parallel plates
  ground            a stub ending in 2-4 shrinking bars
  voltage source    circle (or box) whose value ends in V
  current source    circle, two overlapping circles, or a box with circles, value ends in A
  diode / LED       triangle with a bar (arrows next to it = LED)

How it works (same idea as the 74LS47 reader):
  1. Scale the picture to one working size and threshold it to ink.
  2. Split the ink into straight lines (wires, box edges, plates) and everything else.
  3. Find the symbols, then blank them out of the wire layer.
  4. Label what's left with connected components: each piece of wire is one net.
  5. Look just outside each symbol's leads to see which wire it touches.
  6. Read values (2 Ω, 20 V, 4 A ...) and node names (V1, V2) with the Windows OCR,
     then give each value to the nearest symbol of the right kind.

It refuses a picture it cannot make sense of instead of inventing connections.
"""
import os
import re

import cv2
import numpy as np

import glyph_reader
import schematic_reader as base
from schematic_reader import SchematicError

WORK = 1100            # working size (longest side, pixels); every pixel rule below assumes it


# ======================================================================= Tinkercad breadboard view
def looks_like_breadboard_photo(color):
    """A colourful breadboard picture (Tinkercad's normal view, or a photo) can't be read reliably."""
    small = cv2.resize(color, (320, int(320 * color.shape[0] / color.shape[1])) if color.shape[1] > 320 else None) \
        if color.shape[1] > 320 else color
    hsv = cv2.cvtColor(small, cv2.COLOR_BGR2HSV)
    sat = (hsv[:, :, 1] > 90) & (hsv[:, :, 2] > 60)
    if sat.mean() > 0.12:
        return ("This looks like a breadboard picture (lots of colour), not a circuit diagram. "
                "In Tinkercad, click \"Schematic view\" (the icon at the top right of the editor) and "
                "screenshot that, or export the circuit with Export → \"Eagle .brd\" and open that file here.")
    return None


# ======================================================================= value text
_PREFIX = {"": 1, "k": 1e3, "K": 1e3, "M": 1e6, "m": 1e-3, "u": 1e-6, "µ": 1e-6, "μ": 1e-6, "n": 1e-9, "p": 1e-12}
_OHM_LOOKALIKE = set("ΩQOonDUC0")


def _glyphs(bw, box):
    """Ink blobs inside a word box, left to right: [(x, y, w, h, mask)]."""
    x, y, w, h = (int(round(v)) for v in box)
    x0, y0 = max(0, x - 2), max(0, y - 2)
    crop = bw[y0:y + h + 3, x0:x + w + 3]
    if crop.size == 0:
        return []
    n, lab, st, _ = cv2.connectedComponentsWithStats(crop, connectivity=8)
    out = []
    for i in range(1, n):
        gx, gy, gw, gh, area = (int(v) for v in st[i])
        if area >= 8 and gh >= 0.4 * max(h, 1):
            out.append((gx + x0, gy + y0, gw, gh, (lab[gy:gy + gh, gx:gx + gw] == i).astype(np.uint8) * 255))
    out.sort(key=lambda g: g[0])
    return out


def _has_hole(mask):
    cnts, hier = cv2.findContours(mask, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_SIMPLE)
    if hier is None:
        return False
    return any(hier[0][i][3] != -1 and cv2.contourArea(c) >= 3 for i, c in enumerate(cnts))


def parse_value(text, glyphs=None):
    """'2Ω' -> (2, 'ohm'), '20V' -> (20, 'V'), '4A' -> (4, 'A'), '100uF' -> (1e-4, 'F'), '1k' -> (1000, 'ohm').

    OCR usually misreads Ω as Q, O, 0 or n; `glyphs` (the ink of each letter) settles it:
    an Ω has no closed hole, a 0 / O does.
    """
    t = text.strip().replace(",", ".").replace(" ", "")
    t = re.sub(r"(?i)ohms?$", "Ω", t)
    if len(t) > 2 and t[0] == "+" and t[-1] in "VvＶ":
        t = t[1:]                                    # "+5V" next to a battery

    if not t:
        return None
    unit = None
    last = t[-1]
    if last in "VvＶ":
        unit, t = "V", t[:-1]
    elif last == "A":
        unit, t = "A", t[:-1]
    elif last in "Ff" and len(t) > 1:
        unit, t = "F", t[:-1]
    elif last in _OHM_LOOKALIKE and len(t) > 1:
        ohm = last in "ΩQ"
        if not ohm and glyphs and len(glyphs) >= len(t) - 1:
            ohm = not _has_hole(glyphs[-1][4])
        if ohm:
            unit, t = "ohm", t[:-1]
    elif last in "Rr" and len(t) > 1:
        unit, t = "ohm", t[:-1]
    # digits read as letters (only trusted when a unit or prefix shows this is a value, so the
    # part labels S1, B1, I1 never become 51, 81, 11)
    m = re.fullmatch(r"([0-9IlO|oSB.]+?)([kKMmuµμnp]?)", t)
    if not m:
        return None
    if unit is None and not m.group(2) and not re.fullmatch(r"[0-9]+(\.[0-9]+)?", m.group(1)):
        return None
    num = m.group(1).translate(str.maketrans({"I": "1", "l": "1", "|": "1", "O": "0", "o": "0", "S": "5", "B": "8"}))
    if not re.fullmatch(r"[0-9]+(\.[0-9]+)?", num):
        return None
    prefix = m.group(2)
    if prefix in ("m", "n", "p", "u", "µ", "μ") and unit is None:
        unit = "F" if prefix in ("u", "µ", "μ", "n", "p") else None
    if prefix in ("k", "K", "M") and unit is None:
        unit = "ohm"
    value = float(num) * _PREFIX[prefix]
    return value, unit


# ======================================================================= small geometry helpers
def _box_dist(px, py, box):
    x, y, w, h = box
    dx = max(x - px, 0, px - (x + w))
    dy = max(y - py, 0, py - (y + h))
    return (dx * dx + dy * dy) ** 0.5


def _label_near(labels, keep, pt, radius=5):
    return base._label_at(labels, keep, (int(round(pt[0])), int(round(pt[1]))), radius)


def _runs(arr, min_gap=3):
    return base._clusters(arr, min_gap)


def _line_masks(bw, length):
    h = cv2.morphologyEx(bw, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_RECT, (length, 1)))
    v = cv2.morphologyEx(bw, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_RECT, (1, length)))
    return h, v


# ======================================================================= symbol finders
def _rect_bodies(bw, hline, vline):
    """Small boxes whose four sides are straight lines: sources, IEC resistors, chips.

    Found from the line layers (a top edge, a matching bottom edge, and solid sides joining
    their ends), so wires attached to the box don't hide it.
    """
    H, W = bw.shape
    n, _, st, _ = cv2.connectedComponentsWithStats(hline, connectivity=8)
    segs = [tuple(int(v) for v in st[i][:4]) for i in range(1, n) if 14 <= st[i][2] <= 260 and st[i][3] <= 12]
    found = []
    for (x, y, w, h) in segs:
        for (x2, y2, w2, h2) in segs:
            if y2 <= y + 12 or y2 - y > 260 or abs(x2 - x) > 4 or abs((x2 + w2) - (x + w)) > 4:
                continue
            bx0, bx1 = min(x, x2), max(x + w, x2 + w2) - 1
            by0, by1 = y, y2 + h2 - 1
            bw_, bh = bx1 - bx0 + 1, by1 - by0 + 1
            if bw_ * bh < 500 or bw_ > 0.5 * W or bh > 0.5 * H:
                continue
            left = vline[by0 + 2:by1 - 1, max(0, bx0 - 1):bx0 + 4].max(axis=1)
            right = vline[by0 + 2:by1 - 1, bx1 - 3:bx1 + 2].max(axis=1)
            if left.size == 0 or (left > 0).mean() < 0.9 or (right > 0).mean() < 0.9:
                continue
            box = (bx0, by0, bw_, bh)
            if not any(abs(box[0] - b[0]) < 6 and abs(box[1] - b[1]) < 6 for b in found):
                found.append(box)
    # keep the outer box when one sits inside another
    out = []
    for b in sorted(found, key=lambda b: -b[2] * b[3]):
        if any(b[0] >= o[0] - 2 and b[1] >= o[1] - 2 and b[0] + b[2] <= o[0] + o[2] + 2 and b[1] + b[3] <= o[1] + o[3] + 2 for o in out):
            continue
        out.append(b)
    return out


def _ring_ok(bw, cx, cy, r, need=0.88):
    """Is there ink all the way round this circle? (a letter O or a zigzag arc isn't a full ring)"""
    H, W = bw.shape
    angles = np.linspace(0, 2 * np.pi, 96, endpoint=False)
    hit = 0
    for a in angles:
        for dr in (-2, -1, 0, 1, 2):
            xx, yy = int(round(cx + (r + dr) * np.cos(a))), int(round(cy + (r + dr) * np.sin(a)))
            if 0 <= xx < W and 0 <= yy < H and bw[yy, xx]:
                hit += 1
                break
    return hit >= need * len(angles)


def _circle_bodies(gray, bw, hline, vline, inside_any):
    """Sources drawn as a circle (or two overlapping circles) sitting on a wire."""
    H, W = bw.shape
    found = cv2.HoughCircles(cv2.GaussianBlur(gray, (5, 5), 0), cv2.HOUGH_GRADIENT, 1.2, 14,
                             param1=120, param2=24, minRadius=11, maxRadius=75)
    if found is None:
        return []
    rings = [(float(cx), float(cy), float(r)) for cx, cy, r in found[0] if _ring_ok(bw, cx, cy, r)]
    # overlapping circles are one symbol (the IEC current source)
    groups = []
    def dist(a, b):
        return ((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2) ** 0.5
    for c in rings:
        for g in groups:
            if any(dist(c, o) < 0.35 * min(c[2], o[2]) for o in g):
                break                                       # the same circle found twice (thick outline)
            if any(0.75 <= c[2] / o[2] <= 1.33 and 0.4 * o[2] <= dist(c, o) <= 1.6 * o[2] for o in g):
                g.append(c)                                 # two equal circles overlapping: IEC current source
                break
            if any(dist(c, o) + c[2] <= o[2] + 3 or dist(c, o) + o[2] <= c[2] + 3 for o in g):
                if c[2] > max(o[2] for o in g):             # one circle drawn inside another: keep the outer one
                    g[:] = [c]
                break
        else:
            groups.append([c])
    out = []
    for g in groups:
        x0 = int(min(c[0] - c[2] for c in g)) - 1
        y0 = int(min(c[1] - c[2] for c in g)) - 1
        x1 = int(max(c[0] + c[2] for c in g)) + 1
        y1 = int(max(c[1] + c[2] for c in g)) + 1
        box = (x0, y0, x1 - x0, y1 - y0)
        if inside_any(*box, pad=4):
            continue
        contacts = _contacts_all(hline, vline, box)
        sides = sorted(sd for sd, _ in contacts)
        if len(contacts) != 2 or sides not in (["bottom", "top"], ["left", "right"]):
            continue                                        # a letter O or a junction, not a source on a wire
        out.append({"kind": "source", "box": box, "contacts": contacts, "circles": len(g),
                    "rings": g})
    return out


def _source_hint(bw, body):
    """Which lead a source marks as + from the inside of its symbol: ('+' sign or arrowhead) -> side name."""
    if body.get("circles", 0) != 1 or len(body["contacts"]) != 2:
        return None
    cx, cy, r = body["rings"][0]
    vertical = body["contacts"][0][0] in ("top", "bottom")
    rr = int(r * 0.78)
    x0, y0 = int(cx) - rr, int(cy) - rr
    inner = bw[max(0, y0):int(cy) + rr + 1, max(0, x0):int(cx) + rr + 1].copy()
    if inner.size == 0:
        return None
    yy, xx = np.mgrid[0:inner.shape[0], 0:inner.shape[1]]
    inner[((xx - rr) ** 2 + (yy - rr) ** 2) > rr * rr] = 0
    if not vertical:
        inner = inner.T
    n = inner.shape[0]
    halves = [inner[: int(n * 0.42)], inner[int(n * 0.58):]]        # the half toward the first / second end
    ends = ["top", "bottom"] if vertical else ["left", "right"]
    # a '+' sign: a stroke along the axis and one across it, crossing
    for i, hv in enumerate(halves):
        cols = hv.any(axis=0)
        rows = hv.any(axis=1)
        if cols.sum() >= 4 and rows.sum() >= 4:
            mid_r = hv[hv.shape[0] // 2 - 2:hv.shape[0] // 2 + 3, :].any(axis=0).sum()
            mid_c = hv[:, hv.shape[1] // 2 - 2:hv.shape[1] // 2 + 3].any(axis=1).sum()
            other = halves[1 - i]
            if mid_r >= 0.25 * rr and mid_c >= 0.25 * rr and other[:, other.shape[1] // 2 - 2:other.shape[1] // 2 + 3].any(axis=1).sum() < 0.6 * mid_c:
                return ends[i], "plus"
    # an arrow: a shaft along the axis through the middle, and its head is the wide end of the ink
    shaft = inner[:, inner.shape[1] // 2 - 2:inner.shape[1] // 2 + 3].any(axis=1).mean()
    if shaft < 0.55:
        return None
    widths = [max((int(np.ptp(row.nonzero()[0])) + 1) if row.any() else 0 for row in hv) if hv.any() else 0 for hv in halves]
    if max(widths) >= 6 and max(widths) >= 1.6 * max(1, min(widths)):
        return ends[0 if widths[0] > widths[1] else 1], "arrow"
    return None


def _zigzags(rest, inside_any):
    """Resistor zigzags: the wiggly parts left after removing straight lines, in either direction."""
    n, lab, stats, _ = cv2.connectedComponentsWithStats(rest, connectivity=8)
    out = []
    for i in range(1, n):
        x, y, w, h, area = (int(v) for v in stats[i])
        long_, short = max(w, h), min(w, h)
        if area < 60 or not (32 <= long_ <= 170 and 9 <= short <= 48) or long_ / max(short, 1) < 1.8:
            continue
        fill = area / float(w * h)
        if not 0.08 <= fill <= 0.6 or inside_any(x, y, w, h):
            continue
        # a zigzag crosses its own centre line many times
        m = (lab[y:y + h, x:x + w] == i)
        prof = m.any(axis=0 if w < h else 1)        # coverage along the short axis must be full
        if prof.mean() < 0.8:
            continue
        line = m[h // 2, :] if w >= h else m[:, w // 2]
        crossings = int(np.count_nonzero(np.diff(line.astype(np.int8)) == 1))
        if crossings < 2:
            continue
        out.append({"box": (x, y, w, h), "dir": "h" if w >= h else "v"})
    return out


def _plates(bw, hline, vline):
    """Short straight bars with free ends, grouped into stacks: batteries, capacitors, grounds."""
    found = []
    for orient, mask, across in (("h", hline, vline), ("v", vline, hline)):
        m = mask if orient == "h" else mask.T
        b = bw if orient == "h" else bw.T
        a = across if orient == "h" else across.T
        n, lab, st, _ = cv2.connectedComponentsWithStats(m, connectivity=8)
        bars = []
        for i in range(1, n):
            x, y, w, h, area = (int(v) for v in st[i])
            if not (16 <= w <= 140 and h <= 14):
                continue
            yc = y + h // 2
            # free ends: no ink just beyond either end of the bar
            left = b[max(0, y - 2):y + h + 2, max(0, x - 6):max(0, x - 1)]
            right = b[max(0, y - 2):y + h + 2, x + w + 1:x + w + 6]
            if left.size == 0 or right.size == 0 or left.any() or right.any():
                continue
            bars.append({"x": x, "y": y, "w": w, "h": h, "cx": x + w / 2, "yc": yc})
        bars.sort(key=lambda r: r["y"])
        used = set()
        for i, bar in enumerate(bars):
            if i in used:
                continue
            group = [bar]
            used.add(i)
            for j in range(i + 1, len(bars)):
                if j in used:
                    continue
                last = group[-1]
                o = bars[j]
                if abs(o["cx"] - last["cx"]) <= 8 and 3 <= o["y"] - (last["y"] + last["h"]) <= 30:
                    group.append(o)
                    used.add(j)
            if len(group) < 2:
                continue
            top, bot = group[0], group[-1]
            cx = int(round(sum(g["cx"] for g in group) / len(group)))

            def wire_at(yy0, yy1):
                win = a[max(0, yy0):max(0, yy1), max(0, cx - 3):cx + 4]
                return win.size > 0 and win.any()
            above = wire_at(top["y"] - 7, top["y"] - 2)
            below = wire_at(bot["y"] + bot["h"] + 2, bot["y"] + bot["h"] + 7)
            widths = [g["w"] for g in group]
            x0 = min(g["x"] for g in group)
            x1 = max(g["x"] + g["w"] for g in group)
            y0, y1 = top["y"], bot["y"] + bot["h"]
            if above and below:
                if len(group) == 2 and abs(widths[0] - widths[1]) <= 0.25 * max(widths):
                    kind = "capacitor"
                else:
                    kind = "battery"
            elif above != below and all(w1 > w2 for w1, w2 in (zip(widths, widths[1:]) if above else zip(widths[1:], widths))):
                kind = "ground"
            else:
                continue
            ends = [(cx, y0 - 6), (cx, y1 + 6)]                # outside the first and the last bar
            plus_end = 0 if widths[0] >= widths[-1] else 1     # the long plate is +
            box = (x0, y0, x1 - x0, y1 - y0)
            if orient == "v":                                  # map back from the transposed picture
                box = (y0, x0, y1 - y0, x1 - x0)
                ends = [(e[1], e[0]) for e in ends]
            found.append({"kind": kind, "box": box, "ends": ends, "plus": plus_end, "stub": 0 if above else 1,
                          "orient": orient})
    return found


def _triangles(bw, taken):
    """Diode / LED triangles, outline or filled: [(apex, base_mid, box)]."""
    out = []
    cands = []
    cnts, hier = cv2.findContours(bw, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_SIMPLE)
    if hier is not None:
        holes = [c for i, c in enumerate(cnts) if hier[0][i][3] != -1]
        # a wire drawn straight through the triangle splits its inside into two mirror halves:
        # try each such pair as one triangle first
        hb = [cv2.boundingRect(c) for c in holes]
        for i in range(len(holes)):
            xa, ya, wa, ha = hb[i]
            if not (4 <= wa <= 45 and 6 <= ha <= 80):
                continue
            for j in range(i + 1, len(holes)):
                xb, yb, wb, hh = hb[j]
                if not (4 <= wb <= 45 and 6 <= hh <= 80):
                    continue
                side = abs(ya - yb) <= 3 and abs(ha - hh) <= 3 and abs(wa - wb) <= 4 and \
                    0 <= max(xa, xb) - min(xa + wa, xb + wb) <= 10
                stack = abs(xa - xb) <= 3 and abs(wa - wb) <= 3 and abs(ha - hh) <= 4 and \
                    0 <= max(ya, yb) - min(ya + ha, yb + hh) <= 10
                if side or stack:
                    cands.append(cv2.convexHull(np.vstack([holes[i], holes[j]])))
        cands += holes                                          # holes: the inside of an outline triangle
    er = cv2.erode(bw, np.ones((5, 5), np.uint8))
    cnts2, _ = cv2.findContours(er, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    cands += list(cnts2)                                        # thick blobs: a filled triangle
    for c in cands:
        x, y, w, h = cv2.boundingRect(c)
        if not (10 <= w <= 80 and 10 <= h <= 80) or cv2.contourArea(c) < 40:
            continue
        if taken(x, y, w, h):
            continue
        peri = cv2.arcLength(c, True)
        approx = cv2.approxPolyDP(c, 0.08 * peri, True).reshape(-1, 2).astype(float)
        if len(approx) != 3:
            continue
        if cv2.contourArea(c) < 0.3 * w * h:
            continue
        # apex: diode symbols are drawn along a wire, so the triangle narrows to its tip along
        # one axis; find that axis and end from how wide the shape is near each edge
        m = np.zeros((h, w), np.uint8)
        cv2.drawContours(m, [c - np.array([x, y])], -1, 255, cv2.FILLED)
        rows, cols = (m > 0).sum(axis=1), (m > 0).sum(axis=0)
        def ends(prof):
            n = len(prof)
            a, b = prof[max(0, int(n * 0.15)):max(1, int(n * 0.3))], prof[int(n * 0.7):max(int(n * 0.7) + 1, int(n * 0.85))]
            return float(a.mean()) if a.size else 0.0, float(b.mean()) if b.size else 0.0
        t, bt = ends(rows)
        l, r = ends(cols)
        if abs(t - bt) / max(t, bt, 1) >= abs(l - r) / max(l, r, 1):
            apex, mid = (np.array([x + w / 2, y]), np.array([x + w / 2, y + h])) if t < bt else                 (np.array([x + w / 2, y + h]), np.array([x + w / 2, y]))
        else:
            apex, mid = (np.array([x, y + h / 2]), np.array([x + w, y + h / 2])) if l < r else                 (np.array([x + w, y + h / 2]), np.array([x, y + h / 2]))
        def overlap(o):
            ox, oy, ow, oh = o[2]
            ix = min(x + w, ox + ow) - max(x, ox)
            iy = min(y + h, oy + oh) - max(y, oy)
            return ix > 0 and iy > 0 and ix * iy > 0.3 * min(w * h, ow * oh)
        if any(overlap(o) for o in out):
            continue                                            # half of a triangle already found
        out.append((apex, mid, (x, y, w, h)))
    return out


def _switches(bw, rest, taken, wire_out):
    """Toggle switches: two small open rings (the contacts) in line, a wire leaving each one
    outwards, and a lever between them. [{box, terms, closed}]"""
    cnts, hier = cv2.findContours(bw, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_SIMPLE)
    rings = []
    if hier is None:
        return []
    for i, c in enumerate(cnts):
        if hier[0][i][3] == -1:
            continue                                            # only holes: the inside of a ring
        x, y, w, h = cv2.boundingRect(c)
        if not (3 <= w <= 18 and 3 <= h <= 18 and abs(w - h) <= 3):
            continue
        if cv2.contourArea(c) < 0.45 * w * h:
            continue
        r = max(w, h) / 2
        cx, cy = x + w / 2, y + h / 2
        # a ring, not a letter: ink all the way round, thin, and nothing else touching it but wires/lever
        ang = np.linspace(0, 2 * np.pi, 24, endpoint=False)
        ring = [bw[int(round(cy + (r + 1.5) * np.sin(a))), int(round(cx + (r + 1.5) * np.cos(a)))]
                if 0 <= int(round(cy + (r + 1.5) * np.sin(a))) < bw.shape[0] and
                0 <= int(round(cx + (r + 1.5) * np.cos(a))) < bw.shape[1] else 0 for a in ang]
        if np.count_nonzero(ring) < 20:
            continue
        rings.append((cx, cy, r))
    out, used = [], set()
    for i, (ax, ay, ar) in enumerate(rings):
        for j, (bx, by, br) in enumerate(rings):
            if j <= i or i in used or j in used or abs(ar - br) > 3:
                continue
            vert = abs(ax - bx) <= 4 and 18 <= abs(ay - by) <= 100
            horiz = abs(ay - by) <= 4 and 18 <= abs(ax - bx) <= 100
            if not (vert or horiz):
                continue
            R = max(ar, br) + 4
            if vert:
                (tx, ty, tr), (ux, uy, ur) = sorted([(ax, ay, ar), (bx, by, br)], key=lambda t: t[1])
                t1, t2 = (tx, ty - R - 2), (ux, uy + R + 2)
                d1, d2 = (0, -1), (0, 1)
                band = rest[int(ty + R):int(uy - R), int(min(tx, ux) - 30):int(max(tx, ux) + 30)]
                bx0, by0 = int(min(tx, ux) - 30), int(ty + R)
            else:
                (tx, ty, tr), (ux, uy, ur) = sorted([(ax, ay, ar), (bx, by, br)], key=lambda t: t[0])
                t1, t2 = (tx - R - 2, ty), (ux + R + 2, uy)
                d1, d2 = (-1, 0), (1, 0)
                band = rest[int(min(ty, uy) - 30):int(max(ty, uy) + 30), int(tx + R):int(ux - R)]
                bx0, by0 = int(tx + R), int(min(ty, uy) - 30)
            if band.size == 0 or np.count_nonzero(band) < 15:
                continue                                        # no lever between the contacts
            if not (wire_out(t1, *d1, length=8) and wire_out(t2, *d2, length=8)):
                continue
            ys, xs = np.nonzero(band)
            x0 = int(min(tx - R, ux - R, bx0 + xs.min()))
            x1 = int(max(tx + R, ux + R, bx0 + xs.max()))
            y0 = int(min(ty - R, uy - R, by0 + ys.min()))
            y1 = int(max(ty + R, uy + R, by0 + ys.max()))
            box = (x0, y0, x1 - x0, y1 - y0)
            if taken(*box):
                continue
            # closed if the lever's ink joins the two contacts inside the symbol
            crop = bw[y0:y1 + 1, x0:x1 + 1]
            _, lab = cv2.connectedComponents(crop, connectivity=8)
            def ring_labels(cx, cy, r):
                got = set()
                for a in np.linspace(0, 2 * np.pi, 16, endpoint=False):
                    px, py = int(round(cx + (r + 1.5) * np.cos(a))) - x0, int(round(cy + (r + 1.5) * np.sin(a))) - y0
                    if 0 <= py < lab.shape[0] and 0 <= px < lab.shape[1] and lab[py, px]:
                        got.add(int(lab[py, px]))
                return got
            closed = bool(ring_labels(tx, ty, tr) & ring_labels(ux, uy, ur))
            used.update((i, j))
            out.append({"box": box, "terms": [(t1, "common"), (t2, "left")], "closed": closed})
    return out


def _is_dot(bw, box):
    """A filled junction dot (with wire stubs), not a letter: something survives a heavy erosion."""
    x, y, w, h = (int(round(v)) for v in box)
    crop = bw[max(0, y):y + h + 1, max(0, x):x + w + 1]
    if crop.size == 0 or max(w, h) > 30:
        return False
    er = cv2.erode(crop, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (6, 6)))
    return np.count_nonzero(er) >= 4


KNOWN_CHIPS = ("7400", "7402", "7404", "7408", "7432", "7486", "74LS47")


def _chip_from_box(b):
    """A box with 14 or 16 pins -> (part, {contact index: pin number}, note) or None."""
    hits = b["hits"]
    part = None
    for t in b.get("texts", []) + b.get("near_texts", []):
        m = re.search(r"(?i)74\s*[A-Z]{0,3}\s*(\d{2,3})", t["text"].replace("O", "0"))
        if m:
            num = m.group(1).lstrip("0").zfill(2)
            key = "74LS47" if num == "47" else "74" + num
            if key in KNOWN_CHIPS:
                part = key
                break
    sides = {}
    for k, (lbl, side, pt) in enumerate(hits):
        sides.setdefault(side, []).append((k, pt))
    if set(sides) == {"left", "right"} and len(sides["left"]) == len(sides["right"]):
        order = sorted(sides["left"], key=lambda t: t[1][1]) + sorted(sides["right"], key=lambda t: -t[1][1])
    elif set(sides) == {"top", "bottom"} and len(sides["top"]) == len(sides["bottom"]):
        order = sorted(sides["bottom"], key=lambda t: t[1][0]) + sorted(sides["top"], key=lambda t: -t[1][0])
    else:
        return None
    n = len(order)
    if n not in (14, 16):
        return None
    note = ""
    if not part:
        part = "7408" if n == 14 else "74LS47"
        note = (f"The chip has no part number I could read, so it was built as a {part}"
                + (" (AND gates); select it to change it to NAND, OR, XOR, NOR or NOT." if n == 14 else "."))
    elif (n == 16) != (part == "74LS47"):
        return None
    number = {k: i + 1 for i, (k, _) in enumerate(order)}
    vcc_pin, gnd_pin = (16, 8) if n == 16 else (14, 7)
    # power labels written inside the box beat the standard pin positions
    for t in b.get("texts", []):
        tx = t["text"].strip().upper().replace(" ", "")
        want = vcc_pin if re.fullmatch(r"V(CC|DD|\+)|\+?5V", tx) else \
            gnd_pin if re.fullmatch(r"G(ND|RD)|VSS|0V|OV|GROUND", tx) else None
        if not want:
            continue
        cx, cy = t["box"][0] + t["box"][2] / 2, t["box"][1] + t["box"][3] / 2
        k = min(number, key=lambda kk: (hits[kk][2][0] - cx) ** 2 + (hits[kk][2][1] - cy) ** 2)
        other = next(kk for kk, v in number.items() if v == want)
        number[k], number[other] = want, number[k]
    return part, number, note


def _contacts_all(hline, vline, box, gap=4, depth=4):
    """Where straight wires meet any side of a box: [(side, (x, y))]."""
    x, y, w, h = box
    x1, y1 = x + w, y + h
    H, W = hline.shape
    pts = []
    if x - gap - depth >= 0:
        for a, b in _runs(hline[y:y1 + 1, x - gap - depth:x - gap].max(axis=1)):
            pts.append(("left", (x - gap - 2, y + (a + b) // 2)))
    if x1 + gap + depth < W:
        for a, b in _runs(hline[y:y1 + 1, x1 + gap:x1 + gap + depth].max(axis=1)):
            pts.append(("right", (x1 + gap + 2, y + (a + b) // 2)))
    if y - gap - depth >= 0:
        for a, b in _runs(vline[y - gap - depth:y - gap, x:x1 + 1].max(axis=0)):
            pts.append(("top", (x + (a + b) // 2, y - gap - 2)))
    if y1 + gap + depth < H:
        for a, b in _runs(vline[y1 + gap:y1 + gap + depth, x:x1 + 1].max(axis=0)):
            pts.append(("bottom", (x + (a + b) // 2, y1 + gap + 2)))
    return pts


# ======================================================================= text: OCR + a second, closer look
def _text_blobs(bw, long_lines, blank):
    """Groups of small ink pieces that are probably text: [(x, y, w, h)]."""
    t = cv2.subtract(bw, long_lines)
    t = cv2.subtract(t, blank)
    t = cv2.morphologyEx(t, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
    grow = cv2.dilate(t, cv2.getStructuringElement(cv2.MORPH_RECT, (11, 5)))
    n, glab, st, _ = cv2.connectedComponentsWithStats(grow, connectivity=8)
    # whole letters, even where a symbol's blanking box clipped them
    ln, llab, lst, _ = cv2.connectedComponentsWithStats(bw, connectivity=8)
    out = []
    for i in range(1, n):
        x, y, w, h, area = (int(v) for v in st[i])
        if not (8 <= h <= 60 and 6 <= w <= 160):
            continue
        ys, xs = np.nonzero((glab[y:y + h, x:x + w] == i) & (t[y:y + h, x:x + w] > 0))
        if len(xs) < 20:
            continue
        x0, y0, x1, y1 = x + xs.min(), y + ys.min(), x + xs.max(), y + ys.max()
        for j in set(int(v) for v in np.unique(llab[y + ys, x + xs])) - {0}:
            jx, jy, jw, jh, _ = (int(v) for v in lst[j])
            if jh <= 60 and jw <= 80:                    # a letter, not a wire it touches
                x0, y0, x1, y1 = min(x0, jx), min(y0, jy), max(x1, jx + jw - 1), max(y1, jy + jh - 1)
        # a letter clipped by a symbol's blanking box: follow its ink a little further sideways
        loose = cv2.subtract(bw, long_lines)
        for _ in range(14):
            if x1 + 1 < bw.shape[1] and loose[y0:y1 + 1, x1 + 1].any():
                x1 += 1
            else:
                break
        for _ in range(14):
            if x0 - 1 >= 0 and loose[y0:y1 + 1, x0 - 1].any():
                x0 -= 1
            else:
                break
        out.append((x0, y0, x1 - x0 + 1, y1 - y0 + 1))
    return out


def _is_stroke(bw, box):
    """A single long, thin, straight piece of ink (a switch lever or an arrow shaft)."""
    x, y, w, h = (int(v) for v in box)
    crop = bw[y:y + h, x:x + w].copy()
    # ignore round dots (a switch's pivot / contact), then look at the biggest remaining piece
    dots = cv2.morphologyEx(crop, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7)))
    crop = cv2.subtract(crop, cv2.dilate(dots, np.ones((3, 3), np.uint8)))
    n, lab, st, _ = cv2.connectedComponentsWithStats(crop, connectivity=8)
    if n < 2:
        return False
    big = 1 + int(np.argmax(st[1:, 4]))
    pts = cv2.findNonZero((lab == big).astype(np.uint8))
    if pts is None or len(pts) < 20:
        return False
    (_, _), (rw, rh), _ = cv2.minAreaRect(pts)
    return max(rw, rh) >= 38 and min(rw, rh) <= 8


def _is_plus(bw, box):
    """A '+' sign drawn as two crossing strokes (OCR often skips a lone +)."""
    x, y, w, h = box
    if not (6 <= w <= 34 and 6 <= h <= 34 and 0.6 <= w / max(h, 1) <= 1.6):
        return False
    c = bw[y:y + h, x:x + w] > 0
    row, col = c[h // 2 - 1:h // 2 + 2, :].any(axis=0).mean(), c[:, w // 2 - 1:w // 2 + 2].any(axis=1).mean()
    return row > 0.8 and col > 0.8 and c.mean() < 0.45


# ======================================================================= the reader
KIND_UNIT = {"resistor": "ohm", "battery": "V", "voltage_source": "V", "current_source": "A", "capacitor": "F"}


def _debug_dump(path, bw, bodies, words, labels):
    vis = cv2.cvtColor(255 - bw, cv2.COLOR_GRAY2BGR)
    for b in bodies:
        x, y, w, h = b["box"]
        cv2.rectangle(vis, (x, y), (x + w, y + h), (0, 0, 255), 1)
        cv2.putText(vis, b["kind"], (x, y - 2), cv2.FONT_HERSHEY_SIMPLEX, 0.35, (0, 0, 255), 1)
        for lbl, pin, pt in b.get("hits", []):
            cv2.circle(vis, (int(pt[0]), int(pt[1])), 3, (0, 160, 0) if lbl else (255, 0, 0), -1)
        print(b["kind"], b["box"], [(lbl, pin) for lbl, pin, _ in b.get("hits", [])], b.get("value"))
    for t in words:
        x, y, w, h = (int(v) for v in t["box"])
        cv2.rectangle(vis, (x, y), (x + w, y + h), (200, 120, 0), 1)
        print("text", repr(t["text"]), t["box"], t["value"])
    cv2.imwrite(path, vis)


def read_generic(color):
    gray = cv2.cvtColor(color, cv2.COLOR_BGR2GRAY)
    k = WORK / max(gray.shape)
    gray = cv2.resize(gray, None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC if k > 1 else cv2.INTER_AREA)
    otsu = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)[0]
    bw = cv2.threshold(gray, max(0, int(otsu) - 20), 255, cv2.THRESH_BINARY_INV)[1]
    if np.count_nonzero(bw) < 500 or np.count_nonzero(bw) > 0.35 * bw.size:
        raise SchematicError("I couldn't find a line drawing in this picture. "
                             "Use a clean screenshot of a circuit diagram (dark lines on a light background).")
    hline, vline = _line_masks(bw, 15)
    lines = cv2.bitwise_or(hline, vline)
    rest = cv2.subtract(bw, cv2.dilate(lines, np.ones((3, 3), np.uint8)))
    long_h, long_v = _line_masks(bw, 40)
    long_lines = cv2.bitwise_or(long_h, long_v)

    bodies = []          # {kind, box, terms: [(point, pin)], ...}
    unsupported = []

    # ---- boxes (sources drawn in a box, IEC resistors, chips)
    for box in _rect_bodies(bw, hline, vline):
        x, y, w, h = box
        inner = bw[y + 4:y + h - 3, x + 4:x + w - 3]
        ink = np.count_nonzero(inner) / max(inner.size, 1)
        contacts = _contacts_all(hline, vline, box)
        if ink < 0.02 and max(w, h) / max(1, min(w, h)) >= 1.8 and max(w, h) <= 130 and len(contacts) == 2:
            bodies.append({"kind": "resistor", "box": box, "dir": "h" if w >= h else "v", "contacts": contacts})
        elif ink >= 0.02 and max(w, h) <= 160 and len(contacts) == 2:
            circles = cv2.HoughCircles(cv2.GaussianBlur(gray[y:y + h, x:x + w], (3, 3), 0), cv2.HOUGH_GRADIENT, 1.2, 8,
                                       param1=120, param2=18, minRadius=max(6, min(w, h) // 5),
                                       maxRadius=max(8, min(w, h) // 2 + 2))
            sub = bw[y:y + h, x:x + w]
            ncirc = 0 if circles is None else sum(1 for cx, cy, r in circles[0] if _ring_ok(sub, cx, cy, r))
            bodies.append({"kind": "source", "box": box, "contacts": contacts, "circles": ncirc})
        elif len(contacts) >= 3:
            bodies.append({"kind": "box", "box": box, "contacts": contacts})

    def inside_any(x, y, w, h, pad=3):
        for b in bodies:
            bx, by, bw_, bh = b["box"]
            if x >= bx - pad and y >= by - pad and x + w <= bx + bw_ + pad and y + h <= by + bh + pad:
                return True
        return False

    # ---- sources drawn as circles (before the zigzags: a circle's arcs could look like one)
    for cb in _circle_bodies(gray, bw, hline, vline, inside_any):
        cb["hint"] = _source_hint(bw, cb)
        bodies.append(cb)

    def overlaps(box, pad=0):
        x, y, w, h = box
        return [b for b in bodies if x - pad < b["box"][0] + b["box"][2] and b["box"][0] < x + w + pad
                and y - pad < b["box"][1] + b["box"][3] and b["box"][1] < y + h + pad]

    # ---- zigzag resistors
    for z in _zigzags(rest, inside_any):
        x, y, w, h = z["box"]
        if z["dir"] == "h":
            terms = [((x - 5, y + h / 2), "1"), ((x + w + 4, y + h / 2), "2")]
        else:
            terms = [((x + w / 2, y - 5), "1"), ((x + w / 2, y + h + 4), "2")]
        bodies.append({"kind": "resistor", "box": z["box"], "dir": z["dir"], "terms": terms})

    def wire_out(pt, dx, dy, length=10):
        """Is there a straight wire leaving `pt` in direction (dx, dy)?"""
        H, W = bw.shape
        mask = vline if dx == 0 else hline
        hits = 0
        for t in range(1, length + 1):
            xx, yy = int(round(pt[0] + dx * t)), int(round(pt[1] + dy * t))
            if 0 <= xx < W and 0 <= yy < H and mask[max(0, yy - 2):yy + 3, max(0, xx - 2):xx + 3].any():
                hits += 1
        return hits >= 0.8 * length

    # ---- diodes / LEDs (before the plates: a triangle's flat side and its bar look like two plates)
    def taken(x, y, w, h):
        return bool(inside_any(x, y, w, h, pad=4) or overlaps((x, y, w, h)))

    # ---- toggle switches: two small rings with a lever (before the text: the rings look like "8")
    for sw in _switches(bw, rest, taken, wire_out):
        bodies.append({"kind": "switch", **sw})
    for apex, mid, box in _triangles(bw, taken):
        d = apex - mid
        if abs(d[0]) >= abs(d[1]):
            d = np.array([np.sign(d[0]), 0.0])
        else:
            d = np.array([0.0, np.sign(d[1])])
        x, y, w, h = box
        # the bar sits just past the apex: include it in the body
        bx0, by0, bx1, by1 = x, y, x + w, y + h
        if d[0] > 0:
            bx1 += 7
        elif d[0] < 0:
            bx0 -= 7
        elif d[1] > 0:
            by1 += 7
        else:
            by0 -= 7
        bbox = (bx0, by0, bx1 - bx0, by1 - by0)
        cx, cy = x + w / 2, y + h / 2
        if d[0]:
            anode = (bx0 - 6, cy) if d[0] > 0 else (bx1 + 5, cy)
            cathode = (bx1 + 5, cy) if d[0] > 0 else (bx0 - 6, cy)
            oa, oc = (-d[0], 0), (d[0], 0)
        else:
            anode = (cx, by0 - 6) if d[1] > 0 else (cx, by1 + 5)
            cathode = (cx, by1 + 5) if d[1] > 0 else (cx, by0 - 6)
            oa, oc = (0, -d[1]), (0, d[1])
        if not (wire_out(anode, *oa, length=8) and wire_out(cathode, *oc, length=8)):
            continue                                   # a real diode has a wire at each end
        # light arrows next to it make it an LED
        ax0, ay0 = max(0, bx0 - 30), max(0, by0 - 30)
        near = rest[ay0:by1 + 30, ax0:bx1 + 30].copy()
        near[by0 - ay0:by1 - ay0, bx0 - ax0:bx1 - ax0] = 0
        led = np.count_nonzero(near) > 60
        bodies.append({"kind": "led" if led else "diode", "box": bbox, "terms": [(anode, "anode"), (cathode, "cathode")]})

    # ---- stacked plates (batteries and capacitors need a wire on both sides, a ground on one)
    grounds = []
    for pl in _plates(bw, hline, vline):
        if inside_any(*pl["box"], pad=2) or overlaps(pl["box"], 2):
            continue
        (e0, e1) = pl["ends"]
        step = [(0, -1), (0, 1)] if pl["orient"] == "h" else [(-1, 0), (1, 0)]
        ok0, ok1 = wire_out(e0, *step[0]), wire_out(e1, *step[1])
        if pl["kind"] == "ground":
            if (ok0 if pl["stub"] == 0 else ok1):
                grounds.append({"kind": "ground", "box": pl["box"], "terms": [(pl["ends"][pl["stub"]], "gnd")]})
        elif ok0 and ok1:
            if pl["kind"] == "battery":
                plus = pl["plus"]
                bodies.append({"kind": "battery", "box": pl["box"],
                               "terms": [(pl["ends"][plus], "+"), (pl["ends"][1 - plus], "-")]})
            else:
                bodies.append({"kind": "capacitor", "box": pl["box"], "terms": [(e0, "1"), (e1, "2")]})

    # ---- text: first OCR pass on the page, then a closer look at every text-like blob
    blank = np.zeros_like(bw)
    for b in bodies + grounds:
        x, y, w, h = b["box"]
        cv2.rectangle(blank, (x - 2, y - 2), (x + w + 2, y + h + 2), 255, cv2.FILLED)
    def best_text(*texts):
        """Of several readings of one label, keep the one that makes the most sense."""
        texts = [t.strip() for t in texts if t and t.strip()]
        for t in texts:
            v = parse_value(t)
            if v and v[1]:
                return t
        for t in texts:
            if parse_value(t):
                return t
        for t in texts:
            if re.fullmatch(r"[A-Za-z][A-Za-z0-9]{0,5}|[+\-]|V[+\-]", t):
                return t
        return texts[0] if texts else ""

    words = []
    for wd in base._ocr_words(gray):                    # Windows OCR: good at longer words
        box = (wd["x"], wd["y"], wd["w"], wd["h"])
        words.append({"text": best_text(wd["text"], glyph_reader.read_label(bw, box, gray)), "box": box})
    for blob in _text_blobs(bw, long_lines, blank):     # short labels it skipped: read letter by letter
        if any(_box_dist(blob[0] + blob[2] / 2, blob[1] + blob[3] / 2, w["box"]) < 2 for w in words):
            continue
        if _is_stroke(bw, blob):
            continue                                     # one long straight stroke (a switch lever), not text
        if _is_dot(bw, blob):
            continue                                     # a junction dot where wires meet
        text = glyph_reader.read_label(bw, blob, gray)
        if not text and _is_plus(bw, blob):
            text = "+"
        if text and re.search(r"[A-Za-z0-9+\-Ω]", text):
            words.append({"text": text, "box": blob})
    def inside_symbol(box):
        x, y, w, h = (int(v) for v in box)
        for b in bodies:
            if b["kind"] == "source" and b.get("circles", 0) == 0:
                continue                                  # text in an empty-looking box may be its value
            bx, by, bw_, bh = b["box"]
            if x >= bx - 1 and y >= by - 1 and x + w <= bx + bw_ + 1 and y + h <= by + bh + 1:
                return True
        return False
    for b in bodies:                                     # labels on a chip (VCC, GND, 7408) belong to it
        if b["kind"] != "box":
            continue
        bx, by, bw_, bh = b["box"]
        b["texts"] = [w for w in words if bx - 1 <= w["box"][0] and w["box"][0] + w["box"][2] <= bx + bw_ + 1
                      and by - 1 <= w["box"][1] and w["box"][1] + w["box"][3] <= by + bh + 1]
        b["near_texts"] = [w for w in words if w not in b["texts"]
                           and _box_dist(w["box"][0] + w["box"][2] / 2, w["box"][1] + w["box"][3] / 2, b["box"]) <= 40]
    words = [w for w in words if not inside_symbol(w["box"])]
    # "220 Ω" / "9 V": a number and its unit read as two words -> one label
    words.sort(key=lambda w: (w["box"][1], w["box"][0]))
    merged = True
    while merged:
        merged = False
        for a in words:
            for b in words:
                if a is b:
                    continue
                ax, ay, aw, ah = a["box"]
                bx, by, bw_, bh = b["box"]
                same_line = abs((ay + ah / 2) - (by + bh / 2)) < 0.45 * max(ah, bh)
                gap = bx - (ax + aw)
                if not (same_line and -2 <= gap <= 0.9 * max(ah, bh)):
                    continue
                joined = a["text"] + b["text"]
                va, vj = parse_value(a["text"]), parse_value(joined)
                if vj and vj[1] and not (va and va[1]) and re.fullmatch(r"[0-9.,IlOo]+[kKMmuµμnp]?", a["text"].strip()):
                    a["text"] = joined
                    a["box"] = (ax, min(ay, by), bx + bw_ - ax, max(ay + ah, by + bh) - min(ay, by))
                    words.remove(b)
                    merged = True
                    break
            if merged:
                break
    for w in words:
        w["value"] = parse_value(w["text"], _glyphs(bw, w["box"]))
        w["cx"] = w["box"][0] + w["box"][2] / 2
        w["cy"] = w["box"][1] + w["box"][3] / 2

    def in_text(box, pad=2):
        x, y, w, h = box
        return any(x - pad < t["box"][0] + t["box"][2] and t["box"][0] < x + w + pad and
                   y - pad < t["box"][1] + t["box"][3] and t["box"][1] < y + h + pad and
                   re.search(r"[A-Za-z0-9]", t["text"]) for t in words)

    for g in grounds:
        if not in_text(g["box"], 0) and not overlaps(g["box"], 2):
            bodies.append(g)

    two_terminal = [b for b in bodies if b["kind"] not in ("box", "ground")]
    if not two_terminal:
        raise SchematicError("I couldn't find any circuit symbols I know in this picture (resistors, batteries, "
                             "sources, capacitors, diodes or LEDs). Try a clean screenshot of the schematic.")

    # ---- the wire layer: everything except the symbols and the text
    wire = bw.copy()
    for b in bodies:
        x, y, w, h = b["box"]
        pad = 2 if "contacts" in b else 1
        cv2.rectangle(wire, (x - pad, y - pad), (x + w + pad, y + h + pad), 0, cv2.FILLED)
    for w in words:
        if not (w["value"] or re.search(r"[A-Za-z+\-]", w["text"])):
            continue
        x, y, ww, hh = (int(round(v)) for v in w["box"])
        cv2.rectangle(wire, (x, y), (x + ww, y + hh), 0, cv2.FILLED)
    keep_lines = lines.copy()
    for b in bodies:
        x, y, w, h = b["box"]
        cv2.rectangle(keep_lines, (x - 2, y - 2), (x + w + 2, y + h + 2), 0, cv2.FILLED)
    wire = cv2.bitwise_or(wire, keep_lines)                      # text boxes never cut a wire
    # two wires crossing with no dot are NOT connected (schematic rule): cut each such crossing
    # out, then join the two halves of each wire again across the gap
    crossings = []
    inter = cv2.bitwise_and(cv2.bitwise_and(hline, vline), wire)
    ni, _, st_i, cen_i = cv2.connectedComponentsWithStats(inter, connectivity=8)
    H, W = wire.shape
    for i in range(1, ni):
        x, y, w, h, _ = (int(v) for v in st_i[i])
        if max(w, h) > 14:
            continue
        cx, cy = int(round(cen_i[i][0])), int(round(cen_i[i][1]))
        hs = max(w, h) // 2 + 3
        def arm(mask, x0, y0, x1, y1):
            win = mask[max(0, y0):max(0, y1), max(0, x0):max(0, x1)]
            return win.size > 0 and np.count_nonzero(win) >= 0.6 * max(1, win.shape[1] if mask is hline else win.shape[0])
        if not (arm(hline, cx - hs - 6, cy - 1, cx - hs, cy + 2) and arm(hline, cx + hs + 1, cy - 1, cx + hs + 7, cy + 2)
                and arm(vline, cx - 1, cy - hs - 6, cx + 2, cy - hs) and arm(vline, cx - 1, cy + hs + 1, cx + 2, cy + hs + 7)):
            continue                                              # a T or a corner: always connected
        sq = bw[max(0, cy - hs):cy + hs + 1, max(0, cx - hs):cx + hs + 1]
        if sq.size and np.count_nonzero(sq) / sq.size >= 0.72:
            continue                                              # a junction dot: connected
        crossings.append((cx, cy, hs))
        cv2.rectangle(wire, (cx - hs + 1, cy - hs + 1), (cx + hs - 1, cy + hs - 1), 0, cv2.FILLED)
    n, labels, stats, _ = cv2.connectedComponentsWithStats(wire, connectivity=8)
    if crossings:
        root = list(range(n))
        def find(a):
            while root[a] != a:
                root[a] = root[root[a]]
                a = root[a]
            return a
        def at(px, py):
            win = labels[max(0, py - 2):py + 3, max(0, px - 2):px + 3]
            v = win[win > 0]
            return int(np.bincount(v).argmax()) if v.size else 0
        for cx, cy, hs in crossings:
            for (a, b) in (((cx - hs - 1, cy), (cx + hs + 1, cy)), ((cx, cy - hs - 1), (cx, cy + hs + 1))):
                la, lb = at(*a), at(*b)
                if la and lb:
                    root[find(la)] = find(lb)
        lut = np.array([find(i) for i in range(n)], dtype=labels.dtype)
        labels = lut[labels]
        sizes = np.bincount(labels.ravel(), minlength=n)
        keep = {i for i in range(1, n) if lut[i] == i and sizes[i] >= 6}
    else:
        keep = {i for i in range(1, n) if stats[i][4] >= 6}

    # ---- which wire each lead touches
    for b in bodies:
        if "contacts" in b:
            b["terms"] = [(pt, side) for side, pt in b["contacts"]]
        b["hits"] = [(_label_near(labels, keep, pt, 4), pin, pt) for pt, pin in b["terms"]]

    # ---- classify sources (box or circle) by their value's unit
    def nearest_value(b, units, used):
        best = None
        for i, w in enumerate(words):
            if i in used or not w["value"] or w["value"][1] not in units:
                continue
            d = _box_dist(w["cx"], w["cy"], b["box"])
            if d <= 140 and (best is None or d < best[0]):
                best = (d, i)
        return best

    for b in bodies:
        if b["kind"] != "source":
            continue
        nv = nearest_value(b, ("A", "V"), set())
        hint = b.get("hint")
        x, y, w, h = b["box"]
        if nv:
            b["kind"] = "current_source" if words[nv[1]]["value"][1] == "A" else "voltage_source"
        elif b.get("circles", 0) >= 2:
            b["kind"] = "current_source"                  # two overlapping circles: the IEC current source
        elif hint:
            b["kind"] = "voltage_source" if hint[1] == "plus" else "current_source"
        elif "rings" not in b and max(w, h) / max(1, min(w, h)) >= 1.5:
            b["kind"] = "resistor"                        # an IEC resistor with its value written inside
        else:
            b["kind"] = "unknown"
            what = "round" if "rings" in b else "boxed"
            unsupported.append(f"a {what} symbol I don't know (a lamp, meter, motor or fuse?) — the wire through it was left open")

    # ---- values: closest first, each word to one part
    used = set()
    pairs = []
    for bi, b in enumerate(bodies):
        unit = KIND_UNIT.get(b["kind"])
        if not unit:
            continue
        for i, w in enumerate(words):
            if not w["value"]:
                continue
            wu = w["value"][1]
            if wu == unit or (wu is None and b["kind"] == "resistor"):
                d = _box_dist(w["cx"], w["cy"], b["box"])
                if d <= 140:
                    pairs.append((d + (0 if wu else 15), bi, i))
    pairs.sort()
    done = set()
    for d, bi, i in pairs:
        if bi in done or i in used:
            continue
        bodies[bi]["value"] = words[i]["value"][0]
        done.add(bi)
        used.add(i)

    # ---- polarity of sources: a '+' / 'V+' / '-' next to a lead wins, else top/left is +
    notes = []
    for b in bodies:
        if b["kind"] not in ("current_source", "voltage_source"):
            continue
        hits = b["hits"]
        if len(hits) != 2:
            continue
        def sign_dist(pt, sign):
            ds = [((w["cx"] - pt[0]) ** 2 + (w["cy"] - pt[1]) ** 2) ** 0.5 for w in words
                  if sign in w["text"] and len(w["text"]) <= 3]
            return min(ds) if ds else 1e9
        dp = [sign_dist(h[2], "+") for h in hits]
        dm = [sign_dist(h[2], "-") for h in hits]
        hint = b.get("hint")
        if min(dp) < 80 and dp[0] != dp[1]:
            pos = 0 if dp[0] < dp[1] else 1
        elif hint and hint[0] in (hits[0][1], hits[1][1]):
            pos = 0 if hits[0][1] == hint[0] else 1        # the + inside it, or where its arrow points
        elif min(dm) < 80 and dm[0] != dm[1]:
            pos = 1 if dm[0] < dm[1] else 0
        else:
            pos = 0 if (hits[0][2][1], hits[0][2][0]) <= (hits[1][2][1], hits[1][2][0]) else 1
            notes.append("A source's + side wasn't marked, so its top/left lead is used as +.")
        b["hits"] = [(hits[pos][0], "+", hits[pos][2]), (hits[1 - pos][0], "-", hits[1 - pos][2])]

    # ---- anything drawn that isn't a wire, a known symbol or text: say so instead of ignoring it
    def near_known(box, pad):
        x, y, w, h = box
        zones = [(b["box"], pad + (30 if b["kind"] == "led" else 0)) for b in bodies + grounds]
        zones += [(tuple(int(v) for v in t["box"]), 3) for t in words]
        for (bx, by, bw_, bh), p in zones:
            if x < bx + bw_ + p and bx - p < x + w and y < by + bh + p and by - p < y + h:
                return True
        return False
    n_r, _, st_r, _ = cv2.connectedComponentsWithStats(rest, connectivity=8)
    stray = []
    for i in range(1, n_r):
        x, y, w, h, area = (int(v) for v in st_r[i])
        if area >= 100 and max(w, h) >= 18 and not near_known((x, y, w, h), 4):
            stray.append((x + w / 2, y + h / 2))
    if stray:
        H, W = bw.shape
        where = sorted({("top" if cy < H / 3 else "bottom" if cy > 2 * H / 3 else "middle") + "-" +
                        ("left" if cx < W / 3 else "right" if cx > 2 * W / 3 else "centre") for cx, cy in stray})
        unsupported.append("a symbol I don't recognise (a switch, pushbutton or other part?) near the " + ", ".join(where) +
                           " — check that spot; the circuit may be left open there")

    if os.environ.get("CF_DEBUG"):                    # developer aid: CF_DEBUG=out.png python ...
        _debug_dump(os.environ["CF_DEBUG"], bw, bodies, words, labels)

    # ---- build components and nets
    prefix = {"resistor": "R", "battery": "B", "voltage_source": "V", "current_source": "I", "capacitor": "C",
              "diode": "D", "led": "D", "switch": "S"}
    counters = {}
    components, pin_refs, problems = [], {}, []
    ground_labels = set()
    order = sorted(bodies, key=lambda b: (b["box"][1] // 40, b["box"][0]))
    for b in order:
        if b["kind"] == "ground":
            if b["hits"] and b["hits"][0][0]:
                ground_labels.add(b["hits"][0][0])
            continue
        if b["kind"] == "box":
            chip = _chip_from_box(b)
            if not chip:
                unsupported.append(f"a box with {len(b['contacts'])} wires (a chip or module I can't identify)")
                continue
            part, number, note = chip
            counters["U"] = counters.get("U", 0) + 1
            cid = f"U{counters['U']}"
            wired = [(lbl, number[k]) for k, (lbl, _, _) in enumerate(b["hits"]) if lbl]
            if len({l for l, _ in wired}) < 2:
                problems.append(f"{cid} (chip)")
                continue
            components.append({"id": cid, "kind": "ic", "part": part, "value": 0, "color": "none", "common": "none"})
            for lbl, pin in wired:
                pin_refs.setdefault(lbl, []).append(f"{cid}.{pin}")
            if note:
                notes.append(note)
            continue
        if b["kind"] == "unknown":
            continue
        p = prefix[b["kind"]]
        counters[p] = counters.get(p, 0) + 1
        cid = f"{p}{counters[p]}"
        attached = [(lbl, pin) for lbl, pin, _ in b["hits"] if lbl]
        if len(attached) < 2 or len({l for l, _ in attached}) < 2:
            problems.append(f"{cid} ({b['kind'].replace('_', ' ')})")
            continue
        comp = {"id": cid, "kind": b["kind"], "part": "", "value": float(b.get("value", 0) or 0),
                "color": "red", "common": "none"}
        if b["kind"] in ("current_source", "voltage_source"):
            comp["kind"] = "current_source" if b["kind"] == "current_source" else "power_supply"
        if b["kind"] == "switch":
            comp["state"] = "closed" if b.get("closed") else "open"
        components.append(comp)
        for k, (lbl, pin) in enumerate(attached[:2]):
            if b["kind"] in ("resistor", "capacitor"):
                pin = str(k + 1)
            pin_refs.setdefault(lbl, []).append(f"{cid}.{pin}")

    if problems:
        notes.append("Couldn't trace both leads of " + ", ".join(problems) + ", so they were left out.")
    if not components:
        raise SchematicError("I found symbols but couldn't follow the wires between them. "
                             "Try a sharper, straight-on screenshot.")

    # node names from labels like V1, V2, Vout written next to a wire
    names = {}
    for w in words:
        t = w["text"].strip()
        if w["value"] or not re.fullmatch(r"[A-Za-z][A-Za-z0-9_]{0,5}", t) or t.upper() in ("V", "A", "GND"):
            continue
        t = re.sub(r"^V[Il|]$", "V1", t)
        lbl = _label_near(labels, keep, (w["cx"], w["box"][1] + w["box"][3] + 14), 22)
        if lbl and lbl in pin_refs and lbl not in names and t not in names.values():
            names[lbl] = t

    nets = []
    for lbl, refs in pin_refs.items():
        if lbl in ground_labels:
            nets.append({"name": "GND", "role": "ground", "pins": refs})
        elif len(refs) >= 2:
            nets.append({"name": names.get(lbl, ""), "role": "signal", "pins": refs})
    if not nets:
        if unsupported:
            raise SchematicError("I couldn't build this circuit: it has " + "; and ".join(unsupported) + ".")
        raise SchematicError("The parts in this picture don't seem to be wired to each other. Try a sharper screenshot.")

    kinds = [c["kind"] for c in components]
    ideal = not any(kd in ("led", "diode") for kd in kinds)
    missing = [c["id"] for c in components if not c["value"] and c["kind"] in ("resistor", "battery", "power_supply", "current_source", "capacitor")]
    if missing:
        notes.append("No value was readable for " + ", ".join(missing) + ", so a default was used; select a part to change it.")
    if "current_source" in kinds:
        notes.append("Current sources push their current out of the + (V+) lead.")
    if ideal:
        notes.append("This is a textbook circuit, so its parts are treated as ideal (no overheating, no current limit). "
                     "Hover any hole or leg to see its voltage.")
    found = {}
    for kd in kinds:
        found[kd] = found.get(kd, 0) + 1
    nice = {"ic": ("chip", "chips"), "switch": ("switch", "switches"), "led": ("LED", "LEDs"), "battery": ("battery", "batteries")}
    words_found = ", ".join(f"{n} " + (nice[kd][n > 1] if kd in nice else kd.replace('_', ' ') + ('s' if n > 1 else ''))
                            for kd, n in found.items())
    return {
        "title": "Circuit from image",
        "notes": f"Found {words_found}. " + " ".join(notes),
        "unsupported": unsupported,
        "ideal": ideal,
        "components": components,
        "nets": nets,
    }
