"""Build an Arduino Uno board as a new part and export it for the web app.

Run:  blender -b blender/circuit_parts.blend --python blender/build_arduino.py

Units: 1 unit = 2.54 mm (one breadboard pitch), so the board is 27 x 21 units
(68 x 53 mm). Header pins are empties with custom property pin = "<name>":
  d0..d13, a0..a5, vin, gnd, 5v, 3v3
Outputs web/assets/models/arduino.glb, web/assets/thumbs/arduino.png and
web/assets/thumbs2d/arduino.png.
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
os.makedirs(OUT_MODELS, exist_ok=True)
os.makedirs(OUT_THUMBS, exist_ok=True)
os.makedirs(OUT_THUMBS2D, exist_ok=True)

scene = bpy.context.scene
coll = scene.collection

for ob in list(bpy.data.objects):
    if ob.name.startswith("ArduinoUno") or (ob.parent and ob.parent.name.startswith("ArduinoUno")):
        bpy.data.objects.remove(ob, do_unlink=True)


def set_input(node, name, value):
    if name in node.inputs:
        node.inputs[name].default_value = value


def material(name, color, metallic=0.0, rough=0.5):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    try:
        m.use_nodes = True
    except Exception:
        pass
    bsdf = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    set_input(bsdf, "Base Color", (*color, 1.0))
    set_input(bsdf, "Metallic", metallic)
    set_input(bsdf, "Roughness", rough)
    m.diffuse_color = (*color, 1.0)
    return m


M = {
    "pcb": material("Ard_PCB", (0.02, 0.28, 0.31), rough=0.5),
    "header": material("Ard_Header", (0.03, 0.03, 0.035), rough=0.45),
    "tin": material("Ard_Tin", (0.8, 0.8, 0.82), metallic=1.0, rough=0.28),
    "usb": material("Ard_USB", (0.72, 0.74, 0.77), metallic=0.9, rough=0.3),
    "jack": material("Ard_Jack", (0.025, 0.025, 0.03), rough=0.5),
    "chip": material("Ard_Chip", (0.04, 0.04, 0.045), rough=0.45),
    "silk": material("Ard_Silk", (0.93, 0.95, 0.95), rough=0.6),
    "red": material("Ard_Red", (0.78, 0.1, 0.08), rough=0.4),
    "cap": material("Ard_Cap", (0.05, 0.14, 0.5), rough=0.35),
    "cap_top": material("Ard_CapTop", (0.75, 0.75, 0.78), metallic=1.0, rough=0.3),
}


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


def bm_cyl(r, depth, loc, axis="Z", segs=28, r2=None):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r, radius2=r2 or r, depth=depth)
    if axis == "X":
        bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Euler((0, math.radians(90), 0)).to_matrix(), verts=bm.verts)
    elif axis == "Y":
        bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Euler((math.radians(90), 0, 0)).to_matrix(), verts=bm.verts)
    bmesh.ops.translate(bm, vec=Vector(loc), verts=bm.verts)
    return bm


def bm_text(body, size, loc, rot=(0, 0, 0)):
    cu = bpy.data.curves.new("txt", "FONT")
    cu.body = body
    cu.size = size
    cu.extrude = 0.008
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
    bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Euler(rot).to_matrix(), verts=bm.verts)
    bmesh.ops.translate(bm, vec=Vector(loc), verts=bm.verts)
    return bm


def world_loc(ob):
    loc = Vector()
    while ob is not None:
        loc += ob.location
        ob = ob.parent
    return loc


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


def empty(name, loc, parent, **props):
    ob = bpy.data.objects.new(name, None)
    ob.empty_display_type = "SPHERE"
    ob.empty_display_size = 0.2
    coll.objects.link(ob)
    ob.parent = parent
    ob.location = Vector(loc) - (world_loc(parent) if parent else Vector())
    for k, v in props.items():
        ob[k] = v
    return ob


# ================================================================= the board
W, D, T = 26.8, 20.9, 0.63
root = empty("ArduinoUno", (0, 0, 0), None, kind="arduino")

# PCB with a rounded look via bevel
make("Arduino_PCB", bm_box((W, D, T), (0, 0, T / 2)), M["pcb"], root, bevel=0.12)

# mounting holes
holes = []
for sx in (-1, 1):
    for sy in (-1, 1):
        holes.append(bm_cyl(0.42, 0.06, (sx * 12.2, sy * 9.1, T + 0.005)))
make("Arduino_Holes", holes, M["jack"], root)

# digital header: D0..D13 along the top edge
DIG_X0, DIG_Y = -12.6, 9.25
dig_strip = bm_box((14.9, 1.25, 1.3), (DIG_X0 + 6.5, DIG_Y, T + 0.65))
# analog header: A0..A5
ANA_X0 = -11.6
ana_strip = bm_box((6.9, 1.25, 1.3), (ANA_X0 + 2.5, -DIG_Y, T + 0.65))
# power header: VIN GND 5V 3V3
PWR_X0 = -1.6
pwr_strip = bm_box((4.9, 1.25, 1.3), (PWR_X0 + 1.5, -DIG_Y, T + 0.65))
make("Arduino_Headers", [dig_strip, ana_strip, pwr_strip], M["header"], root, bevel=0.06)

pin_tops = []
for x in [DIG_X0 + i for i in range(14)]:
    pin_tops.append(bm_box((0.62, 0.62, 0.24), (x, DIG_Y, T + 1.42)))
for x in [ANA_X0 + i for i in range(6)]:
    pin_tops.append(bm_box((0.62, 0.62, 0.24), (x, -DIG_Y, T + 1.42)))
for x in [PWR_X0 + i for i in range(4)]:
    pin_tops.append(bm_box((0.62, 0.62, 0.24), (x, -DIG_Y, T + 1.42)))
make("Arduino_Pins", pin_tops, M["tin"], root)

# silk print: pin names and the board title
silk = []
for i in range(14):
    silk.append(bm_text(f"D{i}", 0.42, (DIG_X0 + i, DIG_Y - 0.95, T + 0.012)))
for i in range(6):
    silk.append(bm_text(f"A{i}", 0.42, (ANA_X0 + i, -DIG_Y + 0.95, T + 0.012)))
for i, name in enumerate(("VIN", "GND", "5V", "3V3")):
    silk.append(bm_text(name, 0.34, (PWR_X0 + i, -DIG_Y + 1.05, T + 0.012)))
silk.append(bm_text("ARDUINO UNO", 1.15, (3.2, 6.1, T + 0.012)))
silk.append(bm_text("R3", 0.8, (10.4, 6.1, T + 0.012)))
make("Arduino_Silk", silk, M["silk"], root)

# USB-B socket overhanging the left edge
make("Arduino_USB", bm_box((3.2, 4.6, 3.1), (-W / 2 - 0.9, 4.6, 1.55)), M["usb"], root, bevel=0.08)
make("Arduino_USB_Hole", bm_box((0.5, 3.2, 1.5), (-W / 2 - 2.35, 4.6, 1.35)), M["jack"], root)

# barrel power jack
make("Arduino_Jack", bm_box((4.4, 4.4, 2.7), (-W / 2 + 1.1, -5.6, 1.35)), M["jack"], root, bevel=0.1)
make("Arduino_Jack_Hole", bm_cyl(0.95, 0.5, (-W / 2 - 1.0, -5.6, 1.35), axis="X"), M["tin"], root)

# ATmega328P DIP
make("Arduino_Chip", bm_box((1.9, 7.4, 0.8), (2.0, -2.3, T + 0.4)), M["chip"], root, bevel=0.05)
make("Arduino_ChipDot", bm_cyl(0.22, 0.06, (2.0, 1.05, T + 0.82)), M["tin"], root)

# electrolytic capacitors
for cy in (4.6, 2.1):
    make("Arduino_CapSleeve", bm_cyl(1.0, 1.9, (7.6, cy, T + 0.95)), M["cap"], root, smooth=True)
    make("Arduino_CapTop", bm_cyl(1.0, 0.12, (7.6, cy, T + 1.9)), M["cap_top"], root, smooth=True)

# crystal, reset button and ICSP headers
make("Arduino_Crystal", bm_box((1.5, 0.85, 0.55), (4.6, -6.9, T + 0.28)), M["tin"], root, bevel=0.06)
make("Arduino_Reset", bm_cyl(0.5, 0.34, (9.1, 8.0, T + 0.17)), M["red"], root, smooth=True)
make("Arduino_ICSP1", bm_box((1.4, 0.62, 0.55), (10.8, -8.6, T + 0.28)), M["header"], root)
make("Arduino_ICSP2", bm_box((1.4, 0.62, 0.55), (-10.4, 6.9, T + 0.28)), M["header"], root)

# pin nodes the web app wires to
for i in range(14):
    empty(f"Arduino_D{i}", (DIG_X0 + i, DIG_Y, T + 1.65), root, pin=f"d{i}")
for i in range(6):
    empty(f"Arduino_A{i}", (ANA_X0 + i, -DIG_Y, T + 1.65), root, pin=f"a{i}")
for i, name in enumerate(("vin", "gnd", "5v", "3v3")):
    empty(f"Arduino_{name.upper()}", (PWR_X0 + i, -DIG_Y, T + 1.65), root, pin=name)

bpy.context.view_layer.update()

# ================================================================= export
for ob in bpy.context.view_layer.objects:
    ob.select_set(False)
for ob in [root] + list(root.children_recursive):
    ob.select_set(True)
bpy.context.view_layer.objects.active = root
glb_path = os.path.join(OUT_MODELS, "arduino.glb")
bpy.ops.export_scene.gltf(filepath=glb_path, export_format="GLB", use_selection=True,
                          export_apply=True, export_yup=True, export_extras=True)
print("[arduino] exported", glb_path)

# ================================================================= thumbnails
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
scene.render.resolution_x = 320
scene.render.resolution_y = 240
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"

world = scene.world or bpy.data.worlds.new("World")
scene.world = world
world.use_nodes = True
bg = next((n for n in world.node_tree.nodes if n.type == "BACKGROUND"), None)
if bg:
    bg.inputs[0].default_value = (0.8, 0.85, 0.9, 1)
    bg.inputs[1].default_value = 0.5


def hierarchy(ob):
    yield ob
    for child in ob.children:
        yield from hierarchy(child)


keep = set(hierarchy(root))
for ob in bpy.data.objects:
    if ob.type in ("MESH", "EMPTY"):
        ob.hide_render = ob not in keep

pts = []
for ob in hierarchy(root):
    if ob.type == "MESH":
        pts += [ob.matrix_world @ Vector(c) for c in ob.bound_box]
lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
center = (lo + hi) / 2
span = (hi - lo).length

cam = bpy.data.objects.get("ArduinoThumbCam")
if cam is None:
    cam = bpy.data.objects.new("ArduinoThumbCam", bpy.data.cameras.new("ArduinoThumbCam"))
    coll.objects.link(cam)
cam.data.type = "ORTHO"
scene.camera = cam
cam.location = center + Vector((0.55, -1.0, 0.8)).normalized() * span * 3
cam.rotation_euler = (center - cam.location).to_track_quat("-Z", "Y").to_euler()
cam.data.ortho_scale = span * 1.15


def area(name, energy, loc, target, size, color=(1, 1, 1)):
    lamp = bpy.data.objects.get(name)
    if lamp is None:
        lamp = bpy.data.objects.new(name, bpy.data.lights.new(name, "AREA"))
        coll.objects.link(lamp)
    lamp.data.energy = energy
    lamp.data.size = size
    lamp.data.color = color
    lamp.location = loc
    lamp.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return lamp


key = area("ArduinoKey", 9 * span * span, center + Vector((1.2, -1.3, 1.8)) * span * 0.5, center, span * 0.8)
fill = area("ArduinoFill", 4 * span * span, center + Vector((-1.4, -0.4, 0.9)) * span * 0.5, center, span * 0.7, (0.85, 0.92, 1))
scene.render.filepath = os.path.join(OUT_THUMBS, "arduino.png")
bpy.ops.render.render(write_still=True)
print("[arduino] thumbnail", scene.render.filepath)

# top-down 2D image for the flat view
scene.render.resolution_x = 512
scene.render.resolution_y = 512
cam.data.type = "ORTHO"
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
scene.render.filepath = os.path.join(OUT_THUMBS2D, "arduino.png")
bpy.ops.render.render(write_still=True)
print("[arduino] 2d image", scene.render.filepath)

# park the board in the blend layout so it is easy to find
root.location = (10, -48, 0)
bpy.ops.wm.save_mainfile()
print("[arduino] done")
