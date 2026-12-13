"""Render the landing-page hero animation: a complete breadboard circuit
assembles itself — parts click into place (no bounce), wires grow to connect
them, and the LEDs light up at the end.

Circuit (electrically correct):
  battery + ─ switch ─┬─ R1 ─ red LED  ─┬─ battery -
                      └─ R2 ─ green LED ┘
  plus a capacitor across the battery.

Run:  blender -b blender/circuit_parts.blend --python blender/render_landing.py
Output: web/assets/landing/frames/*.png, poster.png (encode with ffmpeg)
"""
import math
import os

import bpy
from mathutils import Euler, Vector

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
scene.frame_end = 108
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

# -------- remove any lights and cameras that were saved in the blend
for ob in list(bpy.data.objects):
    if ob.type in ("LIGHT", "CAMERA"):
        bpy.data.objects.remove(ob, do_unlink=True)

# -------- keep the breadboard, hide every other part
SHOW = ["Breadboard"]


def hierarchy(ob):
    yield ob
    for child in ob.children:
        yield from hierarchy(child)


keep = set()
for name in SHOW:
    keep |= set(hierarchy(bpy.data.objects[name]))
for ob in bpy.data.objects:
    if ob.type in ("MESH", "EMPTY"):
        ob.hide_render = ob not in keep

board = bpy.data.objects["Breadboard"]
board.location = (0, 0, 0)
board.rotation_euler = (0, 0, 0)
board_top = 3.31

# -------- clone a part (with its children) so originals stay untouched
def clone(src_name, tag):
    src = bpy.data.objects[src_name]
    copies = {}

    def walk(ob, parent):
        cop = ob.copy()
        if ob.type == "MESH":
            cop.data = ob.data.copy()
        scene.collection.objects.link(cop)
        cop.parent = parent
        cop.matrix_parent_inverse.identity()
        cop.location = ob.location.copy()
        cop.rotation_euler = ob.rotation_euler.copy()
        copies[ob.name] = cop
        for child in ob.children:
            walk(child, cop)
        return cop

    root = walk(src, None)
    root.name = f"{tag}"
    for ob in hierarchy(root):
        ob.hide_render = False
    return root


parts = {
    "battery": clone("Battery9V", "HeroBattery"),
    "switch": clone("SlideSwitch", "HeroSwitch"),
    "r1": clone("Resistor", "HeroR1"),
    "r2": clone("Resistor", "HeroR2"),
    "d1": clone("LED", "HeroD1"),
    "d2": clone("LED", "HeroD2"),
    "c1": clone("Capacitor", "HeroC1"),
}

TARGETS = {
    "battery": (-38.0, 0.0, 0.0),
    "switch": (-24.0, 2.5, board_top),
    "r1": (-15.0, 2.5, board_top),
    "d1": (-7.0, 2.5, board_top),
    "r2": (-15.0, -3.5, board_top),
    "d2": (-7.0, -3.5, board_top),
    "c1": (5.0, 5.0, board_top),
}
for key, ob in parts.items():
    ob.location = TARGETS[key]
    ob.rotation_euler = (0, 0, 0)
bpy.context.view_layer.update()


# -------- pin positions (world) after placement
def pin_world(root, pin):
    for ob in hierarchy(root):
        if ob.type == "EMPTY" and ob.get("pin") == pin:
            return ob.matrix_world.translation.copy()
    raise KeyError(pin)


P = {key: {} for key in parts}
for key, ob in parts.items():
    names = {"d1": ["anode", "cathode"], "d2": ["anode", "cathode"], "battery": ["pos", "neg"],
             "switch": ["left", "common", "right"], "r1": ["p1", "p2"], "r2": ["p1", "p2"],
             "c1": ["pos", "neg"]}[key]
    for pin in names:
        P[key][pin] = pin_world(ob, pin)


# -------- wires: grow along their length after the parts have landed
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
    "black": wire_mat("HeroWire_Black", (0.03, 0.03, 0.035), 0.0),
    "green": wire_mat("HeroWire_Green", (0.09, 0.62, 0.24), 0.4),
    "orange": wire_mat("HeroWire_Orange", (0.9, 0.45, 0.05), 0.4),
}


