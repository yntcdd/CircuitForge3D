"""Builds every part model the editor uses, and its picture for the parts list.

    python blender/part_art.py                                     (first: the board pictures and labels)
    blender -b --factory-startup --python blender/remodel_parts.py               (everything)
    blender -b --factory-startup --python blender/remodel_parts.py -- led nano   (only some)
    ... -- --out=C:/somewhere led       (write there instead of web/assets)

Units are breadboard holes. x right, y to the back, z up. The connection points in part_pins.json,
the moving pieces (role) and the special material names are what the editor looks for: keep them.
"""
import json
import math
import os
import sys
import traceback

import bmesh
import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from kit import (Part, ball, bevel, bend, box, curve, cyl, helix, holed, lathe, lay_over, material, move, ngon, prism,  # noqa: E402
                 round_rect, slab, text, tube)
from part_boards import BOARDS, FIT  # noqa: E402

PINS = json.load(open(os.path.join(HERE, "part_pins.json"), encoding="utf-8"))
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = next((a[6:] for a in ARGS if a.startswith("--out=")), os.path.join(os.path.dirname(HERE), "web", "assets"))
ONLY = [a for a in ARGS if not a.startswith("--")]
os.makedirs(OUT + "/models", exist_ok=True)
os.makedirs(OUT + "/thumbs", exist_ok=True)
for ob in list(bpy.data.objects):
    bpy.data.objects.remove(ob, do_unlink=True)

M = {
    # metals
    "tin": material("Tin", (0.72, 0.73, 0.75), 1, 0.28), "steel": material("Steel", (0.62, 0.63, 0.66), 1, 0.3),
    "brushed": material("Brushed", (0.7, 0.71, 0.73), 1, 0.42), "dark": material("DarkSteel", (0.16, 0.17, 0.19), 0.9, 0.42),
    "nickel": material("Nickel", (0.82, 0.8, 0.76), 1, 0.16), "gold": material("Gold", (0.86, 0.62, 0.24), 1, 0.26),
    "brass": material("Brass", (0.78, 0.55, 0.2), 1, 0.3), "copper": material("Copper", (0.72, 0.3, 0.12), 1, 0.3),
    "enamel": material("Enamel", (0.42, 0.13, 0.04), 0.85, 0.3), "solder": material("Solder", (0.66, 0.67, 0.7), 1, 0.34),
    # plastics
    "black": material("Plastic_Black", (0.018, 0.019, 0.022), 0, 0.46), "epoxy": material("Epoxy_Black", (0.022, 0.022, 0.025), 0, 0.62),
    "gloss": material("Plastic_Gloss", (0.012, 0.012, 0.015), 0, 0.18), "rubber": material("Rubber", (0.02, 0.02, 0.022), 0, 0.85),
    "grey": material("Plastic_Grey", (0.2, 0.21, 0.23), 0, 0.5), "light": material("Plastic_Light", (0.5, 0.51, 0.53), 0, 0.5),
    "white": material("Plastic_White", (0.84, 0.84, 0.82), 0, 0.42), "cream": material("Plastic_Cream", (0.78, 0.72, 0.56), 0, 0.5),
    "red": material("Plastic_Red", (0.62, 0.022, 0.018), 0, 0.36), "blue": material("Plastic_Blue", (0.02, 0.13, 0.52), 0, 0.38),
    "sky": material("Plastic_Sky", (0.06, 0.34, 0.66), 0, 0.42), "green": material("Plastic_Green", (0.02, 0.3, 0.1), 0, 0.42),
    "yellow": material("Plastic_Yellow", (0.86, 0.55, 0.03), 0, 0.42), "orange": material("Plastic_Orange", (0.86, 0.24, 0.02), 0, 0.42),
    "brown": material("Plastic_Brown", (0.16, 0.06, 0.02), 0, 0.5), "tape": material("Tape_Yellow", (0.85, 0.6, 0.06), 0, 0.3),
    "slot": material("Shadow", (0.004, 0.004, 0.005), 0, 0.9), "fr4": material("FR4_Edge", (0.42, 0.38, 0.2), 0, 0.6),
    # print
    "ink": material("Print_White", (0.8, 0.81, 0.82), 0, 0.6), "laser": material("Print_Laser", (0.42, 0.43, 0.44), 0, 0.7),
    "inkd": material("Print_Dark", (0.02, 0.02, 0.025), 0, 0.6), "inkr": material("Print_Red", (0.7, 0.02, 0.02), 0, 0.5),
    # surface-mount bits
    "ceram": material("Chip_Ceramic", (0.55, 0.4, 0.25), 0, 0.5), "led_r": material("Smd_Red", (0.9, 0.12, 0.08), 0, 0.25),
    "led_g": material("Smd_Green", (0.2, 0.75, 0.25), 0, 0.25), "led_y": material("Smd_Yellow", (0.95, 0.75, 0.2), 0, 0.25), "led_b": material("Smd_Blue", (0.2, 0.4, 0.95), 0, 0.25),
    # see-through
    "glass": material("Glass", (0.86, 0.93, 0.95), 0, 0.05, 0.28), "clear": material("Epoxy_Clear", (0.85, 0.9, 0.95), 0, 0.08, 0.6),
    "smoke": material("Epoxy_Smoke", (0.03, 0.02, 0.05), 0, 0.1, 0.9),
    # names the editor looks for
    "screen": material("Display_Screen", (0.012, 0.016, 0.022), 0, 0.2), "lens": material("LED_Epoxy", (0.85, 0.04, 0.03), 0, 0.08, 0.88),
    "lens_rgb": material("RGB_Epoxy", (0.86, 0.87, 0.9), 0, 0.08, 0.75), "neo": material("NeoPixel_LED", (0.92, 0.92, 0.88), 0, 0.25),
    "lens_ir": material("IR_Epoxy", (0.16, 0.12, 0.3), 0, 0.08, 0.8), "lens_pd": material("PD_Epoxy", (0.015, 0.02, 0.05), 0, 0.1, 0.94),
    "rbody": material("Resistor_Body", (0.68, 0.5, 0.3), 0, 0.42),
    "cell": material("Solar_Cell", (0.018, 0.05, 0.17), 0.15, 0.15),
}
for i, c in enumerate(((0.7, 0.2, 0.01), (0.7, 0.2, 0.01), (0.14, 0.05, 0.015), (0.7, 0.45, 0.1))):
    M[f"band{i + 1}"] = material(f"Band{i + 1}", c, 0, 0.4)
for s in "a b c d e f g dp".split():
    M["seg_" + s] = material("Seg_" + s, (0.33, 0.31, 0.29), 0, 0.4)

LEDC = {"red": "led_r", "green": "led_g", "yellow": "led_y", "blue": "led_b"}


def part(key):
    d = PINS[key]
    p = Part(d["name"], d["kind"], {n: Vector(v) for n, v in d["pins"].items()})
    p.key = key
    p.pins = d["pins"]
    return p


def off(n, step):
    return [(i - (n - 1) / 2) * step for i in range(n)]


