"""Phase 2 batch 2: toggle switch, relay module, hall sensor, MQ-2 gas sensor, capacitive touch sensor.

Roots: ToggleSwitch, RelayModule, HallSensor, Mq2Sensor, CapTouch
Run:  blender -b blender/circuit_parts.blend --python blender/build_more_parts4.py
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
RELAY_BLUE = material("Relay_Blue", (0.05, 0.22, 0.6), rough=0.35)
TERM_GREEN = material("Relay_Terminal", (0.08, 0.45, 0.22), rough=0.45)
PAD_CYAN = material("Touch_Pad", (0.06, 0.62, 0.68), rough=0.25)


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



# ================================================================ toggle switch
tog = root_empty("ToggleSwitch", "toggle")
make("ToggleSwitch_Base", bm_box((2.4, 1.0, 0.55), (0, 0, 1.05)), BLACK, tog, bevel=0.1)
make("ToggleSwitch_Lever", [bm_cyl(0.32, 0.5, (0, 0, 1.55), axis="Z", segs=16), bm_rod((0, 0, 1.6), (0, 0.45, 2.75), 0.16, segs=12)], TIN, tog, smooth=True)
legs = []
for i, pname in enumerate(("left", "common", "right")):
    x = i - 1.0
    legs.append(bm_rod((x, 0, 1.0), (x, 0, 0.0), 0.11, segs=6))
    pin_empty(f"ToggleSwitch_{pname}", (x, 0, 0), tog, pname)
make("ToggleSwitch_Legs", legs, TIN, tog)


# ================================================================ relay module
rel = root_empty("RelayModule", "relay")
make("Relay_PCB", bm_box((6.6, 0.22, 3.0), (0.5, 0, 3.0)), PCB_BLUE, rel, bevel=0.08)
make("Relay_Box", bm_box((2.8, 1.4, 2.1), (-1.2, -0.1, 4.15)), RELAY_BLUE, rel, bevel=0.12)
make("Relay_Terminals", [bm_box((0.62, 0.85, 0.95), (x, -0.15, 3.6)) for x in (1.0, 2.0, 3.0)], TERM_GREEN, rel, bevel=0.08)
make("Relay_Driver", [bm_box((0.55, 0.3, 0.6), (0.3, -0.35, 3.4)), bm_cyl(0.14, 0.5, (-0.2, -0.35, 3.5), axis="Z", segs=10)], BLACK, rel)
legs = []
for i, pname in enumerate(("vcc", "gnd", "in", "com", "no", "nc")):
    x = i - 2.0
    legs.append(bm_rod((x, 0, 1.9), (x, 0, 0.0), 0.11, segs=6))
    pin_empty(f"RelayModule_{pname}", (x, 0, 0), rel, pname)
make("Relay_Pins", legs, TIN, rel)


# ================================================================ sensor modules
def sensor_base(root, name):
    make(name + "_PCB", bm_box((3.6, 0.22, 2.2), (0, 0, 3.0)), PCB_BLUE, root, bevel=0.08)
    legs = []
    for i, pname in enumerate(("vcc", "gnd", "out")):
        x = i - 1.0
        legs.append(bm_rod((x, 0, 1.9), (x, 0, 0.0), 0.13, segs=6))
        pin_empty(f"{name}_{pname}", (x, 0, 0), root, pname)
    make(name + "_Pins", legs, TIN, root)
    make(name + "_Pot", bm_box((0.55, 0.3, 0.55), (1.15, -0.26, 3.35)), POT_BLUE, root, bevel=0.08)


hall = root_empty("HallSensor", "hall")
sensor_base(hall, "HallSensor")
make("HallSensor_Chip", [bm_box((0.8, 0.36, 0.95), (-0.6, -0.28, 3.55)), bm_box((0.9, 0.1, 0.16), (-0.6, -0.5, 3.3))], BLACK, hall, bevel=0.08)

cap = root_empty("CapTouch", "captouch")
sensor_base(cap, "CapTouch")
make("CapTouch_Pad", bm_box((0.95, 0.3, 0.95), (-0.62, -0.28, 3.34)), PAD_CYAN, cap, bevel=0.1)
make("CapTouch_Chip", bm_box((0.4, 0.18, 0.55), (0.5, -0.25, 3.3)), BLACK, cap)

mq = root_empty("Mq2Sensor", "mq2")
make("Mq2_PCB", bm_box((4.8, 0.22, 2.7), (-0.5, 0, 3.0)), PCB_BLUE, mq, bevel=0.08)
make("Mq2_Can", bm_cyl(0.85, 1.5, (-1.0, -0.1, 4.0), axis="Z", segs=24), STEEL, mq, smooth=True)
make("Mq2_Ring", bm_cyl(0.92, 0.22, (-1.0, -0.1, 3.4), axis="Z", segs=24), BLACK, mq)
make("Mq2_Pot", [bm_box((0.55, 0.3, 0.55), (0.7, -0.26, 3.35)), bm_box((0.4, 0.25, 0.5), (1.25, -0.26, 3.3))], POT_BLUE, mq, bevel=0.06)
legs = []
for i, pname in enumerate(("vcc", "gnd", "do", "ao")):
    x = i - 2.0
    legs.append(bm_rod((x, 0, 1.9), (x, 0, 0.0), 0.13, segs=6))
    pin_empty(f"Mq2Sensor_{pname}", (x, 0, 0), mq, pname)
make("Mq2_Pins", legs, TIN, mq)

NEW = [(tog, "toggle"), (rel, "relay"), (hall, "hall"), (cap, "captouch"), (mq, "mq2")]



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
    print("[more4] exported", glb)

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

cam = bpy.data.objects.get("MoreThumbCam4")
if cam is None:
    cam = bpy.data.objects.new("MoreThumbCam4", bpy.data.cameras.new("MoreThumbCam4"))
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
    key_l = lamp("MoreKey4", 3.2 * span * span, center + Vector((1.2, -1.3, 1.8)) * span * 0.5, center, span * 0.8)
    fill_l = lamp("MoreFill4", 1.4 * span * span, center + Vector((-1.4, -0.4, 0.9)) * span * 0.5, center, span * 0.7, (0.85, 0.92, 1))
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
    print("[more4] thumbnails", key)
print("[more4] done")
