"""Build the second Phase-1 batch: Crystal, Reg7805, LM317, LM358.

Run:  blender -b blender/circuit_parts.blend --python blender/build_more_parts2.py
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
TIN = material("NewPart2_Tin", (0.82, 0.82, 0.84), metallic=1.0, rough=0.25)
TO220 = material("TO220_Body", (0.045, 0.045, 0.05), rough=0.5)
TO220_LM = material("TO220_LM317", (0.05, 0.06, 0.11), rough=0.5)
DIP = bpy.data.materials.get("Chip_Body") or material("Chip_Body", (0.035, 0.035, 0.04), rough=0.55)
DIP_MARK = bpy.data.materials.get("Chip_Mark") or material("Chip_Mark", (0.12, 0.12, 0.13), rough=0.8)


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


def bm_rod(p0, p1, r, segs=10, square=False):
    p0, p1 = Vector(p0), Vector(p1)
    d = p1 - p0
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=4 if square else segs, radius1=r, radius2=r, depth=d.length)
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


# ================================================================ crystal (HC-49)
crystal = root_empty("Crystal", "crystal")
make("Crystal_Can", bm_box((3.3, 1.45, 1.25), (0, 0, 2.35)), STEEL, crystal, bevel=0.55)
make("Crystal_Leads", [bm_rod((-1.0, 0, 1.75), (-1.0, 0, 0.0), 0.11), bm_rod((1.0, 0, 1.75), (1.0, 0, 0.0), 0.11)], TIN, crystal)
pin_empty("Crystal_P1", (-1.0, 0, 0), crystal, "p1")
pin_empty("Crystal_P2", (1.0, 0, 0), crystal, "p2")


# ================================================================ TO-220 regulators
def build_to220(name, kind, body_mat, pins):
    root = root_empty(name, kind)
    # upright body with a metal tab behind it
    make(name + "_Body", bm_box((2.9, 1.15, 3.3), (0, 0, 3.35)), body_mat, root, bevel=0.14)
    make(name + "_Tab", bm_box((2.5, 0.28, 2.4), (0, 0.7, 3.75)), STEEL, root, bevel=0.06)
    make(name + "_Hole", bm_box((0.55, 0.32, 0.55), (0, 0.7, 4.35)), body_mat, root)
    legs = []
    for x, pname in zip((-1.0, 0.0, 1.0), pins):
        legs.append(bm_rod((x, 0, 1.8), (x, -0.15, 0.0), 0.13, square=True))
        pin_empty(name + "_" + pname, (x, 0, 0), root, pname)
    make(name + "_Legs", legs, TIN, root)
    return root


reg = build_to220("Reg7805", "regulator", TO220, ["in", "gnd", "out"])
lm317 = build_to220("LM317", "lm317", TO220_LM, ["in", "adj", "out"])

# ================================================================ LM358 DIP-8
lm358 = root_empty("LM358", "lm358")
make("LM358_Body", bm_box((4.0, 2.52, 1.15), (0, 0, 1.15)), DIP, lm358, bevel=0.12)
make("LM358_Notch", bm_box((1.1, 0.5, 0.2), (0, -1.0, 1.7)), DIP_MARK, lm358, bevel=0.08)
make("LM358_Dot", bm_box((0.4, 0.4, 0.12), (-1.35, -0.75, 1.76)), DIP_MARK, lm358)
legs = []
pins8 = [("1", -2.45, 1.5), ("2", -2.45, 0.5), ("3", -2.45, -0.5), ("4", -2.45, -1.5),
         ("5", 2.45, -1.5), ("6", 2.45, -0.5), ("7", 2.45, 0.5), ("8", 2.45, 1.5)]
for num, x, y in pins8:
    legs.append(bm_rod((x, y, 0.9), (x * 1.1, y, 0.0), 0.11))
    pin_empty("LM358_P" + num, (x, y, 0), lm358, num)
make("LM358_Legs", legs, TIN, lm358)

NEW = [(crystal, "crystal"), (reg, "regulator"), (lm317, "lm317"), (lm358, "lm358")]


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
    print("[more2] exported", glb)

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

cam = bpy.data.objects.get("MoreThumbCam2")
if cam is None:
    cam = bpy.data.objects.new("MoreThumbCam2", bpy.data.cameras.new("MoreThumbCam2"))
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
    key_l = lamp("MoreKey2", 3.2 * span * span, center + Vector((1.2, -1.3, 1.8)) * span * 0.5, center, span * 0.8)
    fill_l = lamp("MoreFill2", 1.4 * span * span, center + Vector((-1.4, -0.4, 0.9)) * span * 0.5, center, span * 0.7, (0.85, 0.92, 1))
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
    print("[more2] thumbnails", key)
print("[more2] done")
