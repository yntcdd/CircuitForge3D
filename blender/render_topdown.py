"""Render straight-down 2D icon images for every part.

The flat ("2D") view shows these images instead of the 3D models, so they are
rendered like a Tinkercad top view: orthographic camera directly above each
part, transparent background, gentle overhead lighting.

Run:  blender -b blender/circuit_parts.blend --python blender/render_topdown.py
"""
import math
import os
import sys

import bpy
from mathutils import Vector

PROJECT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(PROJECT, "web", "assets", "thumbs2d")
os.makedirs(OUT_DIR, exist_ok=True)

ROOTS = {
    "breadboard": "Breadboard",
    "battery": "Battery9V",
    "supply": "PowerSupply",
    "isource": "CurrentSource",
    "led": "LED",
    "resistor": "Resistor",
    "switch": "SlideSwitch",
    "dipswitch": "DIPSwitch4",
    "dipswitch8": "DIPSwitch8",
    "pushbutton": "Pushbutton",
    "pot": "Potentiometer",
    "capacitor": "Capacitor",
    "diode": "Diode",
    "buzzer": "Buzzer",
    "npn": "NPN",
    "pnp": "PNP",
    "motor": "Motor",
    "servo": "Servo",
    "ic14": "DIP14",
    "ic16": "DIP16",
    "sevenseg": "SevenSegment",
}

scene = bpy.context.scene
scene.render.resolution_x = 512
scene.render.resolution_y = 512
scene.render.resolution_percentage = 100
scene.render.film_transparent = True
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
try:
    scene.view_settings.view_transform = "Standard"
except Exception:
    pass

for eng in ("BLENDER_EEVEE", "BLENDER_EEVEE_NEXT", "CYCLES"):
    try:
        scene.render.engine = eng
        break
    except TypeError:
        continue
if scene.render.engine == "CYCLES":
    scene.cycles.samples = 48

# neutral studio world so unlit faces are not pitch black
world = scene.world or bpy.data.worlds.new("World")
scene.world = world
world.use_nodes = True
bg = next((n for n in world.node_tree.nodes if n.type == "BACKGROUND"), None)
if bg:
    bg.inputs[0].default_value = (0.75, 0.8, 0.86, 1)
    bg.inputs[1].default_value = 0.3


def hierarchy(ob):
    yield ob
    for child in ob.children:
        yield from hierarchy(child)


def all_objects():
    return list(bpy.data.objects)


cam_data = bpy.data.cameras.new("Top2DCam")
cam_data.type = "ORTHO"
cam = bpy.data.objects.new("Top2DCam", cam_data)
scene.collection.objects.link(cam)
scene.camera = cam

key = bpy.data.objects.new("Top2DKey", bpy.data.lights.new("Top2DKey", "AREA"))
key.data.size = 4
scene.collection.objects.link(key)

fill = bpy.data.objects.new("Top2DFill", bpy.data.lights.new("Top2DFill", "AREA"))
fill.data.size = 3
fill.data.color = (0.82, 0.9, 1.0)
scene.collection.objects.link(fill)

for key_name, root_name in ROOTS.items():
    root = bpy.data.objects.get(root_name)
    if root is None:
        print(f"[top2d] missing {root_name}, skipped")
        continue
    keep = set(hierarchy(root))
    for ob in all_objects():
        if ob.type in ("MESH", "EMPTY"):
            ob.hide_render = ob not in keep
    key.hide_render = False
    fill.hide_render = False

    pts = []
    for ob in hierarchy(root):
        if ob.type == "MESH":
            pts += [ob.matrix_world @ Vector(corner) for corner in ob.bound_box]
    xs = [p.x for p in pts]
    ys = [p.y for p in pts]
    zs = [p.z for p in pts]
    cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
    dx, dy = max(xs) - min(xs), max(ys) - min(ys)
    top = max(zs)
    span = max(dx, dy, 0.01)

    cam.location = (cx, cy, top + span * 3)
    cam.rotation_euler = (0, 0, 0)
    cam.data.ortho_scale = span * 1.18
    cam.data.clip_start = 0.01
    cam.data.clip_end = span * 12

    key.location = (cx, cy, top + span * 2.2)
    key.rotation_euler = (0, 0, 0)
    key.data.size = span * 1.6
    key.data.energy = 9 * span * span

    fill.location = (cx + span * 0.9, cy - span * 0.8, top + span * 1.8)
    fill.rotation_euler = (math.radians(28), 0, math.radians(38))
    fill.data.size = span * 1.2
    fill.data.energy = 4 * span * span

    if key_name == "breadboard":
        scene.render.resolution_x = 1024
        scene.render.resolution_y = 1024
    else:
        scene.render.resolution_x = 512
        scene.render.resolution_y = 512
    scene.render.filepath = os.path.join(OUT_DIR, f"{key_name}.png")
    bpy.ops.render.render(write_still=True)
    print(f"[top2d] rendered {scene.render.filepath}")

print("[top2d] done")
