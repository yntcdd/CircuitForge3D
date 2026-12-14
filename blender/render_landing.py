"""Render the landing-page hero animation: the gallery's "Display with decoder"
circuit assembles itself on two breadboards.

That project is the 74LS47 BCD-to-7-segment decoder: a bench supply, the
decoder chip, a four-lever switch box (the four BCD bits), seven 330 ohm
segment resistors and a common-anode 7-segment display.

Pieces click into place with no bounce, the wiring grows connection by
connection, the display lights up showing 8, then everything powers down and
the pieces vanish so the clip loops from an empty bench.

Run:  blender -b blender/circuit_parts.blend --python blender/render_landing.py
Output: web/assets/landing/frames/*.png + poster.png (encoded to MP4 after)
"""
import math
import os

import bpy
from mathutils import Vector

PROJECT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(PROJECT, "web", "assets", "landing")
os.makedirs(OUT_DIR, exist_ok=True)

scene = bpy.context.scene
for eng in ("BLENDER_EEVEE", "BLENDER_EEVEE_NEXT", "CYCLES"):
    try:
        scene.render.engine = eng
        break
    except TypeError:
        continue
scene.render.resolution_x = 1280
scene.render.resolution_y = 720
scene.render.resolution_percentage = 100
scene.render.fps = 24
scene.frame_start = 1
scene.frame_end = 156
try:
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
except Exception:
    pass

world = scene.world or bpy.data.worlds.new("World")
scene.world = world
world.use_nodes = True
bg = next((n for n in world.node_tree.nodes if n.type == "BACKGROUND"), None)
if bg:
    bg.inputs[0].default_value = (0.012, 0.02, 0.045, 1)
    bg.inputs[1].default_value = 1.0
scene.render.film_transparent = False

for ob in list(bpy.data.objects):
    if ob.type in ("LIGHT", "CAMERA"):
        bpy.data.objects.remove(ob, do_unlink=True)


def hierarchy(ob):
    yield ob
    for child in ob.children:
        yield from hierarchy(child)


BOARDS = ["Breadboard"]
keep = set()
for name in BOARDS:
    keep |= set(hierarchy(bpy.data.objects[name]))
for ob in bpy.data.objects:
    if ob.type in ("MESH", "EMPTY"):
        ob.hide_render = ob not in keep

board = bpy.data.objects["Breadboard"]
board.location = (0, 0, 0)
board.rotation_euler = (0, 0, 0)
board_top = 3.31


def clone(src_name, tag):
    src = bpy.data.objects[src_name]

    def walk(ob, parent):
        cop = ob.copy()
        if ob.type == "MESH":
            cop.data = ob.data.copy()
        scene.collection.objects.link(cop)
        cop.parent = parent
        cop.matrix_parent_inverse.identity()
        cop.location = ob.location.copy()
        cop.rotation_euler = ob.rotation_euler.copy()
        for child in ob.children:
            walk(child, cop)
        return cop

    root = walk(src, None)
    root.name = tag
    for ob in hierarchy(root):
        ob.hide_render = False
    return root


parts = {
    "psu": clone("PowerSupply", "HeroPSU"),
    "u1": clone("DIP16", "Hero74LS47"),
    "sw": clone("DIPSwitch4", "HeroSwitches"),
    "ds": clone("SevenSegment", "HeroDisplay"),
}
for i in range(1, 8):
    parts[f"r{i}"] = clone("Resistor", f"HeroR{i}")

TARGETS = {
    "psu": (-40.0, 5.0, 0.0),
    "u1": (-19.0, 1.5, board_top),
    "sw": (-6.0, 1.5, board_top),
    "ds": (13.0, 1.0, board_top),
}
for i in range(1, 8):
    TARGETS[f"r{i}"] = (-26.0 + (i - 1) * 5.6, 7.0, board_top)
for key, ob in parts.items():
    ob.location = TARGETS[key]
    ob.rotation_euler = (0, 0, 0)
for i in range(1, 8):
    parts[f"r{i}"].rotation_euler = (0, 0, math.pi / 2)   # segments run front to back
bpy.context.view_layer.update()


def pin_world(root, pin):
    for ob in hierarchy(root):
        if ob.type == "EMPTY" and str(ob.get("pin")) == str(pin):
            return ob.matrix_world.translation.copy()
    raise KeyError(pin)


