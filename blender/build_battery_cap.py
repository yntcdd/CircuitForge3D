"""Add a snap-on terminal cap to the 9V battery, like the one it ships with.

Runs on the existing parts blend: builds the black plastic cap that clips over
the + and − terminals, gives it two metal snap contacts with +/− marks, moves
the battery's wire pins up onto the cap contacts, then re-exports battery.glb
and both thumbnails.

Run:  blender -b blender/circuit_parts.blend --python blender/build_battery_cap.py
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

root = bpy.data.objects["Battery9V"]
for ob in list(bpy.data.objects):
    if ob.name.startswith("Battery_Cap"):
        bpy.data.objects.remove(ob, do_unlink=True)

H, TOP = 18.2, 18.5


def material(name, color, metallic=0.0, rough=0.5):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = rough
    return m


CAP_PLASTIC = material("Battery_CapPlastic", (0.025, 0.025, 0.03), rough=0.42)
CAP_RED = material("Battery_CapRed", (0.72, 0.06, 0.05), rough=0.45)
CAP_BLACK = material("Battery_CapBlack", (0.03, 0.03, 0.03), rough=0.45)
STEEL = bpy.data.materials.get("Steel") or material("Steel", (0.8, 0.8, 0.82), metallic=1.0, rough=0.28)
TEXT = bpy.data.materials.get("Battery_Text") or material("Battery_Text", (0.04, 0.04, 0.04), rough=0.6)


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


def bm_cyl(r, depth, loc, segs=28):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r, radius2=r, depth=depth)
    bmesh.ops.translate(bm, vec=Vector(loc), verts=bm.verts)
    return bm


def bm_text(body, size, loc):
    cu = bpy.data.curves.new("txt", "FONT")
    cu.body = body
    cu.size = size
    cu.extrude = 0.02
    cu.align_x = "CENTER"
    cu.align_y = "CENTER"
    tmp = bpy.data.objects.new("txt", cu)
    coll.objects.link(tmp)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(tmp, do_unlink=True)
    bpy.data.curves.remove(cu)
    bm = bmesh.new()
    bm.from_mesh(me)
    bpy.data.meshes.remove(me)
    bmesh.ops.translate(bm, vec=Vector(loc), verts=bm.verts)
    return bm


def world_loc(ob):
    loc = Vector()
    while ob is not None:
        loc += ob.location
        ob = ob.parent
    return loc


R = world_loc(root)          # root may sit anywhere in the layout


def W(x, y, z):
    return (R.x + x, R.y + y, R.z + z)


def make(name, pieces, mat, parent, smooth=False, bevel=0.0):
    bm = bmesh.new()
    for p in pieces if isinstance(pieces, list) else [pieces]:
        merge(bm, p)
    if parent is not None:
        bmesh.ops.translate(bm, vec=-world_loc(parent), verts=bm.verts)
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


# -------- the cap: a black plastic shell slipping over both terminals
make("Battery_CapBody", bm_box((9.4, 6.15, 2.1), W(0, 0, TOP + 1.25)), CAP_PLASTIC, root, bevel=0.32)
# slight shoulder / grip ribs on the sides
make("Battery_CapRibs", [
    bm_box((9.7, 0.55, 0.35), W(0, 2.15, TOP + 1.25)),
    bm_box((9.7, 0.55, 0.35), W(0, -2.15, TOP + 1.25)),
], CAP_PLASTIC, root, bevel=0.08)

# two snap contacts on top where the wires now attach
make("Battery_CapContacts", [
    bm_cyl(0.62, 0.3, W(2.5, 0, TOP + 2.4)),
    bm_cyl(0.62, 0.3, W(-2.5, 0, TOP + 2.4)),
], STEEL, root, smooth=True, bevel=0.05)
make("Battery_CapRingPos", bm_cyl(0.9, 0.14, W(2.5, 0, TOP + 2.34)), CAP_RED, root)
make("Battery_CapRingNeg", bm_cyl(0.9, 0.14, W(-2.5, 0, TOP + 2.34)), CAP_BLACK, root)

# + and - marks on the cap top
make("Battery_CapSigns", [
    bm_text("+", 1.25, W(2.5, 1.9, TOP + 2.31)),
    bm_text("-", 1.25, W(-2.5, 1.9, TOP + 2.31)),
], TEXT, root)

# -------- the wire pins move onto the cap contacts
for name, x in (("Battery_Pos", 2.5), ("Battery_Neg", -2.5)):
    pin = bpy.data.objects[name]
    pin.location = Vector((x, 0, TOP + 2.62)) - Vector((0, 0, 0))
print("[battery] cap built")

# -------- export battery.glb
bpy.context.view_layer.update()
for ob in bpy.context.view_layer.objects:
    ob.select_set(False)
hier = [root] + list(root.children_recursive)
for ob in hier:
    ob.select_set(True)
bpy.context.view_layer.objects.active = root
glb = os.path.join(OUT_MODELS, "battery.glb")
bpy.ops.export_scene.gltf(filepath=glb, export_format="GLB", use_selection=True,
                          export_apply=True, export_yup=True, export_extras=True)
print("[battery] exported", glb)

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

keep = set(hier)
for ob in bpy.data.objects:
    if ob.type in ("MESH", "EMPTY"):
        ob.hide_render = ob not in keep

pts = []
for ob in hier:
    if ob.type == "MESH":
        pts += [ob.matrix_world @ Vector(c) for c in ob.bound_box]
lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
center = (lo + hi) / 2
span = (hi - lo).length

cam = bpy.data.objects.new("BatThumbCam", bpy.data.cameras.new("BatThumbCam"))
coll.objects.link(cam)
cam.data.type = "ORTHO"
scene.camera = cam
cam.location = center + Vector((0.55, -1.0, 0.8)).normalized() * span * 3
cam.rotation_euler = (center - cam.location).to_track_quat("-Z", "Y").to_euler()
cam.data.ortho_scale = span * 1.15


def area(name, energy, loc, target, size, color=(1, 1, 1)):
    lamp = bpy.data.objects.new(name, bpy.data.lights.new(name, "AREA"))
    lamp.data.energy = energy
    lamp.data.size = size
    lamp.data.color = color
    lamp.location = loc
    lamp.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    coll.objects.link(lamp)
    return lamp


key = area("BatKey", 9 * span * span, center + Vector((1.2, -1.3, 1.8)) * span * 0.5, center, span * 0.8)
fill = area("BatFill", 4 * span * span, center + Vector((-1.4, -0.4, 0.9)) * span * 0.5, center, span * 0.7, (0.85, 0.92, 1))
scene.render.resolution_x = 320
scene.render.resolution_y = 240
scene.render.filepath = os.path.join(OUT_THUMBS, "battery.png")
bpy.ops.render.render(write_still=True)

scene.render.resolution_x = 512
scene.render.resolution_y = 512
cam.location = (center.x, center.y, hi.z + span * 3)
cam.rotation_euler = (0, 0, 0)
cam.data.ortho_scale = max(hi.x - lo.x, hi.y - lo.y) * 1.18
key.location = (center.x, center.y, hi.z + span * 2.2)
key.rotation_euler = (0, 0, 0)
key.data.size = span * 1.6
key.data.energy = 9 * span * span
fill.location = (center.x + span * 0.9, center.y - span * 0.8, hi.z + span * 1.8)
fill.rotation_euler = (math.radians(28), 0, math.radians(38))
fill.data.size = span * 1.2
fill.data.energy = 4 * span * span
scene.render.filepath = os.path.join(OUT_THUMBS2D, "battery.png")
bpy.ops.render.render(write_still=True)
print("[battery] rendered thumbnails")
