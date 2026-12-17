"""Phase 3: every remaining catalogue part (boards, sensors, displays, drivers, power, comms).

Roots: all remaining parts
Run:  blender -b blender/circuit_parts.blend --python blender/build_more_parts7.py
"""
import math
import os

import bpy
import bmesh
from mathutils import Euler, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
PROJECT = os.path.dirname(HERE)
OUT_MODELS = os.path.join(PROJECT, "web", "assets", "models")
OUT_THUMBS = os.path.join(PROJECT, "web", "assets", "thumbs")
OUT_THUMBS2D = os.path.join(PROJECT, "web", "assets", "thumbs2d")

scene = bpy.context.scene
coll = scene.collection


def material(name, color, metallic=0.0, rough=0.5):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = rough
    return m


STEEL = bpy.data.materials.get("Steel") or material("Steel", (0.8, 0.8, 0.82), metallic=1.0, rough=0.28)
TIN = bpy.data.materials.get("NewPart2_Tin") or material("NewPart2_Tin", (0.82, 0.82, 0.84), metallic=1.0, rough=0.25)
PCB_BLUE = material("Module_PCB", (0.04, 0.18, 0.5), rough=0.45)
BLACK = material("Module_Black", (0.03, 0.03, 0.035), rough=0.45)
DOME = material("PIR_Dome", (0.88, 0.88, 0.85), rough=0.35)
POT_BLUE = material("Module_Pot", (0.1, 0.3, 0.72), rough=0.4)
SILVER = STEEL
BB_BODY = material("BB7_Body", (0.93, 0.93, 0.9), rough=0.5)
BB_HOLE = material("BB7_Hole", (0.08, 0.08, 0.09), rough=0.6)
SCREEN = material("Display_Screen", (0.02, 0.02, 0.03), rough=0.18)
NEOPIX = material("NeoPixel_LED", (0.9, 0.9, 0.9), rough=0.25)
COPPER = material("Transformer_Copper", (0.75, 0.4, 0.16), metallic=0.85, rough=0.3)
PCB_GREEN = material("Module_PCBBoard", (0.05, 0.32, 0.14), rough=0.45)
PCB_DARK = material("Module_PCBDark", (0.03, 0.03, 0.035), rough=0.4)
WIRE_RED = material("Module_WireRed", (0.8, 0.08, 0.08), rough=0.4)
WIRE_YEL = material("Module_WireYel", (0.9, 0.72, 0.08), rough=0.4)
WIRE_GRN = material("Module_WireGrn", (0.08, 0.55, 0.2), rough=0.4)
WIRE_BLU = material("Module_WireBlu", (0.1, 0.3, 0.8), rough=0.4)
LED_REDM = material("Module_LedRed", (0.85, 0.08, 0.05), rough=0.3)
LED_GRNM = material("Module_LedGreen", (0.08, 0.65, 0.18), rough=0.3)
TERM_GREEN = material("Relay_Terminal", (0.08, 0.45, 0.22), rough=0.45)


def merge(master, piece):
    me = bpy.data.meshes.new("tmp")
    piece.to_mesh(me)
    piece.free()
    master.from_mesh(me)
    bpy.data.meshes.remove(me)


def bm_box(size, loc):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    bmesh.ops.translate(bm, vec=Vector(loc), verts=bm.verts)
    return bm


def bm_cyl(r, depth, loc, axis="Z", segs=24):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r, radius2=r, depth=depth)
    if axis == "X":
        bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Euler((0, math.radians(90), 0)).to_matrix(), verts=bm.verts)
    elif axis == "Y":
        bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Euler((math.radians(90), 0, 0)).to_matrix(), verts=bm.verts)
    bmesh.ops.translate(bm, vec=Vector(loc), verts=bm.verts)
    return bm


def bm_sphere(r, loc, segs=20):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=segs // 2, radius=r)
    bmesh.ops.translate(bm, vec=Vector(loc), verts=bm.verts)
    return bm


def bm_rod(p0, p1, r, segs=10):
    p0, p1 = Vector(p0), Vector(p1)
    d = p1 - p0
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r, radius2=r, depth=d.length)
    bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=d.to_track_quat("Z", "Y").to_matrix(), verts=bm.verts)
    bmesh.ops.translate(bm, vec=(p0 + p1) / 2, verts=bm.verts)
    return bm


