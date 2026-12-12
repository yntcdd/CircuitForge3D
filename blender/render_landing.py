"""Render the landing-page hero animation: parts dropping onto a breadboard.

Camera-friendly 3/4 view, dark studio backdrop, four parts fall in one after
another with a small bounce and settle on the board.

Run:  blender -b blender/circuit_parts.blend --python blender/render_landing.py
Output: web/assets/landing/drop.mp4 and poster.png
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
scene.frame_end = 96
try:
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
except Exception:
    pass

# -------- backdrop: deep navy studio
world = scene.world or bpy.data.worlds.new("World")
scene.world = world
world.use_nodes = True
bg = next((n for n in world.node_tree.nodes if n.type == "BACKGROUND"), None)
if bg:
    bg.inputs[0].default_value = (0.012, 0.02, 0.045, 1)
    bg.inputs[1].default_value = 1.0
scene.render.film_transparent = False

# -------- hide every part, the animation places its own copies
SHOW = ["Breadboard", "Battery9V", "Resistor", "LED", "SlideSwitch"]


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

# -------- lights
for name in ("Key", "Fill"):
    ob = bpy.data.objects.get(name)
    if ob:
        bpy.data.objects.remove(ob, do_unlink=True)


def area(name, energy, loc, target, size, color):
    lamp = bpy.data.objects.new(name, bpy.data.lights.new(name, "AREA"))
    lamp.data.energy = energy
    lamp.data.size = size
    lamp.data.color = color
    lamp.location = loc
    lamp.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(lamp)
    return lamp


area("LKey", 9000, (-26, -34, 42), (0, 0, 3), 26, (1.0, 0.93, 0.82))
area("LFill", 3600, (34, -16, 26), (0, 0, 3), 22, (0.62, 0.78, 1.0))
area("LRim", 4200, (6, 34, 30), (0, 0, 4), 24, (0.85, 0.65, 1.0))

# -------- camera: three-quarter view looking slightly down
cam_data = bpy.data.cameras.new("HeroCam")
cam_data.lens = 44
cam = bpy.data.objects.new("HeroCam", cam_data)
cam.location = (-30, -62, 33)
cam.rotation_euler = (Vector((0, 0, 4)) - cam.location).to_track_quat("-Z", "Y").to_euler()
scene.collection.objects.link(cam)
scene.camera = cam

# -------- animation helpers
def drop(root_name, x, y, start_frame, spin):
    ob = bpy.data.objects[root_name]
    ob.location = (x, y, board_top)
    ob.rotation_euler = (0, 0, math.radians(spin))
    z0 = 30 + (start_frame / 24) * 4
    keys = [
        (start_frame, z0, spin),
        (start_frame + 14, board_top + 0.9, spin * 0.15),
        (start_frame + 17, board_top + 2.0, 0),
        (start_frame + 21, board_top + 0.25, 0),
        (start_frame + 24, board_top + 0.7, 0),
        (start_frame + 27, board_top, 0),
    ]
    for frame, z, rot in keys:
        ob.location.z = z
        ob.rotation_euler = (0, 0, math.radians(rot))
        ob.keyframe_insert("location", frame=frame)
        ob.keyframe_insert("rotation_euler", frame=frame)


drop("Battery9V", -19, 1.0, 1, 18)
drop("SlideSwitch", -9, 0.5, 9, -14)
drop("Resistor", 1, 0.0, 17, 12)
drop("LED", 10, 0.5, 25, -20)

# a little idle shimmer of the LED at the end
led = bpy.data.objects["LED"]
led.rotation_euler = (0, 0, 0)

# -------- output: PNG frames (encoded to MP4 afterwards) plus a poster frame
frames_dir = os.path.join(OUT_DIR, "frames")
os.makedirs(frames_dir, exist_ok=True)
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGB"
scene.render.filepath = os.path.join(frames_dir, "f_")
bpy.ops.render.render(animation=True)

scene.frame_set(92)
scene.render.filepath = os.path.join(OUT_DIR, "poster.png")
bpy.ops.render.render(write_still=True)
print("[landing] rendered frames + poster")