def P(key, pin):
    return pin_world(parts[key], pin)


def wire_mat(name, color, glow=0.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Roughness"].default_value = 0.35
    bsdf.inputs["Emission Color"].default_value = (*color, 1)
    bsdf.inputs["Emission Strength"].default_value = glow
    return m


WIRE = {
    "red": wire_mat("HeroWire_Red", (0.85, 0.09, 0.07), 0.6),
    "black": wire_mat("HeroWire_Black", (0.03, 0.03, 0.035)),
    "green": wire_mat("HeroWire_Green", (0.09, 0.62, 0.24), 0.4),
    "orange": wire_mat("HeroWire_Orange", (0.9, 0.45, 0.05), 0.4),
    "blue": wire_mat("HeroWire_Blue", (0.13, 0.35, 0.9), 0.4),
}


def add_wire(a, b, color, start, length=10, lift=2.0, bend=0.0):
    cu = bpy.data.curves.new("wire", "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = 0.07
    cu.bevel_resolution = 3
    cu.use_fill_caps = True
    cu.bevel_factor_mapping_start = "SPLINE"
    cu.bevel_factor_mapping_end = "SPLINE"
    sp = cu.splines.new("BEZIER")
    sp.bezier_points.add(2)
    mid = (a + b) / 2 + Vector((bend, 0, lift))
    for bp, co in zip(sp.bezier_points, (a, mid, b)):
        bp.co = co
        bp.handle_left_type = bp.handle_right_type = "AUTO"
    ob = bpy.data.objects.new("HeroWire", cu)
    scene.collection.objects.link(ob)
    cu.materials.append(WIRE[color])
    cu.bevel_factor_end = 0.0
    cu.keyframe_insert("bevel_factor_end", frame=start)
    cu.bevel_factor_end = 1.0
    cu.keyframe_insert("bevel_factor_end", frame=start + length)
    cu.bevel_factor_end = 1.0
    cu.keyframe_insert("bevel_factor_end", frame=138)
    cu.bevel_factor_end = 0.0
    cu.keyframe_insert("bevel_factor_end", frame=146)


SEGS = {"a": "13", "b": "12", "c": "11", "d": "10", "e": "9", "f": "15", "g": "14"}
wires = [
    # power
    (P("psu", "pos"), P("u1", "16"), "red"),
    (P("psu", "pos"), P("ds", "com"), "red"),
    (P("psu", "neg"), P("u1", "8"), "black"),
    # lamp-test / blanking pins tied high
    (P("u1", "16"), P("u1", "3"), "orange"),
    (P("u1", "3"), P("u1", "4"), "orange"),
    (P("u1", "4"), P("u1", "5"), "orange"),
    # BCD inputs from the four levers
    (P("sw", "1"), P("u1", "7"), "blue"),
    (P("sw", "2"), P("u1", "1"), "blue"),
    (P("sw", "3"), P("u1", "2"), "blue"),
    (P("sw", "4"), P("u1", "6"), "blue"),
    (P("psu", "pos"), P("sw", "8"), "red"),
    (P("sw", "8"), P("sw", "7"), "red"),
    (P("sw", "7"), P("sw", "6"), "red"),
    (P("sw", "6"), P("sw", "5"), "red"),
]
for i, (seg, dpin) in enumerate(SEGS.items(), start=1):
    wires.append((P("u1", dpin), P(f"r{i}", "p1"), "green"))
    wires.append((P(f"r{i}", "p2"), P("ds", seg), "green"))
for i, (a, b, color) in enumerate(wires):
    add_wire(a, b, color, start=38 + i * 2, length=9 + (i % 3) * 2,
             lift=1.5 + (i % 5) * 0.5, bend=((i % 3) - 1) * 1.4)

# -------- parts click in: fast fall, one settle, no bounce
ORDER = ["psu", "u1", "sw", "ds"] + [f"r{i}" for i in range(1, 8)]
for i, key in enumerate(ORDER):
    ob = parts[key]
    tz = TARGETS[key][2]
    start = 1 + i * 4
    ob.location.z = tz + 28 + i * 2
    ob.keyframe_insert("location", frame=start)
    ob.location.z = tz + 2.0
    ob.keyframe_insert("location", frame=start + 8)
    ob.location.z = tz
    ob.keyframe_insert("location", frame=start + 11)
    rot = ob.rotation_euler.copy()
    ob.rotation_euler = (rot.x, rot.y, rot.z + math.radians(16 - i * 3))
    ob.keyframe_insert("rotation_euler", frame=start)
    ob.rotation_euler = rot
    ob.keyframe_insert("rotation_euler", frame=start + 10)

# -------- the display lights up showing 8, then switches off at the end
SEG_MATS = {f"Seg_{s}" for s in "abcdefg"}


def seg_glow(display_root, color, on_a=106, on_b=114, off_a=134, off_b=142):
    for ob in hierarchy(display_root):
        if ob.type != "MESH":
            continue
        for slot in ob.material_slots:
            mat = slot.material
            if not mat or mat.name not in SEG_MATS:
                continue
            gm = mat.copy()
            gm.name = f"HeroSeg_{ob.name}"
            gm.use_nodes = True
            bsdf = next(n for n in gm.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
            bsdf.inputs["Base Color"].default_value = (0.9, 0.05, 0.03, 1)
            bsdf.inputs["Emission Color"].default_value = (*color, 1)
            s = bsdf.inputs["Emission Strength"]
            for frame, value in ((1, 0.0), (on_a, 0.0), (on_b, 6.0), (off_a, 6.0), (off_b, 0.0)):
                s.default_value = value
                s.keyframe_insert("default_value", frame=frame)
            slot.material = gm
    lamp = bpy.data.objects.new("HeroDisplayLight", bpy.data.lights.new("HeroDisplayLight", "POINT"))
    lamp.data.color = color
    lamp.data.shadow_soft_size = 1.2
    lamp.location = pin_world(display_root, "com") + Vector((0, 0, 1.8))
    scene.collection.objects.link(lamp)
    for frame, value in ((1, 0.0), (on_a, 0.0), (on_b, 30.0), (off_a, 30.0), (off_b, 0.0)):
        lamp.data.energy = value
        lamp.data.keyframe_insert("energy", frame=frame)


seg_glow(parts["ds"], (1.0, 0.07, 0.03))

# -------- pieces sink away after the light show, so the loop restarts clean
for key, ob in parts.items():
    ob.keyframe_insert("scale", frame=146)
    ob.scale = (0.01, 0.01, 0.01)
    ob.keyframe_insert("scale", frame=154)

# -------- lighting
def area(name, energy, loc, target, size, color):
    lamp = bpy.data.objects.new(name, bpy.data.lights.new(name, "AREA"))
    lamp.data.energy = energy
    lamp.data.size = size
    lamp.data.color = color
    lamp.location = loc
    lamp.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(lamp)
    return lamp


area("LKey", 8200, (-34, -44, 46), (-6, -4, 3), 34, (1.0, 0.93, 0.82))
area("LFill", 3000, (26, -28, 28), (-6, -4, 3), 26, (0.62, 0.78, 1.0))
area("LRim", 3400, (0, 34, 32), (-6, 0, 4), 28, (0.85, 0.65, 1.0))

# -------- camera: wide, slow push-in
cam_data = bpy.data.cameras.new("HeroCam")
cam_data.lens = 32
cam = bpy.data.objects.new("HeroCam", cam_data)
scene.collection.objects.link(cam)
scene.camera = cam
start_target = Vector((-7, -1, 4))
cam.location = (-27, -76, 46)
cam.rotation_euler = (start_target - cam.location).to_track_quat("-Z", "Y").to_euler()
cam.keyframe_insert("location", frame=1)
cam.keyframe_insert("rotation_euler", frame=1)
end_target = Vector((-8, -1, 3.5))
cam.location = (-23, -66, 41)
cam.rotation_euler = (end_target - Vector((-23, -66, 41))).to_track_quat("-Z", "Y").to_euler()
cam.keyframe_insert("location", frame=156)
cam.keyframe_insert("rotation_euler", frame=156)

# -------- output: PNG frames + poster
frames_dir = os.path.join(OUT_DIR, "frames")
os.makedirs(frames_dir, exist_ok=True)
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGB"
scene.render.filepath = os.path.join(frames_dir, "f_")
bpy.ops.render.render(animation=True)

scene.frame_set(124)
scene.render.filepath = os.path.join(OUT_DIR, "poster.png")
bpy.ops.render.render(write_still=True)
print("[landing] rendered frames + poster")