def make(name, pieces, mat, parent, smooth=False, bevel=0.0):
    bm = bmesh.new()
    for p in pieces if isinstance(pieces, list) else [pieces]:
        merge(bm, p)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    coll.objects.link(ob)
    ob.parent = parent
    me.materials.append(mat)
    if smooth:
        for poly in me.polygons:
            poly.use_smooth = True
    if bevel > 0:
        mod = ob.modifiers.new("Bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 2
        mod.limit_method = "ANGLE"
    return ob


def root_empty(name, kind):
    old = bpy.data.objects.get(name)
    if old:
        for ob in list(old.children_recursive):
            bpy.data.objects.remove(ob, do_unlink=True)
        bpy.data.objects.remove(old, do_unlink=True)
    ob = bpy.data.objects.new(name, None)
    ob.empty_display_type = "SPHERE"
    ob.empty_display_size = 0.2
    coll.objects.link(ob)
    ob["kind"] = kind
    return ob


def pin_empty(name, loc, root, pin):
    ob = bpy.data.objects.new(name, None)
    ob.empty_display_type = "SPHERE"
    ob.empty_display_size = 0.2
    coll.objects.link(ob)
    ob.parent = root
    ob.location = Vector(loc)
    ob["pin"] = pin
    return ob


def clone_root(src_name, new_name):
    src = bpy.data.objects[src_name]
    old = bpy.data.objects.get(new_name)
    if old:
        for ob in list(old.children_recursive):
            bpy.data.objects.remove(ob, do_unlink=True)
        bpy.data.objects.remove(old, do_unlink=True)

    def walk(ob, parent):
        cop = ob.copy()
        if ob.type == "MESH":
            cop.data = ob.data.copy()
        coll.objects.link(cop)
        cop.parent = parent
        cop.matrix_parent_inverse.identity()
        cop.location = ob.location.copy()
        cop.rotation_euler = ob.rotation_euler.copy()
        for c in ob.children:
            walk(c, cop)
        return cop

    root = walk(src, None)
    root.name = new_name
    root.location = (0, 0, 0)
    return root



# ================================================================ generic builders
def pcb_module(root, name, w, h, pins, body_mat=None, pot=False, screen=None, screen_mat=SCREEN, thickness=0.22, zbase=1.9):
    zc = zbase + h / 2
    make(name + "_PCB", bm_box((w, thickness, h), (0, 0, zc)), body_mat or PCB_BLUE, root, bevel=0.08)
    legs = []
    for i, pin in enumerate(pins):
        x = i - (len(pins) - 1) / 2
        legs.append(bm_rod((x, 0, zbase), (x, 0, 0.0), 0.12, segs=6))
        pin_empty(f"{name}_{pin}", (x, 0, 0), root, pin)
    make(name + "_Pins", legs, TIN, root)
    if pot:
        make(name + "_Pot", bm_box((0.55, 0.3, 0.55), (w / 2 - 0.7, -0.26, zc - h / 2 + 0.55)), POT_BLUE, root, bevel=0.08)
    if screen:
        sw, sh, dz = screen
        make(name + "_Screen", bm_box((sw, 0.12, sh), (0, -thickness / 2 - 0.06, zc + dz)), screen_mat, root, bevel=0.04)
    return zc


def recolor(root, substr, mat):
    for ob in [root] + list(root.children_recursive):
        if ob.type == "MESH" and any(m and substr.lower() in m.name.lower() for m in ob.data.materials):
            ob.data.materials.clear()
            ob.data.materials.append(mat)


# ================================================================ dev board variants (clones)
def strip_silk(root):
    for ob in list(root.children_recursive):
        if ob.type == "MESH" and ob.name.lower().startswith("arduino_silk"):
            bpy.data.objects.remove(ob, do_unlink=True)

m2560 = clone_root("ArduinoUno", "Mega2560"); m2560.scale = (1.45, 1.22, 1.0); recolor(m2560, "PCB", PCB_DARK); strip_silk(m2560)
nano = clone_root("ArduinoUno", "Nano"); nano.scale = (0.5, 0.95, 1.0)
leo = clone_root("ArduinoUno", "Leonardo"); leo.scale = (0.96, 0.95, 1.0); recolor(leo, "PCB", material("Leonardo_PCB", (0.05, 0.42, 0.36), rough=0.45))
wire_rate = 1.0
esp32 = clone_root("ArduinoUno", "Esp32"); esp32.scale = (0.72, 1.3, 1.0); recolor(esp32, "PCB", PCB_DARK)
esp8266 = clone_root("ArduinoUno", "Esp8266"); esp8266.scale = (1.05, 0.82, 1.0); recolor(esp8266, "PCB", PCB_BLUE)
pico = clone_root("ArduinoUno", "Pico"); pico.scale = (0.75, 0.62, 1.0); recolor(pico, "PCB", PCB_GREEN)
for _b in (nano, leo, esp32, esp8266, pico): strip_silk(_b)

# ATmega328P DIP-28
chip = root_empty("Atmega328P", "atmega328p")
make("Atmega_Body", bm_box((14.6, 2.6, 1.0), (0, 0, 1.0)), PCB_DARK, chip, bevel=0.1)
legs = []
for k in range(1, 29):
    if k <= 14: x, sy = (k - 1) - 6.5, -1
    else: x, sy = (28 - k) - 6.5, 1
    y = sy * 1.65
    legs.append(bm_box((0.34, 0.1, 1.1), (x, y, 0.5)))
    pin_empty(f"Atmega_pin{k}", (x, y, 0), chip, str(k))
make("Atmega_Legs", legs, TIN, chip)
make("Atmega_Dot", bm_cyl(0.28, 0.04, (-6.2, -0.8, 1.51), segs=16), STEEL, chip)

# ================================================================ breadboard variants
BB7_ROWS = [("a", 5.5), ("b", 4.5), ("c", 3.5), ("d", 2.5), ("e", 1.5), ("f", -1.5), ("g", -2.5), ("h", -3.5), ("i", -4.5), ("j", -5.5)]

def build_small_board(name, kind, cols, x0, rails, half_w, half_d):
    root = root_empty(name, kind)
    halves = [bm_box((half_w * 2, half_d - 0.6, 3.3), (0, s * (half_d + 0.6) / 2, 1.65)) for s in (-1, 1)]
    make(name + "_Body", halves + [bm_box((half_w * 2, 1.3, 2.7), (0, 0, 1.35))], BB_BODY, root, bevel=0.12)
    hb = bmesh.new()
    s, z = 0.21, 3.304
    xs = [x0 - 29.5 + c for c in cols]
    holes = []
    for c, x in zip(cols, xs):
        for row, hz in BB7_ROWS:
            holes.append((x, -hz))
        if rails and c % 6 != 5:
            for rz in (7.5, 8.5, -7.5, -8.5):
                holes.append((x, -rz))
    for x, y in holes:
        vs = [hb.verts.new((x + dx, y + dy, z)) for dx, dy in ((-s, -s), (s, -s), (s, s), (-s, s))]
        hb.faces.new(vs)
    make(name + "_Holes", hb, BB_HOLE, root)
    return root

cols_mini = list(range(22, 39))      # x = -8.5 .. 8.5  (17 columns, 170 points)
cols_half = list(range(15, 45))      # x = -14.5 .. 14.5 (30 columns, 400 points)
miniboard = build_small_board("MiniBoard", "miniboard", cols_mini, 29.5, False, 10.0, 6.4)
halfboard = build_small_board("HalfBoard", "halfboard", cols_half, 29.5, True, 16.0, 10.5)

def proto_board(name, kind, w, d, mat, nx, ny, pitch, zc):
    root = root_empty(name, kind)
    make(name + "_Body", bm_box((w, d, 0.42), (0, 0, zc)), mat, root, bevel=0.1)
    pads = []
    for i in range(nx):
        for j in range(ny):
            x = (i - (nx - 1) / 2) * pitch
            y = (j - (ny - 1) / 2) * pitch
            pads.append(bm_cyl(0.2, 0.04, (x, y, zc + 0.22), segs=8))
    make(name + "_Pads", pads, TIN, root)
    return root

solderboard = proto_board("SolderBoard", "solderboard", 20.0, 11.0, material("Solder_PCB", (0.55, 0.32, 0.12), rough=0.45), 20, 10, 0.95, 1.7)
perfboard = proto_board("Perfboard", "perfboard", 15.0, 9.5, material("Perf_PCB", (0.5, 0.42, 0.2), rough=0.6), 15, 9, 0.95, 1.7)
protoboard = proto_board("ProtoBoard", "protoboard", 16.0, 10.0, PCB_BLUE, 15, 9, 0.95, 1.7)

# breadboard power supply module
bbps = root_empty("BbPowerSupply", "bbps")
pcb_module(bbps, "BbPower", 6.6, 3.4, ["gnd", "3v3", "5v"])
make("BbPower_Jack", bm_cyl(0.55, 0.8, (1.4, -0.5, 5.2), axis="Y", segs=18), BLACK, bbps, smooth=True)
make("BbPower_Caps", [bm_cyl(0.32, 0.7, (-0.9, -0.35, 4.4), axis="Z", segs=16), bm_cyl(0.32, 0.7, (-0.1, -0.35, 4.4), axis="Z", segs=16)], SILVER, bbps, smooth=True)
make("BbPower_Reg", bm_box((0.7, 0.35, 0.9), (0.9, -0.28, 4.4)), BLACK, bbps, bevel=0.06)

# jumper wire bundle
jump = root_empty("JumperWires", "jumpers")
for i, m in enumerate((WIRE_RED, WIRE_YEL, WIRE_GRN, WIRE_BLU)):
    make(f"Jumper_{i}", bm_box((7.5 + i * 0.5, 0.28, 0.28), (0, (i - 1.5) * 0.6, 1.0 + i * 0.02)), m, jump, bevel=0.08)
    make(f"Jumper_Pin{i}a", bm_box((0.5, 0.32, 0.32), (-3.75 - i * 0.25, (i - 1.5) * 0.6, 1.0 + i * 0.02)), BLACK, jump)
    make(f"Jumper_Pin{i}b", bm_box((0.5, 0.32, 0.32), (3.75 + i * 0.25, (i - 1.5) * 0.6, 1.0 + i * 0.02)), BLACK, jump)

# ================================================================ transformer
tr = root_empty("Transformer", "transformer")
make("Transformer_Core", bm_box((3.6, 2.6, 4.6), (0, 0.2, 3.6)), STEEL, tr, bevel=0.12)
make("Transformer_WindA", bm_cyl(1.15, 2.4, (-1.05, -0.5, 3.6), axis="X", segs=20), COPPER, tr, smooth=True)
make("Transformer_WindB", bm_cyl(1.15, 2.4, (1.05, -0.5, 3.6), axis="X", segs=20), COPPER, tr, smooth=True)
legs = []
for x, pname in ((-2.0, "pri1"), (-1.0, "pri2"), (1.0, "sec1"), (2.0, "sec2")):
    legs.append(bm_rod((x, 0, 1.35), (x, 0, 0.0), 0.12, segs=6))
    pin_empty(f"Transformer_{pname}", (x, 0, 0), tr, pname)
make("Transformer_Pins", legs, TIN, tr)

# ================================================================ logic / driver ICs
def dip8(name, kind):
    root = root_empty(name, kind)
    make(name + "_Body", bm_box((4.0, 2.5, 1.1), (0, 0, 1.05)), BLACK, root, bevel=0.1)
    legs = []
    for k in range(1, 9):
        if k <= 4: x, sy = (k - 1) - 1.5, -1
        else: x, sy = (8 - k) - 1.5, 1
        y = sy * 1.35
        legs.append(bm_box((0.32, 0.3, 0.12), (x, sy * 1.15, 0.75)))
        legs.append(bm_box((0.22, 0.1, 1.15), (x, y, 0.48)))
        pin_empty(f"{name}_pin{k}", (x, y, 0), root, str(k))
    make(name + "_Legs", legs, TIN, root)
    make(name + "_Dot", bm_cyl(0.2, 0.04, (-1.3, -0.7, 1.62), segs=12), SILVER, root)
    return root

timer555 = dip8("Timer555", "timer555")
dff7474 = clone_root("DIP14", "Dff7474")
adder7483 = clone_root("DIP16", "Adder7483")
l293d = clone_root("DIP16", "L293D")

# L298N module
l298 = root_empty("L298N", "l298n")
pcb_module(l298, "L298", 13.2, 5.4, ["vcc", "gnd", "ena", "in1", "in2", "enb", "in3", "in4", "out1", "out2", "out3", "out4"], thickness=0.28)
make("L298_Heatsink", bm_box((3.4, 0.5, 3.4), (-1.2, -0.5, 6.2)), STEEL, l298, bevel=0.12)
make("L298_TermA", [bm_box((0.7, 0.9, 1.0), (x, -0.35, 4.9)) for x in (-4.6, -3.7, -2.8)], TERM_GREEN, l298, bevel=0.08)
make("L298_TermB", [bm_box((0.7, 0.9, 1.0), (x, -0.35, 4.9)) for x in (2.0, 2.9, 3.8, 4.7)], TERM_GREEN, l298, bevel=0.08)

# ================================================================ sensors
hcsr04 = root_empty("HcSr04", "hcsr04")
z = pcb_module(hcsr04, "HcSr04", 4.4, 2.0, ["vcc", "trig", "echo", "gnd"])
make("HcSr04_Eyes", [bm_cyl(0.68, 0.55, (-1.0, -0.5, z), axis="Y", segs=22), bm_cyl(0.68, 0.55, (1.0, -0.5, z), axis="Y", segs=22)], SILVER, hcsr04, smooth=True)
make("HcSr04_Crystal", bm_box((0.5, 0.25, 0.4), (0, -0.28, z + 0.6)), SILVER, hcsr04)

dht11 = root_empty("Dht11", "dht11")
z = pcb_module(dht11, "Dht11", 3.4, 2.6, ["vcc", "gnd", "out"])
make("Dht11_Body", bm_box((1.9, 0.95, 1.7), (-0.1, -0.62, z)), PCB_BLUE, dht11, bevel=0.12)
make("Dht11_Pins2", [bm_box((0.12, 0.1, 0.5), (x, -1.1, z - 0.4)) for x in (-0.7, -0.1, 0.5)], SILVER, dht11)

bmp = root_empty("Bmp280", "bmp280")
z = pcb_module(bmp, "Bmp280", 3.0, 1.9, ["vcc", "gnd", "sda", "scl"])
make("Bmp280_Lid", bm_box((1.1, 0.4, 1.1), (-0.2, -0.35, z)), SILVER, bmp, bevel=0.08)

ds18 = root_empty("Ds18b20", "ds18b20")
make("Ds18_Body", bm_box((1.3, 0.9, 1.9), (0, 0, 2.6)), BLACK, ds18, bevel=0.3)
legs = []
for x, pname in ((-1.0, "gnd"), (0.0, "out"), (1.0, "vcc")):
    legs.append(bm_rod((x, 0, 1.7), (x, 0, 0.0), 0.1, segs=6))
    pin_empty(f"Ds18_{pname}", (x, 0, 0), ds18, pname)
make("Ds18_Legs", legs, TIN, ds18)

enc = root_empty("RotaryEncoder", "rotaryencoder")
z = pcb_module(enc, "Encoder", 3.8, 3.0, ["vcc", "gnd", "clk", "dt", "sw"])
make("Encoder_Knob", [bm_cyl(1.05, 0.8, (-0.3, -0.55, z), axis="Y", segs=24), bm_box((0.3, 0.5, 1.5), (-0.3, -0.95, z))], BLACK, enc, smooth=True)

joy = root_empty("Joystick", "joystick")
z = pcb_module(joy, "Joystick", 4.6, 3.6, ["vcc", "gnd", "vrx", "vry", "sw"])
make("Joystick_Base", bm_box((2.6, 0.7, 2.6), (-0.4, -0.5, z)), BLACK, joy, bevel=0.18)
make("Joystick_Stick", [bm_cyl(0.4, 0.9, (-0.4, -1.0, z), axis="Y", segs=16), bm_cyl(1.0, 0.55, (-0.4, -1.55, z), axis="Y", segs=22)], BLACK, joy, smooth=True)

rfid = root_empty("RfidRc522", "rfid")
z = pcb_module(rfid, "Rfid", 6.4, 4.4, ["vcc", "gnd", "sda", "sck", "mosi", "miso", "irq", "rst"])
make("Rfid_Coil", [bm_box((5.4, 0.12, 0.2), (0, -0.2, z + 1.5)), bm_box((5.4, 0.12, 0.2), (0, -0.2, z - 1.5)), bm_box((0.2, 0.12, 3.2), (-2.6, -0.2, z)), bm_box((0.2, 0.12, 3.2), (2.6, -0.2, z))], COPPER, rfid)
make("Rfid_Chip", bm_box((1.1, 0.3, 1.1), (0.2, -0.32, z)), BLACK, rfid, bevel=0.08)

hcsr501 = root_empty("HcSr501", "hcsr501")
z = pcb_module(hcsr501, "HcSr501", 4.0, 2.6, ["vcc", "gnd", "out"])
make("HcSr501_Dome", bm_sphere(1.05, (-0.2, -0.28, z + 0.1), 24), DOME, hcsr501, smooth=True)

hc05 = root_empty("Hc05", "hc05")
z = pcb_module(hc05, "Hc05", 4.8, 2.8, ["vcc", "gnd", "txd", "rxd", "state", "en"])
make("Hc05_Shield", bm_box((3.2, 0.45, 1.6), (0.2, -0.45, z + 0.1)), SILVER, hc05, bevel=0.1)

nrf = root_empty("Nrf24", "nrf24")
z = pcb_module(nrf, "Nrf24", 4.4, 3.2, ["gnd", "vcc", "ce", "csn", "sck", "mosi", "miso", "irq"])
make("Nrf24_Chip", bm_box((1.6, 0.35, 1.3), (0.1, -0.35, z)), BLACK, nrf, bevel=0.08)
make("Nrf24_Antenna", [bm_box((0.15, 0.12, 1.6), (-1.7, -0.2, z + 0.6)), bm_box((1.2, 0.12, 0.15), (-1.1, -0.2, z + 1.4)), bm_box((0.15, 0.12, 1.0), (-0.5, -0.2, z + 0.9))], COPPER, nrf)

rtc = root_empty("Ds3231", "ds3231")
z = pcb_module(rtc, "Ds3231", 4.6, 3.2, ["32k", "sqw", "scl", "sda", "vcc", "gnd"])
make("Ds3231_Cell", bm_cyl(0.95, 0.35, (0.9, -0.35, z - 0.2), axis="Y", segs=22), SILVER, rtc, smooth=True)
make("Ds3231_Chip", bm_box((1.0, 0.3, 0.9), (-0.9, -0.3, z + 0.4)), BLACK, rtc, bevel=0.06)

sd = root_empty("MicroSd", "microsd")
z = pcb_module(sd, "MicroSd", 3.8, 2.6, ["vcc", "gnd", "cs", "mosi", "clk", "miso"])
make("MicroSd_Slot", bm_box((1.9, 0.55, 0.8), (-0.2, -0.45, z - 0.3)), SILVER, sd, bevel=0.1)

# ================================================================ displays
def display(name, kind, pw, ph, sw, sh, dz=0.0, mat=None, pins=("vcc", "gnd", "sda", "scl")):
    root = root_empty(name, kind)
    z = pcb_module(root, name, pw, ph, list(pins), body_mat=mat or PCB_BLUE, screen=(sw, sh, dz))
    return root

lcd1602 = display("Lcd1602", "lcd1602", 8.6, 4.8, 7.2, 2.7, 0.35)
lcd2004 = display("Lcd2004", "lcd2004", 10.2, 6.6, 8.6, 4.0, 0.1)
oled096 = display("Oled096", "oled096", 3.6, 2.6, 2.6, 1.5, 0.05, PCB_DARK)
oled130 = display("Oled130", "oled130", 3.4, 2.6, 2.6, 1.7, 0.05, PCB_DARK)
tft24 = display("Tft24", "tft24", 6.4, 5.4, 5.4, 4.0, 0.0, PCB_BLUE)
tft35 = display("Tft35", "tft35", 9.0, 7.0, 7.8, 5.6, 0.0, PCB_BLUE)
nokia = display("Nokia5110", "nokia5110", 4.6, 3.2, 3.4, 2.1, 0.05, PCB_BLUE)
epaper = display("Epaper", "epaper", 4.6, 3.2, 3.4, 2.2, 0.05, PCB_GREEN)

seg4 = root_empty("Seg4", "seg4")
pcb_module(seg4, "Seg4", 13.6, 4.8, ["d1", "d2", "d3", "d4", "a", "b", "c", "d", "e", "f", "g", "dp"], body_mat=PCB_DARK, screen=(11.4, 3.0, 0.0))

matrix = root_empty("Matrix8x8", "matrix8x8")
pcb_module(matrix, "Matrix", 17.2, 7.2, [f"r{i}" for i in range(1, 9)] + [f"c{i}" for i in range(1, 9)], body_mat=PCB_DARK, screen=(4.9, 4.9, 0.0))

# ================================================================ motors / outputs
stp = root_empty("StepperMotor", "stepper")
make("Stepper_Body", bm_cyl(2.4, 4.4, (0, 0, 4.2), axis="Z", segs=28), SILVER, stp, smooth=True)
make("Stepper_Caps", [bm_box((5.0, 5.0, 0.5), (0, 0, 2.15)), bm_box((5.0, 5.0, 0.5), (0, 0, 6.25))], BLACK, stp, bevel=0.08)
make("Stepper_Shaft", bm_cyl(0.45, 1.6, (0, 0, 7.1), axis="Z", segs=16), TIN, stp, smooth=True)
legs = []
for x, pname in ((-2, "common"), (-1, "a"), (0, "b"), (1, "c"), (2, "d")):
    legs.append(bm_rod((x, 0, 1.9), (x, 0, 0.0), 0.12, segs=6))
    pin_empty(f"Stepper_{pname}", (x, 0, 0), stp, pname)
make("Stepper_Pins", legs, TIN, stp)

bldc = root_empty("BrushlessMotor", "bldc")
make("Bldc_Base", bm_cyl(2.7, 0.7, (0, 0, 1.95), axis="Z", segs=28), BLACK, bldc, smooth=True)
make("Bldc_Bell", bm_cyl(2.55, 2.2, (0, 0, 3.4), axis="Z", segs=28), SILVER, bldc, smooth=True)
make("Bldc_Shaft", bm_cyl(0.4, 1.6, (0, 0, 5.3), axis="Z", segs=16), TIN, bldc, smooth=True)
legs = []
for x, pname in ((-1, "a"), (0, "b"), (1, "c")):
    legs.append(bm_rod((x, 0, 1.6), (x, 0, 0.0), 0.12, segs=6))
    pin_empty(f"Bldc_{pname}", (x, 0, 0), bldc, pname)
make("Bldc_Pins", legs, TIN, bldc)

neo = root_empty("NeoPixelStrip", "neopixel")
make("Neo_Strip", bm_box((10.6, 0.3, 1.8), (0, 0, 2.9)), PCB_DARK, neo, bevel=0.08)
leds = [bm_box((0.82, 0.22, 0.82), (x, -0.2, 2.9)) for x in [-3.85 + i * 1.1 for i in range(8)]]
make("Neo_LEDs", leds, NEOPIX, neo, bevel=0.08)
legs = []
for x, pname in ((-1, "vcc"), (0, "gnd"), (1, "din")):
    legs.append(bm_rod((x, 0, 2.75), (x, 0, 0.0), 0.12, segs=6))
    pin_empty(f"Neo_{pname}", (x, 0, 0), neo, pname)
make("Neo_Pins", legs, TIN, neo)

# ================================================================ power / connectors
aab = root_empty("AaBatteryHolder", "aabattery")
make("Aa_Holder", bm_box((12.4, 4.0, 1.8), (0, 0, 1.9)), BLACK, aab, bevel=0.2)
make("Aa_Cells", [bm_cyl(1.5, 4.4, (x, -0.2, 3.3), axis="X", segs=22) for x in (-2.8, 2.8)], material("AA_Cell", (0.75, 0.55, 0.12), metallic=0.5, rough=0.3), aab, smooth=True)
make("Aa_Caps", [bm_cyl(0.55, 0.3, (x, -0.2, 3.3), axis="X", segs=14) for x in (-5.2, 0.4)], SILVER, aab)
legs = []
for x, pname in ((-1, "neg"), (1, "pos")):
    legs.append(bm_rod((x, 0, 1.6), (x, 0, 0.0), 0.13, segs=6))
    pin_empty(f"Aa_{pname}", (x, 0, 0), aab, pname)
make("Aa_Pins", legs, TIN, aab)

usb = root_empty("UsbPower", "usbpower")
make("Usb_Body", bm_box((4.4, 3.0, 4.6), (0, 0, 4.2)), BLACK, usb, bevel=0.3)
make("Usb_Metal", [bm_box((3.6, 0.4, 1.6), (0, -1.5, 5.2)), bm_box((3.6, 0.4, 1.6), (0, -1.5, 3.0))], SILVER, usb, bevel=0.08)
legs = []
for x, pname in ((-1, "neg"), (1, "pos")):
    legs.append(bm_rod((x, 0, 2.0), (x, 0, 0.0), 0.13, segs=6))
    pin_empty(f"Usb_{pname}", (x, 0, 0), usb, pname)
make("Usb_Pins", legs, TIN, usb)

jack = root_empty("BarrelJack", "barreljack")
make("Jack_Body", bm_cyl(1.65, 2.4, (0, 0, 2.7), axis="Y", segs=26), PCB_DARK, jack, smooth=True)
make("Jack_Hole", bm_cyl(0.7, 0.1, (0, -1.22, 2.7), axis="Y", segs=18), BLACK, jack)
legs = []
for x, pname in ((-1, "sleeve"), (1, "center")):
    legs.append(bm_rod((x, 0, 1.9), (x, 0, 0.0), 0.12, segs=6))
    pin_empty(f"Jack_{pname}", (x, 0, 0), jack, pname)
make("Jack_Pins", legs, TIN, jack)

NEW = [
    (m2560, "m2560"), (nano, "nano"), (leo, "leonardo"), (esp32, "esp32"), (esp8266, "esp8266"), (pico, "pico"), (chip, "atmega328p"),
    (miniboard, "miniboard"), (halfboard, "halfboard"), (solderboard, "solderboard"), (perfboard, "perfboard"), (protoboard, "protoboard"), (bbps, "bbps"), (jump, "jumpers"),
    (tr, "transformer"), (timer555, "timer555"), (dff7474, "dff7474"), (adder7483, "adder7483"), (l293d, "l293d"), (l298, "l298n"),
    (hcsr04, "hcsr04"), (dht11, "dht11"), (bmp, "bmp280"), (ds18, "ds18b20"), (enc, "rotaryencoder"), (joy, "joystick"), (rfid, "rfid"), (hcsr501, "hcsr501"),
    (hc05, "hc05"), (nrf, "nrf24"), (rtc, "ds3231"), (sd, "microsd"),
    (lcd1602, "lcd1602"), (lcd2004, "lcd2004"), (oled096, "oled096"), (oled130, "oled130"), (tft24, "tft24"), (tft35, "tft35"), (nokia, "nokia5110"), (epaper, "epaper"), (seg4, "seg4"), (matrix, "matrix8x8"),
    (stp, "stepper"), (bldc, "bldc"), (neo, "neopixel"),
    (aab, "aabattery"), (usb, "usbpower"), (jack, "barreljack"),
]



def hierarchy(root):
    return [root] + list(root.children_recursive)


for root, key in NEW:
    for ob in bpy.context.view_layer.objects:
        ob.select_set(False)
    for ob in hierarchy(root):
        ob.select_set(True)
    bpy.context.view_layer.objects.active = root
    glb = os.path.join(OUT_MODELS, f"{key}.glb")
    bpy.ops.export_scene.gltf(filepath=glb, export_format="GLB", use_selection=True,
                              export_apply=True, export_yup=True, export_extras=True)
    print("[more7] exported", glb)

# -------- thumbnails
for eng in ("BLENDER_EEVEE", "BLENDER_EEVEE_NEXT", "CYCLES"):
    try:
        scene.render.engine = eng
        break
    except TypeError:
        continue
try:
    scene.view_settings.view_transform = "Standard"
except Exception:
    pass
scene.render.film_transparent = True
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
world = scene.world or bpy.data.worlds.new("World")
scene.world = world
world.use_nodes = True
bg = next((n for n in world.node_tree.nodes if n.type == "BACKGROUND"), None)
if bg:
    bg.inputs[0].default_value = (0.8, 0.85, 0.9, 1)
    bg.inputs[1].default_value = 0.5

cam = bpy.data.objects.get("MoreThumbCam7")
if cam is None:
    cam = bpy.data.objects.new("MoreThumbCam7", bpy.data.cameras.new("MoreThumbCam7"))
    coll.objects.link(cam)
cam.data.type = "ORTHO"
scene.camera = cam


def lamp(name, energy, loc, target, size, color=(1, 1, 1)):
    l = bpy.data.objects.get(name)
    if l is None:
        l = bpy.data.objects.new(name, bpy.data.lights.new(name, "AREA"))
        coll.objects.link(l)
    l.data.energy = energy
    l.data.size = size
    l.data.color = color
    l.location = loc
    l.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return l


all_meshes = [o for o in bpy.data.objects if o.type == "MESH"]
for root, key in NEW:
    keep = set(hierarchy(root))
    for ob in all_meshes:
        ob.hide_render = ob not in keep
    bpy.context.view_layer.update()
    pts = []
    for ob in hierarchy(root):
        if ob.type == "MESH":
            pts += [ob.matrix_world @ Vector(c) for c in ob.bound_box]
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    center = (lo + hi) / 2
    span = max((hi - lo).length, 1.0)

    cam.location = center + Vector((0.55, -1.0, 0.8)).normalized() * span * 3
    cam.rotation_euler = (center - cam.location).to_track_quat("-Z", "Y").to_euler()
    cam.data.ortho_scale = span * 1.15
    key_l = lamp("MoreKey7", 3.2 * span * span, center + Vector((1.2, -1.3, 1.8)) * span * 0.5, center, span * 0.8)
    fill_l = lamp("MoreFill7", 1.4 * span * span, center + Vector((-1.4, -0.4, 0.9)) * span * 0.5, center, span * 0.7, (0.85, 0.92, 1))
    scene.render.resolution_x = 320
    scene.render.resolution_y = 240
    scene.render.filepath = os.path.join(OUT_THUMBS, f"{key}.png")
    bpy.ops.render.render(write_still=True)

    scene.render.resolution_x = 512
    scene.render.resolution_y = 512
    cam.location = (center.x, center.y, hi.z + span * 3)
    cam.rotation_euler = (0, 0, 0)
    cam.data.ortho_scale = max(hi.x - lo.x, hi.y - lo.y, 0.5) * 1.2
    key_l.location = (center.x, center.y, hi.z + span * 2.2)
    key_l.rotation_euler = (0, 0, 0)
    key_l.data.size = span * 1.6
    key_l.data.energy = 3.2 * span * span
    fill_l.location = (center.x + span * 0.9, center.y - span * 0.8, hi.z + span * 1.8)
    fill_l.rotation_euler = (math.radians(28), 0, math.radians(38))
    fill_l.data.size = span * 1.2
    fill_l.data.energy = 1.4 * span * span
    scene.render.filepath = os.path.join(OUT_THUMBS2D, f"{key}.png")
    bpy.ops.render.render(write_still=True)
    print("[more7] thumbnails", key)
print("[more7] done")