def add_wire(a, b, color, start, length=13, lift=2.6):
    cu = bpy.data.curves.new("wire", "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = 0.075
    cu.bevel_resolution = 3
    cu.use_fill_caps = True
    cu.bevel_factor_mapping_start = "SPLINE"
    cu.bevel_factor_mapping_end = "SPLINE"
    sp = cu.splines.new("BEZIER")
    sp.bezier_points.add(2)
    pts = [a, (a + b) / 2 + Vector((0, 0, lift)), b]
    for bp, co in zip(sp.bezier_points, pts):
        bp.co = co
        bp.handle_left_type = bp.handle_right_type = "AUTO"
    ob = bpy.data.objects.new("HeroWire", cu)
    scene.collection.objects.link(ob)
    cu.materials.append(WIRE[color])
    cu.bevel_factor_end = 0.0
    cu.keyframe_insert("bevel_factor_end", frame=start)
    cu.bevel_factor_end = 1.0
    cu.keyframe_insert("bevel_factor_end", frame=start + length)
    return ob


s = P["switch"]
wires = [
    (P["battery"]["pos"], s["left"], "red", 40),
    (s["common"], P["r1"]["p1"], "green", 46),
    (s["common"], P["r2"]["p1"], "green", 50),
    (P["r1"]["p2"], P["d1"]["anode"], "green", 54),
    (P["d1"]["cathode"], P["battery"]["neg"], "black", 58),
    (P["r2"]["p2"], P["d2"]["anode"], "orange", 62),
    (P["d2"]["cathode"], P["battery"]["neg"], "black", 66),
    (P["battery"]["pos"], P["c1"]["pos"], "red", 70),
    (P["battery"]["neg"], P["c1"]["neg"], "black", 74),
]
for a, b, color, start in wires:
    add_wire(a, b, color, start)

# -------- parts click in: fast fall, arrive exactly, no bounce
ORDER = ["battery", "switch", "r1", "r2", "d1", "d2", "c1"]
for i, key in enumerate(ORDER):
    ob = parts[key]
    target_z = TARGETS[key][2]
    start = 1 + i * 5
    ob.location.z = target_z + 26 + i * 2
    ob.keyframe_insert("location", frame=start)
    ob.location.z = target_z + 2.2
    ob.keyframe_insert("location", frame=start + 9)
    ob.location.z = target_z
    ob.keyframe_insert("location", frame=start + 12)
    # accent rotation while falling, straighten on arrival
    ob.rotation_euler = (0, 0, math.radians(24 - i * 7))
    ob.keyframe_insert("rotation_euler", frame=start)
    ob.rotation_euler = (0, 0, 0)
    ob.keyframe_insert("rotation_euler", frame=start + 11)

# -------- LED glow at the end
def glow_material_copy(led_root, color):
    for ob in hierarchy(led_root):
        if ob.type == "MESH":
            for slot in ob.material_slots:
                mat = slot.material
                if not mat or not mat.name.startswith("LED_Epoxy"):
                    continue
                gm = mat.copy()
                gm.name = f"HeroGlow_{color[0]}" + str(ob.name)
                gm.use_nodes = True
                bsdf = next(n for n in gm.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
                bsdf.inputs["Emission Color"].default_value = (*color, 1)
                if "Transmission Weight" in bsdf.inputs:
                    bsdf.inputs["Transmission Weight"].default_value = 0.15
                strength = bsdf.inputs["Emission Strength"]
                strength.default_value = 0.0
                strength.keyframe_insert("default_value", frame=84)
                strength.default_value = 1.6
                strength.keyframe_insert("default_value", frame=94)
                slot.material = gm


glow_material_copy(parts["d1"], (1.0, 0.08, 0.04))
glow_material_copy(parts["d2"], (0.1, 1.0, 0.25))


def glow_light(loc, color):
    lamp = bpy.data.objects.new("HeroLedLight", bpy.data.lights.new("HeroLedLight", "POINT"))
    lamp.data.color = color
    lamp.data.shadow_soft_size = 0.8
    lamp.location = loc
    scene.collection.objects.link(lamp)
    lamp.data.energy = 0.0
    lamp.data.keyframe_insert("energy", frame=84)
    lamp.data.energy = 20.0
    lamp.data.keyframe_insert("energy", frame=94)
    return lamp


glow_light(P["d1"]["anode"] + Vector((0, 0, 2.4)), (1.0, 0.1, 0.05))
glow_light(P["d2"]["anode"] + Vector((0, 0, 2.4)), (0.15, 1.0, 0.3))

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


area("LKey", 8000, (-30, -34, 44), (-4, 0, 3), 30, (1.0, 0.93, 0.82))
area("LFill", 2800, (30, -20, 26), (-4, 0, 3), 24, (0.62, 0.78, 1.0))
area("LRim", 3200, (0, 36, 30), (-4, 0, 4), 26, (0.85, 0.65, 1.0))

# -------- camera with a slow push-in
cam_data = bpy.data.cameras.new("HeroCam")
cam_data.lens = 35
cam = bpy.data.objects.new("HeroCam", cam_data)
scene.collection.objects.link(cam)
scene.camera = cam
target = Vector((-8, 0, 4))
cam.location = (-34, -80, 44)
cam.rotation_euler = (target - cam.location).to_track_quat("-Z", "Y").to_euler()
cam.keyframe_insert("location", frame=1)
cam.keyframe_insert("rotation_euler", frame=1)
target2 = Vector((-9, 0, 3.5))
cam.location = (-30, -72, 40)
cam.rotation_euler = (target2 - Vector((-30, -72, 40))).to_track_quat("-Z", "Y").to_euler()
cam.keyframe_insert("location", frame=108)
cam.keyframe_insert("rotation_euler", frame=108)

# -------- output: PNG frames (encoded to MP4 afterwards) + poster
frames_dir = os.path.join(OUT_DIR, "frames")
os.makedirs(frames_dir, exist_ok=True)
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGB"
scene.render.filepath = os.path.join(frames_dir, "f_")
bpy.ops.render.render(animation=True)

scene.frame_set(106)
scene.render.filepath = os.path.join(OUT_DIR, "poster.png")
bpy.ops.render.render(write_still=True)
print("[landing] rendered frames + poster")