# ================================================================== things that sit on circuit boards
def comp(p, kind, x, y, turn, o, z):
    def put(mat, *shapes):
        for s in shapes:
            p.add(M[mat], move(s, (x, y, z), rz=turn))
    if kind == "r":
        put("epoxy", box(0.52, 0.4, 0.13, 0, 0, 0.085, 0.02, 1))
        put("solder", box(0.13, 0.41, 0.15, -0.29, 0, 0.085), box(0.13, 0.41, 0.15, 0.29, 0, 0.085))
    elif kind == "c":
        put("ceram", box(0.42, 0.4, 0.24, 0, 0, 0.13, 0.03, 1))
        put("solder", box(0.16, 0.42, 0.26, -0.27, 0, 0.13, 0.03, 1), box(0.16, 0.42, 0.26, 0.27, 0, 0.13, 0.03, 1))
    elif kind == "led":
        put("white", box(0.6, 0.38, 0.1, 0, 0, 0.06))
        put(LEDC[o.get("c", "red")], box(0.42, 0.34, 0.14, 0, 0, 0.17, 0.05, 2))
    elif kind in ("soic", "sot23"):
        n, w, d = (o.get("n", 8) // 2, o.get("w", 1.1), o.get("d", 1.3)) if kind == "soic" else (0, 0, 0)
        if kind == "sot23":
            put("epoxy", box(0.62, 0.3, 0.2, 0, 0, 0.15, 0.03, 1))
            put("tin", *[box(0.1, 0.16, 0.05, a, b, 0.05) for a, b in ((-0.2, -0.21), (0.2, -0.21), (0, 0.21))])
            return
        put("epoxy", box(w, d, 0.24, 0, 0, 0.17, 0.045, 1))
        put("tin", *[box(0.24, min(0.12, d * 0.4 / n), 0.05, s * (w / 2 + 0.1), t, 0.05) for s in (-1, 1) for t in off(n, d * 0.78 / max(1, n - 1))])
        put("laser", cyl(0.05, 0.004, -w / 2 + 0.13, d / 2 - 0.13, 0.289, seg=10))
        if o.get("t"):
            put("laser", text(o["t"], 0.26, 0, 0, 0.293, turn=o.get("tr", 90 if d > w else 0) + (180 if turn == 90 else 0), wide=max(w, d) * 0.78))
    elif kind == "sot223":
        put("epoxy", box(1.25, 0.72, 0.34, 0, 0, 0.23, 0.06, 1))
        put("tin", box(0.62, 0.36, 0.06, 0, 0.5, 0.06), *[box(0.16, 0.34, 0.06, a, -0.5, 0.06) for a in (-0.45, 0, 0.45)])
        put("laser", text(o.get("t", "1117"), 0.24, 0, 0, 0.403, wide=1.0))
    elif kind == "qfp":
        n, s = o.get("n", 8), o.get("s", 1.6)
        q = s * 0.82 / (n - 1)
        put("epoxy", box(s, s, 0.26, 0, 0, 0.19, 0.045, 1))
        legs = []
        for t in off(n, q):
            legs += [box(0.24, q * 0.5, 0.05, a * (s / 2 + 0.1), t, 0.05) for a in (-1, 1)] + [box(q * 0.5, 0.24, 0.05, t, a * (s / 2 + 0.1), 0.05) for a in (-1, 1)]
        put("tin", *legs)
        put("laser", cyl(s * 0.045, 0.004, -s * 0.38, s * 0.38, 0.319, seg=12), text(o.get("t", ""), s * 0.2, 0, s * 0.06, 0.323, wide=s * 0.74), text("2438", s * 0.13, 0, -s * 0.16, 0.323))
    elif kind == "xtal":
        w = o.get("w", 1.5)
        put("steel", prism(round_rect(w, 0.62, 0.3), 0.02, 0.1), prism(round_rect(w - 0.14, 0.5, 0.245), 0.1, 0.42, 0.05, 2))
        put("inkd", text("16.000", 0.2, 0, 0, 0.423, wide=w * 0.6))
    elif kind == "ecap":
        r, h = o.get("r", 0.45), o.get("h", 0.9)
        put("epoxy", prism([(-r * 1.04, -r * 1.04), (r * 0.6, -r * 1.04), (r * 1.04, -r * 0.6), (r * 1.04, r * 0.6), (r * 0.6, r * 1.04), (-r * 1.04, r * 1.04)], 0.02, 0.14))
        put("brushed", lathe([(r * 0.9, 0.14), (r * 0.98, 0.18), (r * 0.98, 0.26), (r * 0.9, 0.3), (r * 0.98, 0.35), (r * 0.98, h - 0.06), (r * 0.92, h), (0, h)], seg=24))
        put("inkd", prism([(-r * 0.4, -r * 0.8), (-r * 0.4, r * 0.8)] + [(r * 0.89 * math.cos(math.radians(a)), r * 0.89 * math.sin(math.radians(a))) for a in range(118, 243, 12)], h + 0.002, h + 0.006))
    elif kind == "trim":
        put("orange" if o.get("c") == "orange" else "blue", box(0.86, 0.86, 0.5, 0, 0, 0.27, 0.04, 1))
        put("white", cyl(0.31, 0.07, 0, 0, 0.52, seg=20, b=0.02))
        put("slot", box(0.46, 0.085, 0.01, 0, 0, 0.592), box(0.085, 0.46, 0.01, 0, 0, 0.592))
    elif kind == "tact":
        s = o.get("s", 0.8)
        put("brushed", box(s, s, 0.2 * s + 0.08, 0, 0, 0.1 * s + 0.05, 0.03, 1), *[box(0.2, 0.16, 0.05, a * (s / 2 + 0.07), b * s * 0.32, 0.05) for a in (-1, 1) for b in (-1, 1)])
        put({"red": "red", "white": "white"}.get(o.get("c"), "black"), cyl(s * 0.29, 0.14 * s + 0.05, 0, 0, 0.2 * s + 0.09, seg=20, b=0.02))
        put("dark", *[cyl(s * 0.07, 0.02, a * s * 0.37, b * s * 0.37, 0.2 * s + 0.09, seg=8) for a in (-1, 1) for b in (-1, 1)])
    elif kind in ("usbmicro", "usbmini", "usbc"):
        k = o.get("k", 1.0)
        w, h, l = {"usbmicro": (1.5, 0.52, 1.1), "usbmini": (1.55, 0.78, 1.6), "usbc": (1.75, 0.62, 1.4)}[kind]
        w, h, l = w * k, h * k, l * k
        shell = [(-w / 2, h * 0.42), (-w / 2, h), (w / 2, h), (w / 2, h * 0.42), (w * 0.36, 0), (-w * 0.36, 0)]
        q = move(prism(shell[::-1], -l / 2, l / 2, 0.05, 2), rx=90)
        put("steel", move(q, (0, 0, 0.02), rz=-90))
        put("slot", move(move(prism([(a * 0.84, b * 0.78 + h * 0.11) for a, b in shell[::-1]], -0.01, 0.01), rx=90), (-l / 2 - 0.006, 0, 0.02), rz=-90))
        put("black", box(0.02, w * 0.5, h * 0.18, -l / 2 - 0.02, 0, h * 0.6))
        put("tin", *[box(0.3 * k, 0.22, 0.06, a, b * (w / 2 + 0.06), 0.05) for a in (-l * 0.25, l * 0.28) for b in (-1, 1)])
    elif kind == "usbb":
        k = o.get("k", 1.0)
        l, w, h = 5.4 * k, 4.6 * k, 3.9 * k * 0.64
        put("steel", box(l, w, h, 0, 0, h / 2, 0.1 * k, 2))
        put("slot", move(prism(round_rect(w * 0.72, h * 0.72, 0.12 * k), -0.01, 0.01), (-l / 2 - 0.012, 0, h / 2), rz=0, ry=90, rx=0))
        put("white", box(0.03, w * 0.34, h * 0.3, -l / 2 - 0.03, 0, h * 0.5, 0.0))
        put("gold", *[box(0.02, w * 0.05, h * 0.12, -l / 2 - 0.05, a * w * 0.09, h * 0.5) for a in (-1, 1)])
        put("slot", box(l * 0.22, w * 0.07, 0.012, l * 0.05, w * 0.24, h + 0.002), box(l * 0.22, w * 0.07, 0.012, l * 0.05, -w * 0.24, h + 0.002))
    elif kind == "jack":
        k = o.get("k", 1.0)
        l, w, h = 5.4 * k, 3.5 * k, 2.5 * k if k == 1 else 3.1 * k
        put("black", box(l * 0.78, w, h, l * 0.11, 0, h / 2, 0.12 * k, 2), move(cyl(w * 0.47, l * 0.26, 0, 0, 0, "X", 32, 0.05), (-l / 2, 0, h * 0.52)), box(l * 0.24, w * 0.96, h * 0.4, -l * 0.38, 0, h * 0.21, 0.04, 1))
        put("slot", cyl(w * 0.34, 0.01, -l / 2 - 0.012, 0, h * 0.52, "X", 28))
        put("tin", cyl(w * 0.11, 0.05 + l * 0.02, -l / 2 - 0.06, 0, h * 0.52, "X", 16, 0.02))
    elif kind == "icsp":
        g = 1.0 if o.get("big") else 0.72
        put("black", box(2 * g, 3 * g, 0.4, 0, 0, 0.21, 0.05, 1))
        put("gold", *[box(0.16, 0.16, 1.2 * g, a * g / 2, b * g, 0.6 * g + 0.1, 0.03, 1) for a in (-1, 1) for b in (-1, 0, 1)])
    elif kind == "dip":
        for mat, bm in dip_shapes(o["n"], o["row"], o["pitch"], 0.16, 0.95, 0.02, o["t"]):
            put(mat, bm)
    elif kind == "module":
        w, d = o["w"], o["d"]
        put("black", slab(w + 1.35, d, 0, 0.08, 0.3, 0))
        put("brushed", box(w - 0.35, d - 0.35, 0.34, -0.2, 0, 0.25, 0.05, 2))
        put("laser", *[text(t, 0.38, -0.2, 0.25 - i * 0.55, 0.424, wide=w * 0.72) for i, t in enumerate(o["t"])], text("FCC ID  CE", 0.2, -0.2, -d * 0.32, 0.424, bold=False))
        ax, pts = w / 2 - 0.12, []
        for i, t in enumerate(off(7, d * 0.125)):
            pts += [(ax if i % 2 else ax + 0.85, t, 0.09), (ax + 0.85 if i % 2 else ax, t, 0.09)]
        put("gold", tube(pts, 0.05, 4, 0))
        put("tin", *[box(0.2, 0.18, 0.06, t, s * (d / 2 - 0.02), 0.07) for t in off(8, w * 0.115) for s in (-1, 1)])
    elif kind == "castle":
        put("green", slab(o["w"], o["d"], 0, 0.13, r=0.03, seg=1))
        put("steel", box(o["w"] * 0.72, o["d"] * 0.52, 0.2, 0, -o["d"] * 0.16, 0.23, 0.04, 1))
        put("gold", *[box(0.14, o["d"] * 0.86 / (o["n"] - 1) * 0.55, 0.14, s * (o["w"] / 2 - 0.05), t, 0.07) for s in (-1, 1) for t in off(o["n"], o["d"] * 0.86 / (o["n"] - 1))])
        put("gold", tube([(a, o["d"] * (0.2 + 0.055 * (i // 2)), 0.15) for i, a in enumerate([-0.4, 0.4, 0.4, -0.4, -0.4, 0.4, 0.4, -0.4, -0.4, 0.4])], 0.035, 4, 0))
    elif kind == "term":
        n = o["n"]
        prof = [(-0.52, 0.02), (0.52, 0.02), (0.52, 0.95), (0.3, 1.25), (-0.3, 1.25), (-0.52, 0.95)]
        put("green" if o.get("g") else "blue", move(prism(prof, -n / 2 - 0.04, n / 2 + 0.04, 0.03, 1), rx=90, rz=90))
        for t in off(n, 1.0):
            put("steel", cyl(0.27, 0.03, t, 0, 1.245, seg=16))
            put("slot", box(0.42, 0.07, 0.01, t, 0, 1.278), box(0.46, 0.02, 0.42, t, 0.522, 0.42))


def dip_shapes(n, row, pitch, z0, z1, foot, label, sub="", long=0.0):
    """a dual in-line chip: tapered body with its notch and dot, and stamped legs that end at z = foot"""
    m = n // 2
    L = (m - 1) * pitch + 0.62 + long
    D = row - 0.5
    mid = z0 + (z1 - z0) * 0.42
    bm = bmesh.new()
    rings = [[bm.verts.new((a * (L / 2 - i), b * (D / 2 - i), z)) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
             for i, z in ((0.07, z0), (0.0, mid), (0.0, mid + 0.05), (0.075, z1))]
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])
    for a, b in zip(rings, rings[1:]):
        for i in range(4):
            bm.faces.new((a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i]))
    bevel(bm, 0.035, 2, 40)
    out = [("epoxy", bm)]
    e = L / 2 - 0.075
    out.append(("slot", prism([(-e - 0.002, -0.24)] + [(-e + 0.24 * math.cos(math.radians(a)), 0.24 * math.sin(math.radians(a))) for a in range(-75, 76, 15)] + [(-e - 0.002, 0.24)], z1 - 0.02, z1 + 0.003)))
    out.append(("grey", lathe([(0.115, z1 + 0.001), (0.1, z1 + 0.004), (0, z1 + 0.004)], -e + 0.42, -D / 2 + 0.36, 0, seg=16)))
    for i, x in enumerate(off(m, pitch)):
        for s in (-1, 1):
            y = row / 2
            sh = tube([(x, s * (D / 2 - 0.05), mid + 0.025), (x, s * y, mid + 0.025), (x, s * y, mid - 0.42)], fillet=0.13, flat=(0.46 * pitch, 0.085))
            out.append(("tin", sh))
            k = 0.23 * pitch
            pts = [(x - k, mid - 0.4), (x - k, mid - 0.5), (x - 0.09, mid - 0.64), (x - 0.09, foot + 0.12), (x - 0.03, foot), (x + 0.03, foot), (x + 0.09, foot + 0.12), (x + 0.09, mid - 0.64), (x + k, mid - 0.5), (x + k, mid - 0.4)]
            if mid - 0.64 > foot + 0.12:
                out.append(("tin", move(prism(pts, -0.0425, 0.0425), (0, s * y, 0), rx=90)))
    if label:
        out.append(("laser", text(label, 0.6, 0.16, 0.14 if sub else 0, z1 + 0.003, wide=L - 1.5)))
        if sub:
            out.append(("laser", text(sub, 0.3, 0.16, -0.36, z1 + 0.003, bold=False, wide=L - 1.6)))
    return out


# ================================================================== boards
def pcb(p, key, z, thick=0.2, legs=None):
    """the printed board itself, with everything part_boards.py puts on it; z = its top"""
    b = BOARDS[key]
    cx, cy, w, d = b["cx"], b["cy"], b["w"], b["d"]
    m = material("PCB_" + key, (0.1, 0.3, 0.5), 0, 0.36, image="pcb_" + key)
    pts = b.get("outline") or round_rect(w, d, 0.22, cx, cy, 4)
    p.add(m, lay_over(face(pts, z), (cx - w / 2, cy - d / 2, cx + w / 2, cy + d / 2)), name="Board")
    p.add(M["fr4"], prism(pts, z - thick, z - 0.002))
    for c in b["comps"]:
        comp(p, c[0], c[1], c[2], c[3], c[4], z)
    return b


def face(pts, z):
    bm = bmesh.new()
    bm.faces.new([bm.verts.new((x, y, z)) for x, y in pts])
    return bm


def joints(p, spots, z, r=0.2):
    """solder cones where pins come through"""
    p.add(M["solder"], *[lathe([(r, z), (r * 0.62, z + 0.05), (0.1, z + 0.16), (0.08, z + 0.2), (0, z + 0.2)], x, y, 0, seg=12) for x, y in spots])


def header(p, xs, y, top, z0=0.0, body=0.86):
    """a row of male pins under a board whose underside is at `top`"""
    p.add(M["black"], *[prism([(x + a, y + b) for a, b in ((-0.5, -0.36), (-0.36, -0.5), (0.36, -0.5), (0.5, -0.36), (0.5, 0.36), (0.36, 0.5), (-0.36, 0.5), (-0.5, 0.36))], top - body, top - 0.01) for x in xs])
    p.add(M["gold"], *[pin(x, y, z0, top - body + 0.02) for x in xs])


def pin(x, y, z0, z1, w=0.25):
    """a square pin with a pointed end at z0"""
    bm = bmesh.new()
    h = w / 2
    rs = [[bm.verts.new((x + a * q, y + b * q, z)) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for q, z in ((h * 0.45, z0), (h, z0 + 0.14), (h, z1))]
    bm.faces.new(rs[0][::-1])
    bm.faces.new(rs[-1])
    for a, b in zip(rs, rs[1:]):
        for i in range(4):
            bm.faces.new((a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i]))
    return bm


ZT = 1.64          # top of a module's board: pins, their plastic strip, then the board


def module(key, head=True):
    p = part(key)
    b = pcb(p, key, ZT)
    xs = [q[0] for q in b["pins"]]
    if head:
        header(p, xs, 0, ZT - 0.2)
        joints(p, [(x, 0) for x in xs], ZT)
    return p


def stand(p, key, lift=0.5, front=0.3):
    """a board that stands on a bent row of pins; afterwards everything added lies on its front"""
    b = BOARDS[key]
    xs = [q[0] for q in b["pins"]]
    lo, hi = min(xs), max(xs)
    p.add(M["black"], *[box(0.98, 0.62, 0.62, x, 0, 0.42, 0.05, 1) for x in xs])
    p.add(M["gold"], *[pin(x, 0, 0, 0.2) for x in xs], *[tube([(x, 0, 0.7), (x, 0, lift + 0.32), (x, front + 0.3, lift + 0.32)], fillet=0.1, flat=(0.22, 0.22)) for x in xs])
    p.at = Matrix.Translation((0, front, lift)) @ Matrix.Rotation(math.radians(90), 4, "X")
    pcb(p, key, 0.0, 0.18)
    joints(p, [(x, 0.32) for x in xs], 0.0, 0.17)
    return p


def screen(p, w, h, y, z, crop=(0, 0, 1, 1), r=0.03):
    """the lit face: the editor paints on it, so its picture runs right and down"""
    bm = face([(-w / 2, y - h / 2), (w / 2, y - h / 2), (w / 2, y + h / 2), (-w / 2, y + h / 2)], z)
    la = bm.loops.layers.uv.new("UVMap")
    for f in bm.faces:
        for lo in f.loops:
            u, v = lo.vert.co.x / w + 0.5, 0.5 - (lo.vert.co.y - y) / h
            lo[la].uv = (crop[0] + u * (crop[2] - crop[0]), crop[1] + v * (crop[3] - crop[1]))
    p.add(M["screen"], bm, name="Screen")


def frame(outer, inner, y, z0, z1, x=0, r=0.05):
    """a rectangular rim: outer and inner (w, h)"""
    (W, H), (w, h) = outer, inner
    t, s = (W - w) / 2, (H - h) / 2
    return [box(W, s, z1 - z0, x, y + a * (h + s) / 2, (z0 + z1) / 2, r, 2) for a in (-1, 1)] + [box(t, h + 0.02, z1 - z0, x + a * (w + t) / 2, y, (z0 + z1) / 2, min(r, t * .4), 1) for a in (-1, 1)]


B = {}


def builds(*keys):
    def wrap(f):
        for k in keys:
            B[k] = f
        return f
    return wrap


# ------------------------------------------------------------------ small parts
def leads(p, x0, x1, z, foot, xs, r=0.085, mat="tin"):
    """two wires leaving the ends of a lying body and turning down into the holes"""
    p.add(M[mat], tube([(x0, 0, z), (xs[0], 0, z), (xs[0], 0, foot)], r, 10, 0.24), tube([(x1, 0, z), (xs[1], 0, z), (xs[1], 0, foot)], r, 10, 0.24))


@builds("resistor")
def resistor(k):
    p = part(k)
    z = 1.15
    prof = [(0.0, -1.24), (0.16, -1.24), (0.36, -1.2), (0.49, -1.08), (0.53, -0.92), (0.52, -0.78), (0.45, -0.62), (0.43, -0.5), (0.43, 0.5), (0.45, 0.62), (0.52, 0.78), (0.53, 0.92), (0.49, 1.08), (0.36, 1.2), (0.16, 1.24), (0.0, 1.24)]
    p.add(M["rbody"], lathe(prof, 0, 0, z, "X", 28))
    for i, (a, b, r) in enumerate(((-0.99, -0.8, 0.538), (-0.47, -0.29, 0.442), (-0.15, 0.03, 0.442), (0.8, 0.96, 0.538))):
        p.add(M[f"band{i + 1}"], lathe([(r - 0.03, a), (r, a + 0.01), (r, b - 0.01), (r - 0.03, b)], 0, 0, z, "X", 28))
    leads(p, -1.2, 1.2, z, -1.0, (-2, 2), 0.075)
    return p


@builds("diode", "schottky", "zener")
def diode(k):
    p = part(k)
    z = 1.0
    glass = k == "zener"
    r, l = (0.38, 0.86) if glass else (0.5, 1.0)
    body = material("Zener_Glass", (0.6, 0.12, 0.03), 0, 0.1, 0.82) if glass else M["epoxy"]
    p.add(body, lathe([(0, -l), (r * 0.72, -l), (r, -l + 0.14), (r, l - 0.14), (r * 0.72, l), (0, l)], 0, 0, z, "X", 28))
    p.add(M["black"] if glass else M["ink" if k == "schottky" else "light"], lathe([(r - 0.02, l * 0.48), (r + 0.008, l * 0.49), (r + 0.008, l * 0.8), (r - 0.02, l * 0.81)], 0, 0, z, "X", 28))
    if glass:
        p.add(M["copper"], cyl(0.2, 0.62, -0.72, 0, z, "X", 14), cyl(0.2, 0.62, 0.1, 0, z, "X", 14))
        p.add(M["steel"], cyl(0.17, 0.2, -0.1, 0, z, "X", 12))
    else:
        p.add(M["laser"], move(text("1N5819" if k == "schottky" else "1N4001", 0.32, wide=1.2), (-0.22, 0, z + r + 0.004)), move(text("1N5819" if k == "schottky" else "1N4001", 0.32, face="front", wide=1.2), (-0.22, -r - 0.004, z)))
    leads(p, -l + 0.02, l - 0.02, z, -1.0, (-2, 2), 0.08)
    return p


@builds("fuse")
def fuse(k):
    p = part(k)
    z = 1.5
    p.add(M["glass"], lathe([(0.55, -1.5), (0.6, -1.45), (0.6, 1.45), (0.55, 1.5)], 0, 0, z, "X", 28, close=False))
    for s in (-1, 1):
        p.add(M["nickel"], move(lathe([(0, 0), (0.5, 0), (0.66, 0.06), (0.69, 0.14), (0.69, 0.66), (0.62, 0.7), (0.6, 0.7)], 0, 0, 0, "X", 28, close=False), (s * -1.95 if s > 0 else 1.95, 0, z), rz=0 if s > 0 else 180))
    p.add(M["tin"], tube([(-1.5, 0, z), (-0.5, 0, z + 0.05), (0, 0, z - 0.06), (0.5, 0, z + 0.05), (1.5, 0, z)], 0.035, 6, 0.3), ball(0.09, 0, 0, z - 0.03, seg=10))
    p.add(M["tin"], *[tube([(s * 1.9, 0, z), (s * 2.24, 0, z), (s * 2.24, 0, z - 0.75), (s * 2.0, 0, z - 1.05), (s * 2.0, 0, 0)], 0.09, 10, 0.2) for s in (-1, 1)])
    return p


def led_shape(p, lens, legs):
    x = 0.08
    r = 0.99
    dome = [(r, 2.62)] + [(r, 4.62)] + [(r * math.cos(math.radians(a)), 4.62 + 1.04 * math.sin(math.radians(a))) for a in range(12, 90, 13)] + [(0, 5.68)]
    p.add(lens, lathe([(0, 2.3)] + [(0.95, 2.3)] + dome, x, 0, 0, seg=36))
    rim = [(1.06 * math.cos(math.radians(a)), 1.06 * math.sin(math.radians(a))) for a in range(-152, 153, 8)]      # flat side marks the short leg
    p.add(lens, prism([(x + a, b) for a, b in rim], 2.3, 2.68, 0.04, 2))
    for xs, end, top, wide in legs:
        p.add(M["tin"], tube([(xs, 0, top), (xs, 0, 2.05)] + ([(xs, 0, 1.75), (end, 0, 1.35)] if xs != end else []) + [(end, 0, -1.2)], fillet=0.12, flat=(0.19, 0.17)))
    a, c = legs[0][0], legs[1][0]
    p.add(M["steel"], move(prism([(c - 0.12, 2.5), (c + 0.12, 2.5), (c + 0.14, 3.0), (c + 0.62, 3.4), (c + 0.62, 3.62), (c - 0.12, 3.62)], -0.08, 0.08, 0.02, 1), rx=90),
          move(prism([(a - 0.1, 2.5), (a + 0.1, 2.5), (a + 0.1, 3.56), (a - 0.14, 3.56)], -0.07, 0.07, 0.02, 1), rx=90))
    p.add(M["yellow"], box(0.2, 0.2, 0.09, c + 0.3, 0, 3.66))
    p.add(M["gold"], tube([(c + 0.3, 0, 3.7), (0.12, 0, 3.96), (a, 0, 3.56)], 0.014, 4, 0.2))


@builds("led", "irled", "photodiode")
def led(k):
    p = part(k)
    led_shape(p, M[{"led": "lens", "irled": "lens_ir", "photodiode": "lens_pd"}[k]], [(0.5, 0.5, 3.0, 1), (-0.5, -0.5, 3.0, 1)])
    return p


@builds("rgbled")
def rgbled(k):
    p = part(k)
    led_shape(p, M["lens_rgb"], [(0.5, 0.5, 3.0, 1), (-0.5, -0.5, 3.0, 1)])
    for s in (-1, 1):
        p.add(M["tin"], tube([(s * 0.86, 0, 2.7), (s * 0.86, 0, 2.0), (s * 1.5, 0, 1.3), (s * 1.5, 0, -1.2)], fillet=0.14, flat=(0.19, 0.17)))
    return p


@builds("capacitor")
def capacitor(k):
    p = part(k)
    sl = material("Cap_Sleeve", (0.05, 0.08, 0.2), 0, 0.3, image="cap_sleeve")
    prof = [(0.9, 0.5), (0.99, 0.56), (1.0, 0.64), (1.0, 0.84), (0.93, 0.93), (1.0, 1.02), (1.0, 4.26), (0.97, 4.35), (0.9, 4.39), (0.84, 4.39)]
    p.add(sl, lathe(prof, uv=True, start=math.pi, seg=40, close=False), name="Sleeve")
    p.add(M["brushed"], lathe([(0.84, 4.34), (0, 4.34)], seg=32))
    p.add(M["dark"], *[move(box(0.7, 0.045, 0.012, 0.36, 0, 4.345), rz=a) for a in (90, 210, 330)])
    p.add(M["rubber"], cyl(0.88, 0.1, 0, 0, 0.44, seg=30))
    p.add(M["tin"], *[tube([(s * 0.5, 0, 0.5), (s * 0.5, 0, -1.0)], 0.085, 10, 0) for s in (-1, 1)])
    return p


def dipped(p, mat, r, thick, z, xs, mark, foot=0.0, seg=36, flat=1.0):
    """a round part dipped in coloured resin, standing on two wires"""
    prof = [(0, -thick / 2)] + [(r - thick / 2 + thick / 2 * math.sin(math.radians(a)), -thick / 2 * math.cos(math.radians(a))) for a in range(0, 181, 22)] + [(0, thick / 2)]
    prof = [(a * (1 if a > r * 0.7 else 1), b) for a, b in prof]
    p.add(mat, move(lathe(prof, seg=seg), (0, 0, z), rx=90, scale=(1, 1, 1)))
    a = r * 0.55
    dz = math.sqrt(max(0.01, (r * 0.93) ** 2 - a * a))
    for s, x in zip((-1, 1), xs):
        p.add(mat, lathe([(0, 0), (0.12, 0), (0.17, 0.12), (0.25, 0.6), (0, 0.62)], s * a, 0, z - dz - 0.3, seg=12))
        p.add(M["tin"], tube([(s * a, 0, z - dz), (s * a, 0, z - dz - 0.42), (x, 0, z - dz - 0.75), (x, 0, foot)], 0.085, 10, 0.16))
    if mark:
        p.add(M["inkd"], text(mark, r * 0.62, 0, -thick / 2 - 0.004, z + r * 0.04, "front"), text(mark, r * 0.62, 0, thick / 2 + 0.004, z + r * 0.04, "back"))


@builds("ceramic")
def ceramic(k):
    p = part(k)
    dipped(p, material("Ceramic_Dip", (0.72, 0.3, 0.05), 0, 0.42), 1.12, 0.6, 2.25, (-1, 1), "104")
    return p


@builds("thermistor")
def thermistor(k):
    p = part(k)
    dipped(p, material("Thermistor_Dip", (0.03, 0.07, 0.16), 0, 0.3), 1.0, 0.72, 2.35, (-1, 1), None)
    p.add(M["ink"], text("103", 0.6, 0, -0.366, 2.4, "front"), text("103", 0.6, 0, 0.366, 2.4, "back"))
    return p


@builds("ldr")
def ldr(k):
    p = part(k)
    r, z = 1.42, 1.7
    disc = [(max(-1.18, min(1.18, r * math.cos(math.radians(a)))), r * math.sin(math.radians(a))) for a in range(0, 360, 7)]
    p.add(M["white"], prism(disc, z - 0.42, z, 0.06, 2))
    p.add(material("LDR_Electrode", (0.62, 0.6, 0.55), 0.7, 0.4), prism([(a * 0.9, b * 0.9) for a, b in disc], z, z + 0.02))
    n = 8
    pts = []
    for i, x in enumerate(off(n, 0.26)):
        y = math.sqrt(1.12 ** 2 - x * x)
        pts += [(x, y, z + 0.03), (x, -y, z + 0.03)][::1 if i % 2 else -1]
    p.add(material("LDR_Track", (0.5, 0.1, 0.02), 0, 0.5), tube(pts, 0.06, 6, 0.12))
    p.add(M["glass"], lathe([(1.3, z), (1.26, z + 0.1), (1.0, z + 0.15), (0, z + 0.17)], seg=36, close=False))
    p.add(M["solder"], *[ball(0.15, s * 1.0, 0, z + 0.03, (1, 1, 0.5), 12) for s in (-1, 1)])
    p.add(M["tin"], *[tube([(s, 0, z - 0.3), (s, 0, 0)], 0.09, 10, 0) for s in (-1, 1)])
    return p


@builds("inductor")
def inductor(k):
    p = part(k)
    p.add(material("Ferrite", (0.055, 0.057, 0.062), 0, 0.7), lathe([(0, 0.5), (1.18, 0.5), (1.27, 0.58), (1.27, 0.94), (1.2, 1.0), (0.8, 1.02), (0.8, 2.9), (1.2, 2.92), (1.27, 2.98), (1.27, 3.28), (1.18, 3.36), (0, 3.36)], seg=36))
    wind = [(0.8, 1.02)]
    n = 11
    for i in range(n):
        c = 1.02 + (i + 0.5) * 1.88 / n
        wind += [(1.06 + 0.08 * math.cos(math.radians(a)), c + 0.084 * math.sin(math.radians(a))) for a in (-70, -30, 0, 30, 70)]
    p.add(M["enamel"], lathe(wind + [(0.8, 2.9)], seg=36, close=False))
    p.add(M["ink"], text("103", 0.72, 0, 0, 3.364))
    p.add(M["enamel"], *[tube([(s * 1.1, 0.05, 1.5), (s * 1.26, 0, 1.02), (s * 1.26, 0, 0.55), (s, 0, 0.42)], 0.06, 6, 0.1) for s in (-1, 1)])
    p.add(M["tin"], *[tube([(s, 0, 0.55), (s, 0, 0)], 0.1, 10, 0) for s in (-1, 1)])
    return p


@builds("crystal")
def crystal(k):
    p = part(k)
    p.add(M["nickel"], prism(round_rect(3.1, 1.35, 0.67, n=8), 0.6, 0.76, 0.04, 2), prism(round_rect(2.84, 1.1, 0.545, n=8), 0.76, 2.9, 0.12, 3))
    p.add(M["inkd"], text("16.000", 0.62, 0, -0.556, 2.0, "front"), text("16.000 MHz", 0.34, 0, 0, 2.905), text("HC-49S", 0.3, 0, -0.556, 1.35, "front", bold=False))
    p.add(M["black"], prism(round_rect(2.9, 1.15, 0.57), 0.5, 0.61))
    p.add(M["tin"], *[tube([(s, 0, 0.6), (s, 0, 0)], 0.09, 10, 0) for s in (-1, 1)])
    return p


@builds("buzzer", "abuzzer")
def buzzer(k):
    p = part(k)
    r, z0, z1 = (2.33, 0.1, 3.1) if k == "buzzer" else (1.92, 0.2, 2.72)
    p.add(M["black"], lathe([(0, z0), (r - 0.12, z0), (r, z0 + 0.12), (r, z0 + 0.42), (r - 0.05, z0 + 0.46), (r - 0.05, z1 - 0.2), (r - 0.1, z1 - 0.07), (r - 0.24, z1), (0.62, z1), (0.5, z1 - 0.1), (0.42, z1 - 0.12)], seg=48, close=False))
    p.add(M["slot"], lathe([(0.43, z1 - 0.14), (0, z1 - 0.14)], seg=24))
    p.add(M["laser"], move(text("+", 0.95), (r * 0.66, 0, z1 + 0.003)))
    if k == "abuzzer":
        st = [(1.22 * math.cos(math.radians(a)), 1.22 * math.sin(math.radians(a))) for a in range(-150, 151, 10)] + [(-1.55, 0.5), (-1.55, -0.5)]
        p.add(M["white"], prism(st, z1 + 0.004, z1 + 0.02))
        p.add(M["inkd"], text("REMOVE SEAL", 0.3, 0.05, 0.22, z1 + 0.024), text("AFTER WASHING", 0.25, 0.05, -0.2, z1 + 0.024))
    else:
        p.add(M["laser"], text("PIEZO  5V", 0.36, 0, -1.35, z1 + 0.003))
    foot = min(v[2] for v in p.pins.values()) - (1.0 if k == "buzzer" else 0)
    p.add(M["tin"], *[tube([(s * 1.5, 0, z0 + 0.1), (s * 1.5, 0, foot)], 0.1, 10, 0) for s in (-1, 1)])
    return p


def to92(p, lines, foot, dy=0.0, z0=1.05, z1=2.95):
    r = 1.16
    flat = -0.66
    a0 = math.degrees(math.asin(flat / r))
    arc = [(r * math.cos(math.radians(a)), r * math.sin(math.radians(a))) for a in [a0 + i * (180 - 2 * a0) / 24 for i in range(25)]]
    bm = prism([(x, y + dy) for x, y in arc], z0, z1, 0.06, 2)
    p.add(M["epoxy"], bm)
    p.add(M["laser"], *[text(t, 0.5 if i == 0 else 0.36, 0, flat + dy - 0.004, 2.42 - i * 0.55, "front", wide=1.6) for i, t in enumerate(lines)])
    p.add(M["tin"], *[tube([(x * 0.5, dy, z0 + 0.1), (x * 0.5, dy, z0 - 0.12), (x, 0, z0 - 0.62), (x, 0, foot)], fillet=0.16, flat=(0.17, 0.15)) for x in (-1, 0, 1)])


@builds("npn", "pnp", "mosfet", "ds18b20", "tmp36", "lm35", "jfet", "scr")
def transistor(k):
    p = part(k)
    lines, foot = {"npn": (("NPN", "2N2222"), -1), "pnp": (("PNP", "2N3906"), -1), "mosfet": (("NMOS", "2N7000"), -1), "ds18b20": (("18B20", "DALLAS"), 0), "tmp36": (("TMP36", "GT9Z"), 0), "lm35": (("LM35", "DZ"), 0), "jfet": (("JFET", "2N5457"), -1), "scr": (("SCR", "2N5060"), -1)}[k]
    to92(p, lines, foot)
    return p


@builds("regulator", "lm317", "tip120", "irfz44n", "irf9540", "tip31", "tip32", "tip122", "tip127", "igbt", "lm7809", "lm7812", "tip41", "tip42", "irf4905", "triac", "lm7905", "lm7912", "lm337")
def to220(k):
    p = part(k)
    tab = [(-1.36, 2.3), (1.36, 2.3), (1.36, 4.1), (1.2, 4.25), (1.2, 4.5), (1.36, 4.65), (1.36, 5.05), (1.2, 5.22), (-1.2, 5.22), (-1.36, 5.05), (-1.36, 4.65), (-1.2, 4.5), (-1.2, 4.25), (-1.36, 4.1)]
    p.add(M["tin"], move(holed(tab, (0, 4.5, 0.36), -0.42, -0.24), rx=90))
    p.add(M["epoxy"], move(prism([(-1.38, 1.35), (1.38, 1.35), (1.4, 1.5), (1.4, 3.55), (1.32, 3.8), (-1.32, 3.8), (-1.4, 3.55), (-1.4, 1.5)], -0.24, 0.5, 0.07, 2), rx=90))
    p.add(M["slot"], *[cyl(0.13, 0.01, s * 1.05, -0.505, 3.4, "Y", 14) for s in (-1, 1)])
    lab = {"regulator": ("L7805CV", "5V 1.5A"), "lm317": ("LM317T", "ADJ 1.5A"), "irfz44n": ("IRFZ44N", "N-CH 55V"), "irf9540": ("IRF9540", "P-CH 100V"), "tip31": ("TIP31C", "NPN 3A"), "tip32": ("TIP32C", "PNP 3A"), "tip122": ("TIP122", "NPN DARL 5A"), "tip127": ("TIP127", "PNP DARL 5A"), "igbt": ("IRG4BC20U", "IGBT 600V"), "lm7809": ("L7809CV", "9V 1A"), "lm7812": ("L7812CV", "12V 1A"), "tip41": ("TIP41C", "NPN 6A"), "tip42": ("TIP42C", "PNP 6A"), "irf4905": ("IRF4905", "P-CH 55V"), "triac": ("BT136", "TRIAC 600V"), "lm7905": ("L7905CV", "-5V 1A"), "lm7912": ("L7912CV", "-12V 1A"), "lm337": ("LM337T", "NEG ADJ")}.get(k, ("TIP120", "NPN DARL 5A"))
    p.add(M["laser"], text(lab[0], 0.55, 0, -0.505, 2.95, "front", wide=2.1), text(lab[1], 0.34, 0, -0.505, 2.35, "front", bold=False), text("CHN 438", 0.24, 0, -0.505, 1.85, "front", bold=False))
    for x in (-1, 0, 1):
        p.add(M["tin"], box(0.44, 0.16, 0.72, x, 0, 1.06, 0.02, 1), box(0.24, 0.15, 0.74, x, 0, 0.37, 0.02, 1))
    return p


@builds("ic14", "ic16", "dff7474", "adder7483", "l293d", "timer555", "atmega328p", "lm358", "lm393", "shift595", "counter4017", "uln2003", "lm741", "lm324", "lm386", "cd4051", "hc138",
        "lm339", "lm311", "tl072", "tl081", "cd4052", "cd4066", "hc165", "hc245", "hc573", "uln2803", "sn754410", "mcp3008", "max232", "max485", "pcf8574", "lm3914", "op07", "ds1307", "tc4427",
        "hc00", "hc04", "hc08", "hc32", "hc86", "hc151", "hc574", "hc125", "cd40106", "cd4093", "cd4013", "mcp23008", "ne5532", "tl074", "optotriac")
def chip(k):
    p = part(k)
    n = len(p.pins)
    label, sub = {"ic14": ("", ""), "ic16": ("", ""), "dff7474": ("SN7474N", "DUAL D FLIP-FLOP"), "adder7483": ("SN74LS283N", "4-BIT ADDER"), "l293d": ("L293D", "MOTOR DRIVER"),
                  "timer555": ("NE555P", "TIMER"), "atmega328p": ("ATMEGA328P-PU", "2438  8-BIT AVR"), "lm358": ("LM358P", "DUAL OP-AMP"), "lm393": ("LM393P", "DUAL COMPARATOR"),
                  "shift595": ("SN74HC595N", "SHIFT REGISTER"), "counter4017": ("CD4017BE", "DECADE COUNTER"), "uln2003": ("ULN2003A", "7 x DARLINGTON"),
                  "lm741": ("LM741CN", "SINGLE OP-AMP"), "lm324": ("LM324N", "QUAD OP-AMP"), "lm386": ("LM386N-1", "AUDIO AMP"), "cd4051": ("CD4051BE", "8-CH MUX"), "hc138": ("SN74HC138N", "3-TO-8 DECODER"),
                  "lm339": ("LM339N", "QUAD COMPARATOR"), "lm311": ("LM311N", "COMPARATOR"), "tl072": ("TL072CP", "DUAL OP-AMP"), "tl081": ("TL081CP", "JFET OP-AMP"),
                  "cd4052": ("CD4052BE", "DUAL 4-CH MUX"), "cd4066": ("CD4066BE", "QUAD SWITCH"), "hc165": ("SN74HC165N", "SHIFT REGISTER"),
                  "hc245": ("SN74HC245N", "OCTAL TRANSCEIVER"), "hc573": ("SN74HC573N", "OCTAL LATCH"), "uln2803": ("ULN2803A", "8-CH DARLINGTON"),
                  "sn754410": ("SN754410NE", "QUAD HALF-H"), "mcp3008": ("MCP3008N", "8-CH 10-BIT ADC"), "max232": ("MAX232N", "RS-232 DRIVER"),
                  "max485": ("MAX485N", "RS-485"), "pcf8574": ("PCF8574N", "I2C I/O EXPANDER"), "lm3914": ("LM3914N", "BAR DRIVER"),
                  "op07": ("OP07CP", "PRECISION OP-AMP"), "ds1307": ("DS1307N", "REAL-TIME CLOCK"), "tc4427": ("TC4427N", "MOSFET DRIVER"),
                  "hc00": ("74HC00N", "QUAD NAND"), "hc04": ("74HC04N", "HEX INVERTER"), "hc08": ("74HC08N", "QUAD AND"), "hc32": ("74HC32N", "QUAD OR"),
                  "hc86": ("74HC86N", "QUAD XOR"), "hc151": ("SN74HC151N", "8:1 MUX"), "hc574": ("SN74HC574N", "OCTAL D F-F"), "hc125": ("SN74HC125N", "QUAD BUFFER"),
                  "cd40106": ("CD40106BE", "HEX SCHMITT"), "cd4093": ("CD4093BE", "QUAD SCHMITT"), "cd4013": ("CD4013BE", "DUAL D F-F"),
                  "mcp23008": ("MCP23008-E/P", "I2C I/O EXPANDER"), "ne5532": ("NE5532P", "DUAL AUDIO OP-AMP"), "tl074": ("TL074CN", "QUAD JFET OP-AMP"),
                  "optotriac": ("MOC3021", "OPTO-TRIAC")}[k]
    old = k in ("ic14", "ic16")
    z0, z1, foot = (0.35, 1.655, -1.0) if old else (0.62, 1.92, 0.0)
    ys = sorted({round(abs(v[1]), 2) for v in p.pins.values()})
    xs = sorted({v[0] for v in p.pins.values()})
    if k == "lm358":                                 # drawn standing up in the catalogue: pin 1 at the back left
        shapes = [(m, move(b, rz=-90)) for m, b in dip_shapes(n, 4.9, 1.0, z0, z1, foot, "", long=0.1)]
        shapes += [("laser", text(label, 0.62, 0, 0.1, z1 + 0.003, wide=3.2)), ("laser", text(sub, 0.3, 0, -0.5, z1 + 0.003, bold=False))]
    else:
        shapes = dip_shapes(n, ys[0] * 2, 1.0, z0, z1, foot, label, sub, 0.0 if n < 28 else 0.1)
    for m, b in shapes:
        p.add(M[m], b)
    return p


@builds("dipswitch", "dipswitch6", "dipswitch8")
def dipswitch(k):
    p = part(k)
    n = len(p.pins) // 2
    pre = "DIPSW4" if n == 4 else "DIPSW6" if n == 6 else "DIPSW8"
    body = M["blue"] if n == 4 else M["red"]
    L = n - 0.4 if n == 4 else n - 0.4
    p.add(body, box(L, 2.6, 0.72, 0, 0, 0.72, 0.05, 2), *frame((L, 2.6), (L - 0.3, 1.36), 0, 1.06, 1.24, r=0.03))
    for i, x in enumerate(off(n, 1.0)):
        p.add(M["slot"], box(0.56, 1.36, 0.02, x, 0, 1.085))
        if i:
            p.add(body, box(0.4, 1.4, 0.16, x - 0.5, 0, 1.16, 0.02, 1))
        lev = p.node(f"{pre}_Lever{i + 1}", (x, -0.3, 1.25), role=f"lever{i + 1}")
        p.add(M["white"], box(0.42, 0.52, 0.42, x, -0.3, 1.3, 0.06, 2), on=lev, name=f"Lever{i + 1}")
        p.add(M["ink"], text(str(i + 1), 0.4, x, -0.98, 1.244))
        for s in (-1, 1):
            p.add(M["tin"], tube([(x, s * 1.25, 0.72), (x, s * 1.5, 0.72), (x, s * 1.5, 0.2)], fillet=0.12, flat=(0.44, 0.085)), box(0.18, 0.085, 1.24, x, s * 1.5, -0.4, 0.02, 1))
    p.add(M["ink"], text("ON", 0.44, -L / 2 + 0.5, 0.98, 1.244), text("\u2191", 0.44, -L / 2 + 1.15, 0.98, 1.244))
    return p


@builds("sevenseg")
def sevenseg(k):
    p = part(k)
    p.add(M["white"], box(4.96, 7.56, 2.9, 0, 0, 1.55, 0.06, 2))
    p.add(M["gloss"], prism(round_rect(4.8, 7.4, 0.08), 2.99, 3.19, 0.03, 1))
    sk = 0.1413

    def seg(cx, cy, half, up):
        w = 0.25
        q = [(-half, 0), (-half + w, -w), (half - w, -w), (half, 0), (half - w, w), (-half + w, w)]
        if up:
            q = [(-b, a) for a, b in q]
        return prism([(cx + a + (cy + b) * sk, cy + b) for a, b in q], 3.19, 3.235, 0.01, 1)
    for s, (x, y, h, up) in {"a": (0, 2.3, 1.18, 0), "b": (1.25, 1.15, 1.07, 1), "c": (1.25, -1.15, 1.07, 1), "d": (0, -2.3, 1.18, 0), "e": (-1.25, -1.15, 1.07, 1), "f": (-1.25, 1.15, 1.07, 1), "g": (0, 0, 1.18, 0)}.items():
        p.add(M["seg_" + s], seg(x, y, h, up), name="Seg_" + s)
    p.add(M["seg_dp"], cyl(0.28, 0.045, 1.55, -2.3, 3.19, seg=22, b=0.01), name="Seg_dp")
    p.add(M["epoxy"], box(4.6, 7.2, 0.06, 0, 0, 0.1))
    p.add(M["tin"], *[pin(v[0], v[1], -1.0, 0.2, 0.2) for v in p.pins.values()])
    return p


@builds("pot")
def pot(k):
    p = part(k)
    p.add(M["blue"], box(3.7, 3.5, 1.2, 0, 0.4, 0.92, 0.12, 2), *[box(0.5, 0.5, 0.2, a * 1.5, 0.4 + b * 1.4, 0.36, 0.04, 1) for a in (-1, 1) for b in (-1, 1)])
    p.add(M["brushed"], cyl(1.45, 0.2, 0, 0.4, 1.5, seg=40, b=0.05))
    p.add(M["ink"], text("B10K", 0.5, 0, -1.354, 0.98, "front"))
    knob = p.node("Pot_Knob_Pivot", (0, 0.4, 1.9), role="knob")
    flute = []
    for i in range(72):
        a = math.tau * i / 72
        r = 1.27 - (0.05 if i % 4 in (0, 1) else 0)
        flute.append((r * math.cos(a), 0.4 + r * math.sin(a)))
    kn = material("Pot_Knob", (0.03, 0.031, 0.035), 0, 0.42)
    p.add(kn, prism(flute, 1.72, 2.62, 0.0), lathe([(1.22, 2.6), (1.16, 2.74), (1.02, 2.8), (0.9, 2.8), (0.84, 2.75), (0, 2.75)], 0, 0.4, 0, seg=40, close=False), on=knob, name="Knob")
    p.add(M["white"], box(0.13, 0.85, 0.05, 0, 1.0, 2.795, 0.02, 1), box(0.13, 0.05, 0.6, 0, 1.655, 2.3, 0.0), on=knob, name="Mark")
    p.add(M["tin"], *[pin(x, -1, -1.0, 0.42, 0.2) for x in (-1, 0, 1)])
    return p


@builds("pushbutton")
def pushbutton(k):
    p = part(k)
    p.add(M["black"], box(2.96, 2.96, 1.3, 0, 0, 0.88, 0.09, 2))
    p.add(M["brushed"], prism([(x, y) for x, y in round_rect(2.8, 2.8, 0.2)], 1.53, 1.64, 0.03, 2), *[box(0.3, 0.05, 0.5, 0, s * 1.49, 1.38, 0.01, 1) for s in (-1, 1)])
    p.add(M["dark"], *[cyl(0.17, 0.06, a * 1.12, b * 1.12, 1.63, seg=16, b=0.02) for a in (-1, 1) for b in (-1, 1)])
    p.add(M["slot"], lathe([(0.86, 1.646), (0, 1.646)], seg=32))
    pl = p.node("Button_Plunger", (0, 0, 1.72), role="plunger")
    p.add(material("Button_Cap", (0.66, 0.03, 0.025), 0, 0.34), lathe([(0.78, 1.5), (0.78, 2.46), (0.74, 2.56), (0.64, 2.61), (0.4, 2.59), (0, 2.57)], seg=36), on=pl, name="Cap")
    for v in p.pins.values():
        s = 1 if v[1] > 0 else -1
        p.add(M["tin"], tube([(v[0], s * 1.42, 0.62), (v[0], s * 1.6, 0.62), (v[0], s * 1.62, 0.3), (v[0], s * 1.5, -0.05), (v[0], s * 1.5, -1.0)], fillet=0.12, flat=(0.28, 0.09)))
    return p


@builds("switch")
def slide(k):
    p = part(k)
    p.add(M["black"], box(3.3, 1.3, 0.7, 0, 0, 0.42, 0.04, 1))
    p.add(M["brushed"], *frame((3.5, 1.5), (1.9, 0.76), 0, 1.36, 1.46, r=0.025))
    p.add(M["brushed"], *[box(3.5, 0.08, 1.0, 0, s * 0.71, 0.92, 0.03, 1) for s in (-1, 1)], *[box(0.08, 1.34, 0.85, s * 1.71, 0, 1.0, 0.03, 1) for s in (-1, 1)],
          *[box(0.34, 0.09, 0.4, a * 1.2, s * 0.72, 0.3, 0.03, 1) for a in (-1, 1) for s in (-1, 1)])
    p.add(M["slot"], box(1.9, 0.76, 0.04, 0, 0, 1.18))
    sl = p.node("Switch_Slider", (0, 0, 1.48), role="slider")
    p.add(M["black"], box(0.98, 0.7, 0.3, 0, 0, 1.3, 0.03, 1), box(0.66, 0.66, 1.0, 0, 0, 1.96, 0.07, 2), *[box(0.07, 0.68, 0.06, a, 0, 2.465, 0.02, 1) for a in (-0.18, 0, 0.18)], on=sl, name="Knob")
    p.add(M["tin"], *[pin(x, 0, -1.0, 0.12, 0.2) for x in (-1, 0, 1)])
    return p


@builds("toggle")
def toggle(k):
    p = part(k)
    p.add(M["sky"], box(2.4, 1.16, 1.0, 0, -0.03, 0.88, 0.05, 2))
    p.add(M["brushed"], box(2.44, 1.2, 0.09, 0, -0.03, 1.42, 0.03, 1))
    thread = [(0, 1.45), (0.42, 1.45)]
    for i in range(6):
        thread += [(0.46, 1.5 + i * 0.1), (0.41, 1.55 + i * 0.1)]
    p.add(M["nickel"], lathe(thread + [(0.36, 2.1), (0, 2.1)], 0, -0.03, 0, seg=28), prism([(a, b - 0.03) for a, b in ngon(6, 0.62)], 1.47, 1.66, 0.03, 2))
    p.add(M["nickel"], move(lathe([(0, 0), (0.13, 0), (0.14, 0.5), (0.24, 1.05), (0.24, 1.16), (0.17, 1.26), (0, 1.29)], seg=20), (0, -0.03, 1.95), ry=-13))
    p.add(M["tin"], *[pin(x, 0, 0.0, 0.42, 0.26) for x in (-1, 0, 1)])
    p.add(M["ink"], text("MTS-102", 0.3, 0, -0.614, 1.0, "front"), text("3A 250V", 0.22, 0, -0.614, 0.68, "front", bold=False))
    return p


# ------------------------------------------------------------------ breadboards
def breadboard(p, holes, half_w, half_d, image, rails):
    top = 3.3
    plastic = material("Breadboard_" + image, (0.86, 0.85, 0.8), 0, 0.5, image=image)
    uv = (-half_w, -half_d, half_w, half_d)
    cells = {(round(x, 2), round(y, 2)) for x, y in holes}
    bm = bmesh.new()
    pit = bmesh.new()
    la = bm.loops.layers.uv.new("UVMap")
    vert = {}

    def V(x, y, z):
        key = (round(x, 3), round(y, 3), z)
        if key not in vert:
            vert[key] = bm.verts.new((x, y, z))
        return vert[key]

    def quad(*q):
        bm.faces.new([V(*c) for c in q])
    for side in (-1, 1):
        ys = sorted({c[1] for c in cells if c[1] * side > 0})
        inner = 0.62
        gy = [inner] + sorted({abs(y) - 0.5 for y in ys} | {abs(y) + 0.5 for y in ys}) + [half_d]
        gy = [side * g for g in gy]
        for y0, y1 in zip(gy, gy[1:]):
            a, b = min(y0, y1), max(y0, y1)
            # the holes of the rails stand half a step beside the columns, so every row has a grid of its own
            xs = sorted({c[0] for c in cells if a < c[1] < b}) or [0]
            gx = [-half_w] + [xs[0] - 0.5 + i for i in range(int(round(xs[-1] - xs[0])) + 2)] + [half_w]
            for x0, x1 in zip(gx, gx[1:]):
                c = (round((x0 + x1) / 2, 2), round((a + b) / 2, 2))
                if c in cells and abs(x1 - x0 - 1) < 1e-6:
                    o = [(x0, a), (x1, a), (x1, b), (x0, b)]
                    q = [[(c[0] + sx * s, c[1] + sy * s, z) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for s, z in ((0.27, top), (0.19, top - 0.09), (0.19, top - 0.3))]
                    for i in range(4):
                        j = (i + 1) % 4
                        quad((*o[i], top), (*o[j], top), q[0][j], q[0][i])
                        quad(q[0][i], q[0][j], q[1][j], q[1][i])
                        pit.faces.new([pit.verts.new(v) for v in (q[1][i], q[1][j], q[2][j], q[2][i])])
                    pit.faces.new([pit.verts.new(v) for v in q[2]])
                else:
                    quad((x0, a, top), (x1, a, top), (x1, b, top), (x0, b, top))
    for f in bm.faces:
        for lo in f.loops:
            c = lo.vert.co
            lo[la].uv = ((c.x + half_w) / (2 * half_w), (c.y + half_d) / (2 * half_d))
    p.add(plastic, bm, name="Body_Top")
    side = material("Breadboard_Plastic", (0.87, 0.85, 0.79), 0, 0.5)
    W, D = half_w, half_d
    # walls, the channel down the middle, and the little dovetails boards click together with
    for s in (-1, 1):
        w = bmesh.new()
        ring = [(-W, s * 0.62), (W, s * 0.62), (W, s * D), (-W, s * D)]
        lo = [w.verts.new((x, y, 0)) for x, y in ring]
        hi = [w.verts.new((x, y, top)) for x, y in ring]
        for i in range(4):
            j = (i + 1) % 4
            w.faces.new((lo[i], lo[j], hi[j], hi[i]) if s > 0 else (lo[j], lo[i], hi[i], hi[j]))
        w.faces.new(lo[::-1] if s > 0 else lo)
        p.add(side, w, name="Body_Side")
        if rails:
            p.add(M["slot"], box(2 * W - 0.02, 0.05, 0.02, 0, s * 6.55, top + 0.001))
    p.add(side, slab(2 * W, 1.3, 0, top - 0.75), name="Body_Side")
    # the connectors around it: tabs in front and on the right, and behind and on the left the slots for the tabs of the next board
    # (the editor takes them out by their name and draws its own: boardEdges in web/js/parts-look.js, same sizes)
    along, across = ((-0.62, 0, 0.62), (-0.5, 0.5)) if rails else ((-0.5, 0.5), (0,))
    tab = [(-0.36, -0.1), (0.36, -0.1), (0.36, 0), (0.6, 0.34), (-0.6, 0.34), (-0.36, 0)]
    p.add(side, *[prism([(k * W + a, -D - o) for a, o in tab[::-1]], 0.05, 2.35) for k in along], *[prism([(W + o, k * D + a) for a, o in tab[::-1]], 0.05, 2.35) for k in across], name="Body_Edges")
    p.add(M["slot"], *[box(0.92, 0.2, 2.2, k * W, D - 0.094, 1.35) for k in along], *[box(0.2, 0.92, 2.2, -W + 0.094, k * D, 1.35) for k in across], name="Body_Slots")
    p.add(M["slot"], pit, name="Holes")


def bb_holes(limit, rails):
    out = []
    for c in range(60):
        x = -29.5 + c
        if abs(x) <= limit + 1e-6:
            out += [(x, s * y) for s in (-1, 1) for y in (1.5, 2.5, 3.5, 4.5, 5.5)]
            if rails and (c - round(29.5 - limit)) % 6 != 5:      # groups of five, counted from the first column of this board
                out += [(x + 0.5, s * y) for s in (-1, 1) for y in (7.5, 8.5)]      # half a step beside the columns, as on a real board
    return out


@builds("breadboard", "halfboard", "miniboard")
def bboard(k):
    p = part(k)
    lim, w, d, im, rails = {"breadboard": (29.5, 31, 10.5, "bb_full", True), "halfboard": (14.5, 16, 10.6, "bb_half", True), "miniboard": (8.5, 10, 6.5, "bb_mini", False)}[k]
    holes = bb_holes(lim, rails)
    if k == "miniboard":                              # 17 columns; the editor draws them half a step to the side, where its grid of holes is
        holes = [(x + 0.5, y) for x, y in holes if x < 8]
    breadboard(p, holes, w, d, im, rails)
    return p


@builds("perfboard", "protoboard", "solderboard")
def proto(k):
    p = part(k)
    w, d, nx, ny, base = {"solderboard": (20, 11, 19, 9, (0.62, 0.46, 0.2)), "perfboard": (15, 9.5, 14, 8, (0.5, 0.3, 0.12)), "protoboard": (16, 10, 14, 8, (0.015, 0.12, 0.36))}[k]
    z = 0.35                                          # lies flat on the bench on its solder points
    mat = material(k + "_Board", base, 0, 0.5)
    p.add(mat, prism(round_rect(w, d, 0.3), z - 0.2, z, 0.03, 1))
    if k == "solderboard":
        for x in off(nx, 1.0):
            p.add(M["copper"], *[slab(0.5, 3.6, z, z + 0.012, x, s * 2.5) for s in (-1, 1)])
        p.add(M["copper"], *[slab(18.6, 0.5, z, z + 0.012, 0, s * 4.95) for s in (-1, 1)])
    pads, holes = [], []
    for x in off(nx, 1.0):
        for y in off(ny, 1.0):
            if k == "solderboard" and abs(y) < 0.5:
                continue
            pads.append(lathe([(0.33, z), (0.31, z + 0.022), (0.16, z + 0.022)], x, y, 0, seg=14, close=False))
            holes.append(lathe([(0.165, z + 0.021), (0, z + 0.021)], x, y, 0, seg=10))
    p.add(M["copper" if k == "perfboard" else "gold" if k == "protoboard" else "tin"], *pads)
    p.add(M["slot"], *holes, *[lathe([(0.26, z + 0.012), (0, z + 0.012)], a * (w / 2 - 0.5), b * (d / 2 - 0.5), 0, seg=18) for a in (-1, 1) for b in (-1, 1)])
    p.add(M["tin"], *[lathe([(0.42, z), (0.4, z + 0.014), (0.25, z + 0.014)], a * (w / 2 - 0.5), b * (d / 2 - 0.5), 0, seg=20, close=False) for a in (-1, 1) for b in (-1, 1)])
    p.add(M["ink"], text({"solderboard": "SOLDERABLE BREADBOARD", "perfboard": "PERFBOARD 2.54 mm", "protoboard": "PROTOTYPE BOARD"}[k], 0.4, 0, d / 2 - 0.42 if k != "solderboard" else 0, z + 0.006))
    if k == "protoboard":
        p.add(M["ink"], *[text(str(i + 1), 0.24, x, -d / 2 + 0.55, z + 0.006) for i, x in enumerate(off(nx, 1.0))], *[text("ABCDEFGH"[i], 0.26, s * (nx / 2 + 0.3), y, z + 0.006) for i, y in enumerate(off(ny, 1.0)[::-1]) for s in (-1, 1)])
    return p


# ------------------------------------------------------------------ sensors and radio modules
@builds("pir", "hcsr501")
def pir(k):
    p = module(k)
    y, z = -1.18 if k == "pir" else -1.15, ZT
    r = 1.12 if k == "pir" else 1.36
    dome = material("Fresnel", (0.86, 0.87, 0.87), 0, 0.32)
    p.add(M["white"], box(2 * r + 0.24, 2 * r + 0.16, 0.34, 0, y, z + 0.17, 0.08, 2))
    # the lens is a dome of small flat panes
    prof = [(r, z + 0.34), (r, z + 0.62)] + [(r * math.cos(math.radians(a)), z + 0.62 + r * 0.95 * math.sin(math.radians(a))) for a in (18, 36, 54, 72)] + [(0, z + 0.62 + r * 0.95)]
    shell = lathe(prof, 0, y, 0, seg=14)
    bmesh.ops.inset_individual(shell, faces=[f for f in shell.faces if len(f.verts) >= 4 and f.normal.z > -0.5], thickness=0.028, depth=0.022)
    p.add(dome, shell)
    return p


@builds("ir")
def ir(k):
    p = module(k)
    for x, m in ((-0.62, "clear"), (0.62, "smoke")):
        p.add(M[m], move(lathe([(0, 0), (0.5, 0), (0.52, 0.05), (0.52, 0.22), (0.44, 0.24), (0.44, 0.95), (0.38, 1.15), (0.22, 1.3), (0, 1.35)], seg=26), (x, -0.62, ZT + 0.5), rx=90))
        p.add(M["tin"], *[tube([(x + s * 0.2, -0.6, ZT + 0.5), (x + s * 0.2, -0.45, ZT + 0.5), (x + s * 0.2, -0.45, ZT)], 0.045, 6, 0.08) for s in (-1, 1)])
    p.add(M["black"], box(0.1, 1.0, 0.8, 0, -1.15, ZT + 0.4, 0.02, 1))
    return p


@builds("sound")
def sound(k):
    p = module(k)
    x, y, z = 0, -1.05, ZT
    p.add(M["brushed"], move(lathe([(0, 0), (0.74, 0), (0.78, 0.04), (0.78, 0.82), (0.72, 0.9), (0.62, 0.9)], seg=36, close=False), (x, y, z + 0.05)))
    p.add(M["rubber"], lathe([(0.64, z + 0.92), (0, z + 0.93)], x, y, 0, seg=30))
    p.add(M["slot"], *[cyl(0.07, 0.01, x + 0.26 * math.cos(a), y + 0.26 * math.sin(a), z + 0.93, seg=8) for a in [math.tau * i / 6 for i in range(6)]])
    return p


@builds("soil")
def soil(k):
    p = module(k)
    for s in (-1, 1):
        q = [(s * 0.82 + a, b) for a, b in ((-0.42, -1.66), (-0.42, -3.75), (0, -4.14), (0.42, -3.75), (0.42, -1.66))]
        p.add(M["fr4"], prism(q, ZT - 0.2, ZT - 0.003))
        p.add(M["gold"], prism([(s * 0.82 + (a - s * 0.82) * 0.84, b * 0.985) for a, b in q], ZT - 0.21, ZT + 0.006))
    return p


@builds("hall")
def hall(k):
    p = module(k)
    a = 0.52
    q = [(-a, -0.25), (a, -0.25), (a, 0.08), (0.3, 0.26), (-0.3, 0.26), (-a, 0.08)]
    p.add(M["epoxy"], move(prism(q, 0, 0.95, 0.03, 1), (0.0, -0.95, ZT + 0.45)))
    p.add(M["laser"], text("44E", 0.34, 0, -1.204, ZT + 0.98, "front"), text("938", 0.22, 0, -1.204, ZT + 0.68, "front"))
    p.add(M["tin"], *[box(0.1, 0.09, 0.5, x, -0.95, ZT + 0.22) for x in (-0.3, 0, 0.3)])
    joints(p, [(x, -0.95) for x in (-0.3, 0, 0.3)], ZT, 0.12)
    return p


@builds("captouch", "nrf24", "hc05")
def plain(k):
    p = module(k)
    if k == "hc05":
        p.add(M["laser"], text("HC-05", 0.34, 0.28, -0.98, ZT + 0.334, wide=1.4))
    return p


@builds("rfid")
def rfid(k):
    p = module(k)
    return p


@builds("mq2", "mq135")
def mq2(k):
    p = module(k)
    x, y, z = -0.5, -1.02, ZT
    p.add(M["black"], cyl(1.38, 0.26, x, y, z, seg=40, b=0.04))
    p.add(M["brushed"], lathe([(1.3, z + 0.26), (1.3, z + 0.7), (1.24, z + 0.74)], x, y, 0, seg=40, close=False), lathe([(1.24, z + 1.62), (1.24, z + 1.72), (1.12, z + 1.82), (0.86, z + 1.84)], x, y, 0, seg=40, close=False))
    mesh = material("Wire_Mesh", (0.5, 0.5, 0.52), 0.7, 0.4, image="mesh")
    side = lathe([(1.22, z + 0.72), (1.22, z + 1.64)], x, y, 0, seg=40, uv=True, close=False)
    top = lathe([(0.9, z + 1.82), (0, z + 1.86)], x, y, 0, seg=40, close=False)
    lay_over(top, (x - 1.3, y - 1.3, x + 1.3, y + 1.3))
    la = side.loops.layers.uv.verify()
    for f in side.faces:
        for lo in f.loops:
            lo[la].uv = (lo[la].uv.x * 3, lo[la].uv.y * 0.35)
    p.add(mesh, side, top, name="Mesh")
    return p


@builds("dht11")
def dht11(k):
    p = module(k)
    y, z = -1.02, ZT
    blue = material("DHT_Blue", (0.05, 0.3, 0.6), 0, 0.45)
    p.add(blue, box(2.5, 1.1, 0.5, 0.55, y, z + 0.27, 0.05, 1), *frame((2.5, 1.36), (2.3, 1.16), y, z + 0.02, z + 0.95, 0.55, 0.05))
    # the grille on top: real slots between bars
    p.add(M["slot"], slab(2.3, 1.16, z + 0.5, z + 0.56, 0.55, y))
    p.add(blue, *[box(0.09, 1.2, 0.3, 0.55 + a, y, z + 0.82, 0.015, 1) for a in off(8, 0.29)], *[box(2.34, 0.08, 0.26, 0.55, y + a, z + 0.8, 0.015, 1) for a in (-0.29, 0, 0.29)])
    return p


@builds("bmp280", "bmp390")
def bmp280(k):
    p = module(k)
    p.add(M["fr4"], slab(1.0, 0.86, ZT, ZT + 0.06, 0, -0.85))
    p.add(M["steel"], box(0.94, 0.8, 0.3, 0, -0.85, ZT + 0.2, 0.05, 2))
    p.add(M["slot"], cyl(0.06, 0.01, 0.26, -0.62, ZT + 0.345, seg=12))
    p.add(M["inkd"], text("BMP390" if k == "bmp390" else "BMP280", 0.17, 0, -0.92, ZT + 0.354, bold=False))
    return p


@builds("hcsr04")
def hcsr04(k):
    p = stand(part(k), k, 0.45, 0.45)
    mesh = material("Wire_Mesh", (0.5, 0.5, 0.52), 0.7, 0.4, image="mesh")
    for x in (-2.75, 2.75):
        y = 2.05
        p.add(M["brushed"], lathe([(1.62, 0.02), (1.66, 0.06), (1.66, 0.2), (1.56, 0.26), (1.56, 2.1), (1.5, 2.2), (1.36, 2.2), (1.3, 2.12)], x, y, 0, seg=48, close=False))
        top = lathe([(1.32, 2.12), (0, 2.12)], x, y, 0, seg=40, close=False)
        lay_over(top, (x - 1.4, y - 1.4, x + 1.4, y + 1.4))
        p.add(mesh, top, name="Mesh")
        p.add(M["ink"], text("T" if x < 0 else "R", 0.4, x + (1.35 if x < 0 else -1.35), 0.4, 0.004))
    return p


@builds("ds3231")
def ds3231(k):
    p = module(k)
    y, z = -1.2, ZT
    p.add(M["black"], *[tube([(1.12 * math.cos(math.radians(a)), y + 1.0 * math.sin(math.radians(a)), z + 0.14) for a in range(s, s + 121, 10)], 0.13, 6, 0) for s in (-60, 120)], slab(2.1, 1.5, z, z + 0.08, 0, y))
    p.add(M["nickel"], lathe([(0, z + 0.08), (0.9, z + 0.08), (0.93, z + 0.12), (0.93, z + 0.34), (0.88, z + 0.38), (0, z + 0.38)], 0, y, 0, seg=44))
    p.add(M["dark"], text("+", 0.4, 0, y + 0.45, z + 0.384), text("CR2032", 0.34, 0, y + 0.02, z + 0.384), text("3V", 0.3, 0, y - 0.45, z + 0.384))
    p.add(M["steel"], *[box(0.5, 0.42, 0.06, s * 1.36, y, z + 0.05, 0.01, 1) for s in (-1, 1)], tube([(1.4, y, z + 0.07), (1.12, y, z + 0.5), (0.55, y, z + 0.42)], fillet=0.12, flat=(0.4, 0.05)))
    return p


@builds("microsd")
def microsd(k):
    p = module(k)
    y, z = -1.0, ZT
    p.add(M["steel"], box(2.3, 1.7, 0.36, 0.1, y, z + 0.19, 0.04, 1))
    p.add(M["slot"], *[box(0.5, 0.16, 0.01, 0.1 + a, y + 0.3, z + 0.374) for a in (-0.6, 0.6)], box(1.6, 0.02, 0.2, 0.1, y - 0.855, z + 0.2))
    p.add(M["black"], box(1.45, 0.62, 0.13, 0.1, y - 0.95, z + 0.2, 0.03, 1))
    p.add(M["ink"], text("32 GB", 0.2, 0.1, y - 1.05, z + 0.27))
    return p


def round_knob(p, x, y, z, r, h, on=None):
    pts = []
    for i in range(60):
        a = math.tau * i / 60
        q = r - (0.045 if i % 4 in (0, 1) else 0)
        pts.append((x + q * math.cos(a), y + q * math.sin(a)))
    p.add(M["black"], lathe([(r * 1.12, z), (r * 1.12, z + 0.14), (r * 1.02, z + 0.2)], x, y, 0, seg=36), prism(pts, z + 0.18, z + h - 0.1), lathe([(r * 0.95, z + h - 0.1), (r * 0.9, z + h), (0, z + h)], x, y, 0, seg=36, close=False), on=on)
    p.add(M["white"], box(0.1, r * 0.62, 0.02, x, y + r * 0.52, z + h + 0.004), on=on)


@builds("rotaryencoder", "rotary")
def rotary(k):
    p = module(k)
    y, z = -1.05, ZT
    if k == "rotaryencoder":
        p.add(M["green"], box(2.1, 1.85, 0.28, 0, y, z + 0.15, 0.04, 1))
        p.add(M["steel"], box(2.0, 1.8, 0.36, 0, y, z + 0.46, 0.05, 2), *[box(0.24, 0.05, 0.6, a * 0.6, y + s * 0.92, z + 0.32) for a in (-1, 1) for s in (-1, 1)])
        p.add(M["nickel"], cyl(0.48, 0.42, 0, y, z + 0.62, seg=28, b=0.04))
        round_knob(p, 0, y, z + 1.02, 0.86, 1.3)
    else:
        p.add(M["black"], cyl(1.12, 0.62, 0, y, z, seg=44, b=0.05))
        p.add(M["nickel"], cyl(0.44, 0.4, 0, y, z + 0.6, seg=28, b=0.04), prism([(a, y + b) for a, b in ngon(6, 0.6)], z + 0.62, z + 0.78, 0.02, 1))
        round_knob(p, 0, y, z + 0.96, 0.78, 1.15)
        p.add(M["ink"], *[text(str(i + 1), 0.3, 1.45 * math.sin(math.radians(a)), y + 1.45 * math.cos(math.radians(a)), z + 0.006) for i, a in enumerate((-105, -62, 62, 105))])
    return p


@builds("joystick")
def joystick(k):
    p = module(k)
    y, z = -1.05, ZT
    p.add(M["steel"], box(2.0, 2.0, 0.7, 0, y, z + 0.36, 0.07, 2), *[box(0.22, 0.06, 0.5, a, y + s * 1.02, z + 0.25) for a in (-0.7, 0.7) for s in (-1, 1)])
    p.add(M["green"], box(0.42, 1.5, 0.85, -1.2, y, z + 0.43, 0.05, 1))
    p.add(M["white"], cyl(0.3, 0.1, -1.44, y, z + 0.45, "X", 16))
    p.add(M["black"], lathe([(1.05, z + 0.72), (0.98, z + 0.95), (0.7, z + 1.22), (0.34, z + 1.36), (0.26, z + 1.42), (0.26, z + 1.9), (0.5, z + 1.98), (1.0, z + 2.02), (1.08, z + 2.1), (1.08, z + 2.24), (1.0, z + 2.34), (0.84, z + 2.36), (0.7, z + 2.3), (0, z + 2.24)], 0, y, 0, seg=44, close=False))
    return p


@builds("keypad44")
def keypad(k):
    p = part(k)
    cx, y0, y1 = -0.5, -5.35, 1.25
    cy = (y0 + y1) / 2
    z = 1.1
    sheet = material("Keypad_Print", (0.05, 0.05, 0.06), 0, 0.38, image="keypad")
    p.add(M["black"], prism(round_rect(7.7, 6.6, 0.3, cx, cy), z - 0.12, z))
    p.add(sheet, lay_over(face(round_rect(7.7, 6.6, 0.3, cx, cy), z + 0.003), (cx - 3.85, cy - 3.3, cx + 3.85, cy + 3.3)), name="Print")
    for c in range(4):
        for r in range(4):
            x, y = cx - 3.85 + 0.5 + (c + 0.5) * 6.7 / 4, cy + 3.3 - 0.4 - (r + 0.5) * 5.8 / 4
            dome = prism(round_rect(1.26, 1.08, 0.18, x, y), z, z + 0.075, 0.05, 2)
            p.add(sheet, lay_over(dome, (cx - 3.85, cy - 3.3, cx + 3.85, cy + 3.3)), name="Print")
    header(p, list(range(-4, 4)), 0, z - 0.12, body=0.7)
    return p


# ------------------------------------------------------------------ displays
@builds("lcd1602", "lcd2004", "lcd1602_3v3")
def lcd(k):
    p = stand(part(k), k)
    b = BOARDS[k]
    sw, sh, cy = (7.2, 2.45, 2.42) if k in ("lcd1602", "lcd1602_3v3") else (8.5, 3.55, 3.0)
    W, H = sw + 0.7, sh + 0.62
    p.add(M["black"], *frame((W, H), (sw, sh), cy, 0.0, 0.62, r=0.07))
    p.add(M["dark"], *[box(0.5, 0.12, 0.08, a, cy + s * (H / 2 + 0.03), 0.05) for a in off(4, W * 0.27) for s in (-1, 1)])
    screen(p, sw, sh, cy, 0.5)
    p.add(M["ink"], text("LCD 1602" if k in ("lcd1602", "lcd1602_3v3") else "LCD 2004", 0.26, 2.9 if k in ("lcd1602", "lcd1602_3v3") else 3.5, 0.4, 0.004))
    return p


@builds("oled096", "oled130", "tft24", "tft35", "nokia5110", "epaper")
def panel(k):
    p = stand(part(k), k)
    sw, sh, cy, rim, tag = {"oled096": (3.0, 1.55, 1.95, 0.3, "0.96 OLED"), "oled130": (3.1, 1.9, 2.15, 0.3, "1.3 OLED"), "tft24": (5.4, 3.9, 3.25, 0.32, "2.4 TFT SPI"), "tft35": (7.7, 5.3, 3.95, 0.4, "3.5 TFT TOUCH"),
                             "nokia5110": (3.2, 2.1, 2.2, 0.34, "PCD8544"), "epaper": (3.35, 2.25, 2.3, 0.34, "E-PAPER")}[k]
    W, H = sw + rim, sh + rim
    if k == "nokia5110":
        p.add(M["steel"], *frame((W + 0.3, H + 0.2), (sw, sh), cy, 0.0, 0.42, r=0.06))
        z = 0.36
    elif k == "epaper":
        p.add(M["white"], box(W, H + 0.1, 0.16, 0, cy, 0.09, 0.02, 1))
        z = 0.175
    else:
        p.add(M["gloss"], box(W, H + 0.12, 0.3, 0, cy, 0.16, 0.05, 2))
        z = 0.314
    screen(p, sw, sh, cy, z)
    top = cy + H / 2
    p.add(M["orange" if k == "epaper" else "brown"], slab(sw * 0.42, 0.34, 0.0, 0.07, 0, top + 0.12))
    if W > 5:
        p.add(M["ink"], text(tag, 0.24, W / 2 - 0.5, 0.42, 0.004, wide=1.3))
    return p


@builds("seg4")
def seg4(k):
    p = stand(part(k), k)
    p.add(M["white"], box(12.0, 3.6, 0.5, 0, 2.85, 0.26, 0.06, 2))
    p.add(M["gloss"], prism(round_rect(11.86, 3.46, 0.06, 0, 2.85), 0.5, 0.56))
    screen(p, 11.4, 3.15, 2.85, 0.566)
    return p


@builds("matrix8x8")
def matrix(k):
    p = stand(part(k), k)
    p.add(M["white"], box(5.76, 5.76, 0.52, 0, 3.8, 0.27, 0.06, 2))
    p.add(M["gloss"], prism(round_rect(5.6, 5.6, 0.06, 0, 3.8), 0.52, 0.58))
    screen(p, 5.4, 5.4, 3.8, 0.586, (28 / 256, 4 / 160, 180 / 256, 156 / 160))
    return p


@builds("neopixel")
def neopixel(k):
    p = part(k)
    p.at = Matrix.Translation((0, -0.05, 2.9)) @ Matrix.Rotation(math.radians(90), 4, "X")
    pcb(p, k, 0.0, 0.1)
    for x in off(8, 1.32):
        p.add(M["white"], *frame((0.94, 0.94), (0.72, 0.72), 0, 0.0, 0.28, x, 0.03))
        p.add(M["neo"], lathe([(0.37, 0.05), (0.36, 0.2), (0, 0.22)], x, 0, 0, seg=24))
    p.add(M["epoxy"], *[box(0.18, 0.3, 0.12, x, -0.0, 0.06) for x in off(7, 1.32)])
    p.at = Matrix.Identity(4)
    for x, m in ((-1, "red"), (0, "black"), (1, "green")):
        p.add(M[m], tube([(x, 0.1, 2.35), (x, 0.12, 1.7), (x, 0, 1.2), (x, 0, 0.75)], 0.13, 10, 0.3))
    p.add(M["black"], box(3.0, 0.62, 0.72, 0, 0, 0.62, 0.06, 1))
    p.add(M["gold"], *[pin(x, 0, 0, 0.3) for x in (-1, 0, 1)])
    return p


# ------------------------------------------------------------------ boards you program
def female(p, xs, y, z0, z1):
    """black socket strip with a real opening over every pin"""
    lo, hi = min(xs), max(xs)
    p.add(M["black"], slab(hi - lo + 1.0, 1.0, z0, z1 - 0.12, (lo + hi) / 2, y, 0.03, 1))
    edges = [lo - 0.5] + [(a + b) / 2 for a, b in zip(xs, xs[1:])] + [hi + 0.5]
    for x, a, b in zip(xs, edges, edges[1:]):
        p.add(M["black"], *[slab(b - a + 0.001, 0.3, z1 - 0.13, z1, (a + b) / 2, y + s * 0.35) for s in (-1, 1)], slab(x - 0.2 - a, 0.42, z1 - 0.13, z1, (a + x - 0.2) / 2, y), slab(b - x - 0.2, 0.42, z1 - 0.13, z1, (b + x + 0.2) / 2, y))
        p.add(M["slot"], slab(0.4, 0.4, z1 - 0.13, z1 - 0.11, x, y))
        p.add(M["gold"], slab(0.06, 0.3, z1 - 0.12, z1 - 0.05, x - 0.15, y), slab(0.06, 0.3, z1 - 0.12, z1 - 0.05, x + 0.15, y))


@builds("arduino", "m2560", "leonardo")
def shield_board(k):
    p = part(k)
    zt = 0.62 if k == "arduino" else 0.92
    b = pcb(p, k, zt, 0.24)
    top = min(v[2] for v in p.pins.values())
    for s in (-1, 1):
        row = sorted(q[0] for q in b["pins"] if q[1] * s > 0)
        groups = [[row[0]]]
        for x in row[1:]:
            (groups.append([x]) if x - groups[-1][-1] > 2.9 else groups[-1].append(x))
        for g in groups:
            female(p, g, next(q[1] for q in b["pins"] if q[1] * s > 0), zt, top - 0.02)
    foot = b["holes"] if k == "arduino" else [(a * (b["w"] / 2 - 1.2), c * (b["d"] / 2 - 1.0), 0) for a in (-1, 1) for c in (-1, 1)]
    p.add(M["black"], *[cyl(0.42, zt - 0.24, x, y, 0, seg=16, b=0.04) for x, y, _ in foot])
    return p


@builds("nano", "esp32", "esp8266", "pico")
def slim_board(k):
    p = part(k)
    sx, sy = FIT[k]
    p.scale = (1 / sx, 1 / sy, 1)
    zt = 1.0
    b = pcb(p, k, zt, 0.18)
    for s in (-1, 1):
        xs = [q[0] for q in b["pins"] if q[1] * s > 0]
        y = next(q[1] for q in b["pins"] if q[1] * s > 0)
        p.add(M["black"], *[prism([(x + a, y + c) for a, c in ((-0.5, -0.24), (-0.4, -0.32), (0.4, -0.32), (0.5, -0.24), (0.5, 0.24), (0.4, 0.32), (-0.4, 0.32), (-0.5, 0.24))], zt, zt + 0.36) for x in xs])
        p.add(M["black"], *[prism([(x + a, y + c) for a, c in ((-0.5, -0.24), (-0.4, -0.32), (0.4, -0.32), (0.5, -0.24), (0.5, 0.24), (0.4, 0.32), (-0.4, 0.32), (-0.5, 0.24))], 0.12, zt - 0.18) for x in xs])
        p.add(M["gold"], *[box(0.2, 0.2, 1.0, x, y, 1.84, 0.04, 1) for x in xs])
    return p


@builds("jumpers")
def jumpers(k):
    p = part(k)
    for i, m in enumerate(("red", "yellow", "green", "blue")):
        x = 3.5 - i
        h = 2.75 - i * 0.2
        p.add(M[m], tube(curve([(-x, 0, 1.0), (-x, 0, 1.35), (-x * 0.72, 0, h - 0.12), (0, 0, h), (x * 0.72, 0, h - 0.12), (x, 0, 1.35), (x, 0, 1.0)], 6), 0.15, 10, 0))
        for s in (-1, 1):
            p.add(M["black"], box(0.42, 0.42, 0.85, s * x, 0, 0.72, 0.05, 2), cyl(0.18, 0.16, s * x, 0, 1.12, seg=12))
            p.add(M["gold"], pin(s * x, 0, 0, 0.32, 0.18))
    return p


@builds("cable")
def cable(k):
    """only a picture: the editor draws the jumper cable itself, with the same plugs (plugGeo in web/js/main.js)"""
    p = Part("JumperCable", k, {})
    for m, z, pts in (("green", 0.42, [(-2.3, -1.9), (-1.6, -0.7), (0, 0), (1.6, 0.7), (2.3, 1.9)]),
                      ("red", 0.96, [(-2.3, 1.9), (-1.6, 0.7), (0, 0), (1.6, -0.7), (2.3, -1.9)])):
        path = curve([(x, y, z if abs(x) < 1 else 0.42) for x, y in pts], 12)
        p.add(M[m], tube(path, 0.27, 16, 0))
        for end, near in ((path[0], path[2]), (path[-1], path[-3])):
            turn = math.degrees(math.atan2(end.y - near.y, end.x - near.x))
            for mat, shape in (("black", [(0.31, -0.25), (0.4, -0.15), (0.4, 0.2), (0.35, 0.24), (0.35, 0.36), (0.42, 0.4), (0.42, 2.0), (0.36, 2.08)]),
                               ("nickel", [(0.13, 2.0), (0.13, 2.95), (0.07, 3.08)])):
                p.add(M[mat], move(lathe(shape, axis="X"), end, rz=turn))
    return p


# ------------------------------------------------------------------ power
@builds("battery")
def battery(k):
    """the same battery as on the home page (web/landing/js/bench.js): it lies on the table with its snap cap
    towards the board, and a red and a black wire leave the cap"""
    p = part(k)
    Y = -5.0                                          # the middle of its body; the wires reach back past it
    G = 1.7                                           # the gap between the battery and its cap, where the terminals show
    p.add(material("Battery_Body", (0.0185, 0.0212, 0.0242), 0, 0.45), box(13, 10, 6.6, -9.5 - G, Y, 3.3, 0.5, 4))
    p.add(material("Battery_Band", (1.0, 0.584, 0.0212), 0.25, 0.35), box(4.4, 10.02, 6.62, -2.2 - G, Y, 3.31, 0.5, 4))      # a yellow end with a slight metallic shine: more metal turns it mustard
    # the print on top is a picture, in the site's own typeface
    label = bmesh.new()
    la = label.loops.layers.uv.new("UVMap")
    f = label.faces.new([label.verts.new((-11.9 + 4.3 * x, Y + 4.3 * y, 6.606)) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    for lo, uv in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
        lo[la].uv = uv
    p.add(material("Battery_Label", (1, 1, 1), 0, 0.45, image="battery_label"), label)
    # a black + and a black - on the yellow end, each in a black ring and next to its own terminal
    sx = -2.2 - G
    ink = material("Battery_Body", (0.0185, 0.0212, 0.0242), 0, 0.45)
    p.add(ink, *[lathe([(0.5, 6.6), (0.56, 6.6), (0.56, 6.65), (0.5, 6.65), (0.5, 6.6)], sx, Y + s * 2.45, 0, seg=56, close=False) for s in (-1, 1)], name="Signs")
    p.add(ink, *[box(w, d, 0.06, sx, Y + s * 2.45, 6.62) for s, w, d in ((1, 0.8, 0.15), (1, 0.15, 0.8), (-1, 0.15, 0.8))], name="Signs")
    # the logo of the site on both long sides. The print wraps around the battery: upright in front, upside down at the back, like the 9 V seen from there
    logo = bmesh.new()
    la = logo.loops.layers.uv.new("UVMap")
    for s in (-1, 1):
        f = logo.faces.new([logo.verts.new((-11.9 - s * u * 4.75, Y + s * 5.006, 3.3 + v * 2.09)) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
        for lo, uv in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1)) if s < 0 else ((1, 1), (0, 1), (0, 0), (1, 0))):
            lo[la].uv = uv
    p.add(material("Battery_Side", (1, 1, 1), 0, 0.45, image="battery_side"), logo)

    # the snap cap: hard black plastic with round, notched ends. It is drawn lying flat, contacts down, then stood up against the battery
    plastic = material("Snap_Plastic", (0.016, 0.016, 0.018), 0, 0.4)
    E, R = 2.15, 2.65                                 # where the round ends are centred, and their radius

    def outline(cut, waist):
        pts = []
        for s in (1, -1):                             # right end going up, then left end coming down
            for d in range(-90, 91, 2):
                r = R - (cut if 32 <= abs(d) <= 62 else 0)
                a = math.radians(d)
                pts.append((s * (E + r * math.cos(a)), s * r * math.sin(a)))
            side = [(1.45, R), (1.4, R - waist)]
            side += [(-1.4, R - waist), (-1.45, R)]
            pts += [(s * x, s * y) for x, y in side]
        return pts
    face = Matrix(((0, 0, 1, 0), (1, 0, 0, Y), (0, 1, 0, 3.3), (0, 0, 0, 1)))      # its back looks along +x
    cap = [prism(outline(0.42, 0.14), 0.0, 0.86, 0.04, 2), prism(outline(0.0, 0.05), 0.84, 1.2, 0.08, 3)]
    # the metal in the gap. On the cap: six-sided for +, round for -. On the battery it is the other way round
    turned = [
        ([(0, 0.05), (1.5, 0.05), (1.5, -0.1), (1.3, -0.16), (1.42, -0.8), (1.6, -1.0), (1.58, -1.12), (1.44, -1.14), (1.22, -0.98), (1.15, -0.5), (0, -0.5)], 2.45, 6),
        ([(0, 0.05), (1.6, 0.05), (1.6, -0.1), (1.24, -0.16), (1.12, -0.3), (1.12, -1.05), (1.0, -1.15), (0, -1.15)], -2.45, 40),
        ([(0, -G - 0.05), (1.5, -G - 0.05), (1.5, -G + 0.12), (1.0, -G + 0.18), (0.94, -G + 0.5), (1.0, -G + 0.9), (0, -G + 0.95)], 2.45, 40),
        ([(0, -G - 0.05), (1.7, -G - 0.05), (1.7, -G + 0.12), (1.36, -G + 0.18), (1.42, -G + 0.62), (1.56, -G + 0.78), (1.42, -G + 0.86), (1.2, -G + 0.7), (0, -G + 0.6)], -2.45, 6),
    ]
    metal = [lathe(prof, y, 0, 0, seg=seg) for prof, y, seg in turned]
    for bm in cap + metal:
        bm.transform(face)
    p.add(plastic, *cap, name="Snap")
    p.add(M["nickel"], *metal)

    # a thin red and a thin black wire leave its long side, each next to its own terminal, and sweep over to where the jumper wires carry on
    def bezier(a, b, c, d, n=40):
        a, b, c, d = map(Vector, (a, b, c, d))
        return [a * (1 - t) ** 3 + b * 3 * t * (1 - t) ** 2 + c * 3 * t * t * (1 - t) + d * t ** 3 for t in (i / n for i in range(n + 1))]
    way = Vector((1.7, 0, 0.5)).normalized()
    middle = Vector((2.3, Y + 9.8, 6.9)) + way * 2.3
    for n_, side, mat in (("pos", 1, material("Lead_Red", (0.584, 0.03, 0.0137), 0, 0.45)), ("neg", -1, material("Lead_Black", (0.0194, 0.0212, 0.0252), 0, 0.45))):
        tip = middle + Vector((0, side * 0.95, 0))
        a = Vector((0.5, Y + side * 1.1, 3.3 + R - 0.5))
        p.add(mat, tube(bezier(a, a + Vector((0, 1.2, 4.6)), tip - way * 4.2 + Vector((0, -1.5, 0.9)), tip), 0.24, 12, 0))
        p.nodes[f"Battery9V_{n_}"].location = tip
    return p


@builds("aabattery")
def aabattery(k):
    p = part(k)
    z0 = 0.9
    p.add(M["black"], slab(12.5, 4.5, z0, z0 + 0.22, 0, 0, 0.08, 2), *frame((12.5, 4.5), (12.0, 4.06), 0, z0 + 0.1, z0 + 1.75, r=0.09), slab(11.9, 0.16, z0 + 0.2, z0 + 1.0, 0, 0, 0.04, 1))
    wrap = material("AA_Wrap", (0.1, 0.1, 0.1), 0.2, 0.32, image="aa_wrap")
    r, z = 0.96, z0 + 1.22
    for s in (-1, 1):
        y = s * 1.03
        body = lathe([(r, -5.0), (r, 4.9)], seg=36, uv=True, close=False, start=math.pi / 2, axis="Z")
        la = body.loops.layers.uv.verify()
        for f in body.faces:                          # the label runs along the cell
            for lo in f.loops:
                u, v = lo[la].uv
                lo[la].uv = (v, 1 - u)
        turn = 0 if s < 0 else 180
        for m, bm in ((wrap, body), (M["nickel"], lathe([(0, -5.08), (0.86, -5.08), (r, -5.0)], seg=36, close=False)),
                      (M["nickel"], lathe([(r, 4.9), (0.88, 4.98), (0.4, 5.0), (0.36, 5.05), (0.36, 5.24), (0.3, 5.3), (0, 5.3)], seg=36, close=False))):
            p.add(m, move(move(bm, ry=90), (0, y, z), rz=turn), name="Cells" if m is wrap else None)
        e = -1 if s < 0 else 1
        p.add(M["nickel"], move(helix(0.52, 0, 0.72, 4, 0.05, axis="X"), (e * 5.86, y, z), rz=0 if e < 0 else 180), box(0.06, 1.2, 1.2, e * 5.95, y, z - 0.1, 0.02, 1), box(0.06, 1.2, 1.2, -e * 5.95, y, z - 0.1, 0.02, 1), tube([(-e * 5.92, y, z), (-e * 5.3, y, z)], 0.28, 10, 0))
    for x, m in ((1, "red"), (-1, "black")):
        p.add(M[m], tube([(x * 1.0, -2.2, z0 + 0.5), (x * 1.0, -2.62, z0 + 0.35), (x, -2.55, 0.45), (x, -0.35, 0.4), (x, 0, 0.35), (x, 0, 0.12)], 0.13, 10, 0.25))
    p.add(M["tin"], *[cyl(0.09, 0.2, x, 0, 0, seg=10) for x in (-1, 1)])
    p.add(M["ink"], text("2 x AA  3V", 0.42, 3.6, -2.255, z0 + 0.95, "front"))
    return p


def bench(k):
    p = part(k)
    amps = k == "isource"
    case = material("ISRC_Case" if amps else "PSU_Case", (0.5, 0.42, 0.3) if amps else (0.3, 0.33, 0.37), 0.1, 0.5)
    p.add(case, box(15, 9.85, 5.9, 0, 0.08, 3.55, 0.28, 3))
    p.add(M["dark"], *[slab(0.12, 5.6, 6.495, 6.505, x, 1.3) for x in off(14, 0.36)] if not amps else [text("\u2191", 3.4, -3.4, 1.0, 6.506)])
    p.add(M["slot"], *[box(0.01, 5.0, 0.16, s * 7.503, 0.8, 1.8 + i * 0.42) for s in (-1, 1) for i in range(6)])
    p.add(M["rubber"], *[cyl(0.6, 0.62, a * 6.2, b * 3.8, 0, seg=24, b=0.1) for a in (-1, 1) for b in (-1, 1)])
    p.add(M["epoxy"], move(prism(round_rect(14.1, 5.2, 0.3, 0, 3.55), 4.83, 5.02, 0.05, 2), rx=90))
    p.add(M["gloss"], move(prism(round_rect(6.9, 3.05, 0.18, -3.2, 3.85), 5.0, 5.09, 0.04, 2), rx=90))
    p.add(material("PSU_Screen", (0.01, 0.05, 0.02), 0, 0.3), move(prism(round_rect(6.4, 2.6, 0.05, -3.2, 3.85), 5.08, 5.14), rx=90))
    # the round control with its pointer and scale
    kx, kz = 3.6, 3.75
    p.add(M["black"], move(lathe([(1.12, 0), (1.12, 0.2), (0.98, 0.26), (0.92, 0.95), (0.84, 1.04), (0, 1.04)], seg=44), (kx, -5.0, kz), rx=90))
    p.add(M["white"], box(0.12, 0.02, 0.55, kx, -6.05, kz + 0.5), *[move(box(0.05, 0.012, 0.22, 0, 0, 1.45), (kx, -5.024, kz), ry=a) for a in range(-135, 136, 27)])
    p.add(M["ink"], text("AMPS" if amps else "VOLTS", 0.46, kx, -5.024, 1.75, "front"), text("CURRENT SOURCE" if amps else "DC POWER SUPPLY", 0.5, -3.2, -5.024, 1.6, "front"))
    p.add(M["green"], box(0.75, 0.2, 0.5, 6.1, -5.1, 1.6, 0.06, 2))
    p.add(M["led_g"], cyl(0.13, 0.1, 6.1, -5.1, 2.4, "Y", 14))
    for x, m, sign in ((3, "red", "+"), (6, "black", "\u2212")):
        prof = [(0.8, 6.5), (0.8, 6.66), (0.55, 6.7), (0.55, 7.0)]
        flute = [(x + (0.7 - (0.05 if i % 3 == 0 else 0)) * math.cos(math.tau * i / 36), -2.5 + (0.7 - (0.05 if i % 3 == 0 else 0)) * math.sin(math.tau * i / 36)) for i in range(36)]
        p.add(M[m], lathe(prof, x, -2.5, 0, seg=32), prism(flute, 6.95, 7.72), lathe([(0.68, 7.72), (0.6, 7.84), (0.34, 7.88)], x, -2.5, 0, seg=32, close=False))
        p.add(M["brass"], lathe([(0.34, 7.86), (0.34, 8.16), (0.28, 8.22), (0.2, 8.22), (0.18, 8.0), (0, 8.0)], x, -2.5, 0, seg=20, close=False))
        p.add(M["ink"], text(sign, 0.95, x, -4.05, 6.506))
    return p


B["supply"] = B["isource"] = bench


@builds("usbpower")
def usbpower(k):
    p = part(k)
    z0, z1 = 1.0, 4.7
    p.add(M["white"], slab(4.3, 2.7, z0, z1, 0, 0, 0.42, 4))
    p.add(M["light"], move(prism(round_rect(3.3, 2.6, 0.25, 0, 2.95), 1.345, 1.37, 0.0), rx=90))
    p.add(M["steel"], *[move(s, rx=90) for s in frame((1.95, 0.9), (1.75, 0.7), 3.35, 1.36, 1.42, r=0.02)])
    p.add(M["slot"], move(prism(round_rect(1.76, 0.72, 0.02, 0, 3.35), 1.36, 1.385), rx=90))
    p.add(M["blue"], box(1.5, 0.05, 0.24, 0, -1.4, 3.48))
    p.add(M["gold"], *[box(0.16, 0.02, 0.1, x, -1.43, 3.4) for x in off(4, 0.36)])
    p.add(M["led_g"], cyl(0.09, 0.03, 1.3, -1.36, 2.4, "Y", 12))
    p.add(M["inkd"], text("5V  2A", 0.42, -0.1, -1.374, 2.4, "front"), text("USB CHARGER", 0.4, 0, 0, z1 + 0.004))
    p.add(M["tin"], *[box(0.62, 1.0, 0.14, x, 1.8, 3.1, 0.05, 2) for x in (-0.6, 0.6)])
    for x, m in ((1, "red"), (-1, "black")):
        p.add(M[m], tube([(x * 0.6, 0, z0 + 0.05), (x * 0.6, 0, 0.8), (x, 0, 0.55), (x, 0, 0.18)], 0.15, 10, 0.2))
        p.add(M["tin"], cyl(0.1, 0.25, x, 0, 0, seg=10))
    return p


@builds("bbps")
def bbps(k):
    p = module(k)
    z = ZT
    comp(p, "jack", -2.0, -0.95, 0, dict(k=0.52), z)
    p.add(M["steel"], box(1.15, 0.9, 0.62, -0.05, -1.35, z + 0.32, 0.05, 1))
    p.add(M["slot"], box(0.9, 0.02, 0.4, -0.05, -1.812, z + 0.34))
    p.add(M["white"], box(0.7, 0.03, 0.1, -0.05, -1.82, z + 0.38))
    return p


@builds("relay")
def relay(k):
    p = part(k)
    pcb(p, k, ZT)
    xs = [q[0] for q in BOARDS[k]["pins"]]
    header(p, xs, 0, ZT - 0.2)
    joints(p, [(x, 0) for x in xs], ZT)
    x, y, z = 0.55, -1.6, ZT
    p.add(M["blue"], box(4.3, 2.3, 2.45, x, y, z + 1.24, 0.09, 2))
    p.add(M["ink"], text("5V RELAY", 0.42, x, y + 0.5, z + 2.472), text("SRD-05VDC-SL-C", 0.32, x, y - 0.02, z + 2.472, bold=False), text("10A 250VAC", 0.3, x, y - 0.52, z + 2.472, bold=False), text("SRD-05VDC", 0.42, x, y - 1.154, z + 1.5, "front"), text("10A 250VAC  10A 30VDC", 0.24, x, y - 1.154, z + 0.95, "front", bold=False))
    return p


@builds("l298n")
def l298n(k):
    p = part(k)
    pcb(p, k, ZT)
    xs = [q[0] for q in BOARDS[k]["pins"]]
    header(p, xs, 0, ZT - 0.2)
    joints(p, [(x, 0) for x in xs], ZT)
    x, y, z = 0.4, -1.95, ZT
    alu = material("Heatsink", (0.02, 0.021, 0.024), 0.6, 0.38)
    p.add(alu, slab(4.2, 0.3, z, z + 2.6, x, y, 0.02, 1), *[slab(0.12, 1.5, z, z + 2.6, x + a, y - 0.3, 0.02, 1) for a in off(9, 0.51)])
    p.add(M["epoxy"], box(3.2, 0.4, 1.75, x, y + 0.72, z + 1.35, 0.05, 1))
    p.add(M["laser"], text("L298N", 0.6, x, y + 0.924, z + 1.5, "back"))
    p.add(M["tin"], *[tube([(x + a, y + 0.7, z + 0.55), (x + a, y + 0.7, z + 0.28), (x + a, y + (0.95 if i % 2 else 0.6), z)], 0.05, 6, 0.05) for i, a in enumerate(off(15, 0.2))])
    p.add(M["steel"], cyl(0.26, 0.1, x, y + 0.95, z + 2.0, "Y", 18, 0.03))
    return p


@builds("transformer")
def transformer(k):
    p = part(k)
    zc = 3.0
    dark, light = M["dark"], M["steel"]
    n = 12
    for i, y in enumerate(off(n, 0.155)):             # stacked steel sheets
        m = light if i % 2 else dark
        e = 0.0 if i % 2 else 0.02
        w = 2.4 - e
        p.add(m, *[box(0.8, 0.156, 4.4 - e, s * (w - 0.4), y, zc, 0) for s in (-1, 1)], *[box(3.3, 0.156, 0.8 - e, 0, y, zc + s * 1.8, 0) for s in (-1, 1)])
    p.add(M["black"], *[box(3.24, 3.7, 0.16, 0, 0, zc + s * 1.34, 0.04, 1) for s in (-1, 1)], box(3.1, 1.9, 2.6, 0, 0, zc))
    p.add(M["tape"], box(2.95, 3.35, 1.2, 0, 0, zc + 0.62, 0.42, 3), )
    ridge = []
    for i in range(8):
        ridge.append(prism(round_rect(2.9 - 0.05, 3.3, 0.45), zc - 1.22 + i * 0.15, zc - 1.09 + i * 0.15, 0.05, 2))
    p.add(M["enamel"], *ridge)
    p.add(M["inkd"], text("230V : 12V", 0.36, 0, -1.68, zc + 0.68, "front"), text("50 Hz", 0.28, 0, -1.68, zc + 0.3, "front", bold=False))
    p.add(M["black"], slab(4.8, 2.4, 0.5, 0.8, 0, 0, 0.05, 1))
    p.add(M["tin"], *[pin(v[0], 0, 0, 0.55, 0.24) for v in p.pins.values()], *[tube([(v[0], -1.05, 0.62), (v[0], -1.35, 0.62), (v[0] * 0.75, -1.5, 1.5)], 0.06, 6, 0.1) for v in p.pins.values()])
    return p


# ------------------------------------------------------------------ things that move
@builds("motor")
def motor(k):
    p = part(k)
    fl = 2.92                                         # round can with two flat sides

    def out(r, f):
        return [(r * math.cos(math.radians(a)), max(-f, min(f, r * math.sin(math.radians(a))))) for a in range(0, 360, 6)]
    can = material("Motor_Can", (0.68, 0.69, 0.71), 1, 0.33)
    p.add(can, prism(out(3.92, fl), 3.25, 11.05, 0.32, 4), prism(out(3.98, fl + 0.06), 3.2, 3.5, 0.06, 2))
    p.add(M["dark"], *[box(1.1, 0.02, 0.34, a, s * (fl + 0.004), 9.7, 0.0) for a in (-1.5, 1.5) for s in (-1, 1)], *[move(box(1.2, 0.36, 0.02, 1.95, 0, 11.054), rz=a) for a in (0, 180)])
    p.add(M["white"], prism(out(3.86, fl - 0.05), 1.75, 3.24, 0.18, 3))
    p.add(M["brass"], cyl(0.62, 0.42, 0, 0, 11.4, seg=28, b=0.06))
    p.add(can, lathe([(1.28, 11.0), (1.28, 11.32), (1.16, 11.46), (0.62, 11.48)], seg=36, close=False))
    p.add(M["inkd"], text("DC MOTOR", 0.78, 0, -fl - 0.008, 7.6, "front"), text("3 - 9 V", 0.56, 0, -fl - 0.008, 6.5, "front", bold=False))
    p.add(M["inkr"], text("+", 0.9, -2.2, -fl + 0.03, 2.5, "front"))
    for s, m in ((-1, "red"), (1, "black")):
        p.add(M["copper"], box(0.62, 0.09, 0.95, s * 2.2, 0, 1.4, 0.03, 1))
        p.add(M["solder"], ball(0.24, s * 2.2, 0, 1.05, (1, 1, 0.8), 14))
        p.add(M[m], tube([(s * 2.2, 0, 1.0), (s * 2.0, 0, 0.45), (s * 1.0, 0, 0.4), (s * 1.0, 0, 0.0)], 0.14, 10, 0.3))
        p.add(M["tin"], pin(s * 1.0, 0, -1.0, 0.1, 0.17))
    ro = p.node("Motor_Rotor", (0, 0, 11.8), role="rotor")
    p.add(M["nickel"], cyl(0.2, 2.2, 0, 0, 11.6, seg=18, b=0.04), on=ro, name="Shaft")
    prop = material("Motor_Prop", (0.88, 0.32, 0.03), 0, 0.35)
    p.add(prop, lathe([(0.52, 13.0), (0.52, 13.72), (0.42, 13.9), (0, 13.96)], seg=28), on=ro, name="Prop")
    for i in range(3):
        b = bmesh.new()
        rows = []
        for t in range(9):
            r = 0.42 + 2.85 * t / 8
            w = 0.5 + 0.62 * math.sin(math.pi * min(1, 0.16 + 0.78 * t / 8)) if t < 8 else 0.34
            tw = math.radians(34 - 20 * t / 8)
            sec = [(-w, 0.0), (-w * 0.4, 0.09), (w * 0.4, 0.07), (w, 0.0), (w * 0.4, -0.035), (-w * 0.4, -0.02)]
            rows.append([b.verts.new((r, a * math.cos(tw) - c * math.sin(tw), 13.45 + a * math.sin(tw) * 0.62 + c * math.cos(tw))) for a, c in sec])
        for u, v in zip(rows, rows[1:]):
            for j in range(6):
                b.faces.new((u[j], u[(j + 1) % 6], v[(j + 1) % 6], v[j]))
        b.faces.new(rows[0])
        b.faces.new(rows[-1][::-1])
        bmesh.ops.recalc_face_normals(b, faces=b.faces)
        p.add(prop, move(b, rz=120 * i), on=ro, name="Prop")
    return p


@builds("servo")
def servo(k):
    p = part(k)
    W, L, y0 = 4.65, 8.74, 1.7
    yc, ys = y0 + L / 2, 8.115
    blue = material("Servo_Body", (0.015, 0.14, 0.48), 0, 0.28)
    p.add(blue, slab(W, L, 0.02, 1.48, 0, yc, 0.16, 3), slab(W, L, 1.54, 7.48, 0, yc, 0.12, 2), slab(W, L, 7.54, 8.94, 0, yc, 0.16, 3))
    p.add(M["slot"], slab(W - 0.14, L - 0.14, 1.4, 7.6, 0, yc))
    for s in (-1, 1):
        y = yc + s * (L / 2 + 0.95)
        rect = [(-W / 2, y - 1.0), (W / 2, y - 1.0), (W / 2, y + 1.0), (-W / 2, y + 1.0)]
        p.add(blue, holed(rect, (0, y + s * 0.1, 0.42), 5.95, 6.86))
        p.add(blue, *[box(0.24, 0.9, 0.7, a, y - s * 0.62, 5.7, 0.03, 1) for a in (-1.1, 1.1)])
    p.add(blue, cyl(W / 2 - 0.03, 1.5, 0, ys, 8.9, seg=48, b=0.1), cyl(1.05, 1.5, 0, ys - 2.25, 8.9, seg=32, b=0.1))
    p.add(M["steel"], *[cyl(0.24, 0.03, a * 1.85, yc + b * 3.9, 8.93, seg=14) for a in (-1, 1) for b in (-1,)])
    sticker = material("Servo_Label", (0.03, 0.03, 0.035), 0, 0.4)
    for s, f in ((-1, "left"), (1, "right")):
        p.add(sticker, box(0.012, L - 1.1, 3.3, s * (W / 2 + 0.004), yc, 4.4))
        p.add(M["ink"], text("MICRO SERVO", 0.86, s * (W / 2 + 0.014), yc, 5.2, f), text("9g   4.8 - 6 V", 0.6, s * (W / 2 + 0.014), yc, 4.05, f, bold=False))
        p.add(M["orange"], box(0.014, L - 1.1, 0.24, s * (W / 2 + 0.005), yc, 3.05))
    horn = p.node("Servo_Horn", (0, ys, 11.09), role="horn")
    h = material("Servo_Horn", (0.86, 0.86, 0.84), 0, 0.36)

    def arm(l, w0, w1):
        return [(0, -w0)] + [(l + w1 * math.sin(math.radians(a)), -w1 * math.cos(math.radians(a))) for a in range(0, 181, 18)] + [(0, w0)]
    p.add(h, prism([(a, ys + b) for a, b in arm(6.2, 1.0, 0.55)], 10.86, 11.34, 0.06, 2), prism([(-a, ys + b) for a, b in arm(4.2, 1.0, 0.55)][::-1], 10.86, 11.34, 0.06, 2), cyl(1.24, 0.86, 0, ys, 10.54, seg=36, b=0.1), on=horn, name="Arms")
    p.add(M["slot"], *[cyl(0.16, 0.012, d * (1.7 + i * 0.82), ys, 11.336, seg=12) for d, n in ((1, 6), (-1, 4)) for i in range(n)], lathe([(0.62, 11.405), (0, 11.405)], 0, ys, 0, seg=24), on=horn, name="Holes")
    p.add(M["nickel"], cyl(0.42, 0.07, 0, ys, 11.38, seg=24, b=0.03), on=horn, name="Screw")
    p.add(M["slot"], box(0.6, 0.09, 0.01, 0, ys, 11.452), box(0.09, 0.6, 0.01, 0, ys, 11.452), on=horn, name="Holes")
    p.add(M["nickel"], cyl(0.44, 0.4, 0, ys, 10.3, seg=24))
    p.add(M["black"], box(2.96, 0.98, 2.4, 0, 0, 1.25, 0.07, 2), box(1.5, 0.7, 0.62, 0, 1.75, 0.95, 0.08, 2))
    p.add(M["slot"], *[box(0.34, 0.02, 0.6, x, -0.496, 1.6) for x in (-1, 0, 1)])
    p.add(M["nickel"], *[box(0.2, 0.02, 0.4, x, -0.5, 1.55) for x in (-1, 0, 1)])
    for x, m in ((-1, "brown"), (0, "red"), (1, "orange")):
        p.add(M[m], tube(curve([(x, 0, 2.3), (x, 0.02, 2.66), (x * 0.85, 0.7, 2.75), (x * 0.45, 1.3, 1.7), (x * 0.32, 1.6, 1.0), (x * 0.32, 2.0, 0.95)], 6), 0.16, 10, 0))
    p.add(M["tin"], *[pin(x, 0, -1.0, 0.1, 0.17) for x in (-1, 0, 1)])
    return p


@builds("stepper")
def stepper(k):
    """the little silver 28BYJ-48 with its blue cap and five coloured wires"""
    p = part(k)
    z0 = 1.65
    r = 2.02
    can = M["brushed"]
    p.add(can, lathe([(0, z0), (r - 0.12, z0), (r, z0 + 0.1), (r, z0 + 1.9), (r + 0.06, z0 + 1.94), (r + 0.06, z0 + 2.06), (r - 0.05, z0 + 2.1), (0, z0 + 2.1)], 0, 0.1, 0, seg=52))
    for s in (-1, 1):
        ear = [(s * 1.7, -0.5), (s * 2.35, -0.42)] + [(s * (2.35 + 0.42 * math.sin(math.radians(a))), -0.42 * math.cos(math.radians(a))) for a in range(15, 180, 15)] + [(s * 2.35, 0.42), (s * 1.7, 0.5)]
        ear = [(a, b + 0.1) for a, b in (ear if s > 0 else ear[::-1])]
        p.add(can, holed(ear, (s * 2.32, 0.1, 0.19), z0 + 1.95, z0 + 2.05))
    p.add(M["sky"], box(2.0, 0.55, 1.5, 0, -1.92, z0 + 0.95, 0.07, 2))
    p.add(M["brass"], cyl(0.5, 0.18, 0, 0.75, z0 + 2.09, seg=28, b=0.03))
    p.add(M["nickel"], cyl(0.27, 1.25, 0, 0.75, z0 + 2.2, seg=24, b=0.04), *[box(0.02, 0.02, 0.02, 0, 0.75, z0 + 2.3)])
    p.add(M["dark"], *[box(0.36, 0.01, 0.8, 0, 0.75 + s * 0.268, z0 + 3.0) for s in (-1, 1)])
    p.add(M["inkd"], text("28BYJ-48", 0.56, 0, -0.35, z0 + 2.104), text("5V DC", 0.38, 0, -0.95, z0 + 2.104, bold=False))
    p.add(M["white"], box(4.98, 0.86, 0.86, 0, 0, 0.62, 0.06, 2))
    p.add(M["slot"], *[box(0.32, 0.01, 0.4, x, -0.434, 0.66) for x in off(5, 1.0)])
    p.add(M["gold"], *[pin(x, 0, 0, 0.25) for x in off(5, 1.0)])
    for x, m in zip(off(5, 1.0), ("red", "orange", "yellow", "sky", "brown")):
        p.add(M[m], tube(curve([(x * 0.34, -2.0, z0 + 0.35), (x * 0.4, -2.35, z0 + 0.05), (x * 0.8, -1.7, 1.25), (x, -0.62, 1.28), (x, 0, 1.0)], 6), 0.1, 8, 0))
    return p


@builds("bldc")
def bldc(k):
    p = part(k)
    z0 = 1.55
    p.add(M["epoxy"], *[move(holed([(0.2, -0.42), (2.5, -0.34), (2.7, -0.2), (2.7, 0.2), (2.5, 0.34), (0.2, 0.42)], (2.35, 0, 0.17), z0, z0 + 0.2), rz=a) for a in (45, 135, 225, 315)], cyl(1.5, 0.4, 0, 0, z0, seg=44, b=0.06))
    n = 12                                            # copper teeth seen under the bell
    p.add(M["copper"], *[move(box(0.7, 0.42, 0.42, 1.5, 0, z0 + 0.62, 0.12, 2), rz=i * 360 / n) for i in range(n)])
    p.add(M["dark"], cyl(1.2, 0.5, 0, 0, z0 + 0.4, seg=36))
    p.add(M["steel"], cyl(0.5, 2.3, 0, 0, z0 + 0.3, seg=28))
    bell = material("Bell", (0.42, 0.02, 0.025), 0.75, 0.3)
    ro = p.node("Bldc_Rotor", (0, 0, z0 + 0.62), role="rotor")
    p.add(bell, lathe([(2.0, z0 + 0.62), (2.28, z0 + 0.62), (2.3, z0 + 0.7), (2.3, z0 + 2.3), (2.18, z0 + 2.55), (1.9, z0 + 2.7)], seg=60, close=False), on=ro)
    p.add(M["brushed"], lathe([(2.302, z0 + 0.95), (2.31, z0 + 0.98), (2.31, z0 + 1.12), (2.302, z0 + 1.15)], seg=60, close=False), on=ro)
    p.add(M["slot"], lathe([(1.95, z0 + 2.4), (0, z0 + 2.4)], seg=36), lathe([(2.0, z0 + 0.64), (2.0, z0 + 1.4)][::-1], seg=36, close=False), on=ro)
    p.add(bell, *[move(prism([(0.4, -0.3), (1.98, -0.17), (1.98, 0.17), (0.4, 0.3)], z0 + 2.42, z0 + 2.72, 0.05, 2), rz=i * 60) for i in range(6)], cyl(0.8, 0.42, 0, 0, z0 + 2.42, seg=36, b=0.06), on=ro)
    p.add(M["nickel"], cyl(0.3, 1.5, 0, 0, z0 + 2.8, seg=24, b=0.05), prism(ngon(6, 0.52), z0 + 3.1, z0 + 3.4, 0.03, 2), on=ro)
    p.add(M["ink"], *[move(text("1000 KV", 0.5, 0, -2.316, z0 + 1.68, "front"), rz=a) for a in (0,)])
    for x, m in ((-1, "red"), (0, "yellow"), (1, "blue")):
        p.add(M[m], tube(curve([(x * 0.4, -1.4, z0 + 0.3), (x * 0.6, -2.1, z0 + 0.2), (x * 0.95, -2.05, z0 - 0.5), (x, -0.8, 1.05), (x, 0, 0.98), (x, 0, 0.75)], 6), 0.17, 10, 0))
        p.add(M["black"], cyl(0.24, 0.55, x, 0, 0.32, seg=16, b=0.04))
        p.add(M["gold"], cyl(0.15, 0.36, x, 0, 0, seg=14, b=0.04))
    return p


@builds("vibmotor")
def vibmotor(k):
    p = part(k)
    z0 = 0.62
    p.add(M["steel"], lathe([(0, z0), (1.18, z0), (1.25, z0 + 0.06), (1.25, z0 + 0.62), (1.18, z0 + 0.72), (0, z0 + 0.72)], 0, 0.02, 0, seg=48))
    p.add(M["white"], lathe([(1.02, z0 + 0.722), (1.0, z0 + 0.735), (0, z0 + 0.735)], 0, 0.02, 0, seg=40, close=False))
    p.add(M["inkd"], text("1027", 0.52, 0, 0.22, z0 + 0.739), text("3V", 0.4, 0, -0.38, z0 + 0.739))
    p.add(M["orange"], prism(round_rect(1.3, 0.6, 0.1, 0, -1.25), z0, z0 + 0.06))
    p.add(M["solder"], *[ball(0.13, s * 0.35, -1.36, z0 + 0.08, (1, 1, 0.6), 10) for s in (-1, 1)])
    for x, m in ((-1, "red"), (1, "blue")):
        p.add(M[m], tube(curve([(x * 0.35, -1.36, z0 + 0.1), (x * 0.55, -1.62, z0 + 0.1), (x * 1.0, -1.35, 0.5), (x, -0.4, 0.3), (x, 0, 0.3), (x, 0, 0.12)], 6), 0.085, 8, 0))
        p.add(M["tin"], cyl(0.07, 0.16, x, 0, 0, seg=8))
    return p


@builds("solenoid")
def solenoid(k):
    p = part(k)
    z = 2.35
    y0, y1 = -1.35, 2.35
    p.add(M["nickel"], slab(2.9, y1 - y0, z - 1.35, z - 1.2, 0, (y0 + y1) / 2, 0.03, 1), move(holed([(-1.45, z - 1.35), (1.45, z - 1.35), (1.45, z + 1.3), (-1.45, z + 1.3)], (0, z, 0.56), 0, 0.15), (0, y0 + 0.15, 0), rx=90),
          box(2.9, 0.15, 2.65, 0, y1 - 0.07, z - 0.02, 0.03, 1))
    coil = material("Coil_Tape", (0.02, 0.09, 0.05), 0, 0.35)
    p.add(coil, move(lathe([(1.16, 0), (1.16, 2.7)], seg=44), (0, y0 + 0.5, z), rx=-90))
    p.add(M["white"], *[move(lathe([(1.3, 0), (1.3, 0.18), (0.6, 0.18)], seg=44), (0, y, z), rx=-90) for y in (y0 + 0.32, y1 - 0.34)])
    p.add(M["enamel"], *[move(lathe([(1.165, 0), (1.21, 0.05), (1.165, 0.1)], seg=44, close=False), (0, y0 + 0.52 + i * 0.1, z), rx=-90) for i in range(3)])
    p.add(M["ink"], text("5V  SOLENOID", 0.36, 0, 0.55, z + 1.166, turn=0, wide=1.0))
    p.add(M["brushed"], move(lathe([(0.52, 0), (0.52, 1.5), (0.44, 1.6), (0.3, 1.62), (0, 1.62)], seg=32), (0, y0 + 0.4, z), rx=90))
    p.add(M["steel"], move(helix(0.66, 0, 0.78, 4.5, 0.05), (0, y0, z), rx=90), move(cyl(0.8, 0.08, seg=28), (0, y0 - 0.8, z), rx=90))
    for x, m in ((-1, "red"), (1, "black")):
        p.add(M[m], tube(curve([(x * 0.9, y1 - 0.5, z - 0.7), (x * 1.62, y1 - 0.7, z - 0.9), (x * 1.6, 1.2, 0.75), (x, 0.3, 0.55), (x, 0, 0.45), (x, 0, 0.14)], 6), 0.11, 8, 0))
        p.add(M["tin"], cyl(0.09, 0.2, x, 0, 0, seg=8))
    return p


# ------------------------------------------------------------------ everyday parts
def lead_pair(p, y, z, m1="red", m2="black", s=0.6, first=-1):
    """a coloured wire from each side of a body (its edge at y, height z) down to the two pins in front of it"""
    for x, m in ((first, m1), (-first, m2)):
        p.add(M[m], tube(curve([(x * s, y, z), (x * s, y - 0.35, z), (x * 0.9, 0.25, max(0.6, z * 0.6)), (x, 0, 0.42), (x, 0, 0.14)], 6), 0.13, 10, 0))
        p.add(M["tin"], cyl(0.09, 0.2, x, 0, 0, seg=10))


@builds("coincell")
def coincell(k):
    p = part(k)
    y, z = 4.6, 0.3
    p.add(M["black"], lathe([(0, z), (4.1, z), (4.2, z + 0.1), (4.2, z + 1.0), (4.1, z + 1.08), (3.92, z + 1.08), (3.92, z + 0.3), (0, z + 0.3)], 0, y, 0, seg=64), box(3.4, 1.4, 0.75, 0, y - 3.7, z + 0.42, 0.08, 2))
    p.add(M["nickel"], lathe([(0, z + 0.3), (3.7, z + 0.3), (3.84, z + 0.4), (3.84, z + 0.98), (3.72, z + 1.1), (0, z + 1.1)], 0, y, 0, seg=64))
    p.add(M["dark"], text("+", 1.3, 0, y + 2.2, z + 1.104), text("CR2032", 1.05, 0, y + 0.55, z + 1.104), text("3V  LITHIUM", 0.6, 0, y - 0.65, z + 1.104))
    p.add(M["brushed"], tube([(3.98, y, z + 0.4), (3.98, y, z + 1.32), (2.7, y, z + 1.14)], fillet=0.16, flat=(1.1, 0.09)), tube([(-3.98, y, z + 0.4), (-3.98, y, z + 1.32), (-2.7, y, z + 1.14)], fillet=0.16, flat=(1.1, 0.09)))
    lead_pair(p, y - 4.4, 0.75, "red", "black", 0.8, first=1)
    return p


@builds("lipo")
def lipo(k):
    p = part(k)
    z0, y, r, L = 0.3, 2.75, 1.32, 6.6
    z = z0 + 0.25 + r
    p.add(M["black"], slab(16.4, 3.5, z0, z0 + 0.25, 0, y, 0.08, 2), *frame((16.4, 3.5), (15.9, 3.1), y, z0 + 0.1, z0 + 1.7, r=0.09))
    wrap = material("LiIon_Wrap", (0.03, 0.27, 0.5), 0, 0.3)
    p.add(wrap, lathe([(0.98, -L), (r - 0.06, -L), (r, -L + 0.08), (r, L - 0.08), (r - 0.06, L), (1.02, L)], 0, y, z, "X", 44, close=False))
    p.add(M["nickel"], lathe([(0, -L - 0.01), (1.0, -L - 0.01)], 0, y, z, "X", 36, close=False), lathe([(1.04, L), (0.7, L + 0.02), (0.62, L + 0.05), (0.62, L + 0.34), (0.56, L + 0.4), (0, L + 0.4)], 0, y, z, "X", 36, close=False))
    p.add(M["ink"], text("Li-ion 18650", 1.0, -1.6, y + 0.12, z + r + 0.004, wide=6.4), text("3.7 V  2600 mAh", 0.42, 3.9, y + 0.12, z + r + 0.004), text("+", 1.2, 5.8, y, z + r + 0.004))
    p.add(M["nickel"], move(helix(0.62, 0, 1.0, 4, 0.06, axis="X"), (-7.72, y, z)), box(0.07, 1.9, 1.9, -7.8, y, z, 0.02, 1), box(0.07, 1.9, 1.9, 7.8, y, z, 0.02, 1), cyl(0.4, 0.8, 7.0, y, z, "X", 18))
    lead_pair(p, y - 1.72, 0.95, "red", "black", 0.9, first=1)
    return p


@builds("aa4")
def aa4(k):
    p = part(k)
    z0, y0, r = 0.3, 5.25, 0.96
    z = z0 + 0.25 + r
    p.add(M["black"], slab(12.5, 9.3, z0, z0 + 0.22, 0, y0, 0.08, 2), *frame((12.5, 9.3), (12.0, 8.86), y0, z0 + 0.1, z0 + 1.6, r=0.09), *[slab(11.9, 0.14, z0 + 0.2, z0 + 1.0, 0, y0 + a, 0.04, 1) for a in (-2.2, 0, 2.2)])
    wrap = material("AA_Wrap", (0.1, 0.1, 0.1), 0.2, 0.32, image="aa_wrap")
    for i, dy in enumerate((-3.3, -1.1, 1.1, 3.3)):
        y = y0 + dy
        e = -1 if i % 2 == 0 else 1
        body = lathe([(r, -5.0), (r, 4.9)], seg=36, uv=True, close=False, start=math.pi / 2, axis="Z")
        la = body.loops.layers.uv.verify()
        for f in body.faces:
            for lo in f.loops:
                u, v = lo[la].uv
                lo[la].uv = (v, 1 - u)
        for m, bm in ((wrap, body), (M["nickel"], lathe([(0, -5.08), (0.86, -5.08), (r, -5.0)], seg=36, close=False)),
                      (M["nickel"], lathe([(r, 4.9), (0.88, 4.98), (0.4, 5.0), (0.36, 5.05), (0.36, 5.24), (0.3, 5.3), (0, 5.3)], seg=36, close=False))):
            p.add(m, move(move(bm, ry=90), (0, y, z), rz=0 if e < 0 else 180), name="Cells" if m is wrap else None)
        p.add(M["nickel"], move(helix(0.52, 0, 0.72, 4, 0.05, axis="X"), (e * 5.86, y, z), rz=0 if e < 0 else 180), box(0.06, 1.2, 1.2, e * 5.95, y, z - 0.1, 0.02, 1), box(0.06, 1.2, 1.2, -e * 5.95, y, z - 0.1, 0.02, 1), tube([(-e * 5.92, y, z), (-e * 5.3, y, z)], 0.28, 10, 0))
    lead_pair(p, y0 - 4.62, 0.9, "red", "black", 0.9, first=1)
    p.add(M["ink"], text("4 x AA  6V", 0.5, 3.8, y0 - 4.655, z0 + 0.85, "front"))
    return p


@builds("buck")
def buck(k):
    p = module(k)
    z = ZT
    p.add(M["epoxy"], lathe([(0.55, z + 0.05), (1.05, z + 0.05), (1.12, z + 0.14), (1.12, z + 0.9), (1.05, z + 0.98), (0.55, z + 0.98), (0.5, z + 0.9), (0.5, z + 0.14), (0.55, z + 0.05)], 1.35, 1.35, 0, seg=36, close=False))
    p.add(M["enamel"], *[move(tube([(0.44, 0, z + 0.1), (0.44, 0, z + 1.04), (1.18, 0, z + 1.04), (1.18, 0, z + 0.03)], 0.07, 6, 0.1), (1.35, 1.35, 0), rz=i * 24) for i in range(15)])
    p.add(M["epoxy"], box(1.7, 1.45, 0.6, -1.0, 1.25, z + 0.32, 0.05, 1))
    p.add(M["tin"], box(1.6, 0.5, 0.09, -1.0, 2.1, z + 0.06), *[box(0.14, 0.5, 0.08, -1.0 + a, 0.38, z + 0.06) for a in off(5, 0.32)])
    p.add(M["laser"], text("LM2596S", 0.32, -1.0, 1.3, z + 0.624), text("ADJ", 0.24, -1.0, 0.95, z + 0.624))
    p.add(M["blue"], box(1.9, 0.9, 1.5, 0.3, -1.35, z + 0.77, 0.05, 1))
    kn = p.node("Buck_Screw", (0.95, -1.35, z + 1.62), role="knob")
    p.add(M["brass"], cyl(0.2, 0.18, 0.95, -1.35, z + 1.52, seg=20, b=0.02), on=kn)
    p.add(M["slot"], box(0.34, 0.06, 0.01, 0.95, -1.35, z + 1.704), on=kn)
    p.add(M["ink"], text("W103", 0.3, 0.05, -1.35, z + 1.524))
    return p


@builds("trimpot")
def trimpot(k):
    p = part(k)
    p.add(M["blue"], box(2.8, 2.6, 1.55, 0, 0, 1.08, 0.08, 2), *[box(0.3, 2.3, 0.12, a, 0, 0.3, 0.02, 1) for a in (-0.5, 0.5)])
    p.add(M["slot"], lathe([(1.02, 1.862), (0, 1.862)], seg=36))
    kn = p.node("Trimmer_Screw", (0, 0, 1.9), role="knob")
    p.add(M["white"], cyl(0.92, 0.28, 0, 0, 1.74, seg=36, b=0.04), on=kn)
    p.add(M["slot"], box(1.3, 0.2, 0.01, 0, 0, 2.026), box(0.2, 0.62, 0.012, 0, 0.32, 2.026), on=kn)
    p.add(M["ink"], text("103", 0.5, 0, -1.305, 1.1, "front"))
    p.add(M["tin"], *[pin(x, 0, 0, 0.42, 0.2) for x in (-1, 0, 1)])
    return p


@builds("slidepot")
def slidepot(k):
    p = part(k)
    y = 1.3
    p.add(M["brushed"], box(12.0, 2.5, 1.5, 0, y, 1.2, 0.08, 2), *[box(1.2, 2.5, 0.09, a * 6.3, y, 1.9, 0.02, 1) for a in (-1, 1)])
    p.add(M["slot"], box(9.4, 0.42, 0.02, 0, y, 1.958), *[cyl(0.3, 0.012, a * 6.45, y, 1.94, seg=18) for a in (-1, 1)])
    p.add(M["inkd"], *[box(0.05, 0.34 if i % 5 else 0.55, 0.008, -4.0 + i * 0.8, y - 0.78, 1.956) for i in range(11)], text("B10K", 0.42, 0, y + 0.8, 1.956))
    sl = p.node("Slide_Cap", (0, y, 2.0), role="slider")
    p.add(M["steel"], box(0.5, 0.3, 0.9, 0, y, 2.3), on=sl)
    p.add(M["black"], prism([(-0.75, y - 0.95), (0.75, y - 0.95), (0.75, y + 0.95), (-0.75, y + 0.95)], 2.5, 3.75, 0.16, 3), on=sl)
    p.add(M["white"], box(0.1, 1.86, 0.02, 0, y, 3.752), on=sl)
    p.add(M["tin"], *[tube([(x, y - 1.2, 0.6), (x, 0, 0.6), (x, 0, 0)], fillet=0.1, flat=(0.3, 0.1)) for x in (-1, 0, 1)])
    return p


@builds("bulb")
def bulb(k):
    p = part(k)
    p.add(M["black"], prism(round_rect(3.6, 3.6, 0.5, 0, 0), 0.45, 1.05, 0.08, 2), cyl(1.42, 0.9, 0, 0, 1.0, seg=40, b=0.06))
    p.add(M["brass"], *[box(0.7, 0.9, 0.1, s * 1.35, -1.0, 1.1, 0.03, 1) for s in (-1, 1)])
    p.add(M["steel"], *[cyl(0.24, 0.12, s * 1.35, -1.0, 1.14, seg=16, b=0.03) for s in (-1, 1)])
    thread = [(0, 1.85), (1.0, 1.85)]
    for i in range(5):
        thread += [(1.1, 1.95 + i * 0.26), (0.98, 2.08 + i * 0.26)]
    p.add(M["nickel"], lathe(thread + [(0.86, 3.24), (0, 3.24)], seg=36))
    glass = material("Bulb_Glass", (0.96, 0.95, 0.9), 0, 0.04, 0.3)
    p.add(glass, lathe([(0.84, 3.2), (0.88, 3.5)] + [(1.5 * math.cos(math.radians(a)), 5.0 + 1.5 * math.sin(math.radians(a))) for a in range(-50, 90, 10)] + [(0, 6.5)], seg=44, close=False), name="Glass")
    p.add(M["steel"], tube([(-0.3, 0, 3.2), (-0.3, 0, 4.1), (-0.62, 0, 4.95)], 0.04, 6, 0.2), tube([(0.3, 0, 3.2), (0.3, 0, 4.1), (0.62, 0, 4.95)], 0.04, 6, 0.2))
    p.add(M["clear"], ball(0.2, 0, 0, 3.75, (1.9, 0.8, 0.7), 14))
    p.add(material("Bulb_Filament", (0.3, 0.24, 0.2), 0.2, 0.5), helix(0.09, -0.62, 0.62, 13, 0.024, 0, 0, 4.95, axis="X", per=10, seg=5), name="Filament")
    p.add(M["tin"], *[pin(x, 0, 0, 0.5, 0.2) for x in (-1, 1)])
    return p


@builds("bargraph")
def bargraph(k):
    p = part(k)
    p.add(M["white"], box(10.3, 3.9, 2.0, 0, 0, 1.35, 0.06, 2))
    p.add(M["epoxy"], slab(10.16, 3.76, 2.34, 2.37))
    for i, x in enumerate(off(10, 1.0)):
        p.add(material(f"Bar_{i + 1}", (0.36, 0.31, 0.3), 0, 0.35), box(0.62, 2.3, 0.05, x, 0, 2.38, 0.02, 1), name=f"Bar_{i + 1}")
    p.add(M["ink"], text("1", 0.4, -4.5, -1.5, 2.374), text("10", 0.4, 4.45, -1.5, 2.374))
    p.add(M["tin"], *[pin(v[0], v[1], 0, 0.4, 0.2) for v in p.pins.values()])
    return p


@builds("bridge")
def bridge(k):
    p = part(k)
    pts = [(-2.75, 1.0), (2.75, 1.0), (2.75, 4.7), (-2.2, 4.7), (-2.75, 4.15)]
    p.add(M["epoxy"], move(prism(pts, -0.62, 0.62, 0.08, 2), rx=90))
    p.add(M["laser"], *[text(t, 0.72, x, -0.63, 1.55, "front") for t, x in zip(("+", "~", "~", "\u2212"), off(4, 1.0))], text("KBP206", 0.72, 0, -0.63, 3.6, "front"), text("2A 600V", 0.42, 0, -0.63, 2.75, "front", bold=False))
    p.add(M["tin"], *[tube([(x, 0, 1.1), (x, 0, 0)], 0.11, 10, 0) for x in off(4, 1.0)])
    return p


@builds("dht22")
def dht22(k):
    p = module(k)
    y, z = -1.0, ZT
    p.add(M["white"], box(4.4, 1.3, 0.5, 0, y, z + 0.27, 0.05, 1), *frame((4.4, 1.5), (4.1, 1.24), y, z + 0.02, z + 1.25, 0, 0.05))
    p.add(M["slot"], slab(4.1, 1.24, z + 0.5, z + 0.6, 0, y))
    p.add(M["white"], *[box(0.12, 1.3, 0.34, a, y, z + 1.08, 0.015, 1) for a in off(12, 0.34)], *[box(4.1, 0.1, 0.3, 0, y + a, z + 1.06, 0.015, 1) for a in (-0.32, 0, 0.32)])
    p.add(M["inkd"], text("DHT22", 0.4, 0, y - 0.756, z + 0.5, "front"))
    return p


@builds("flex")
def flex(k):
    p = part(k)
    z = 0.75
    p.add(material("Flex_Film", (0.34, 0.16, 0.05), 0, 0.35), slab(1.7, 13.2, z, z + 0.07, 0, 7.4, 0.02, 1))
    p.add(M["epoxy"], *[slab(1.1, 0.5, z + 0.07, z + 0.1, 0, 2.6 + i * 0.86) for i in range(13)])
    p.add(M["tin"], *[slab(0.12, 11.6, z + 0.07, z + 0.09, s * 0.7, 7.6) for s in (-1, 1)])
    p.add(M["black"], box(1.9, 0.9, 0.62, 0, 0.62, z + 0.02, 0.05, 1))
    p.add(M["tin"], *[pin(x, 0, 0, 0.5, 0.2) for x in (-0.5, 0.5)], *[tube([(x, 0.4, 0.55), (x, 0, 0.55), (x, 0, 0.3)], fillet=0.05, flat=(0.2, 0.2)) for x in (-0.5, 0.5)])
    p.add(M["ink"], text("FLEX", 0.3, 0, 0.62, z + 0.334))
    return p


@builds("fsr")
def fsr(k):
    p = part(k)
    z, y = 0.72, 7.4
    film = material("Fsr_Film", (0.72, 0.72, 0.68), 0, 0.3)
    p.add(film, slab(1.6, 5.2, z, z + 0.06, 0, 3.1, 0.02, 1), lathe([(0, z), (2.75, z), (2.75, z + 0.06), (0, z + 0.06)], 0, y, 0, seg=56))
    p.add(M["epoxy"], lathe([(2.35, z + 0.062), (2.35, z + 0.09), (0, z + 0.09)], 0, y, 0, seg=56, close=False))
    p.add(M["tin"], *[slab(0.16, 4.4, z + 0.062, z + 0.08, s * 0.45, 2.9) for s in (-1, 1)])
    p.add(M["grey"], *[lathe([(r + 0.05, z + 0.092), (r + 0.05, z + 0.1), (r - 0.05, z + 0.1), (r - 0.05, z + 0.092)], 0, y, 0, seg=48, close=False) for r in (0.6, 1.2, 1.8)])
    p.add(M["black"], box(1.9, 0.8, 0.6, 0, 0.6, z, 0.05, 1))
    p.add(M["tin"], *[pin(x, 0, 0, 0.5, 0.2) for x in (-0.5, 0.5)], *[tube([(x, 0.4, 0.55), (x, 0, 0.55), (x, 0, 0.3)], fillet=0.05, flat=(0.2, 0.2)) for x in (-0.5, 0.5)])
    return p


@builds("flame")
def flame(k):
    p = module(k)
    p.add(M["smoke"], move(lathe([(0, 0), (0.56, 0), (0.58, 0.05), (0.58, 0.24), (0.48, 0.27), (0.48, 1.15), (0.42, 1.38), (0.24, 1.56), (0, 1.62)], seg=28), (0.1, -1.7, ZT + 0.55), rx=90))
    p.add(M["tin"], *[tube([(0.1 + s * 0.2, -1.7, ZT + 0.55), (0.1 + s * 0.2, -1.5, ZT + 0.55), (0.1 + s * 0.2, -1.5, ZT)], 0.05, 6, 0.08) for s in (-1, 1)])
    return p


@builds("water")
def water(k):
    p = module(k)
    red = material("Water_Board", (0.45, 0.03, 0.03), 0, 0.4)
    p.add(red, slab(5.4, 7.2, ZT - 0.2, ZT - 0.004, 0, -5.06, 0.02, 1))
    p.add(M["gold"], *[slab(0.24, 6.4, ZT - 0.004, ZT + 0.012, x, -5.0) for x in off(10, 0.5)])
    p.add(M["gold"], slab(4.74, 0.2, ZT - 0.004, ZT + 0.012, 0, -1.76))
    return p


@builds("tilt")
def tilt(k):
    p = part(k)
    can = p.node("Tilt_Can", (0, 0, 0.75), role="can")
    p.add(M["nickel"], lathe([(0, 0.7), (0.92, 0.7), (0.98, 0.76), (0.98, 3.9), (0.88, 4.02), (0, 4.02)], seg=36), on=can)
    p.add(M["inkd"], text("SW-520D", 0.34, 0, 0, 4.024), on=can)
    p.add(M["black"], cyl(0.86, 0.2, 0, 0, 0.52, seg=30), on=can)
    p.add(M["tin"], *[tube([(s * 0.5, 0, 0.7), (s * 0.5, 0, 0)], 0.09, 10, 0) for s in (-1, 1)])
    return p


@builds("reed")
def reed(k):
    p = part(k)
    z = 1.0
    p.add(material("Reed_Glass", (0.6, 0.85, 0.7), 0, 0.05, 0.38), lathe([(0, -1.45), (0.2, -1.42), (0.4, -1.2), (0.42, -1.05), (0.42, 1.05), (0.4, 1.2), (0.2, 1.42), (0, 1.45)], 0, 0, z, "X", 28))
    p.add(M["nickel"], box(1.35, 0.26, 0.05, -0.55, 0, z - 0.04), box(1.35, 0.26, 0.05, 0.55, 0, z + 0.05))
    p.add(M["tin"], *[tube([(s * 1.2, 0, z), (s * 2, 0, z), (s * 2, 0, 0)], 0.085, 10, 0.24) for s in (-1, 1)])
    mg = p.node("Reed_Magnet", (0, 1.5, 0.75), role="magnet")
    p.add(M["red"], box(1.5, 0.8, 0.8, -0.75, 1.5, 0.75, 0.05, 1), on=mg)
    p.add(M["blue"], box(1.5, 0.8, 0.8, 0.75, 1.5, 0.75, 0.05, 1), on=mg)
    p.add(M["ink"], text("N", 0.6, -0.75, 1.5, 1.154), text("S", 0.6, 0.75, 1.5, 1.154), on=mg)
    return p


@builds("optocoupler")
def optocoupler(k):
    p = part(k)
    for m, b in dip_shapes(4, 3.0, 1.0, 0.62, 1.92, 0.0, "", long=0.2):
        p.add(M[m], b)
    p.add(M["laser"], text("PC817", 0.42, 0.06, 0.2, 1.923, wide=1.5), text("C 438", 0.28, 0.06, -0.35, 1.923, bold=False))
    return p


@builds("speaker")
def speaker(k):
    p = part(k)
    y = 4.9
    p.add(M["dark"], cyl(2.1, 1.0, 0, y, 0.3, seg=44, b=0.08), lathe([(2.1, 1.2), (2.4, 1.3), (3.9, 2.3), (4.15, 2.35), (4.15, 2.6), (3.85, 2.62)], 0, y, 0, seg=60, close=False))
    p.add(material("Speaker_Paper", (0.045, 0.045, 0.05), 0, 0.85), lathe([(3.86, 2.6), (3.7, 2.72), (3.5, 2.6), (3.3, 2.52), (1.3, 1.85)], 0, y, 0, seg=60, close=False))
    p.add(M["gloss"], lathe([(1.34, 1.84), (1.1, 2.14), (0.6, 2.34), (0, 2.4)], 0, y, 0, seg=40, close=False))
    p.add(M["green"], box(2.0, 0.9, 0.16, 0, y - 3.3, 1.6, 0.03, 1))
    p.add(M["solder"], *[ball(0.17, s * 0.6, y - 3.4, 1.72, (1, 1, 0.6), 10) for s in (-1, 1)])
    p.add(M["ink"], text("8\u03a9  0.5W", 0.5, 0, y - 1.7, 1.31))
    for x, m in ((-1, "red"), (1, "black")):
        p.add(M[m], tube(curve([(x * 0.6, y - 3.4, 1.74), (x * 0.65, y - 3.95, 1.75), (x * 0.95, 0.3, 1.0), (x, 0, 0.5), (x, 0, 0.14)], 6), 0.13, 10, 0))
        p.add(M["tin"], cyl(0.09, 0.2, x, 0, 0, seg=10))
    return p


@builds("fan")
def fan(k):
    p = part(k)
    y, s, z0, z1 = 5.6, 4.9, 0.3, 2.7
    ring = [(0, 0)]
    for z in (z0, z1 - 0.35):
        for a in (-1, 1):
            p.add(M["black"], box(2 * s, 0.35, 0.35, 0, y + a * (s - 0.18), z + 0.18, 0.05, 1), box(0.35, 2 * s, 0.35, a * (s - 0.18), y, z + 0.18, 0.05, 1))
        for a in (-1, 1):
            for b in (-1, 1):
                c = [(a * s, y + b * s), (a * (s - 2.3), y + b * s), (a * s, y + b * (s - 2.3))]
                p.add(M["black"], prism(c if a * b > 0 else c[::-1], z, z + 0.35, 0.03, 1))
                p.add(M["slot"], cyl(0.34, 0.012, a * (s - 0.72), y + b * (s - 0.72), z + 0.345, seg=18))
    p.add(M["black"], lathe([(4.5, z0), (4.75, z0), (4.75, z1), (4.5, z1), (4.42, z0 + 1.2), (4.5, z0)], 0, y, 0, seg=64, close=False))
    p.add(M["steel"], cyl(0.3, 0.6, 0, y, z0 + 0.1, seg=20))
    p.add(M["black"], cyl(1.5, 0.3, 0, y, z0, seg=36), *[move(box(3.2, 0.36, 0.26, 3.0, 0, z0 + 0.15, 0.04, 1), (0, y, 0), rz=a) for a in (45, 135, 225, 315)])
    ro = p.node("Fan_Rotor", (0, y, z0 + 0.5), role="rotor")
    p.add(M["black"], lathe([(0, z0 + 0.45), (1.6, z0 + 0.45), (1.6, z1 - 0.1), (1.5, z1), (0, z1)], 0, y, 0, seg=44), on=ro)
    blades = []
    for i in range(7):
        b = box(2.55, 1.9, 0.1, 2.85, 0, 0, 0.03, 1)
        blades.append(move(move(b, (0, 0, z0 + 1.42), rx=32), (0, y, 0), rz=i * 360 / 7))
    p.add(M["grey"], *blades, on=ro)
    p.add(M["ink"], lathe([(1.15, z1 + 0.002), (1.15, z1 + 0.008), (0, z1 + 0.008)], 0, y, 0, seg=36, close=False), on=ro)
    p.add(M["inkd"], text("5V DC", 0.52, 0, y + 0.18, z1 + 0.012), text("0.12 A", 0.4, 0, y - 0.42, z1 + 0.012), on=ro)
    lead_pair(p, y - s, 0.6, "red", "black", 0.7)
    return p


@builds("pump")
def pump(k):
    p = part(k)
    y, z, r = 2.9, 2.1, 1.75
    p.add(M["white"], lathe([(0, -2.6), (r - 0.12, -2.6), (r, -2.48), (r, 1.7), (r + 0.16, 1.72), (r + 0.16, 2.5), (r, 2.62), (0, 2.62)], 0, y, z, "X", 48))
    p.add(M["sky"], lathe([(r + 0.004, -1.7), (r + 0.02, -1.68), (r + 0.02, 1.0), (r + 0.004, 1.02)], 0, y, z, "X", 48, close=False))
    p.add(M["white"], cyl(0.55, 2.1, 2.05, y, z + 1.2, seg=28, b=0.06), cyl(0.62, 0.2, 2.05, y, z + 2.6, seg=28, b=0.05))
    p.add(M["slot"], lathe([(0.36, z + 3.302), (0, z + 3.302)], 2.05, y, 0, seg=20), *[box(0.012, 0.16, 1.3, 2.63, y + a, z) for a in off(5, 0.42)])
    p.add(M["ink"], text("WATER PUMP", 0.52, -0.35, y + 0.2, z + r + 0.026), text("DC 3-6V", 0.42, -0.35, y - 0.45, z + r - 0.03))
    p.add(M["white"], *[box(0.4, 2.3, 0.45, x, y, 0.42, 0.06, 1) for x in (-1.9, 1.2)])
    lead_pair(p, y - r + 0.1, 1.6, "red", "black", 0.6)
    return p


@builds("voltmeter", "ammeter")
def panel_meter(k):
    p = part(k)
    y, z1 = 3.7, 2.1
    p.add(M["black"], box(8.0, 5.8, z1 - 0.3, 0, y, (z1 + 0.3) / 2, 0.16, 2))
    p.add(M["red" if k == "voltmeter" else "blue"], *frame((8.0, 5.8), (7.0, 4.8), y, z1 - 0.12, z1 + 0.12, r=0.06))
    screen(p, 6.4, 4.0, y + 0.3, z1 + 0.012)
    p.add(M["ink"], text("V" if k == "voltmeter" else "A", 0.62, 3.72 - 0.52, y - 2.0, z1 + 0.01), text("DC VOLTMETER" if k == "voltmeter" else "DC AMMETER", 0.42, -0.6, y - 2.0, z1 + 0.01))
    lead_pair(p, y - 2.85, 1.0, "red", "black", 0.8)
    return p


# ------------------------------------------------------------------ newer sensors and power modules
@builds("adxl335")
def adxl335(k):
    return module(k)


@builds("bme280")
def bme280(k):
    p = module(k)
    p.add(M["fr4"], slab(1.0, 0.86, ZT, ZT + 0.06, 0, -0.85))
    p.add(M["steel"], box(0.94, 0.8, 0.3, 0, -0.85, ZT + 0.2, 0.05, 2))
    p.add(M["slot"], cyl(0.06, 0.01, 0.26, -0.62, ZT + 0.345, seg=12))
    p.add(M["inkd"], text("BME280", 0.17, 0, -0.92, ZT + 0.354, bold=False, wide=0.85))
    return p


@builds("mpu6050")
def mpu6050(k):
    return module(k)


@builds("turbidity")
def turbidity(k):
    p = module(k)
    z = ZT
    py = -4.55
    # the separate optical probe, with two clear prongs facing forward
    p.add(M["black"], box(2.4, 1.5, 0.8, 0, py, z + 0.4, 0.18, 2))
    for s in (-1, 1):
        p.add(M["clear"], box(0.55, 1.2, 0.55, s * 0.55, py - 1.25, z + 0.3, 0.12, 2))
        p.add(M["smoke"], box(0.05, 0.35, 0.32, s * 0.265, py - 1.25, z + 0.3))
    p.add(M["black"], tube(curve([(0, -1.5, z + 0.05), (0, -2.1, z + 0.4), (0, -2.9, z + 0.5), (0, -3.86, z + 0.4)], 7), 0.1, 10, 0))
    return p


@builds("ph")
def ph(k):
    p = module(k)
    z = ZT
    # BNC socket on the front-left corner, with its metal barrel and bayonet lugs
    bx, by, bz = -3.05, -1.55, z + 0.58
    p.add(M["steel"], box(1.3, 1.35, 0.24, bx, -1.75, z + 0.12, 0.05, 1))
    p.add(M["nickel"], move(cyl(0.56, 1.15, seg=20, b=0.05), (bx, by, bz), rx=90),
          *[box(0.22, 0.26, 0.18, bx + s * 0.6, by - 0.55, bz, 0.04, 1) for s in (-1, 1)])
    p.add(M["slot"], move(cyl(0.42, 0.03, seg=16), (bx, by - 1.15, bz), rx=90))
    p.add(M["gold"], move(cyl(0.1, 0.16, seg=12), (bx, by - 1.17, bz), rx=90))
    # coaxial cable to the pH electrode lying in front
    p.add(M["black"], tube(curve([(bx, by - 1.15, bz), (-2.85, -3.0, z + 0.44), (-2.2, -3.2, z + 0.42), (-1.8, -3.35, z + 0.42)], 5), 0.1, 8, 0))
    px, pz = -1.8, z + 0.42
    p.add(M["black"], move(cyl(0.3, 2.1, seg=20, b=0.04), (px, -3.35, pz), rx=90))
    p.add(M["sky"], move(cyl(0.325, 0.36, seg=20, b=0.03), (px, -3.35, pz), rx=90))
    p.add(M["glass"], move(lathe([(0, 0), (0.28, 0), (0.3, 0.05), (0.28, 0.35), (0.18, 0.5), (0, 0.55)], seg=16), (px, -5.45, pz), rx=90))
    return p


@builds("boost")
def boost(k):
    p = module(k)
    z = ZT
    # shielded power inductor marked 4R7
    ix, iy = -1.5, 1.25
    p.add(M["epoxy"], box(2.15, 2.1, 1.32, ix, iy, z + 0.68, 0.2, 2))
    p.add(M["slot"], lathe([(0.82, z + 1.335), (0, z + 1.335)], ix, iy, 0, seg=32))
    p.add(M["ink"], text("4R7", 0.44, ix, iy, z + 1.342))
    # SS34 Schottky diode
    dx, dy = 1.05, 1.9
    p.add(M["epoxy"], box(1.05, 0.72, 0.5, dx, dy, z + 0.27, 0.05, 1))
    p.add(M["nickel"], box(0.16, 0.74, 0.52, dx - 0.42, dy, z + 0.27, 0.02, 1))
    p.add(M["laser"], text("SS34", 0.2, dx + 0.14, dy, z + 0.524, wide=0.52))
    # MT3608 in a tiny SOT23-6 package
    cx, cy = 0.25, 0.72
    p.add(M["epoxy"], box(0.72, 0.62, 0.36, cx, cy, z + 0.2, 0.04, 1))
    p.add(M["tin"], *[box(0.1, 0.16, 0.05, cx + a, cy + b * 0.39, z + 0.035) for a in off(3, 0.24) for b in (-1, 1)])
    p.add(M["laser"], text("MT3608", 0.22, cx, cy, z + 0.386, wide=0.64))
    # multiturn trimmer for the output voltage
    tx, ty = 3.0, 1.05
    p.add(M["blue"], box(1.6, 0.66, 0.52, tx, ty, z + 0.27, 0.05, 1))
    kn = p.node("Boost_Screw", (tx + 0.35, ty, z + 0.72), role="knob")
    p.add(M["brass"], cyl(0.27, 0.2, tx + 0.35, ty, z + 0.53, seg=24, b=0.03), on=kn)
    p.add(M["slot"], box(0.38, 0.07, 0.01, tx + 0.35, ty, z + 0.732), box(0.07, 0.2, 0.01, tx + 0.35, ty, z + 0.732), on=kn)
    p.add(M["ink"], text("W103", 0.2, tx - 0.42, ty, z + 0.532, wide=0.5))
    return p


@builds("rain")
def rain(k):
    p = module(k)
    z = ZT
    # the separate rain-sensing plate, in front of the comparator board
    py, pw, pd = -4.75, 4.2, 2.9
    plate = material("Rain_Plate", (0.11, 0.075, 0.04), 0.15, 0.45)
    p.add(plate, slab(pw, pd, z - 0.18, z - 0.005, 0, py, 0.05, 1))
    # interleaved nickel tracks: two combs joined to the two wires
    tracks = [box(0.16, 2.46, 0.018, s * 1.85, py, z + 0.004) for s in (-1, 1)]
    for i in range(7):
        fy = py + (i - 3) * 0.34
        tracks.append(box(3.3, 0.15, 0.018, -0.2 if i % 2 == 0 else 0.2, fy, z + 0.004, 0.04, 1))
    p.add(M["nickel"], *tracks)
    # two leads from the board's front pads to the back corners of the plate
    for s, mat in ((-1, "black"), (1, "red")):
        path = curve([(s * 0.9, -1.75, z + 0.05), (s * 1.15, -2.35, z + 0.55), (s * 1.75, -2.9, z + 0.4), (s * 1.85, py + 1.19, z + 0.04)], 7)
        p.add(M[mat], tube(path, 0.085, 10, 0))
        p.add(M["solder"], ball(0.12, s * 0.9, -1.75, z + 0.05, (1, 1, 0.5), 10), ball(0.12, s * 1.85, py + 1.19, z + 0.04, (1, 1, 0.5), 10))
    return p


@builds("irreceiver")
def irreceiver(k):
    p = part(k)
    bx, by, zc = 0.0, 0.38, 2.72
    p.add(M["black"], box(2.42, 1.68, 2.72, bx, by, zc, 0.22, 3), box(2.5, 1.76, 0.2, bx, by, 1.28, 0.08, 2))
    # dark IR-transparent window: a shallow dome facing forward
    p.add(M["lens_pd"], move(lathe([(0, 0), (0.74, 0), (0.78, 0.05), (0.78, 0.1), (0.7, 0.17), (0.55, 0.34), (0.34, 0.46), (0, 0.52)], seg=32),
                            (0, by - 0.82, zc + 0.05), rx=90))
    p.add(M["black"], move(lathe([(0.88, 0), (0.88, 0.08), (0.78, 0.08), (0.78, 0)], seg=32, close=False), (0, by - 0.83, zc + 0.05), rx=90))
    p.add(M["laser"], text("1838", 0.3, 0, by - 0.848, 3.83, "front"))
    p.add(M["tin"], *[tube([(x, 0.72, 1.28), (x, 0.72, 0.85), (x, 0.0, 0.5), (x, 0.0, 0.0)], 0.075, 10, 0.14) for x in (-1, 0, 1)])
    return p


@builds("solar")
def solar(k):
    p = part(k)
    W, H = 9.6, 10.8
    p.at = Matrix.Translation((0, 2.4, 5.205)) @ Matrix.Rotation(math.radians(64), 4, "X")
    # black backing and white backsheet
    p.add(M["black"], box(W + 0.62, H + 0.62, 0.24, 0, 0, -0.15, 0.12, 2))
    p.add(M["white"], slab(W + 0.2, H + 0.2, -0.03, 0.025, 0, 0, 0.06, 2))
    # silicon cells: three columns by four rows, each with two silver busbars
    cols, rows, gap = 3, 4, 0.1
    cw, ch = (W - 0.56 - gap * (cols - 1)) / cols, (H - 0.56 - gap * (rows - 1)) / rows
    for c in range(cols):
        for r in range(rows):
            x, y = (c - (cols - 1) / 2) * (cw + gap), (r - (rows - 1) / 2) * (ch + gap)
            p.add(M["cell"], slab(cw, ch, 0.03, 0.1, x, y, 0.06, 2))
            p.add(M["nickel"], *[box(0.055, ch * 0.94, 0.012, x + s * cw * 0.23, y, 0.105) for s in (-1, 1)])
    p.at = Matrix.Identity(4)
    # small foot behind the pins and a rear brace
    p.add(M["black"], box(3.4, 1.9, 0.16, 0, 1.05, 0.08, 0.07, 2), tube([(0, 1.85, 0.14), (0, 2.52, 4.8)], 0.12, 10, 0, flat=(0.42, 0.16)))
    for s, mat in ((-1, "black"), (1, "red")):
        p.add(M[mat], tube([(s * 0.8, 0.12, 0.38), (s * 0.96, 0.03, 0.28), (s * 1.0, 0.0, 0.18)], 0.085, 10, 0.12))
        p.add(M["tin"], cyl(0.085, 0.18, s * 1.0, 0.0, 0.0, seg=10))
    return p


@builds("acs712")
def acs712(k):
    return module(k)


@builds("linefinder")
def linefinder(k):
    p = module(k)
    z = ZT
    # black TCRT5000 housing with a divider and two lenses: IR emitter and phototransistor
    p.add(M["black"], box(2.06, 1.0, 0.34, 0, -1.28, z + 0.17, 0.09, 2), name="Sensor")
    p.add(M["black"], box(0.24, 0.76, 0.32, 0, -1.31, z + 0.33, 0.04, 1), name="Sensor")
    for x, mat in ((-0.52, "lens_ir"), (0.52, "lens_pd")):
        p.add(M[mat], lathe([(0.36, z + 0.3), (0.36, z + 0.45), (0.28, z + 0.53), (0.13, z + 0.57), (0, z + 0.58)], x, -1.34, 0, seg=24, close=False), name="Lens")
        p.add(M["slot"], cyl(0.39, 0.04, x, -1.34, z + 0.34, seg=20), name="Lens")
    p.add(M["inkd"], text("TCRT5000", 0.17, 0.0, -0.742, z + 0.18, "front"))
    return p

@builds("flightcontroller")
def flightcontroller(k):
    p = module(k)
    z = ZT
    # the gyro sits under a small metal shield near the main chip
    p.add(M["steel"], box(0.86, 0.86, 0.3, 2.15, 1.9, z + 0.17, 0.13, 2), name="Gyro")
    p.add(M["slot"], cyl(0.11, 0.02, 2.15, 1.9, z + 0.33, seg=12), name="Gyro")
    p.add(M["inkd"], text("GYRO", 0.12, 2.15, 2.45, z + 0.325), name="Gyro")
    # small status LEDs and a white arrow showing the front
    p.add(M["yellow"], cyl(0.1, 0.03, 3.25, 1.25, z + 0.04, seg=12), name="LED")
    p.add(M["ink"], text("FRONT  ^", 0.15, 0.0, 2.34, z + 0.012), name="Print")
    return p

@builds("rcreceiver")
def rcreceiver(k):
    p = module(k)
    z = ZT
    # two U.FL sockets with coax antennas
    for s in (-1, 1):
        bx, by = s * 2.75, 1.82
        p.add(M["nickel"], cyl(0.26, 0.2, bx, by, z, seg=18, b=0.04), name="UFL")
        p.add(M["slot"], cyl(0.11, 0.04, bx, by, z + 0.2, seg=12), name="UFL")
        p.add(M["nickel"], cyl(0.08, 0.14, bx, by, z + 0.2, seg=10), name="UFL")
        p.add(M["black"], tube(curve([(bx, by, z + 0.34), (s * 2.9, 2.15, z + 0.52), (s * 3.05, 2.65, z + 1.25), (s * 2.85, 3.3, z + 1.8), (s * 2.55, 3.78, z + 2.15)], 8), 0.065, 9, 0), name="Antenna")
        p.add(M["nickel"], cyl(0.085, 0.24, s * 2.55, 3.78, z + 2.15, seg=10, b=0.02), name="Antenna")
    p.add(M["inkd"], text("BIND", 0.12, 2.55, 0.72, z + 0.008), name="Print")
    return p

@builds("carchassis")
def carchassis(k):
    """a four-wheel robot car without its electronics: it drives towards +x, and parts stand on its top plate (deck in web/js/more-parts.js)"""
    p = part(k)
    TOP = 6.4                                         # the top of the upper plate
    plate = material("Car_Plate", (1.0, 0.56, 0.02), 0, 0.38)
    def outline(x1, x2, h, cut):
        return [(x1 + cut, -h), (x2 - cut * 1.6, -h), (x2, -h + cut * 1.6), (x2, h - cut * 1.6), (x2 - cut * 1.6, h), (x1 + cut, h), (x1, h - cut), (x1, -h + cut)]
    p.add(plate, prism(outline(-16.5, 16.5, 7.1, 1.1), TOP - 0.4, TOP, 0.06, 2), name="Top")
    p.add(M["dark"], prism(outline(-15, 15, 4.4, 1.0), 2.5, 2.85, 0.05, 2), name="Bottom")
    # brass pillars between the plates, with a screw on top
    for x in (-13.8, -3.4, 3.4, 13.2):
        for y in (-3.6, 3.6):
            p.add(M["brass"], cyl(0.3, TOP - 0.4 - 2.85, x, y, 2.85, seg=6), name="Pillars")
    for x, y in ((-15.4, -5.6), (-15.4, 5.6), (12.6, -6.2), (12.6, 6.2)):
        p.add(M["nickel"], cyl(0.3, 0.1, x, y, TOP, seg=18, b=0.03), name="Screws")
        p.add(M["slot"], box(0.38, 0.07, 0.02, x, y, TOP + 0.105), box(0.07, 0.38, 0.02, x, y, TOP + 0.105), name="Screws")
    # four yellow-grey gear motors under the plate, each with its wheel: left is +y
    n = 0
    for x in (9.6, -9.6):
        for s in (1, -1):
            n += 1
            p.add(M["white"], box(4.4, 2.6, 2.5, x, s * 5.1, 4.7, 0.25, 3), name="Gearbox")
            p.add(M["steel"], move(cyl(1.05, 3.4, seg=32, b=0.1), (x - (2.1 if x > 0 else -2.1) - (3.4 if x > 0 else 0), s * 5.1, 4.7), ry=90), name="Motor")
            p.add(M["nickel"], cyl(0.3, 2.2, x, s * 7.1 - 1.1, 5.0, "Y", 20), name="Axles")
            ro = p.node(f"Car_Wheel{n}", (x, s * 8.9, 5.0), role=f"wheel{n}")
            w = lambda r, h, y0, seg=48, b=0.0: move(cyl(r, h, seg=seg, b=b), (x, s * 8.9 + y0 + h, 5.0), rx=90)
            p.add(M["rubber"], w(4.72, 2.6, -1.3, 64, 0.35), on=ro, name="Tyre")
            p.add(M["rubber"], *[move(move(box(1.0, 2.5, 0.5, 0, 0, 4.72, 0.1, 1), (0, 0, 0), ry=a * 360 / 20), (x, s * 8.9, 5.0)) for a in range(20)], on=ro, name="Tread")
            p.add(M["yellow"], w(3.15, 2.72, -1.36, 48, 0.12), on=ro, name="Rim")
            p.add(M["dark"], w(2.6, 2.76, -1.38, 48), on=ro, name="Rim")
            p.add(M["yellow"], *[move(move(box(0.8, 3.0, 2.7, 0, 0, 1.45, 0.08, 1), (0, 0, 0), ry=a * 72), (x, s * 8.9, 5.0)) for a in range(5)], w(0.95, 2.96, -1.48, 32, 0.1), on=ro, name="Spokes")
            p.add(M["nickel"], w(0.34, 3.1, -1.55, 20, 0.05), on=ro, name="Axle")
    # front and rear bumper, headlights and tail lights
    for s, x in ((1, 17.2), (-1, -17.0)):
        p.add(M["dark"], tube(curve([(x - s * (4.4 if s > 0 else 2.6), -4.1, 2.95), (x - s * 0.5, -4.6, 3.3), (x, -3.6, 3.5), (x, 0, 3.5), (x, 3.6, 3.5), (x - s * 0.5, 4.6, 3.3), (x - s * (4.4 if s > 0 else 2.6), 4.1, 2.95)], 10), 0.36, 14, 0), name="Bumper")
    lamp = material("Car_Lamp", (0.95, 0.95, 0.88), 0, 0.15)
    tail = material("Car_Tail", (0.75, 0.03, 0.03), 0, 0.2)
    for y in (-4.6, 4.6):
        p.add(M["dark"], move(cyl(0.85, 0.7, seg=32, b=0.08), (16.2, y, 5.0), ry=90), box(0.5, 0.6, 0.9, 16.4, y, 5.75, 0.04, 1), name="Lamps")
        p.add(lamp, move(cyl(0.66, 0.18, seg=32, b=0.06), (16.85, y, 5.0), ry=90), name="Lamps")
        p.add(tail, box(0.4, 1.5, 0.75, -16.35, y, 5.7, 0.08, 2), name="Lamps")
    # the screw terminal that the motors of each side are wired to
    p.add(M["blue"] if "blue" in M else M["dark"], box(4.3, 1.9, 1.35, 7.5, 3.5, TOP + 0.675, 0.08, 2), name="Terminal")
    for x in (6, 7, 8, 9):
        p.add(M["nickel"], cyl(0.34, 0.1, x, 3.5, TOP + 1.35, seg=20, b=0.02), name="Terminal")
        p.add(M["slot"], box(0.5, 0.09, 0.02, x, 3.5, TOP + 1.455), name="Terminal")
    p.add(M["inkd"], text("LEFT", 0.55, 6.5, 2.0, TOP + 0.01), text("RIGHT", 0.55, 8.6, 2.0, TOP + 0.01), *[text(t, 0.6, x, 5.0, TOP + 0.01) for x, t in ((6, "+"), (7, "-"), (8, "+"), (9, "-"))], name="Print")
    return p

@builds("droneframe")
def droneframe(k):
    """a quadcopter frame with its four motors, propellers and speed controllers: its nose points to +x, and parts stand on its middle plate
    (deck in web/js/more-parts.js). Motor 1 is rear left, 2 rear right, 3 front right and 4 front left, as the flight controller mixes them"""
    p = part(k)
    TOP = 3.6
    carbon = material("Drone_Carbon", (0.022, 0.024, 0.027), 0.1, 0.42)
    c = 2.0
    p.add(carbon, prism([(-14 + c, -6.5), (14 - 2 * c, -6.5), (14, -6.5 + 2 * c), (14, 6.5 - 2 * c), (14 - 2 * c, 6.5), (-14 + c, 6.5), (-14, 6.5 - c), (-14, -6.5 + c)], TOP - 0.4, TOP, 0.06, 2), name="Plate")
    p.add(M["yellow"], box(0.5, 6.0, 0.06, 12.9, 0, TOP + 0.02, 0.0, 1), name="Nose")
    p.add(M["ink"], text("FRONT", 0.8, 11.0, -4.6, TOP + 0.01), name="Print")
    esc = material("Esc_Board", (0.012, 0.13, 0.08), 0, 0.42)
    bell = material("Drone_Bell", (0.48, 0.035, 0.04), 0.78, 0.28)
    for n, sx, sy in ((1, -1, 1), (2, -1, -1), (3, 1, -1), (4, 1, 1)):
        mx, my = sx * 16.5, sy * 19.0
        ax, ay = sx * 7.5, sy * 4.5
        L, turn = math.hypot(mx - ax, my - ay), math.degrees(math.atan2(my - ay, mx - ax))
        mid = lambda t: (ax + (mx - ax) * t, ay + (my - ay) * t)
        # a carbon arm under the plate, a round motor mount and a foot with a rubber tip
        p.add(carbon, move(box(L + 1.5, 2.2, 0.5, 0, 0, 0, 0.1, 2), (*mid(0.5), TOP - 0.66), rz=turn), cyl(2.15, 0.5, mx, my, TOP - 0.91, seg=40, b=0.08), name="Arms")
        p.add(M["dark"], cyl(0.55, TOP - 1.3, mx, my, 0.4, seg=24, r2=0.85), name="Feet")
        p.add(M["rubber"], cyl(0.75, 0.45, mx, my, 0, seg=24, b=0.1), name="Feet")
        # its speed controller on the arm and the three motor wires
        ex, ey = mid(0.5)
        p.add(esc, move(box(4.0, 1.8, 0.2, 0, 0, 0, 0.05, 1), (ex, ey, TOP - 0.3), rz=turn), name="ESC")
        p.add(M["epoxy"], *[move(box(0.7, 0.6, 0.2, a, b, 0, 0.03, 1), (ex, ey, TOP - 0.12), rz=turn) for a in (-1.1, 0, 1.1) for b in (-0.42, 0.42)], name="ESC")
        d = Vector((mx - ax, my - ay, 0)).normalized(); q = Vector((-d.y, d.x, 0))
        for a, m in ((-0.45, "red"), (0, "yellow"), (0.45, "black")):
            s0 = Vector((ex, ey, TOP - 0.2)) + d * 1.9 + q * a; s1 = Vector((mx, my, TOP - 0.1)) - d * 1.6 + q * a
            p.add(M[m], tube(curve([tuple(s0), tuple((s0 + s1) / 2 + Vector((0, 0, 0.25))), tuple(s1)], 8), 0.13, 10, 0), name="Wires")
        label = mid(0.16)
        p.add(M["ink"], text(f"M{n}", 0.9, sx * 7.4, sy * 5.5, TOP + 0.01), name="Print")
        # the motor: stator, coils and the bell that turns with the propeller
        z = TOP - 0.41
        p.add(M["dark"], cyl(1.5, 0.4, mx, my, z, seg=40, b=0.06), name="Base")
        p.add(M["copper"], *[move(box(0.28, 0.5, 0.9), (mx + 1.05 * math.cos(a * math.tau / 12), my + 1.05 * math.sin(a * math.tau / 12), z + 0.85), rz=a * 30) for a in range(12)], name="Coils")
        ro = p.node(f"Drone_Prop{n}", (mx, my, z + 1.5), role=f"prop{n}")
        p.add(bell, lathe([(1.62, z + 0.95), (1.62, z + 1.75), (1.45, z + 2.0), (0.5, z + 2.1), (0, z + 2.1)], mx, my, 0, seg=44, close=False), lathe([(1.5, z + 1.7), (1.5, z + 0.95), (1.62, z + 0.95)], mx, my, 0, seg=44, close=False), on=ro, name="Bell")
        p.add(M["nickel"], cyl(0.26, 1.35, mx, my, z + 2.05, seg=20, b=0.05), on=ro, name="Shaft")
        # a three-blade propeller; neighbours turn opposite ways, so their blades lean the other way too
        way = 1 if n in (2, 4) else -1
        p.add(M["orange"] if sx > 0 else M["black"], cyl(0.85, 0.7, mx, my, z + 2.15, seg=30, b=0.1), on=ro, name="Hub")
        for a in range(3):
            pts = [(0.5, -0.42), (2.2, -1.0), (5.0, -1.05), (7.9, -0.55), (8.7, 0.15), (8.3, 0.55), (5.0, 0.6), (2.2, 0.55), (0.5, 0.42)]
            if way < 0:
                pts = [(x, -y) for x, y in pts][::-1]
            b = move(prism(pts, -0.07, 0.07, 0.03, 1), (0, 0, 0), rx=12 * way)
            p.add(M["orange"] if sx > 0 else M["black"], move(b, (mx, my, z + 2.5), rz=a * 120 + n * 25), on=ro, name="Blades")
        p.add(M["nickel"], cyl(0.42, 0.4, mx, my, z + 2.85, seg=6), on=ro, name="Nut")
    # the power board: + and - from the battery, and a signal pad for each motor
    board = material("Drone_Power", (0.02, 0.06, 0.2), 0, 0.4)
    p.add(board, box(7.2, 1.7, 0.12, -1.0, -5.5, TOP + 0.06, 0.03, 1), name="Pads")
    for i, t in enumerate(("+", "-", "1", "2", "3", "4")):
        x = -3.5 + i
        p.add(M["gold"], cyl(0.34, 0.05, x, -5.5, TOP + 0.11, seg=20), name="Pads")
        p.add(M["ink"], text(t, 0.5, x, -4.9, TOP + 0.125), name="Print")
    return p

@builds("dronemotor")
def dronemotor(k):
    p = part(k)
    # servo-style plug and three wires to the ESC
    p.add(M["black"], box(2.9, 0.75, 0.48, 0, 0, 0.34, 0.06, 2), name="Plug")
    p.add(M["slot"], box(2.72, 0.06, 0.16, 0, -0.34, 0.43), name="Plug")
    p.add(M["gold"], *[pin(x, 0, 0, 0.62, 0.15) for x in (-1, 0, 1)], name="Pins")
    for x, m in ((-1, "orange"), (0, "red"), (1, "black")):
        p.add(M[m], tube(curve([(x, 0.36, 0.42), (x * 1.15, 0.9, 0.95), (x * 0.78, 1.35, 0.7), (x * 0.55, 1.55, 0.68)], 7), 0.08, 10, 0), name="Wires")
    # green ESC board with MOSFETs, a capacitor and a thick battery lead
    esc = material("Esc_Board", (0.012, 0.13, 0.08), 0, 0.42)
    p.add(esc, box(2.75, 2.85, 0.16, 0, 2.68, 0.62, 0.07, 2), name="ESC")
    p.add(M["ink"], text("30A ESC", 0.18, 0, 1.55, 0.705), text("2-4S", 0.14, 0.85, 1.55, 0.705, bold=False))
    p.add(M["epoxy"], *[box(0.48, 0.42, 0.16, a, 1.75, 0.77, 0.03, 1) for a in (-0.75, 0, 0.75)], name="FET")
    p.add(M["epoxy"], box(0.74, 0.56, 0.22, 0.55, 3.35, 0.8, 0.04, 1), name="FET")
    p.add(M["tin"], *[box(0.09, 0.28, 0.05, 0.55 + a, 3.64, 0.8) for a in off(4, 0.17)], name="FET")
    p.add(M["nickel"], cyl(0.24, 0.52, -0.86, 3.28, 0.69, seg=20, b=0.04), name="Cap")
    p.add(M["slot"], cyl(0.2, 0.02, -0.86, 3.28, 1.21, seg=16), name="Cap")
    p.add(M["red"], box(0.42, 0.38, 0.16, 0.95, 3.35, 0.78, 0.04, 1), name="Cap")
    p.add(M["steel"], box(0.4, 0.6, 0.12, -0.45, 3.8, 0.85, 0.04, 1), name="Pads")
    # brushless motor stator and red bell
    bx, by = 0.0, 2.8
    p.add(M["dark"], cyl(1.15, 0.32, bx, by, 0.7, seg=40, b=0.06), name="Base")
    p.add(M["steel"], cyl(0.98, 0.1, bx, by, 1.0, seg=36), name="Stator")
    p.add(M["copper"], *[move(box(0.18, 0.3, 0.22), (bx + 0.72 * math.cos(a * math.tau / 12), by + 0.72 * math.sin(a * math.tau / 12), 1.11), rz=math.degrees(a * math.tau / 12)) for a in range(12)], name="Coils")
    p.add(M["steel"], cyl(0.32, 1.1, bx, by, 1.05, seg=20), name="Bearing")
    ro = p.node("Drone_Rotor", (0, by, 1.22), role="rotor")
    bell = material("Drone_Bell", (0.48, 0.035, 0.04), 0.78, 0.28)
    p.add(bell, lathe([(1.22, 1.16), (1.22, 1.86), (1.15, 2.02), (1.0, 2.08), (0.5, 2.08), (0.5, 1.1)], bx, by, 0, seg=40, close=False), on=ro, name="Bell")
    for a in range(8):
        ang = a * math.tau / 8 + 0.2
        p.add(M["slot"], move(box(0.1, 0.36, 0.44), (bx + 1.225 * math.cos(ang), by + 1.225 * math.sin(ang), 1.6), rz=math.degrees(ang)), on=ro, name="Vents")
    p.add(M["nickel"], cyl(0.33, 0.3, bx, by, 2.06, seg=24, b=0.05), on=ro, name="Shaft")
    p.add(M["inkd"], text("2205", 0.24, bx, by - 0.72, 2.086), text("2300KV", 0.16, bx, by - 0.2, 2.086, bold=False), on=ro, name="Print")
    # two-blade propeller, swept and slightly twisted
    for s in (-1, 1):
        pts = [(s * 0.24, by - 0.22), (s * 1.05, by - 0.36), (s * 2.12, by - 0.47), (s * 2.5, by - 0.16), (s * 2.38, by + 0.2), (s * 1.25, by + 0.32), (s * 0.24, by + 0.18)]
        if s < 0:
            pts = pts[::-1]
        p.add(M["black"], prism(pts, 2.4, 2.48, 0.03, 2), on=ro, name="Prop")
        tip = [(s * 2.12, by - 0.47), (s * 2.5, by - 0.16), (s * 2.38, by + 0.2), (s * 2.18, by + 0.26), (s * 2.28, by - 0.12)]
        if s < 0:
            tip = tip[::-1]
        p.add(M["orange"], prism(tip, 2.395, 2.485, 0.025, 1), on=ro, name="Prop")
        p.add(M["inkd"], text("L" if s < 0 else "R", 0.18, s * 1.6, by, 2.486), on=ro, name="Print")
    p.add(M["orange"], cyl(0.34, 0.26, bx, by, 2.23, seg=28, b=0.05), on=ro, name="Hub")
    p.add(M["nickel"], cyl(0.17, 0.14, bx, by, 2.5, seg=14, b=0.03), on=ro, name="Nut")
    p.add(M["slot"], box(0.14, 0.03, 0.02, bx, by, 2.642, 0.0, 1), box(0.03, 0.14, 0.02, bx, by, 2.642, 0.0, 1), on=ro, name="Nut")
    return p

@builds("gps")
def gps(k):
    p = module(k)
    z = ZT
    ax, ay = 0.4, 2.85
    p.add(M["white"], box(3.6, 3.6, 0.55, ax, ay, z + 0.275, 0.12, 2))
    p.add(M["nickel"], box(2.75, 2.75, 0.03, ax, ay, z + 0.565, 0.04, 1), cyl(1.15, 0.02, ax, ay, z + 0.58, seg=28))
    bx, by = -2.75, 2.65
    p.add(M["black"], cyl(1.25, 0.22, bx, by, z, seg=36, b=0.04))
    p.add(M["nickel"], cyl(1.05, 0.06, bx, by, z + 0.24, seg=36, b=0.02))
    p.add(M["steel"], box(0.35, 1.1, 0.1, bx, by + 0.4, z + 0.31, 0.03, 1))
    return p


@builds("laser")
def laser(k):
    p = module(k)
    z = ZT
    bx, by, bz = 1.35, -0.05, z + 0.72
    p.add(M["black"], move(cyl(0.72, 0.3, seg=22, b=0.03), (bx, by, bz), rx=90))
    p.add(M["brass"], move(cyl(0.67, 1.75, seg=24, b=0.04), (bx, by - 0.25, bz), rx=90))
    p.add(M["nickel"], move(lathe([(0.68, 0), (0.68, 0.12), (0.58, 0.16), (0.56, 0.3), (0.5, 0.34), (0, 0.34)], seg=24), (bx, by - 1.95, bz), rx=90))
    p.add(M["lens"], move(cyl(0.44, 0.05, seg=24, b=0.02), (bx, by - 2.29, bz), rx=90))
    return p


@builds("tcs34725")
def tcs34725(k):
    p = module(k)
    z = ZT
    lx, ly = -0.15, 1.35
    p.add(M["epoxy"], box(1.45, 1.45, 0.5, lx, ly, z + 0.27, 0.08, 2))
    p.add(M["clear"], lathe([(0.62, z + 0.52), (0.62, z + 0.62), (0.52, z + 0.8), (0.32, z + 0.92), (0, z + 0.96)], lx, ly, 0, seg=28, close=False))
    for sx in (-1, 1):
        for sy in (-1, 1):
            p.add(M["white"], box(0.34, 0.3, 0.16, lx + sx * 0.98, ly + sy * 0.58, z + 0.12, 0.04, 1))
    return p


@builds("tds")
def tds(k):
    p = module(k)
    z = ZT
    py = -4.45
    p.add(M["white"], box(1.5, 2.2, 0.55, 0, py, z + 0.35, 0.22, 2))
    p.add(M["black"], box(1.7, 0.5, 0.62, 0, py + 0.8, z + 0.38, 0.1, 1))
    for s in (-1, 1):
        p.add(M["steel"], move(cyl(0.09, 1.2, seg=12), (s * 0.38, py - 1.05, z + 0.35), rx=90))
    p.add(M["black"], tube(curve([(0, -1.5, z + 0.05), (0, -2.0, z + 0.35), (0, -2.7, z + 0.5), (0, py + 1.05, z + 0.42)], 7), 0.09, 10, 0))
    return p


@builds("vibration")
def vibration(k):
    p = module(k)
    z = ZT
    y = -1.05
    p.add(M["sky"], move(cyl(0.38, 2.3, seg=24, b=0.04), (-0.85, y, z + 0.38), ry=90))
    p.add(M["nickel"], *[move(cyl(0.41, 0.16, seg=24, b=0.02), (x, y, z + 0.38), ry=90) for x in (-0.85, 1.29)])
    return p



# ================================================================== 200-part catalogue builders
@builds("sht31", "aht20", "sht40")
def sht31(k):
    p = module(k)
    z, x, y = ZT, 0.1, 1.38
    p.add(M["white"], box(1.72, 1.45, 0.38, x, y, z + 0.19, 0.07, 2))
    p.add(M["light"], box(1.42, 1.16, 0.05, x, y, z + 0.405, 0.03, 1))
    p.add(M["slot"], box(0.55, 0.3, 0.015, x, y - 0.18, z + 0.43, 0.02, 1))
    p.add(M["inkd"], text({"sht31": "SHT31", "aht20": "AHT20", "sht40": "SHT40"}[k], 0.19, x, y + 0.36, z + 0.434))
    return p


@builds("bh1750")
def bh1750(k):
    p = module(k)
    z, x, y = ZT, 0.15, 1.52
    p.add(M["epoxy"], box(1.34, 1.34, 0.14, x, y, z + 0.07, 0.03, 1))
    p.add(M["glass"], lathe([(0.78, z + 0.1), (0.76, z + 0.22), (0.6, z + 0.32), (0.34, z + 0.37), (0, z + 0.38)], x, y, 0, seg=32, close=False))
    p.add(M["clear"], cyl(0.56, 0.03, x, y, z + 0.15, seg=28))
    return p


@builds("vl53l0x", "vl53l1x")
def vl53l0x(k):
    p = module(k)
    z, x, y = ZT, 0.7, 1.5
    p.add(M["steel"], box(3.1, 2.1, 0.3, x, y, z + 0.15, 0.09, 2))
    p.add(M["dark"], box(2.75, 1.78, 0.13, x, y, z + 0.365, 0.05, 1))
    for dx in (-0.58, 0.58):
        p.add(M["slot"], cyl(0.34, 0.06, x + dx, y, z + 0.42, seg=24, b=0.02))
        p.add(M["glass"], cyl(0.25, 0.035, x + dx, y, z + 0.47, seg=20))
    p.add(M["inkd"], text("VL53L1X" if k == "vl53l1x" else "VL53L0X", 0.2, x, y + 0.62, z + 0.435))
    return p


@builds("max30102")
def max30102(k):
    p = module(k)
    z, x, y = ZT, 0.2, 1.55
    glassm = material("MAX_Glass", (0.018, 0.022, 0.03), 0, 0.08, 0.75)
    p.add(M["black"], box(2.08, 1.58, 0.2, x, y, z + 0.1, 0.07, 2))
    p.add(glassm, box(1.72, 1.2, 0.06, x, y, z + 0.22, 0.05, 2))
    p.add(material("MAX_Red", (0.36, 0.025, 0.03), 0, 0.2), cyl(0.19, 0.012, x - 0.38, y, z + 0.255, seg=16))
    p.add(material("MAX_IR", (0.16, 0.06, 0.24), 0, 0.2), cyl(0.19, 0.012, x + 0.38, y, z + 0.255, seg=16))
    p.add(M["inkd"], text("MAX30102", 0.15, x, y + 0.48, z + 0.262))
    return p


@builds("mlx90614")
def mlx90614(k):
    p = module(k)
    z, x, y = ZT, 0.35, 1.48
    p.add(M["nickel"], cyl(0.67, 0.74, x, y, z, seg=36, b=0.06))
    p.add(M["nickel"], lathe([(0.67, z + 0.74), (0.64, z + 0.86), (0.54, z + 0.94), (0.42, z + 0.98), (0.42, z + 1.0)], x, y, 0, seg=32, close=False))
    p.add(material("MLX_Window", (0.035, 0.03, 0.03), 0, 0.1), cyl(0.42, 0.02, x, y, z + 1.0, seg=28))
    for a in range(4):
        ang = math.radians(45 + a * 90)
        p.add(M["tin"], box(0.11, 0.42, 0.06, x + math.cos(ang) * 0.48, y + math.sin(ang) * 0.48, z + 0.03, 0.02, 1))
    p.add(M["inkd"], text("MLX90614", 0.18, x, y - 0.95, z + 0.02))
    return p


@builds("sgp30")
def sgp30(k):
    p = module(k)
    z, x, y = ZT, 0.2, 1.5
    p.add(M["nickel"], box(1.46, 1.3, 0.56, x, y, z + 0.28, 0.13, 2))
    p.add(M["steel"], box(1.25, 1.08, 0.06, x, y, z + 0.59, 0.05, 1))
    p.add(M["slot"], box(0.36, 0.36, 0.02, x, y - 0.15, z + 0.625, 0.08, 1))
    p.add(M["inkd"], text("SGP30", 0.17, x, y + 0.26, z + 0.625))
    return p


@builds("hmc5883l")
def hmc5883l(k):
    return module(k)


@builds("apds9960")
def apds9960(k):
    p = module(k)
    z, x, y = ZT, 0.25, 1.55
    p.add(M["black"], box(1.56, 1.36, 0.15, x, y, z + 0.075, 0.04, 1))
    p.add(M["clear"], box(1.3, 1.08, 0.14, x, y, z + 0.215, 0.05, 2))
    p.add(material("APDS_Chip", (0.025, 0.035, 0.045), 0.3, 0.25), box(0.72, 0.62, 0.06, x, y - 0.05, z + 0.14, 0.04, 1))
    p.add(M["inkd"], text("APDS9960", 0.15, x, y + 0.45, z + 0.302))
    return p


@builds("mq3", "mq7", "mq4", "mq5", "mq8")
def mq_gas(k):
    p = module(k)
    x, y, z = -0.5, -1.02, ZT
    p.add(M["black"], cyl(1.38, 0.26, x, y, z, seg=40, b=0.04))
    p.add(M["brushed"], lathe([(1.3, z + 0.26), (1.3, z + 0.7), (1.24, z + 0.74)], x, y, 0, seg=40, close=False), lathe([(1.24, z + 1.62), (1.24, z + 1.72), (1.12, z + 1.82), (0.86, z + 1.84)], x, y, 0, seg=40, close=False))
    mesh = material("Wire_Mesh", (0.5, 0.5, 0.52), 0.7, 0.4, image="mesh")
    side = lathe([(1.22, z + 0.72), (1.22, z + 1.64)], x, y, 0, seg=40, uv=True, close=False)
    top = lathe([(0.9, z + 1.82), (0, z + 1.86)], x, y, 0, seg=40, close=False)
    lay_over(top, (x - 1.3, y - 1.3, x + 1.3, y + 1.3))
    la = side.loops.layers.uv.verify()
    for f in side.faces:
        for lo in f.loops:
            lo[la].uv = (lo[la].uv.x * 3, lo[la].uv.y * 0.35)
    p.add(mesh, side, top, name="Mesh")
    p.add(M["inkd"], text({"mq3": "MQ-3", "mq7": "MQ-7", "mq4": "MQ-4", "mq5": "MQ-5", "mq8": "MQ-8"}[k], 0.22, x, y - 0.2, z + 0.005))
    return p


@builds("uv")
def uv(k):
    p = module(k)
    z, x, y = ZT, 0.0, 1.28
    p.add(M["steel"], box(1.34, 1.34, 0.14, x, y, z + 0.07, 0.04, 1))
    p.add(material("UV_Package", (0.06, 0.08, 0.15), 0, 0.3), box(0.92, 0.92, 0.2, x, y, z + 0.2, 0.06, 2))
    p.add(M["glass"], lathe([(0.48, z + 0.3), (0.48, z + 0.4), (0.38, z + 0.49), (0.2, z + 0.54), (0, z + 0.55)], x, y, 0, seg=28, close=False))
    p.add(M["inkd"], text("GUVA-S12SD", 0.17, x, y - 1.05, z + 0.01))
    return p


@builds("dust")
def dust(k):
    p = module(k)
    z, x, y = ZT, 0.2, 1.5
    body = [(x - 1.5, y - 1.0), (x + 1.5, y - 1.0), (x + 1.5, y + 1.0), (x - 1.5, y + 1.0)]
    p.add(M["black"], holed(body, (x + 0.35, y, 0.42), z - 0.01, z + 1.0), name="Case")        # the air goes straight through the hole
    p.add(M["steel"], holed([(a * 0.9 + x * 0.1, b * 0.86 + y * 0.14) for a, b in body], (x + 0.35, y, 0.46), z + 0.98, z + 1.04), name="Cover")
    p.add(M["slot"], cyl(0.42, 0.02, x + 0.35, y, z, seg=28), name="Case")
    p.add(M["steel"], lathe([(0.41, z + 1.03), (0.5, z + 1.03), (0.5, z + 1.1), (0.41, z + 1.1), (0.41, z + 1.03)], x + 0.35, y, 0, seg=32, close=False), name="Cover")
    screw(p, x + 1.1, y - 0.6, z + 1.04, 0.12)
    p.add(M["inkd"], text("SHARP", 0.24, x - 0.72, y + 0.2, z + 1.044), text("2Y1010", 0.19, x - 0.72, y - 0.15, z + 1.044, bold=False))
    return p


@builds("ina219", "voltagesensor", "hx711", "amg8833", "ams1117", "eeprom", "canbus", "pn532", "ads1115", "mcp4725")
def plain_module(k):
    p = module(k)
    z = ZT
    if k == "hx711":
        for x in (-2.75, -1.95, -1.15, -0.35):
            p.add(M["gold"], box(0.42, 0.42, 0.035, x, 2.08, z + 0.02, 0.04, 1), name="Pads")
            p.add(M["slot"], cyl(0.11, 0.012, x, 2.08, z + 0.041, seg=10), name="Pads")
    elif k == "canbus":
        p.add(M["inkd"], text("CANH  CANL", 0.15, 3.3, 1.05, z + 0.005))
    elif k == "amg8833":
        x, y = 0.2, 1.55
        p.add(M["steel"], box(1.56, 1.56, 0.42, x, y, z + 0.21, 0.17, 2))
        p.add(M["dark"], box(1.26, 1.26, 0.09, x, y, z + 0.45, 0.06, 1))
        p.add(material("AMG_Lens", (0.05, 0.055, 0.06), 0, 0.08, 0.55), cyl(0.44, 0.06, x, y, z + 0.48, seg=28))
    elif k == "eeprom":
        for a in range(3):
            p.add(M["gold"], box(0.28, 0.2, 0.03, -2.1, 0.95 + a * 0.25, z + 0.015, 0.02, 1), name="Pads")
    return p


@builds("usbttl")
def usbttl(k):
    p = module(k)
    z, x, y = ZT, -2.9, 1.65
    p.add(M["steel"], box(4.2, 1.75, 1.05, x, y, z + 0.52, 0.1, 2))
    p.add(M["steel"], box(3.9, 1.5, 0.26, x, y, z + 0.16, 0.05, 1))
    p.add(M["slot"], box(0.06, 1.35, 0.5, x - 2.11, y, z + 0.5, 0.03, 1), name="Port")
    p.add(M["light"], box(3.0, 1.3, 0.05, x - 0.42, y, z + 1.045, 0.03, 1))
    p.add(M["gold"], *[box(0.35, 0.11, 0.03, x - 1.4 + a * 0.55, y, z + 0.62) for a in off(5, 0.32)], name="Contacts")
    p.add(M["inkd"], text("USB", 0.24, x + 0.6, y, z + 1.072))
    return p


@builds("soilcap")
def soilcap(k):
    p = part(k)
    # header at the front and a long black probe board with gold traces
    p.add(M["black"], box(3.6, 0.78, 0.55, 0, 0, 0.43, 0.05, 1), name="Header")
    p.add(M["gold"], *[pin(x, 0, 0, 0.24, 0.16) for x in (-1, 0, 1)], name="Pins")
    pcbmat = material("CapSoil_PCB", (0.035, 0.04, 0.05), 0, 0.36)
    p.add(pcbmat, box(2.9, 5.5, 0.14, 0, 2.85, 0.44, 0.06, 2), box(2.3, 5.6, 0.1, 0, 8.2, 0.4, 0.04, 2), name="Board")
    # gold capacitive traces, alternating fingers at the tip
    gold = M["gold"]
    for i, x in enumerate((-0.72, -0.36, 0.0, 0.36, 0.72)):
        p.add(gold, box(0.17, 4.9, 0.025, x, 7.85, 0.462 + (i % 2) * 0.012), name="Traces")
        p.add(gold, box(0.17, 1.5 + (i % 2) * 0.55, 0.025, x, 10.15 - (i % 2) * 0.28, 0.462 + (i % 2) * 0.012), name="Traces")
    p.add(M["epoxy"], box(0.85, 1.05, 0.34, 0.45, 3.55, 0.66, 0.04, 1), name="Chip")
    p.add(M["tin"], *[box(0.12, 0.16, 0.04, 0.1 + a * 0.24, 3.0, 0.55) for a in range(4)], name="Chip")
    p.add(M["tin"], *[box(0.12, 0.16, 0.04, 0.1 + a * 0.24, 4.1, 0.55) for a in range(4)], name="Chip")
    p.add(M["ceram"], box(0.42, 0.3, 0.22, -0.65, 2.75, 0.61, 0.03, 1), name="Chip")
    p.add(M["ceram"], box(0.42, 0.3, 0.22, -0.65, 3.25, 0.61, 0.03, 1), name="Chip")
    p.add(M["ink"], text("CAP SOIL v1.2", 0.2, 0, 1.0, 0.512), text("VCC GND OUT", 0.16, 0, -0.22, 0.512))
    p.add(M["gold"], box(2.1, 0.05, 0.02, 0, 1.55, 0.46), box(2.1, 0.05, 0.02, 0, 4.2, 0.46), name="Traces")
    return p


@builds("led1w")
def led1w(k):
    p = part(k)
    z = 0.34
    # star-shaped aluminium board
    pts = []
    for i in range(16):
        a = math.tau * i / 16 + math.pi / 16
        r = 3.05 if i % 2 == 0 else 2.25
        pts.append((r * math.cos(a), 1.75 + r * math.sin(a)))
    p.add(material("Star_Alu", (0.68, 0.69, 0.7), 1, 0.36), prism(pts, 0.05, z - 0.08, 0.06, 2), name="Star")
    p.add(M["white"], prism([(0.86 * x, 1.75 + 0.86 * (y - 1.75)) for x, y in pts], z - 0.08, z, 0.05, 2), name="Insulator")
    # the emitter package and yellow phosphor dome
    p.add(M["white"], box(1.45, 1.45, 0.28, 0, 1.75, z + 0.14, 0.08, 2), name="LED")
    p.add(M["slot"], box(1.1, 1.1, 0.04, 0, 1.75, z + 0.29, 0.05, 1), name="LED")
    p.add(M["lens_rgb"], lathe([(0.62, z + 0.3), (0.62, z + 0.45), (0.54, z + 0.62), (0.36, z + 0.74), (0, z + 0.78)], 0, 1.75, 0, seg=32), name="LED")
    # red and black leads to the two solder pads and pins
    for s, m in ((-1, "red"), (1, "black")):
        p.add(M["solder"], ball(0.34, s * 1.15, 0.6, z + 0.03, (1.6, 1.1, 0.25), 14), name="Pads")
        p.add(M[m], tube(curve([(s * 0.95, 0.25, z + 0.1), (s * 0.9, -0.15, z + 0.1), (s * 0.98, 0.1, 0.16), (s, 0, 0.12)], 6), 0.11, 10, 0), name="Wire")
        p.add(M["tin"], cyl(0.09, 0.14, s, 0, 0, seg=12), name="Wire")
    p.add(M["inkd"], text("+", 0.55, -1.55, 1.55, z + 0.005), text("1W LED", 0.26, 1.25, 1.55, z + 0.005))
    return p


@builds("bicolorled")
def bicolorled(k):
    p = part(k)
    lens = M["lens_rgb"]
    x0 = 0.0
    r = 0.97
    dome = [(r, 2.45)] + [(r, 4.4)] + [(r * math.cos(math.radians(a)), 4.4 + 1.05 * math.sin(math.radians(a))) for a in range(12, 90, 13)] + [(0, 5.45)]
    p.add(lens, lathe([(0, 2.2), (0.93, 2.2)] + dome, x0, 0, 0, seg=36), name="LED")
    rim = [(1.05 * math.cos(math.radians(a)), 1.05 * math.sin(math.radians(a))) for a in range(-152, 153, 8)]
    p.add(lens, prism([(x0 + a, b) for a, b in rim], 2.2, 2.56, 0.04, 2), name="LED")
    for x, top, bend in ((-1.0, 2.9, True), (0.0, 2.9, False), (1.0, 3.05, True)):
        pts = [(x if not bend else x * 0.6, 0, top)]
        if bend:
            pts += [(x * 0.6, 0, 2.0), (x, 0, 1.55)]
        else:
            pts += [(x, 0, 1.55)]
        pts += [(x, 0, -1.2)]
        p.add(M["tin"], tube(pts, 0.095, 10, 0.14 if bend else 0), name="Legs")
    # the two tiny dies and the anvil, visible through the clear epoxy
    p.add(material("Bi_Die", (0.08, 0.08, 0.09), 0.6, 0.25), box(0.42, 0.34, 0.08, -0.25, 0, 3.05, 0.03, 1), box(0.42, 0.34, 0.08, 0.25, 0, 3.05, 0.03, 1), name="Die")
    p.add(M["steel"], box(0.9, 0.28, 0.05, 0, 0, 2.86, 0.03, 1), name="Die")
    p.add(M["slot"], box(0.16, 0.02, 0.22, 0.0, -1.02, 2.35), name="Flat")
    return p


@builds("varistor")
def varistor(k):
    p = part(k)
    body = material("MOV_Body", (0.82, 0.5, 0.05), 0, 0.42)
    dipped(p, body, 1.55, 0.42, 2.35, (-1, 1), None, seg=40)
    p.add(M["inkd"], text("10D471K", 0.52, 0, -0.215, 2.38, "front"), text("10D471K", 0.52, 0, 0.215, 2.38, "back"))
    p.add(M["inkd"], text("MOV", 0.34, 0, -0.215, 1.62, "front", bold=False), text("MOV", 0.34, 0, 0.215, 1.62, "back", bold=False))
    return p


@builds("ferritebead")
def ferritebead(k):
    p = part(k)
    z = 1.05
    fer = material("Ferrite_Bead", (0.045, 0.048, 0.055), 0, 0.78)
    p.add(fer, lathe([(0, -0.78), (0.52, -0.78), (0.64, -0.62), (0.64, 0.62), (0.52, 0.78), (0, 0.78)], 0, 0, z, "X", 28), name="Bead")
    for x in (-0.45, 0.2, 0.45):
        p.add(M["slot"], lathe([(0.645, x - 0.025), (0.645, x + 0.025)], 0, 0, z, "X", 24, close=False), name="Bead")
    leads(p, -0.78, 0.78, z, 0, (-2, 2), 0.085)
    p.add(M["ink"], text("FB", 0.3, 0, -0.652, z, "front"))
    return p


@builds("tvs")
def tvs(k):
    p = part(k)
    z, r = 1.28, 0.66
    p.add(material("TVS_Epoxy", (0.025, 0.025, 0.03), 0, 0.35), lathe([(0, -1.42), (r * 0.66, -1.42), (r, -1.25), (r, 1.25), (r * 0.66, 1.42), (0, 1.42)], 0, 0, z, "X", 30), name="Body")
    p.add(M["nickel"], lathe([(r - 0.01, 0.62), (r + 0.012, 0.64), (r + 0.012, 1.02), (r - 0.01, 1.04)], 0, 0, z, "X", 30), name="Band")
    p.add(M["laser"], move(text("1.5KE15A", 0.32, wide=1.8), (-0.18, 0, z + r + 0.004)), move(text("1.5KE15A", 0.32, face="front", wide=1.8), (-0.18, -r - 0.004, z)))
    leads(p, -1.4, 1.4, z, 0, (-2, 2), 0.09)
    return p


@builds("servo360")
def servo360(k):
    p = part(k)
    W, L, y0 = 4.65, 8.74, 1.7
    yc, ys = y0 + L / 2, 8.115
    blue = material("Servo_Body", (0.015, 0.14, 0.48), 0, 0.28)
    p.add(blue, slab(W, L, 0.02, 1.48, 0, yc, 0.16, 3), slab(W, L, 1.54, 7.48, 0, yc, 0.12, 2), slab(W, L, 7.54, 8.94, 0, yc, 0.16, 3))
    p.add(M["slot"], slab(W - 0.14, L - 0.14, 1.4, 7.6, 0, yc))
    for s in (-1, 1):
        y = yc + s * (L / 2 + 0.95)
        rect = [(-W / 2, y - 1.0), (W / 2, y - 1.0), (W / 2, y + 1.0), (-W / 2, y + 1.0)]
        p.add(blue, holed(rect, (0, y + s * 0.1, 0.42), 5.95, 6.86))
        p.add(blue, *[box(0.24, 0.9, 0.7, a, y - s * 0.62, 5.7, 0.03, 1) for a in (-1.1, 1.1)])
    p.add(blue, cyl(W / 2 - 0.03, 1.5, 0, ys, 8.9, seg=48, b=0.1), cyl(1.05, 1.5, 0, ys - 2.25, 8.9, seg=32, b=0.1))
    p.add(M["steel"], *[cyl(0.24, 0.03, a * 1.85, yc + b * 3.9, 8.93, seg=14) for a in (-1, 1) for b in (-1,)])
    sticker = material("Servo_Label", (0.03, 0.03, 0.035), 0, 0.4)
    for s, f in ((-1, "left"), (1, "right")):
        p.add(sticker, box(0.012, L - 1.1, 3.3, s * (W / 2 + 0.004), yc, 4.4))
        p.add(M["ink"], text("360 SERVO", 0.86, s * (W / 2 + 0.014), yc, 5.2, f), text("CONTINUOUS  4.8 - 6 V", 0.52, s * (W / 2 + 0.014), yc, 4.05, f, bold=False))
        p.add(M["orange"], box(0.014, L - 1.1, 0.24, s * (W / 2 + 0.005), yc, 3.05))
    rotor = p.node("Servo_Wheel", (0, ys, 11.09), role="rotor")
    wheel = material("Servo_Wheel", (0.86, 0.86, 0.84), 0, 0.36)
    p.add(wheel, cyl(2.75, 0.28, 0, ys, 10.95, seg=40, b=0.06), prism(round_rect(1.35, 1.35, 0.3, 0, ys), 10.6, 11.26, 0.06, 2), on=rotor, name="Arms")
    p.add(M["slot"], *[cyl(0.2, 0.012, math.cos(a) * 1.95, ys + math.sin(a) * 1.95, 11.236, seg=14) for a in (0.4, 1.65, 2.9, 4.15, 5.4)], on=rotor, name="Holes")
    p.add(M["nickel"], cyl(0.42, 0.09, 0, ys, 11.26, seg=24, b=0.04), on=rotor, name="Screw")
    p.add(M["slot"], box(0.6, 0.09, 0.01, 0, ys, 11.36), box(0.09, 0.6, 0.01, 0, ys, 11.36), on=rotor, name="Holes")
    p.add(M["nickel"], cyl(0.44, 0.4, 0, ys, 10.3, seg=24))
    p.add(M["black"], box(2.96, 0.98, 2.4, 0, 0, 1.25, 0.07, 2), box(1.5, 0.7, 0.62, 0, 1.75, 0.95, 0.08, 2))
    p.add(M["slot"], *[box(0.34, 0.02, 0.6, x, -0.496, 1.6) for x in (-1, 0, 1)])
    p.add(M["nickel"], *[box(0.2, 0.02, 0.4, x, -0.5, 1.55) for x in (-1, 0, 1)])
    for x, m in ((-1, "brown"), (0, "red"), (1, "orange")):
        p.add(M[m], tube(curve([(x, 0, 2.3), (x, 0.02, 2.66), (x * 0.85, 0.7, 2.75), (x * 0.45, 1.3, 1.7), (x * 0.32, 1.6, 1.0), (x * 0.32, 2.0, 0.95)], 6), 0.16, 10, 0))
    p.add(M["tin"], *[pin(x, 0, -1.0, 0.1, 0.17) for x in (-1, 0, 1)])
    return p




# ================================================================== 300-part catalogue builders
def torus(R, r, x=0, y=0, z=0, seg=40, side=10):
    bm = bmesh.new()
    rows = []
    for i in range(seg):
        a = math.tau * i / seg
        rows.append([bm.verts.new((x + (R + r * math.cos(b)) * math.cos(a), y + (R + r * math.cos(b)) * math.sin(a), z + r * math.sin(b)))
                     for b in (math.tau * j / side for j in range(side))])
    for i in range(seg):
        a, b = rows[i], rows[(i + 1) % seg]
        for j in range(side):
            bm.faces.new((a[j], b[j], b[(j + 1) % side], a[(j + 1) % side]))
    return bm


def wire_to(p, name, mat, pts, r=0.075, tip=True):
    x, y, z = p.pins[name]
    path = list(pts) + [(x, y, 0.16), (x, y, 0.0)]
    p.add(M[mat], tube(curve(path, 8), r, 8, 0), name="Leads")
    if tip:
        p.add(M["tin"], cyl(r * 0.9, 0.16, x, y, 0.0, seg=8), name="Leads")


@builds("powerresistor")
def powerresistor(k):
    p = part(k)
    p.add(M["white"], box(3.7, 1.45, 1.15, 0, 0, 1.05, 0.16, 3), name="Ceramic")
    p.add(M["cream"], box(3.5, 1.3, 0.12, 0, 0, 0.5, 0.06, 1), box(3.5, 1.3, 0.12, 0, 0, 1.6, 0.06, 1), name="Ceramic")
    p.add(M["inkd"], text("10\u03a9  5W", 0.36, 0, 0, 1.632), text("WIREWOUND", 0.17, 0, -0.44, 1.632, bold=False))
    p.add(M["inkd"], text("10\u03a9 J", 0.32, 0, -0.73, 1.08, "front"))
    for x in (-2.0, 2.0):
        p.add(M["tin"], tube([(x * 0.86, 0, 1.05), (x * 0.96, 0, 1.05), (x * 0.99, 0, 0.65), (x, 0, 0.2), (x, 0, 0)], 0.085, 9, 0.12), name="Leads")
    return p


@builds("ptc")
def ptc(k):
    p = part(k)
    body = material("PTC_Yellow", (0.86, 0.48, 0.08), 0, 0.38)
    p.add(body, lathe([(0, -0.2), (0.76, -0.2), (0.84, -0.12), (0.84, 0.12), (0.76, 0.2), (0, 0.2)], 0, 0, 1.2, "Y", 32), name="Disc")
    p.add(M["inkd"], text("PTC", 0.28, 0, -0.208, 1.32, "front"), text("0.5A", 0.2, 0, -0.208, 1.08, "front", bold=False))
    for x in (-1.0, 1.0):
        p.add(M["tin"], tube([(x * 0.28, 0, 1.0), (x * 0.5, 0, 0.72), (x, 0, 0.35), (x, 0, 0.0)], 0.075, 8, 0.12), name="Leads")
    return p




def small_led(p, lens, color_inside=None):
    r = 0.52
    p.add(lens, lathe([(0, 0.64), (r, 0.64), (r, 1.15)] + [(r * math.cos(math.radians(a)), 1.15 + r * 1.05 * math.sin(math.radians(a))) for a in (18, 36, 54, 72)] + [(0, 1.15 + r * 1.05)], 0.02, 0, 0, seg=28), name="Lens")
    rim = [(1.06 * r * math.cos(math.radians(a)), 1.06 * r * math.sin(math.radians(a))) for a in range(-145, 146, 10)]
    p.add(lens, prism(rim, 0.62, 0.78, 0.035, 2), name="Lens")
    if color_inside:
        p.add(color_inside, box(0.34, 0.34, 0.12, 0.02, 0, 0.7, 0.04, 1), name="Die")


@builds("ws2812")
def ws2812(k):
    p = module(k)
    z = ZT
    p.add(M["white"], box(1.95, 1.95, 0.4, 0, 1.12, z + 0.2, 0.08, 2), name="LED")
    p.add(M["neo"], lathe([(0.55, 0.02), (0.55, 0.1), (0.48, 0.16), (0, 0.18)], 0, 1.12, z + 0.4, seg=24), name="LED")
    p.add(M["slot"], *[box(0.26, 0.26, 0.02, sx * 1.04, 1.12 + sy * 1.04, z + 0.405) for sx in (-1, 1) for sy in (-1, 1)])
    p.add(M["gold"], *[box(0.34, 0.16, 0.04, x, 0.35, z + 0.02) for x in off(4, 0.55)])
    return p


@builds("tvsbidir")
def tvsbidir(k):
    p = part(k)
    z = 0.95
    p.add(M["epoxy"], box(1.65, 0.95, 0.62, 0, 0, z, 0.09, 2), name="Body")
    p.add(M["tin"], box(0.28, 0.98, 0.64, -0.83, 0, z, 0.06, 1), box(0.28, 0.98, 0.64, 0.83, 0, z, 0.06, 1), name="Caps")
    p.add(M["ink"], text("SMBJ15CA", 0.17, 0, 0, z + 0.315), text("15V BI", 0.15, 0, -0.25, z + 0.315, bold=False))
    for x in (-2.0, 2.0):
        p.add(M["tin"], tube([(x * 0.45, 0, z), (x * 0.82, 0, z), (x, 0, 0.55), (x, 0, 0.0)], 0.07, 8, 0.12), name="Leads")
    return p


@builds("tl431")
def tl431(k):
    p = part(k)
    to92(p, ("TL431", "2.5V"), -1)
    return p


@builds("bd139", "bd140")
def bd139(k):
    p = part(k)
    # TO-126: plastic all the way up with a screw hole through it, and a small metal face at the back
    p.add(M["epoxy"], move(holed([(-1.1, 1.55), (1.1, 1.55), (1.14, 1.7), (1.14, 4.85), (1.0, 5.0), (-1.0, 5.0), (-1.14, 4.85), (-1.14, 1.7)], (0, 4.2, 0.37), -0.24, 0.46), rx=90), name="Body")
    p.add(M["tin"], move(holed([(-0.8, 2.6), (0.8, 2.6), (0.8, 4.8), (-0.8, 4.8)], (0, 4.2, 0.45), -0.26, -0.23), rx=90), name="Back")
    lab = ("BD140", "PNP 1.5A", "288") if k == "bd140" else ("BD139", "NPN 1.5A", "331")
    p.add(M["laser"], text(lab[0], 0.48, 0, -0.465, 3.1, "front"), text(lab[1], 0.28, 0, -0.465, 2.55, "front", bold=False), text(lab[2], 0.2, 0, -0.465, 2.1, "front", bold=False))
    for x in (-1, 0, 1):
        p.add(M["tin"], box(0.36, 0.15, 0.66, x, 0, 1.27, 0.02, 1), box(0.22, 0.14, 0.9, x, 0, 0.66, 0.02, 1), name="Leads")
    return p




def dualmodule(k):
    p = part(k)
    pcb(p, k, ZT)
    ys = sorted({round(v[1], 2) for v in p.pins.values()})
    for y in ys:
        xs = sorted(v[0] for v in p.pins.values() if abs(v[1] - y) < 0.01)
        header(p, xs, y, ZT - 0.2)
        joints(p, [(x, y) for x in xs], ZT)
    return p


@builds("relay2")
def relay2(k):
    p = module(k)
    z = ZT
    for i, x in enumerate((-1.5, 2.4)):
        y = 1.72
        p.add(M["blue"], box(3.5, 2.25, 2.25, x, y, z + 1.13, 0.09, 2), name="Relay")
        p.add(M["ink"], text("5V RELAY", 0.34, x, y + 0.42, z + 2.262), text("10A 250V", 0.25, x, y - 0.05, z + 2.262, bold=False), text("SRD-05VDC", 0.24, x, y - 0.55, z + 2.262, bold=False))
        p.add(M["slot"], *[box(0.08, 1.6, 0.04, x + a, y, z + 2.27) for a in (-1.2, 1.2)])
    for x in (4.9, 5.65):
        p.add(M["blue"], box(0.62, 2.25, 0.72, x, 1.65, z + 0.37, 0.08, 2), name="Terminal")
        for y in (0.95, 2.35):
            p.add(M["steel"], cyl(0.2, 0.06, x, y, z + 0.76, seg=14), name="Screw")
            p.add(M["slot"], box(0.28, 0.06, 0.015, x, y, z + 0.795), name="Screw")
    return p


@builds("ssr")
def ssr(k):
    p = module(k)
    z = ZT
    p.add(M["black"], box(4.5, 2.7, 1.8, 0, 1.55, z + 0.9, 0.16, 3), name="Case")
    p.add(M["light"], box(4.1, 0.08, 1.35, 0, 0.185, z + 0.94, 0.03, 1), name="Label")
    p.add(M["inkd"], text("SSR-5DA", 0.34, 0, 0.14, z + 1.05, "front"), text("3-32VDC  5A", 0.2, 0, 0.14, z + 0.72, "front", bold=False))
    for x in (-1.65, 1.65):
        for y in (0.95, 2.25):
            p.add(M["steel"], cyl(0.24, 0.05, x, y, z + 1.82, seg=14), name="Screw")
            p.add(M["slot"], box(0.34, 0.07, 0.015, x, y, z + 1.855), name="Screw")
    p.add(M["red"], box(0.14, 0.03, 0.08, -1.75, 0.18, z + 0.75), name="LED")
    return p


@builds("tp4056")
def tp4056(k):
    p = module(k)
    z = ZT
    p.add(M["steel"], box(1.55, 1.25, 0.46, 0, -1.55, z + 0.26, 0.12, 2), name="USB-C")
    p.add(M["slot"], box(1.3, 0.06, 0.22, 0, -2.18, z + 0.27), name="Port")
    p.add(M["ink"], text("B+  B-", 0.16, 1.9, 0.52, z + 0.004), text("TP4056 1A", 0.18, -1.35, 1.4, z + 0.004))
    return p


@builds("buckboost")
def buckboost(k):
    p = module(k)
    z = ZT
    p.add(material("Ferrite_Green", (0.03, 0.17, 0.09), 0, 0.5), torus(0.66, 0.26, -1.75, 1.55, z + 0.38, 40, 12), name="Inductor")
    p.add(M["enamel"], wound(0.66, 0.26, 20, 340, 15, 0.055, -1.75, 1.55, z + 0.38)[0], name="Winding")
    kn = p.node("BuckBoost_Trimmer", (2.05, 1.2, z + 0.46), role="knob")
    p.add(M["brass"], cyl(0.2, 0.32, 2.05, 1.2, z + 0.62, seg=16), on=kn, name="Trimmer")
    p.add(M["slot"], box(0.28, 0.05, 0.02, 2.05, 1.2, z + 0.79), on=kn, name="Trimmer")
    p.add(M["ink"], text("IN-  IN+", 0.16, -1.5, 0.52, z + 0.004), text("OUT+  OUT-", 0.16, 1.5, 0.52, z + 0.004))
    return p


@builds("hm10", "hc06", "flash")
def plain100(k):
    return module(k)


@builds("gsm")
def gsm(k):
    p = module(k)
    z = ZT
    p.add(M["steel"], box(1.55, 1.45, 0.12, -1.75, 1.55, z + 0.06, 0.06, 2), name="SIM")
    p.add(M["dark"], box(1.15, 0.85, 0.05, -1.85, 1.5, z + 0.13, 0.03, 1), name="SIM")
    p.add(M["inkd"], text("SIM", 0.16, -1.75, 1.15, z + 0.13))
    p.add(M["white"], box(0.42, 0.42, 0.34, 3.0, 1.55, z + 0.17, 0.1, 2), name="Antenna")
    p.add(M["nickel"], helix(0.22, z + 0.34, z + 1.7, 7, 0.055, 3.0, 1.55), name="Antenna")
    p.add(M["ink"], text("SIM800L", 0.2, 0.5, 0.5, z + 0.004))
    return p


@builds("lora")
def lora(k):
    p = module(k)
    z = ZT
    p.add(M["steel"], box(1.75, 1.3, 0.34, 0.25, 1.55, z + 0.17, 0.08, 2), name="Shield")
    p.add(M["inkd"], text("SX1278", 0.18, 0.25, 1.55, z + 0.344))
    p.add(M["nickel"], cyl(0.18, 0.28, -3.05, 1.55, z + 0.14, seg=18), name="UFL")
    p.add(M["gold"], cyl(0.09, 0.03, -3.05, 1.55, z + 0.29, seg=12), name="UFL")
    return p


@builds("fingerprint")
def fingerprint(k):
    p = module(k)
    z = ZT
    x, y = -0.35, -1.95
    p.add(M["black"], cyl(1.12, 0.77, x, y, z - 0.02, seg=36, b=0.08), name="Sensor")
    p.add(M["nickel"], lathe([(0.98, z + 0.5), (0.98, z + 0.64), (0.9, z + 0.7), (0.78, z + 0.7)], x, y, 0, seg=36, close=False), name="Sensor")
    p.add(material("FP_Glass", (0.04, 0.12, 0.22), 0, 0.08, 0.72), cyl(0.76, 0.04, x, y, z + 0.71, seg=32), name="Sensor")
    p.add(M["ink"], text("R307", 0.18, 1.6, -1.55, z + 0.004), text("TOUCH", 0.12, 1.6, -1.95, z + 0.004))
    p.add(M["led_r"], box(0.16, 0.08, 0.06, 1.6, -2.25, z + 0.05, 0.03, 1), name="LED")
    return p


@builds("sharp")
def sharp(k):
    p = module(k)
    z = ZT
    p.add(M["black"], box(2.75, 1.75, 0.9, 0, 1.45, z + 0.45, 0.12, 2), name="Housing")
    for x in (-0.62, 0.62):
        p.add(M["slot"], move(cyl(0.36, 0.1, seg=22), (x, 0.58, z + 0.52), rx=90), name="Lens")
        p.add(M["smoke"], move(cyl(0.28, 0.06, seg=20), (x, 0.52, z + 0.52), rx=90), name="Lens")
        p.add(M["glass"], move(cyl(0.18, 0.03, seg=16), (x, 0.49, z + 0.52), rx=90), name="Lens")
    p.add(M["ink"], text("GP2Y0A21", 0.17, 0, 1.35, z + 0.904))
    return p


@builds("us100")
def us100(k):
    p = module(k)
    z = ZT
    for x, name in ((-2.75, "T"), (2.75, "R")):
        y = 1.2
        p.add(M["black"], cyl(1.42, 0.16, x, y, z, seg=40, b=0.05), name="Transducer")
        p.add(M["brushed"], lathe([(1.34, z + 0.14), (1.34, z + 1.5), (1.28, z + 1.6), (1.12, z + 1.6), (1.08, z + 1.5)], x, y, 0, seg=44, close=False), name="Transducer")
        p.add(M["slot"], cyl(1.1, 0.02, x, y, z + 1.46, seg=36), name="Mesh")
        p.add(M["steel"], *[box(0.05, 2 * math.sqrt(1.08 ** 2 - a * a), 0.03, x + a, y, z + 1.5) for a in (-0.8, -0.4, 0, 0.4, 0.8)], *[box(2 * math.sqrt(1.08 ** 2 - a * a), 0.05, 0.03, x, y + a, z + 1.5) for a in (-0.8, -0.4, 0, 0.4, 0.8)], name="Mesh")
        p.add(M["ink"], text(name, 0.3, x, -0.62, z + 0.004))
    return p


@builds("pms5003")
def pms5003(k):
    p = module(k)
    z = ZT
    x, y = -1.25, 1.55
    p.add(M["black"], box(4.05, 3.05, 1.85, x, y, z + 0.925, 0.14, 3), name="Case")
    p.add(M["dark"], box(3.6, 0.08, 0.9, x, 0.0, z + 0.98, 0.04, 1), name="Grille")
    p.add(M["steel"], box(2.4, 1.2, 0.06, x, y, z + 1.86, 0.05, 1), name="Lid")
    p.add(M["inkd"], text("PMS5003", 0.28, x, y + 0.25, z + 1.895), text("PM2.5 SENSOR", 0.17, x, y - 0.2, z + 1.895, bold=False))
    p.add(M["slot"], *[box(0.16, 0.12, 0.1, x + a, 0.1, z + 0.5) for a in off(6, 0.42)], name="Inlet")
    p.add(M["led_g"], box(0.12, 0.05, 0.08, -3.55, 2.75, z + 0.05, 0.02, 1), name="LED")
    return p


@builds("scd30")
def scd30(k):
    p = module(k)
    z = ZT
    x, y = -1.4, 1.55
    p.add(M["gold"], box(2.95, 2.25, 0.92, x, y, z + 0.46, 0.12, 3), name="Can")
    p.add(M["inkd"], text("SCD30", 0.32, x, y + 0.26, z + 0.925), text("CO2 + T + RH", 0.18, x, y - 0.18, z + 0.925, bold=False))
    p.add(M["slot"], cyl(0.2, 0.03, x + 0.95, y + 0.62, z + 0.91, seg=18), name="Port")
    p.add(M["steel"], box(0.32, 0.32, 0.06, x + 0.95, y + 0.62, z + 0.93, 0.03, 1), name="Port")
    return p


@builds("max6675", "max31865")
def tc_modules(k):
    p = module(k)
    z = ZT
    if k == "max6675":
        p.add(M["ink"], text("K-TYPE", 0.14, 3.05, 0.7, z + 0.004))
    else:
        p.add(M["ink"], text("PT100", 0.14, 3.2, 0.7, z + 0.004))
    return p


@builds("mpu9250", "icm20948", "adxl345")
def imu100(k):
    p = module(k)
    return p


@builds("ms5611")
def ms5611(k):
    p = module(k)
    z = ZT
    p.add(M["steel"], box(1.15, 0.9, 0.24, 0.15, 1.52, z + 0.12, 0.08, 2), name="Lid")
    p.add(M["slot"], cyl(0.07, 0.015, 0.32, 1.35, z + 0.245, seg=12), name="Port")
    p.add(M["inkd"], text("MS5611", 0.14, 0.15, 1.7, z + 0.245))
    return p


@builds("bme680")
def bme680(k):
    p = module(k)
    z, x, y = ZT, 0.15, 1.5
    p.add(M["nickel"], box(1.36, 1.2, 0.48, x, y, z + 0.24, 0.12, 2), name="Lid")
    p.add(M["steel"], box(1.12, 0.96, 0.06, x, y, z + 0.51, 0.05, 1), name="Lid")
    p.add(M["slot"], cyl(0.1, 0.16, x - 0.24, y + 0.2, z + 0.5, seg=14), name="Port")
    p.add(M["inkd"], text("BME680", 0.17, x, y - 0.12, z + 0.545))
    return p


@builds("tmp117")
def tmp117(k):
    p = module(k)
    z = ZT
    p.add(M["epoxy"], box(0.95, 0.8, 0.18, 0.15, 1.45, z + 0.09, 0.04, 1), name="Chip")
    p.add(M["grey"], cyl(0.06, 0.01, -0.12, 1.62, z + 0.185, seg=10), name="Dot")
    p.add(M["inkd"], text("TMP117", 0.13, 0.2, 1.35, z + 0.186))
    return p


@builds("tsl2591")
def tsl2591(k):
    p = module(k)
    z = ZT
    x, y = 0.2, 1.55
    p.add(M["black"], box(1.52, 1.35, 0.2, x, y, z + 0.1, 0.06, 2), name="Window")
    p.add(material("TSL_Glass", (0.03, 0.05, 0.09), 0, 0.08, 0.62), box(1.24, 1.1, 0.07, x, y, z + 0.22, 0.05, 2), name="Window")
    p.add(M["inkd"], text("TSL2591", 0.14, x, y - 0.38, z + 0.26))
    return p


@builds("as5600")
def as5600(k):
    p = module(k)
    z = ZT
    p.add(M["white"], *[cyl(0.04, 0.03, 0.2 + 0.74 * math.cos(a), 1.55 + 0.74 * math.sin(a), z + 0.02, seg=8) for a in [math.tau * i / 24 for i in range(24)]], name="Mark")
    p.add(M["ink"], text("MAGNET", 0.13, 0.2, 1.02, z + 0.004))
    return p


@builds("rcwl0516")
def rcwl0516(k):
    p = module(k)
    z = ZT
    p.add(M["steel"], box(1.15, 0.95, 0.3, 0.3, 1.55, z + 0.15, 0.07, 2), name="Shield")
    p.add(M["inkd"], text("3.2GHz", 0.15, 0.3, 1.55, z + 0.304))
    return p


@builds("knock")
def knock(k):
    p = module(k)
    z = ZT
    x, y = 0.15, 1.48
    p.add(M["white"], cyl(0.98, 0.07, x, y, z + 0.04, seg=32), name="Piezo")
    p.add(M["brass"], cyl(0.92, 0.07, x, y, z + 0.11, seg=32), name="Piezo")
    p.add(M["solder"], ball(0.14, x + 0.6, y - 0.2, z + 0.15, (1, 1, 0.6), 12), name="Piezo")
    p.add(M["inkd"], text("KNOCK", 0.17, x, y + 0.1, z + 0.146))
    return p


@builds("max4466")
def max4466(k):
    p = module(k)
    z = ZT
    x, y = 0.15, 1.48
    p.add(M["black"], cyl(0.46, 0.18, x, y, z + 0.09, seg=26), name="Mic")
    p.add(M["brushed"], lathe([(0.42, z + 0.18), (0.42, z + 0.58), (0.37, z + 0.66), (0.3, z + 0.68), (0, z + 0.69)], x, y, 0, seg=28, close=False), name="Mic")
    mesh = material("Wire_Mesh", (0.5, 0.5, 0.52), 0.7, 0.4, image="mesh")
    top = lathe([(0.29, z + 0.686), (0, z + 0.7)], x, y, 0, seg=24, close=False, uv=True)
    lay_over(top, (x - 0.3, y - 0.3, x + 0.3, y + 0.3))
    p.add(mesh, top, name="Mic")
    p.add(M["inkd"], text("MAX4466", 0.15, x, y - 0.72, z + 0.004))
    return p


@builds("ad8232")
def ad8232(k):
    p = module(k)
    z = ZT
    p.add(M["ink"], text("LO-  LO+  OUT", 0.15, 0.2, 0.55, z + 0.004))
    return p


@builds("tfmini")
def tfmini(k):
    p = module(k)
    z = ZT
    x, y = 0.12, 1.55
    p.add(M["steel"], box(2.7, 1.95, 0.55, x, y, z + 0.28, 0.12, 2), name="Optics")
    p.add(M["dark"], box(2.35, 1.6, 0.1, x, y, z + 0.59, 0.05, 1), name="Optics")
    for dx in (-0.55, 0.55):
        p.add(M["slot"], cyl(0.33, 0.05, x + dx, y, z + 0.61, seg=22), name="Lens")
        p.add(material("TF_Lens", (0.06, 0.12, 0.2), 0, 0.1, 0.55), cyl(0.25, 0.04, x + dx, y, z + 0.65, seg=20), name="Lens")
    p.add(M["inkd"], text("TF-LUNA", 0.17, x, y + 0.55, z + 0.604))
    return p


@builds("a4988", "tb6612")
def stepper_drivers(k):
    p = dualmodule(k)
    return p


@builds("esp01")
def esp01(k):
    p = dualmodule(k)
    z = ZT
    p.add(M["steel"], box(2.35, 2.8, 0.5, 0.1, 0.15, z + 0.28, 0.08, 2), name="Shield")
    p.add(M["inkd"], text("ESP8266EX", 0.17, 0.1, 0.3, z + 0.534), text("ESP-01", 0.15, 0.1, -0.15, z + 0.534, bold=False))
    for i in range(3):
        p.add(M["gold"], box(0.18, 0.3, 0.05, -0.35 + i * 0.35, 1.75, z + 0.04, 0.03, 1), name="Antenna")
    return p


# ================================================================== write the files
def hierarchy(ob):
    return [ob] + list(ob.children_recursive)


def export(p):
    for ob in bpy.data.objects:
        ob.select_set(False)
    for ob in hierarchy(p.root):
        ob.select_set(True)
    bpy.context.view_layer.objects.active = p.root
    bpy.ops.export_scene.gltf(filepath=f"{OUT}/models/{p.key}.glb", export_format="GLB", use_selection=True, export_apply=True, export_yup=True, export_extras=True,
                              export_image_format="WEBP", export_image_quality=82, export_cameras=False, export_lights=False)


scene = bpy.context.scene
try:
    scene.render.engine = "BLENDER_EEVEE"
except TypeError:
    scene.render.engine = "BLENDER_EEVEE_NEXT"
scene.view_settings.view_transform = "Standard"
scene.render.film_transparent = True
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.render.resolution_x, scene.render.resolution_y = 320, 240
world = bpy.data.worlds.new("W")
scene.world = world
world.use_nodes = True
nt = world.node_tree
bg = next(n for n in nt.nodes if n.type == "BACKGROUND")
grad, ramp, co, sep = (nt.nodes.new(t) for t in ("ShaderNodeMapRange", "ShaderNodeValToRGB", "ShaderNodeTexCoord", "ShaderNodeSeparateXYZ"))
nt.links.new(co.outputs["Generated"], sep.inputs[0])                      # bright above, darker below: metal needs something to mirror
nt.links.new(sep.outputs["Z"], grad.inputs[0])
grad.inputs[1].default_value, grad.inputs[2].default_value = -1, 1
nt.links.new(grad.outputs[0], ramp.inputs[0])
ramp.color_ramp.elements[0].color = (0.42, 0.42, 0.43, 1)
ramp.color_ramp.elements[0].position = 0.3
ramp.color_ramp.elements[1].color = (1, 1, 1, 1)
ramp.color_ramp.elements[1].position = 0.8
nt.links.new(ramp.outputs[0], bg.inputs[0])
bg.inputs[1].default_value = 0.8
cam = bpy.data.objects.new("Cam", bpy.data.cameras.new("Cam"))
scene.collection.objects.link(cam)
cam.data.type = "ORTHO"
scene.camera = cam
sun = bpy.data.objects.new("Sun", bpy.data.lights.new("Sun", "SUN"))
sun.data.energy = 2.6
sun.data.angle = 0.25
sun.rotation_euler = Vector((0.75, -0.8, 1.5)).to_track_quat("Z", "Y").to_euler()
scene.collection.objects.link(sun)


def picture(p, path, aim=(0.55, -1.0, 0.78)):
    bpy.context.view_layer.update()
    pts = [ob.matrix_world @ Vector(c) for ob in hierarchy(p.root) if ob.type == "MESH" for c in ob.bound_box]
    q = Vector(aim).normalized().to_track_quat("Z", "Y")
    inv = q.inverted()
    v = [inv @ c for c in pts]
    lo = Vector([min(c[i] for c in v) for i in range(3)])
    hi = Vector([max(c[i] for c in v) for i in range(3)])
    size = hi - lo
    cam.rotation_euler = q.to_euler()
    cam.location = q @ Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, hi.z + 20))
    cam.data.clip_end = size.z + 60
    cam.data.ortho_scale = max(size.x, size.y * 4 / 3) * 1.08
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)



# ================================================================== 400-part catalogue builders
@builds("tvs_array", "usba_breakout", "microusb_breakout", "sma_breakout", "bnc_breakout", "hc12", "fram", "sim7600", "e32", "mq9", "mq131",
        "rtc_pcf8523", "mpx5010", "acs758", "ina226", "zmpt101b", "sct013", "pzem004t", "as7341", "pmw3901", "linearray8",
        "emg", "gsr", "ld2410", "mlx90640", "usbpd", "ubec5v")
def module400(k):
    p = module(k)
    z, Z = ZT, ZT

    def usb_port(x, y, w, d, h, kind="A"):
        p.add(M["steel"], box(w, d, h, x, y, Z + h / 2, 0.08, 2), name="USB")
        p.add(M["light"], box(w * 0.8, d * 0.2, h * 0.75, x, y - d / 2 + 0.02, Z + h * 0.55, 0.03, 1), name="USB")
        p.add(M["slot"], box(w * 0.86, 0.04, h * 0.45, x, y - d / 2 - 0.005, Z + h * 0.58), name="Port")
        p.add(M["gold"], *[box(w * 0.08, 0.035, h * 0.25, x + a * w * 0.25, y - d / 2 - 0.02, Z + h * 0.58) for a in (-1, 0, 1)], name="Contacts")

    def spring_antenna(x, y, h=1.5):
        p.add(M["white"], box(0.42, 0.42, 0.3, x, y, Z + 0.15, 0.08, 2), name="Antenna")
        p.add(M["nickel"], helix(0.22, Z + 0.3, Z + h, 6, 0.055, x, y), name="Antenna")

    if k == "usba_breakout":
        usb_port(0, -1.25, 3.0, 1.15, 0.82, "A")
    elif k == "microusb_breakout":
        usb_port(0, -1.25, 2.1, 1.0, 0.52, "micro")
    elif k == "usbpd":
        usb_port(0, -1.25, 1.7, 0.95, 0.55, "C")
    elif k in ("sma_breakout", "bnc_breakout"):
        sma = k == "sma_breakout"
        r, h, y1 = (0.5, 0.62, -3.5) if sma else (0.78, 0.95, -4.1)
        q = Z + h - 0.1
        p.add(M["gold" if sma else "nickel"], box(2 * h, 1.1, 2 * h - 0.2, 0, -1.55, q, 0.05, 2), name="Socket")
        rim = [(r - 0.13, 1.0), (r - 0.13, 0), (r, 0)] + (thread(r + 0.02, 0.04, -1.9 - y1, 0.14, 0.05) if sma else [(r, -1.9 - y1)])
        p.add(M["gold" if sma else "nickel"], lathe([(0, 1.0)] + rim + [(r, 2.0), (0, 2.0)], 0, y1, q, "Y", 40, close=False), name="Socket")
        p.add(M["white"], cyl(r - 0.13, 0.05, 0, y1 + 0.72, q, "Y", 28), name="Socket")
        p.add(M["gold"], cyl(0.09, 1.0, 0, y1 + 0.25, q, "Y", 14, 0.02), name="Socket")
        if not sma:
            p.add(M["nickel"], *[move(cyl(0.13, 0.2, seg=14, b=0.02), (sx * (r - 0.02), y1 + 0.75, q), ry=90 * sx) for sx in (-1, 1)], lathe([(r, 1.5), (r + 0.2, 1.5), (r + 0.2, 1.75), (r, 1.75)], 0, y1, q, "Y", 40, close=False), name="Socket")
    elif k == "hc12":
        spring_antenna(2.35, 1.25, 1.6)
    elif k == "sim7600":
        p.add(M["steel"], box(1.65, 1.45, 0.16, -2.1, 1.55, Z + 0.08, 0.06, 2), name="SIM")
        p.add(M["dark"], box(1.2, 0.85, 0.05, -2.15, 1.5, Z + 0.17, 0.03, 1), name="SIM")
        p.add(M["inkd"], text("SIM", 0.16, -2.05, 1.0, Z + 0.17))
        spring_antenna(3.05, 1.55, 2.0)
    elif k == "e32":
        p.add(M["steel"], box(2.15, 1.45, 0.55, -0.45, 1.5, Z + 0.28, 0.09, 2), name="Shield")
        p.add(M["inkd"], text("E32 433", 0.2, -0.45, 1.5, Z + 0.56), text("1W LoRa", 0.14, -0.45, 1.2, Z + 0.56, bold=False))
        p.add(M["nickel"], cyl(0.34, 0.32, 3.15, 1.45, Z, seg=20), name="SMA")
        p.add(M["gold"], cyl(0.12, 0.05, 3.15, 1.45, Z + 0.32, seg=12), name="SMA")
    elif k == "rtc_pcf8523":
        x, y = -0.25, 1.55
        p.add(M["black"], cyl(0.92, 0.12, x, y, Z, seg=30), name="Cell")
        p.add(M["nickel"], lathe([(0, Z + 0.12), (0.8, Z + 0.12), (0.82, Z + 0.17), (0.82, Z + 0.36), (0.76, Z + 0.42), (0, Z + 0.42)], x, y, 0, seg=30), name="Cell")
        p.add(M["steel"], *[box(0.42, 0.36, 0.05, x + s * 0.85, y, Z + 0.06, 0.02, 1) for s in (-1, 1)], name="Cell")
        p.add(M["inkd"], text("CR1220", 0.2, x, y, Z + 0.425))
    elif k in ("mq9", "mq131"):
        x, y = 0.0, -1.15
        p.add(M["black"], cyl(1.15, 0.24, x, y, Z, seg=36, b=0.04), name="Gas")
        p.add(M["brushed"], lathe([(1.08, Z + 0.24), (1.08, Z + 0.62), (1.02, Z + 0.68)], x, y, 0, seg=36, close=False), lathe([(1.02, Z + 1.45), (0.98, Z + 1.56), (0.88, Z + 1.64), (0.66, Z + 1.68)], x, y, 0, seg=36, close=False), name="Gas")
        mesh = material("Wire_Mesh", (0.5, 0.5, 0.52), 0.7, 0.4, image="mesh")
        side = lathe([(1.0, Z + 0.66), (1.0, Z + 1.46)], x, y, 0, seg=36, uv=True, close=False)
        top = lathe([(0.7, Z + 1.66), (0, Z + 1.68)], x, y, 0, seg=36, close=False)
        lay_over(top, (x - 1.1, y - 1.1, x + 1.1, y + 1.1))
        la = side.loops.layers.uv.verify()
        for f in side.faces:
            for lo in f.loops: lo[la].uv = (lo[la].uv.x * 3, lo[la].uv.y * 0.35)
        p.add(mesh, side, top, name="Mesh")
        p.add(M["inkd"], text("MQ-9" if k == "mq9" else "MQ-131", 0.2, x, y - 0.2, Z + 0.005))
    elif k == "mpx5010":
        x, y = -0.2, 1.5
        p.add(M["light"], box(1.65, 1.25, 0.78, x, y, Z + 0.39, 0.08, 2), name="Sensor")
        p.add(M["white"], box(1.45, 1.05, 0.05, x, y, Z + 0.80, 0.03, 1), name="Sensor")
        for s in (-1, 1):
            p.add(M["white"], move(cyl(0.17, 0.55, seg=16, b=0.02), (x + s * 0.36, y + 0.6, Z + 0.56), rx=-90), name="Port")
            p.add(M["slot"], move(cyl(0.08, 0.04, seg=12), (x + s * 0.36, y + 1.12, Z + 0.56), rx=-90), name="Port")
        p.add(M["inkd"], text("MPX5010", 0.17, x, y - 0.3, Z + 0.834))
    elif k == "acs758":
        p.add(M["copper"], box(4.5, 0.95, 0.09, 0, 1.5, Z + 0.045, 0.04, 1), name="Bar")
        for s in (-1, 1):
            p.add(M["brass"], box(0.46, 0.72, 0.12, s * 2.25, 1.5, Z + 0.07, 0.05, 1), name="Lug")
            p.add(M["slot"], cyl(0.16, 0.02, s * 2.25, 1.5, Z + 0.14, seg=16), name="Lug")
        p.add(M["epoxy"], box(1.0, 1.4, 0.25, 0, 1.5, Z + 0.21, 0.05, 2), name="Chip")
        p.add(M["inkd"], text("ACS758", 0.17, 0, 1.95, Z + 0.34))
    elif k == "ina226":
        p.add(M["steel"], box(0.5, 0.95, 0.07, -1.3, 1.45, Z + 0.035, 0.03, 1), name="Shunt")
        p.add(M["solder"], *[box(0.18, 0.2, 0.04, -1.3 + s * 0.32, 1.45, Z + 0.03, 0.02, 1) for s in (-1, 1)], name="Shunt")
        p.add(M["inkd"], text("0.002R", 0.12, -1.3, 0.86, Z + 0.07))
    elif k == "zmpt101b":
        x, y = -1.65, 1.5
        p.add(M["sky"], box(1.75, 1.45, 1.05, x, y, Z + 0.525, 0.08, 2), name="Transformer")
        p.add(M["yellow"], box(1.45, 0.18, 0.8, x, y, Z + 0.55, 0.03, 1), name="Transformer")
        p.add(M["inkd"], text("ZMPT101B", 0.15, x, y, Z + 1.06))
    elif k == "sct013":
        p.add(M["black"], move(torus(1.18, 0.38, 0, 0, 0, 36, 12), (-0.9, 1.55, Z + 1.28), rx=90), name="Clamp")
        p.add(M["slot"], move(torus(1.18, 0.16, 0, 0, 0, 30, 8), (-0.9, 1.55, Z + 1.28), rx=90), name="Clamp")
        p.add(M["inkd"], text("SCT-013 100A", 0.14, 1.3, 1.4, Z + 0.03))
    elif k == "pzem004t":
        p.add(M["sky"], box(1.55, 1.25, 0.95, -1.35, 1.5, Z + 0.475, 0.08, 2), name="Transformer")
        p.add(M["black"], move(torus(0.55, 0.2, 0, 0, 0, 28, 8), (0.0, 1.55, Z + 0.45), rx=90), name="CT")
        p.add(M["blue"], box(1.5, 1.4, 0.7, 1.35, 1.5, Z + 0.35, 0.07, 2), name="Terminal")
        p.add(M["steel"], *[cyl(0.2, 0.04, 1.0 + a * 0.35, 1.5, Z + 0.71, seg=14) for a in (0, 1)], name="Screws")
        p.add(M["inkd"], text("PZEM-004T", 0.15, -1.35, 0.95, Z + 0.96))
    elif k == "as7341":
        x, y = 0.35, 1.5
        p.add(M["black"], box(0.95, 0.95, 0.16, x, y, Z + 0.08, 0.04, 2), name="Sensor")
        p.add(M["glass"], cyl(0.33, 0.07, x, y, Z + 0.16, seg=24), name="Sensor")
        p.add(M["glass"], cyl(0.18, 0.01, x, y, Z + 0.23, seg=18), name="Sensor")
        p.add(M["inkd"], text("AS7341", 0.14, x, y - 0.62, Z + 0.02))
    elif k == "pmw3901":
        x, y = 2.15, 1.5
        p.add(M["black"], box(1.15, 1.05, 0.36, x, y, Z + 0.18, 0.08, 2), name="Camera")
        p.add(M["slot"], cyl(0.37, 0.05, x, y, Z + 0.36, seg=22), name="Lens")
        p.add(M["glass"], cyl(0.3, 0.035, x, y, Z + 0.39, seg=20), name="Lens")
        p.add(M["inkd"], text("PMW3901", 0.14, x, y - 0.7, Z + 0.02))
    elif k == "linearray8":
        for i in range(8):
            x = -4.2 + i * 1.2
            p.add(M["black"], box(0.55, 0.65, 0.28, x, 1.15, Z + 0.14, 0.05, 2), name="Sensor")
            p.add(M["clear"], cyl(0.14, 0.05, x - 0.13, 1.15, Z + 0.29, seg=12), name="IR")
            p.add(M["smoke"], cyl(0.14, 0.05, x + 0.13, 1.15, Z + 0.29, seg=12), name="IR")
    elif k == "emg":
        for i, (x, col) in enumerate(((-1.8, "red"), (0.0, "black"), (1.8, "white"))):
            p.add(M["nickel"], cyl(0.38, 0.16, x, 1.55, Z + 0.08, seg=22), name="Snap")
            p.add(M[nickel_col(col)], cyl(0.22, 0.08, x, 1.55, Z + 0.24, seg=18), name="Snap")
    elif k == "gsr":
        for s in (-1, 1):
            p.add(M["steel"], box(0.72, 1.6, 0.06, s * 1.35, 1.25, Z + 0.03, 0.04, 1), name="Pad")
            p.add(M["gold"], *[box(0.5, 0.05, 0.015, s * 1.35, 0.65 + i * 0.3, Z + 0.06) for i in range(5)], name="Pad")
        p.add(M["inkd"], text("GSR", 0.14, 0, 1.15, Z + 0.065))
    elif k == "ld2410":
        x, y = -1.45, 1.45
        p.add(M["steel"], box(1.9, 1.55, 0.48, x, y, Z + 0.24, 0.09, 2), name="Shield")
        p.add(M["gold"], *[box(0.12, 0.42, 0.025, 0.95 + i * 0.18, 1.45, Z + 0.02) for i in range(4)], name="Antenna")
        p.add(M["inkd"], text("LD2410", 0.16, x, y, Z + 0.49))
    elif k == "mlx90640":
        x, y = 0.2, 1.48
        p.add(M["black"], box(1.35, 1.2, 0.22, x, y, Z + 0.11, 0.06, 2), name="Window")
        p.add(M["glass"], cyl(0.38, 0.07, x, y, Z + 0.22, seg=24), name="Window")
        p.add(M["dark"], cyl(0.24, 0.03, x, y, Z + 0.27, seg=20), name="Window")
    elif k == "ubec5v":
        p.add(material("Ferrite_Green", (0.03, 0.17, 0.09), 0, 0.5), torus(0.6, 0.24, -0.65, 1.5, Z + 0.36, 40, 12), name="Inductor")
        p.add(M["enamel"], wound(0.6, 0.24, 20, 340, 14, 0.055, -0.65, 1.5, Z + 0.36)[0], name="Winding")
        p.add(M["ink"], text("5V 3A", 0.15, 1.3, 0.85, Z + 0.005))
    return p


def nickel_col(c):
    return {"red": "red", "black": "black", "white": "white"}[c]


@builds("oled128x32", "tft144", "tft18", "lcd1602_par")
def display400(k):
    p = stand(part(k), k)
    W, H, cy = {
        "oled128x32": (4.45, 1.65, 1.55),
        "tft144": (8.35, 4.35, 2.52),
        "tft18": (8.3, 4.9, 2.82),
        "lcd1602_par": (15.9, 4.15, 2.88),
    }[k]
    sw, sh = {
        "oled128x32": (3.8, 1.02),
        "tft144": (4.15, 4.0),
        "tft18": (4.15, 4.55),
        "lcd1602_par": (14.7, 3.25),
    }[k]
    if k == "lcd1602_par":
        p.add(M["blue"], box(W + 0.5, H + 0.3, 0.18, 0, cy, 0.09, 0.08, 2), name="Bezel")
        p.add(M["black"], *frame((W, H), (sw, sh), cy, 0.12, 0.62, r=0.08), name="Bezel")
        screen(p, sw, sh, cy, 0.52)
        p.add(M["ink"], text("LCD 1602", 0.28, 6.8, 0.7, 0.004))
    else:
        p.add(M["gloss"], box(W, H, 0.3, 0, cy, 0.16, 0.05, 2), name="Bezel")
        if k == "oled128x32":
            p.add(M["brown"], slab(sw * 0.32, 0.3, 0.0, 0.06, 0, cy + H / 2 + 0.16))
        screen(p, sw, sh, cy, 0.314)
        tag = {"oled128x32": "0.91 OLED", "tft144": "1.44 TFT", "tft18": "1.8 TFT"}[k]
        p.add(M["ink"], text(tag, 0.24, 2.8 if k != "oled128x32" else 0, 0.38, 0.004))
    return p


@builds("l9110s")
def l9110s(k):
    p = part(k)
    pcb(p, k, ZT)
    for y in (-1.5, 1.5):
        xs = sorted(v[0] for v in p.pins.values() if abs(v[1] - y) < 0.01)
        header(p, xs, y, ZT - 0.2)
        joints(p, [(x, y) for x in xs], ZT)
    return p


@builds("drv8825")
def drv8825(k):
    p = dualmodule(k)
    return p


# ---------------------------------------------------------------- connectors
@builds("header8", "header_female8")
def header_socket(k):
    p = part(k)
    xs = sorted(v[0] for v in p.pins.values())
    if k == "header8":
        p.add(M["black"], box(8.4, 1.0, 0.55, 0, 0, 0.86, 0.04, 1), name="Housing")
        for x in xs:
            p.add(M["gold"], pin(x, 0, 0, 0.58, 0.24), box(0.24, 0.24, 0.84, x, 0, 1.55, 0.01, 1), name="Pins")
    else:
        p.add(M["black"], box(8.4, 1.0, 0.62, 0, 0, 0.86, 0.04, 1), name="Housing")
        p.add(M["slot"], *[box(0.3, 0.3, 0.03, x, 0, 1.175) for x in xs], name="Sockets")
        p.add(M["gold"], *[pin(x, 0, 0, 0.58, 0.2) for x in xs], name="Pins")
    p.add(M["ink"], text("1", 0.24, xs[0] - 0.5, 0.52, 0.004))
    return p




# ---------------------------------------------------------------- passives
@builds("resnet_iso")
def resnet_iso(k):
    p = part(k)
    for m, bm in dip_shapes(8, 4.9, 1.0, 0.62, 1.92, 0.0, "4x10K", "ISOLATED"):
        p.add(M[m], bm)
    return p


@builds("mov_275")
def mov_275(k):
    p = part(k)
    body = material("MOV_275", (0.86, 0.45, 0.08), 0, 0.42)
    p.add(body, lathe([(0, -0.24), (1.12, -0.24), (1.2, -0.14), (1.2, 0.14), (1.12, 0.24), (0, 0.24)], 0, 0, 1.35, "Y", 34), name="Disc")
    p.add(M["inkd"], text("275V", 0.36, 0, -0.25, 1.48, "front"), text("14D", 0.24, 0, -0.25, 1.15, "front", bold=False))
    for name, (x, y, _) in p.pins.items():
        p.add(M["tin"], tube([(x * 0.35, 0, 1.1), (x * 0.55, 0, 0.8), (x, 0, 0.38), (x, 0, 0.0)], 0.085, 8, 0.12), name="Leads")
    return p


@builds("inductor_axial")
def inductor_axial(k):
    p = part(k)
    p.add(M["enamel"], lathe([(0, -1.25), (0.34, -1.25), (0.42, -1.12), (0.42, 1.12), (0.34, 1.25), (0, 1.25)], 0, 0, 0.95, "X", 24), name="Body")
    for i, x in enumerate((-0.8, -0.45, 0.1, 0.7)):
        p.add(M[f"band{i + 1}"], lathe([(0.395, x - 0.16), (0.43, x - 0.13), (0.43, x + 0.13), (0.395, x + 0.16)], 0, 0, 0.95, "X", 24), name="Bands")
    for name, (x, y, _) in p.pins.items():
        p.add(M["tin"], tube([(x * 0.6, 0, 0.95), (x * 0.84, 0, 0.95), (x, 0, 0.55), (x, 0, 0.0)], 0.08, 8, 0.1), name="Leads")
    return p


# ---------------------------------------------------------------- more diodes and LEDs
@builds("diode_4148")
def diode_4148(k):
    p = part(k)
    body = material("Glass_4148", (0.68, 0.28, 0.05), 0, 0.12, 0.86)
    p.add(body, lathe([(0, -0.66), (0.25, -0.66), (0.31, -0.54), (0.31, 0.54), (0.25, 0.66), (0, 0.66)], 0, 0, 0.82, "X", 24), name="Body")
    p.add(M["black"], lathe([(0.315, 0.28), (0.325, 0.31), (0.325, 0.43), (0.315, 0.46)], 0, 0, 0.82, "X", 24), name="Band")
    for name, (x, y, _) in p.pins.items():
        sx = -1 if x < 0 else 1
        p.add(M["tin"], tube([(sx * 0.58, 0, 0.82), (sx * 0.85, 0, 0.82), (x, 0, 0.38), (x, 0, 0.0)], 0.065, 8, 0.12), name="Leads")
    return p


@builds("diode_power")
def diode_power(k):
    p = part(k)
    z = 1.0
    p.add(M["epoxy"], lathe([(0, -0.95), (0.48, -0.95), (0.55, -0.82), (0.55, 0.82), (0.48, 0.95), (0, 0.95)], 0, 0, z, "X", 28), name="Body")
    p.add(M["grey"], lathe([(0.558, 0.38), (0.565, 0.42), (0.565, 0.68), (0.558, 0.72)], 0, 0, z, "X", 28), name="Band")
    p.add(M["ink"], text("1N5408", 0.2, 0, 0.56, z, "front"), text("3A 1000V", 0.14, 0, 0.56, z + 0.22, "front", bold=False))
    for name, (x, y, _) in p.pins.items():
        sx = -1 if x < 0 else 1
        p.add(M["tin"], tube([(sx * 0.87, 0, z), (sx * 1.05, 0, z), (x, 0, 0.55), (x, 0, 0.0)], 0.095, 8, 0.12), name="Leads")
    return p


@builds("tvs_unidir")
def tvs_unidir(k):
    p = part(k)
    z = 0.95
    p.add(M["epoxy"], box(1.65, 0.95, 0.62, 0, 0, z, 0.09, 2), name="Body")
    p.add(M["tin"], box(0.28, 0.98, 0.64, -0.83, 0, z, 0.06, 1), box(0.28, 0.98, 0.64, 0.83, 0, z, 0.06, 1), name="Caps")
    p.add(M["grey"], box(0.22, 0.99, 0.65, -0.52, 0, z, 0.03, 1), name="Band")      # its cathode is the left leg
    p.add(M["ink"], text("SMBJ15A", 0.17, 0.13, 0.05, z + 0.315), text("15V UNI", 0.14, 0.13, -0.22, z + 0.315, bold=False))
    for name, (x, y, _) in p.pins.items():
        sx = -1 if x < 0 else 1
        p.add(M["tin"], tube([(sx * 0.45, 0, z), (sx * 0.84, 0, z), (x, 0, 0.55), (x, 0, 0.0)], 0.075, 8, 0.12), name="Leads")
    return p


@builds("tvs_5v")
def tvs_5v(k):
    p = part(k)
    p.add(M["epoxy"], box(0.95, 0.55, 0.42, 0, 0, 0.82, 0.08, 2), name="Body")
    p.add(M["grey"], box(0.16, 0.56, 0.43, -0.3, 0, 0.82, 0.03, 1), name="Band")
    p.add(M["ink"], text("5V", 0.18, 0.1, 0, 1.04))
    for name, (x, y, _) in p.pins.items():
        sx = -1 if x < 0 else 1
        p.add(M["tin"], tube([(sx * 0.35, 0, 0.82), (sx * 0.6, 0, 0.78), (x, 0, 0.35), (x, 0, 0.0)], 0.065, 8, 0.1), name="Leads")
    return p


# ---------------------------------------------------------------- switches


# ---------------------------------------------------------------- motors and outputs


# ---------------------------------------------------------------- power


# ---------------------------------------------------------------- probes, vane and weather sensors
@builds("hall_linear")
def hall_linear(k):
    p = part(k)
    to92(p, ("49E", "HALL"), 0)
    return p




# the parts remade later live in their own file and use everything above
exec(compile(open(os.path.join(HERE, "better_parts.py"), encoding="utf-8").read(), "better_parts.py", "exec"))

# the editor colours these lenses and draws on these screens itself, so the model has neither. In the picture they look as they do when they are on.
LENS = {"uvled": (0.2, 0.06, 0.85), "pushbutton_illum": (0.05, 0.75, 0.25)}
SCREEN = {"ht16k33": ("CF3D", 1.5, 1.55, 1.08), "tm1638": ("12345678", 1.6, 1.85, 1.08), "tm1637": ("12:30", 1.9, 1.42, 1.5), "max7219seg": ("12345678", 2.0, 1.5, 1.36), "seg2": ("42", 1.7, 1.62, 1.7)}


def dressed(p, key):
    """switches the colours and words on for the picture; gives back how to undo it"""
    if key in LENS:
        inp = next(n for n in M["lens"].node_tree.nodes if n.type == "BSDF_PRINCIPLED").inputs["Base Color"]
        old = tuple(inp.default_value)
        inp.default_value = (*LENS[key], 1)
        return lambda: setattr(inp, "default_value", old)
    if key in SCREEN:
        words, size, y, gap = SCREEN[key]
        red = bpy.data.materials.get("Picture_Red") or material("Picture_Red", (1, 0.05, 0.02), 0, 0.5, emit=(1, 0.04, 0.01))
        for i, ch in enumerate(words):
            bm = text(ch, size, (i - (len(words) - 1) / 2) * gap, y, ZT + 1.27)
            me = bpy.data.meshes.new("Lit")
            bm.to_mesh(me)
            bm.free()
            me.materials.append(red)
            ob = bpy.data.objects.new("Lit", me)
            bpy.context.scene.collection.objects.link(ob)
            ob.parent = p.root
    return lambda: None


bad = []
for key in ONLY or [*PINS, "cable"]:
    try:
        p = B[key](key)
        p.finish()
        if key in PINS:
            export(p)
        undo = dressed(p, key)
        picture(p, f"{OUT}/thumbs/{key}.png", **({"aim": (0.15, -0.6, 1.0)} if key == "cable" else {}))
        undo()
        for ob in hierarchy(p.root)[::-1]:
            me = ob.data
            bpy.data.objects.remove(ob, do_unlink=True)
            if me:
                bpy.data.meshes.remove(me)
        print("[parts]", key, "done", flush=True)
    except Exception:
        traceback.print_exc()
        bad.append(key)
print("[parts] FAILED:" if bad else "[parts] all built", *bad)
