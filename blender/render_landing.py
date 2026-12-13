"""Render the landing-page hero animation: an Arduino-powered full subtractor
assembles itself on a breadboard.

Circuit (electrically correct):
  A, B, Bin come from Uno pins D2, D3, D4.
  X1  = A xor B          (7486 gate 1)
  D   = X1 xor Bin       (7486 gate 2)  -> R1 -> red LED
  X1' = not X1           (7400 gate 1 wired as inverter)
  A'  = not A            (7400 gate 2 wired as inverter)
  T1  = X1' and Bin      (7408 gate 1)
  T2  = A'  and B        (7408 gate 2)
  Bout= T1 or T2         (7432 gate 1)  -> R2 -> green LED
  Every VCC pin chains to the Uno 5 V header, every GND pin chains to Uno GND.

Pieces click on with no bounce, the wires grow, both outputs light up, then
everything powers down and the pieces vanish so the clip loops from an empty
board.

Run:  blender -b blender/circuit_parts.blend --python blender/render_landing.py
Output: web/assets/landing/frames/*.png + poster.png (encode to MP4 after)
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

# -------- backdrop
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


keep = set(hierarchy(bpy.data.objects["Breadboard"]))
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
    "uno": clone("ArduinoUno", "HeroUno"),
    "x86": clone("DIP14", "Chip7486"),
    "n00": clone("DIP14", "Chip7400"),
    "a08": clone("DIP14", "Chip7408"),
    "o32": clone("DIP14", "Chip7432"),
    "r1": clone("Resistor", "HeroR1"),
    "r2": clone("Resistor", "HeroR2"),
    "d1": clone("LED", "HeroD1"),
    "d2": clone("LED", "HeroD2"),
}

TARGETS = {
    "uno": (-7.0, -23.0, 0.0),
    "x86": (-24.0, 1.0, board_top),
    "n00": (-15.0, 1.0, board_top),
    "a08": (-6.0, 1.0, board_top),
    "o32": (3.0, 1.0, board_top),
    "r1": (11.0, 5.0, board_top),
    "r2": (11.0, -3.0, board_top),
    "d1": (17.0, 5.0, board_top),
    "d2": (17.0, -3.0, board_top),
}
for key, ob in parts.items():
    ob.location = TARGETS[key]
    ob.rotation_euler = (0, 0, 0)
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

WIRES_OUT = []


def add_wire(a, b, color, start, length=11, lift=2.2, bend=0.0):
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
    # un-draw at the very end so the loop restarts on an empty board
    cu.bevel_factor_end = 1.0
    cu.keyframe_insert("bevel_factor_end", frame=136 + start % 8)
    cu.bevel_factor_end = 0.0
    cu.keyframe_insert("bevel_factor_end", frame=146 + start % 8)
    WIRES_OUT.append(ob)
    return ob


# -------- the full subtractor, wire by wire
chain = [
    # power: Uno 5 V and GND chain through every chip
    (P("uno", "5v"), P("x86", "14"), "red"),
    (P("x86", "14"), P("n00", "14"), "red"),
    (P("n00", "14"), P("a08", "14"), "red"),
    (P("a08", "14"), P("o32", "14"), "red"),
    (P("uno", "gnd"), P("x86", "7"), "black"),
    (P("x86", "7"), P("n00", "7"), "black"),
    (P("n00", "7"), P("a08", "7"), "black"),
    (P("a08", "7"), P("o32", "7"), "black"),
    # inputs from the Uno
    (P("uno", "d2"), P("x86", "1"), "blue"),          # A
    (P("uno", "d3"), P("x86", "2"), "blue"),          # B
    (P("uno", "d4"), P("x86", "5"), "orange"),        # Bin
    # XOR1 (A xor B) feeds the second XOR and the inverter
    (P("x86", "3"), P("x86", "4"), "green"),
    (P("x86", "3"), P("n00", "1"), "green"),
    (P("x86", "3"), P("n00", "2"), "green"),
    # NOT gates (inputs tied together)
    (P("n00", "1"), P("n00", "2"), "green"),
    (P("n00", "4"), P("n00", "5"), "green"),
    (P("uno", "d2"), P("n00", "4"), "blue"),
    (P("uno", "d2"), P("n00", "5"), "blue"),
    # Difference = XOR1 xor Bin, out on pin 6
    (P("x86", "6"), P("r1", "p1"), "orange"),
    (P("r1", "p2"), P("d1", "anode"), "orange"),
    (P("d1", "cathode"), P("uno", "gnd"), "black"),
    # T1 = XNOR and Bin
    (P("n00", "3"), P("a08", "1"), "green"),
    (P("uno", "d4"), P("a08", "2"), "orange"),
    # T2 = NOT A and B
    (P("n00", "6"), P("a08", "4"), "green"),
    (P("uno", "d3"), P("a08", "5"), "blue"),
    # Bout = T1 or T2
    (P("a08", "3"), P("o32", "1"), "green"),
    (P("a08", "6"), P("o32", "2"), "green"),
    (P("o32", "3"), P("r2", "p1"), "green"),
    (P("r2", "p2"), P("d2", "anode"), "green"),
    (P("d2", "cathode"), P("uno", "gnd"), "black"),
]
for i, (a, b, color) in enumerate(chain):
    add_wire(a, b, color, start=36 + i * 2, length=10 + (i % 3) * 2,
             lift=1.6 + (i % 5) * 0.55, bend=((i % 3) - 1) * 1.6)

# -------- parts click in: fast fall, one settle, no bounce
ORDER = ["uno", "x86", "n00", "a08", "o32", "r1", "r2", "d1", "d2"]
for i, key in enumerate(ORDER):
    ob = parts[key]
    tz = TARGETS[key][2]
    start = 1 + i * 4
    ob.location.z = tz + 30 + i * 2
    ob.keyframe_insert("location", frame=start)
    ob.location.z = tz + 2.0
    ob.keyframe_insert("location", frame=start + 8)
    ob.location.z = tz
    ob.keyframe_insert("location", frame=start + 11)
    ob.rotation_euler = (0, 0, math.radians(20 - i * 4))
    ob.keyframe_insert("rotation_euler", frame=start)
    ob.rotation_euler = (0, 0, 0)
    ob.keyframe_insert("rotation_euler", frame=start + 10)

# -------- LEDs come on when the last wire lands, then switch off at the end
def led_glow(led_root, color, on_a=104, on_b=112, off_a=138, off_b=146):
    for ob in hierarchy(led_root):
        if ob.type != "MESH":
            continue
        for slot in ob.material_slots:
            mat = slot.material
            if not mat or not mat.name.startswith("LED_Epoxy"):
                continue
            gm = mat.copy()
            gm.name = f"HeroGlow_{ob.name}"
            gm.use_nodes = True
            bsdf = next(n for n in gm.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
            bsdf.inputs["Emission Color"].default_value = (*color, 1)
            if "Transmission Weight" in bsdf.inputs:
                bsdf.inputs["Transmission Weight"].default_value = 0.15
            s = bsdf.inputs["Emission Strength"]
            for frame, value in ((1, 0.0), (on_a, 0.0), (on_b, 1.6), (off_a, 1.6), (off_b, 0.0)):
                s.default_value = value
                s.keyframe_insert("default_value", frame=frame)
            slot.material = gm
    lamp = bpy.data.objects.new("HeroLedLight", bpy.data.lights.new("HeroLedLight", "POINT"))
    lamp.data.color = color
    lamp.data.shadow_soft_size = 0.8
    lamp.location = pin_world(led_root, "anode") + Vector((0, 0, 2.4))
    scene.collection.objects.link(lamp)
    for frame, value in ((1, 0.0), (on_a, 0.0), (on_b, 20.0), (off_a, 20.0), (off_b, 0.0)):
        lamp.data.energy = value
        lamp.data.keyframe_insert("energy", frame=frame)


led_glow(parts["d1"], (1.0, 0.08, 0.04))
led_glow(parts["d2"], (0.1, 1.0, 0.25))

# -------- pieces sink away after the light show, so the loop restarts clean
for key, ob in parts.items():
    cur = ob.scale.copy()
    ob.scale = cur
    ob.keyframe_insert("scale", frame=146)
    ob.scale = (0.01, 0.01, 0.01)
    ob.keyframe_insert("scale", frame=154)
    ob.location.z = TARGETS[key][2] - 1.2
    ob.keyframe_insert("location", frame=154)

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


area("LKey", 8200, (-34, -44, 46), (-6, -6, 3), 34, (1.0, 0.93, 0.82))
area("LFill", 3000, (26, -28, 28), (-6, -6, 3), 26, (0.62, 0.78, 1.0))
area("LRim", 3400, (0, 34, 32), (-6, -4, 4), 28, (0.85, 0.65, 1.0))

# -------- camera: wide, slow push-in
cam_data = bpy.data.cameras.new("HeroCam")
cam_data.lens = 30
cam = bpy.data.objects.new("HeroCam", cam_data)
scene.collection.objects.link(cam)
scene.camera = cam
start_target = Vector((-8, -10, 4))
cam.location = (-26, -84, 50)
cam.rotation_euler = (start_target - cam.location).to_track_quat("-Z", "Y").to_euler()
cam.keyframe_insert("location", frame=1)
cam.keyframe_insert("rotation_euler", frame=1)
end_target = Vector((-9, -11, 3.5))
cam.location = (-22, -74, 44)
cam.rotation_euler = (end_target - Vector((-22, -74, 44))).to_track_quat("-Z", "Y").to_euler()
cam.keyframe_insert("location", frame=156)
cam.keyframe_insert("rotation_euler", frame=156)

# -------- output: PNG frames + poster (encoded to MP4 afterwards)
frames_dir = os.path.join(OUT_DIR, "frames")
os.makedirs(frames_dir, exist_ok=True)
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGB"
scene.render.filepath = os.path.join(frames_dir, "f_")
bpy.ops.render.render(animation=True)

scene.frame_set(126)
scene.render.filepath = os.path.join(OUT_DIR, "poster.png")
bpy.ops.render.render(write_still=True)
print("[landing] rendered frames + poster")
