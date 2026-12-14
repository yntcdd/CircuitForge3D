"""Render the landing hero from the EXACT circuit scene exported from the app.

blender/hero_scene.glb is produced by the capture tool: it contains the real
gallery "Display with decoder" circuit exactly as the web app builds it —
same parts at the same coordinates, same 53 wire tubes with the same routes
and colours — exported straight out of the running app.

This script imports it, then animates the assembly: parts click in with no
bounce, the real jumper wires pop into place one after another, the display
lights up, and everything vanishes so the clip loops.

Run:
  node tools-style export first (see conversation) -> blender/hero_scene.glb
  blender -b --factory-startup --python blender/render_landing.py
Output: web/assets/landing/frames/*.png + poster.png (encoded to MP4 after)
"""
import math
import os

import bpy
from mathutils import Euler, Vector

PROJECT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GLB = os.path.join(PROJECT, "blender", "hero_scene.glb")
OUT_DIR = os.path.join(PROJECT, "web", "assets", "landing")
os.makedirs(OUT_DIR, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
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
scene.frame_end = 132
try:
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
except Exception:
    pass

bpy.ops.import_scene.gltf(filepath=GLB)
objects = list(bpy.data.objects)

part_roots = [o for o in objects if o.type == "EMPTY" and o.name.startswith("PART_")]
wire_objs = [o for o in objects if o.type == "MESH" and o.name.startswith("WIRE_")]
end_objs = [o for o in objects if o.type == "MESH" and o.name.startswith("WIREEND_")]
for ob in list(end_objs):                 # the app's little end caps read as white dots here
    bpy.data.objects.remove(ob, do_unlink=True)
end_objs = []
objects = [o for o in bpy.data.objects if o.name not in {x.name for x in []}]
meshes = [o for o in objects if o.type == "MESH" and not o.name.startswith("WIREEND_")]
print(f"[landing] imported {len(part_roots)} parts, {len(wire_objs)} wires, {len(end_objs)} wire ends")

# -------- world and bounds
world = scene.world or bpy.data.worlds.new("World")
scene.world = world
world.use_nodes = True
bg = next((n for n in world.node_tree.nodes if n.type == "BACKGROUND"), None)
if bg:
    bg.inputs[0].default_value = (0.012, 0.02, 0.045, 1)
    bg.inputs[1].default_value = 1.0

bpy.context.view_layer.update()
pts = []
for ob in meshes:
    for c in ob.bound_box:
        pts.append(ob.matrix_world @ Vector(c))
lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
center = (lo + hi) / 2
size = hi - lo
print("[landing] bounds", tuple(round(v, 1) for v in size))

# -------- look at the circuit from the front-left, slightly above
cam_data = bpy.data.cameras.new("HeroCam")
cam_data.lens = 34
cam = bpy.data.objects.new("HeroCam", cam_data)
scene.collection.objects.link(cam)
scene.camera = cam
fov_h = 2 * math.atan(18.0 / cam_data.lens)
dist = (size.x * 0.5 / math.tan(fov_h / 2)) * 1.24
dir_out = Vector((-0.34, -1.0, 0.62)).normalized()
start_cam = center + dir_out * dist
end_cam = center + dir_out * dist * 0.88
cam.location = start_cam
cam.rotation_euler = (center - start_cam).to_track_quat("-Z", "Y").to_euler()
cam.keyframe_insert("location", frame=1)
cam.keyframe_insert("rotation_euler", frame=1)
cam.location = end_cam
cam.rotation_euler = (center - end_cam).to_track_quat("-Z", "Y").to_euler()
cam.keyframe_insert("location", frame=132)
cam.keyframe_insert("rotation_euler", frame=132)

# -------- studio lights, sized to the scene
def area(name, energy, loc, target, size_m, color):
    lamp = bpy.data.objects.new(name, bpy.data.lights.new(name, "AREA"))
    lamp.data.energy = energy
    lamp.data.size = size_m
    lamp.data.color = color
    lamp.location = loc
    lamp.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(lamp)
    return lamp


span = max(size.x, size.y)
area("LKey", 9000, center + Vector((-0.5, -0.8, 0.9)) * span * 0.55, center, span * 0.55, (1.0, 0.93, 0.82))
area("LFill", 3400, center + Vector((0.55, -0.5, 0.45)) * span * 0.55, center, span * 0.45, (0.62, 0.78, 1.0))
area("LRim", 3800, center + Vector((0.1, 0.8, 0.55)) * span * 0.55, center + Vector((0, 0, 4)), span * 0.45, (0.85, 0.65, 1.0))

# -------- parts click in, ordered left-to-right by kind
rank = lambda name: ({"PART_breadboard": 0, "PART_supply": 1, "PART_ic16": 2, "PART_ic14": 2,
                      "PART_dipswitch": 3, "PART_dipswitch8": 3, "PART_sevenseg": 4}.get(name.split("_0")[0], 5))
ordered = sorted(part_roots, key=lambda o: (rank(o.name), o.name))
DROP = 24.0
for i, ob in enumerate(ordered):
    base = ob.location.copy()
    start = 1 + i * 3
    ob.location = (base.x, base.y, base.z + DROP + i * 1.5)
    ob.keyframe_insert("location", frame=start)
    ob.location = (base.x, base.y, base.z + 1.8)
    ob.keyframe_insert("location", frame=start + 8)
    ob.location = base
    ob.keyframe_insert("location", frame=start + 11)
    spin = math.radians(18 - (i % 6) * 5)
    rot = ob.rotation_euler.copy()
    ob.rotation_euler = Euler((rot.x, rot.y, rot.z + spin))
    ob.keyframe_insert("rotation_euler", frame=start)
    ob.rotation_euler = rot
    ob.keyframe_insert("rotation_euler", frame=start + 10)

# -------- real jumper wires pop into place, one after another
bpy.context.view_layer.update()
for group in (wire_objs, end_objs):
    for ob in group:
        bpy.ops.object.select_all(action="DESELECT")
        ob.select_set(True)
        bpy.context.view_layer.objects.active = ob
        bpy.ops.object.origin_set(type="ORIGIN_CENTER_OF_VOLUME", center="MEDIAN")

all_wires = wire_objs
for i, ob in enumerate(all_wires):
    start = 38 + i * 1.25
    ob.scale = (0.01, 0.01, 0.01)
    ob.keyframe_insert("scale", frame=start)
    ob.scale = (1, 1, 1)
    ob.keyframe_insert("scale", frame=start + 3)

# -------- the display lights up showing 8, then everything vanishes
SEG_MATS = {f"Seg_{s}" for s in "abcdefg"}
display_mats = [m for m in bpy.data.materials if m.name in SEG_MATS]
for mat in display_mats:
    mat.use_nodes = True
    bsdf = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if not bsdf:
        continue
    bsdf.inputs["Base Color"].default_value = (0.9, 0.05, 0.03, 1)
    bsdf.inputs["Emission Color"].default_value = (1.0, 0.07, 0.03, 1)
    s = bsdf.inputs["Emission Strength"]
    for frame, value in ((1, 0.0), (96, 0.0), (106, 7.0), (112, 7.0), (120, 0.0)):
        s.default_value = value
        s.keyframe_insert("default_value", frame=frame)

lamp = bpy.data.objects.new("HeroDisplayLight", bpy.data.lights.new("HeroDisplayLight", "POINT"))
lamp.data.color = (1.0, 0.1, 0.05)
lamp.data.shadow_soft_size = 1.2
lamp.location = center + Vector((size.x * 0.28, 0, 3.5))
scene.collection.objects.link(lamp)
for frame, value in ((1, 0.0), (96, 0.0), (106, 35.0), (112, 35.0), (120, 0.0)):
    lamp.data.energy = value
    lamp.data.keyframe_insert("energy", frame=frame)

for ob in part_roots + all_wires:
    ob.keyframe_insert("scale", frame=116)
    ob.scale = (0.01, 0.01, 0.01)
    ob.keyframe_insert("scale", frame=126)

# -------- render frames + poster
frames_dir = os.path.join(OUT_DIR, "frames")
os.makedirs(frames_dir, exist_ok=True)
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGB"
scene.render.filepath = os.path.join(frames_dir, "f_")
bpy.ops.render.render(animation=True)

scene.frame_set(108)
scene.render.filepath = os.path.join(OUT_DIR, "poster.png")
bpy.ops.render.render(write_still=True)
print("[landing] rendered frames + poster")
