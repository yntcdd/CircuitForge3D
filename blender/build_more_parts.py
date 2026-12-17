"""Build the Phase-1 parts and export their GLBs + thumbnails.

New roots (names become the glTF root):
  ZenerDiode, SchottkyDiode, Fuse, LDR, Thermistor, CeramicCap, Inductor, Mosfet

Run:  blender -b blender/circuit_parts.blend --python blender/build_more_parts.py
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


def material(name, color, metallic=0.0, rough=0.5, transmission=0.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = rough
    if "Transmission Weight" in bsdf.inputs and transmission:
        bsdf.inputs["Transmission Weight"].default_value = transmission
    return m


LEAD = bpy.data.materials.get("Lead_Metal") or material("Lead_Metal", (0.78, 0.78, 0.8), metallic=1.0, rough=0.3)
STEEL = bpy.data.materials.get("Steel") or material("Steel", (0.8, 0.8, 0.82), metallic=1.0, rough=0.28)
TIN = material("NewPart_Tin", (0.82, 0.82, 0.84), metallic=1.0, rough=0.25)
ORANGE = material("Ceramic_Body", (0.82, 0.36, 0.06), rough=0.45)
LDR_FACE = material("LDR_Face", (0.86, 0.82, 0.68), rough=0.55)
LDR_TRACE = material("LDR_Trace", (0.62, 0.16, 0.05), rough=0.5)
THERM_BLUE = material("Thermistor_Bead", (0.05, 0.16, 0.45), rough=0.35)
THERM_TIP = material("Thermistor_Tip", (0.15, 0.35, 0.7), rough=0.35)
DRUM = material("Inductor_Drum", (0.05, 0.05, 0.06), rough=0.5)
COPPER = material("Inductor_Wire", (0.72, 0.42, 0.14), metallic=0.85, rough=0.3)
GLASS = material("Fuse_Glass", (0.78, 0.86, 0.9), rough=0.08)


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
    ob.location = (0, 0, 0)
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


def recolor(root, swaps):
    """swaps: list of (material name prefix, new material)."""
    for ob in [root] + list(root.children_recursive):
        if ob.type != "MESH":
            continue
        for i, mat in enumerate(ob.data.materials):
            if not mat:
                continue
            for prefix, newmat in swaps:
                if mat.name.startswith(prefix):
                    ob.data.materials[i] = newmat


# ================================================================ diode variants
ZENER_BODY = material("Zener_Body", (0.72, 0.32, 0.05), rough=0.2)
ZENER_BAND = material("Zener_Band", (0.03, 0.03, 0.03), rough=0.4)
SCHOTTKY_BODY = material("Schottky_Body", (0.035, 0.035, 0.04), rough=0.3)
SCHOTTKY_BAND = material("Schottky_Band", (0.55, 0.55, 0.6), rough=0.35)

zener = clone_root("Diode", "ZenerDiode")
recolor(zener, [("Diode_Body", ZENER_BODY), ("Diode_Band", ZENER_BAND)])

schottky = clone_root("Diode", "SchottkyDiode")
recolor(schottky, [("Diode_Body", SCHOTTKY_BODY), ("Diode_Band", SCHOTTKY_BAND)])

mosfet = clone_root("NPN", "Mosfet")
MOSFET_BODY = material("Mosfet_Body", (0.07, 0.09, 0.07), rough=0.5)
recolor(mosfet, [("Transistor_Body", MOSFET_BODY), ("NPN", MOSFET_BODY)])
pin_rename = {"b": "g", "c": "d", "e": "s"}
for ob in [mosfet] + list(mosfet.children_recursive):
    if ob.type == "EMPTY" and ob.get("pin") in pin_rename:
        ob["pin"] = pin_rename[ob["pin"]]

# ================================================================ fuse
fuse = root_empty("Fuse", "fuse")
make("Fuse_Glass", bm_cyl(0.72, 3.2, (0, 0, 2.2), axis="X"), GLASS, fuse, smooth=True)
make("Fuse_Caps", [bm_cyl(0.82, 0.55, (-1.75, 0, 2.2), axis="X"), bm_cyl(0.82, 0.55, (1.75, 0, 2.2), axis="X")], TIN, fuse, smooth=True)
make("Fuse_Leads", [bm_rod((-2.9, 0, 2.2), (-1.9, 0, 2.2), 0.11), bm_rod((1.9, 0, 2.2), (2.9, 0, 2.2), 0.11),
                    bm_rod((-2.9, 0, 2.2), (-2.9, 0, 0.0), 0.11), bm_rod((2.9, 0, 2.2), (2.9, 0, 0.0), 0.11)], TIN, fuse)
pin_empty("Fuse_P1", (-2.0, 0, 0), fuse, "p1")
pin_empty("Fuse_P2", (2.0, 0, 0), fuse, "p2")

# ================================================================ LDR
ldr = root_empty("LDR", "ldr")
make("LDR_Disc", bm_cyl(1.65, 0.6, (0, 0, 2.3)), LDR_FACE, ldr, smooth=True, bevel=0.12)
make("LDR_Ring", bm_cyl(1.72, 0.28, (0, 0, 2.02)), ORANGE, ldr, smooth=True)
snake = []
for i in range(5):
    x = -1.15 + i * 0.58
    snake.append(bm_box((0.16, 2.0 if i % 2 == 0 else 2.0, 0.05), (x, 0, 2.63)))
make("LDR_Squiggle", snake, LDR_TRACE, ldr)
make("LDR_Leads", [bm_rod((-1.0, 0, 2.05), (-1.0, 0, 0.0), 0.11), bm_rod((1.0, 0, 2.05), (1.0, 0, 0.0), 0.11)], TIN, ldr)
pin_empty("LDR_P1", (-1.0, 0, 0), ldr, "p1")
pin_empty("LDR_P2", (1.0, 0, 0), ldr, "p2")

# ================================================================ thermistor
therm = root_empty("Thermistor", "thermistor")
make("Therm_Bead", bm_cyl(1.05, 1.3, (0, 0, 2.2)), THERM_BLUE, therm, smooth=True, bevel=0.25)
make("Therm_Tip", bm_cyl(0.6, 0.25, (0, 0, 2.95)), THERM_TIP, therm, smooth=True)
make("Therm_Leads", [bm_rod((-1.0, 0, 1.7), (-1.0, 0, 0.0), 0.11), bm_rod((1.0, 0, 1.7), (1.0, 0, 0.0), 0.11)], TIN, therm)
pin_empty("Therm_P1", (-1.0, 0, 0), therm, "p1")
pin_empty("Therm_P2", (1.0, 0, 0), therm, "p2")

# ================================================================ ceramic capacitor
ceramic = root_empty("CeramicCap", "ceramic")
make("Ceramic_Disc", bm_cyl(1.25, 0.75, (0, 0, 2.35)), ORANGE, ceramic, smooth=True, bevel=0.2)
make("Ceramic_Leads", [bm_rod((-1.0, 0, 2.0), (-1.0, 0, 0.0), 0.11), bm_rod((1.0, 0, 2.0), (1.0, 0, 0.0), 0.11)], TIN, ceramic)
pin_empty("Ceramic_P1", (-1.0, 0, 0), ceramic, "p1")
pin_empty("Ceramic_P2", (1.0, 0, 0), ceramic, "p2")

# ================================================================ inductor
ind = root_empty("Inductor", "inductor")
make("Inductor_Drum", bm_cyl(1.15, 1.9, (0, 0, 2.3)), DRUM, ind, smooth=True, bevel=0.16)
make("Inductor_Core", bm_cyl(0.55, 1.98, (0, 0, 2.3)), COPPER, ind, smooth=True)
make("Inductor_Leads", [bm_rod((-1.0, 0, 1.5), (-1.0, 0, 0.0), 0.11), bm_rod((1.0, 0, 1.5), (1.0, 0, 0.0), 0.11)], TIN, ind)
pin_empty("Inductor_P1", (-1.0, 0, 0), ind, "p1")
pin_empty("Inductor_P2", (1.0, 0, 0), ind, "p2")

NEW = [
    (zener, "zener"), (schottky, "schottky"), (fuse, "fuse"), (ldr, "ldr"),
    (therm, "thermistor"), (ceramic, "ceramic"), (ind, "inductor"), (mosfet, "mosfet"),
]


def hierarchy(root):
    return [root] + list(root.children_recursive)


# ================================================================ export GLBs
for root, key in NEW:
    for ob in bpy.context.view_layer.objects:
        ob.select_set(False)
    for ob in hierarchy(root):
        ob.select_set(True)
    bpy.context.view_layer.objects.active = root
    glb = os.path.join(OUT_MODELS, f"{key}.glb")
    bpy.ops.export_scene.gltf(filepath=glb, export_format="GLB", use_selection=True,
                              export_apply=True, export_yup=True, export_extras=True)
    print("[more] exported", glb)

# ================================================================ thumbnails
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

cam = bpy.data.objects.get("MoreThumbCam")
if cam is None:
    cam = bpy.data.objects.new("MoreThumbCam", bpy.data.cameras.new("MoreThumbCam"))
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
    key_l = lamp("MoreKey", 2.6 * span * span, center + Vector((1.2, -1.3, 1.8)) * span * 0.5, center, span * 0.8)
    fill_l = lamp("MoreFill", 1.1 * span * span, center + Vector((-1.4, -0.4, 0.9)) * span * 0.5, center, span * 0.7, (0.85, 0.92, 1))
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
    key_l.data.energy = 2.6 * span * span
    fill_l.location = (center.x + span * 0.9, center.y - span * 0.8, hi.z + span * 1.8)
    fill_l.rotation_euler = (math.radians(28), 0, math.radians(38))
    fill_l.data.size = span * 1.2
    fill_l.data.energy = 1.1 * span * span
    scene.render.filepath = os.path.join(OUT_THUMBS2D, f"{key}.png")
    bpy.ops.render.render(write_still=True)
    print("[more] thumbnails", key)
print("[more] done")
