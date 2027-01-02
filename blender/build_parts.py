"""
Builds realistic circuit parts in Blender and exports them for the web app:
  breadboard (60 columns + power rails, full size), 9V battery, 5 mm LED, resistor, slide switch,
  14/16-pin DIP logic chips, 7-segment display and an adjustable bench power supply.

Run (from the project folder):
    "C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe" --background --factory-startup --python blender/build_parts.py

Units: 1 Blender unit = 1 breadboard hole pitch = 2.54 mm (0.1 inch), so every
part is true to real-world size and its legs land exactly on breadboard holes.

Conventions the web app relies on:
  * each leg / terminal end is an empty with custom property  pin = "<name>"
    (exported as glTF extras -> userData.pin). For legged parts the empty sits
    where the leg enters the breadboard surface (z = 0 in the part).
  * LED lens material "LED_Epoxy", resistor stripe materials "Band1".."Band4"
  * the slide switch knob hangs off an empty with custom property role = "slider"
  * web/assets/models/parts.json describes the breadboard holes and how far each
    part's legs reach below its origin.
"""
import bpy
import bmesh
import json
import math
import os
from mathutils import Vector, Matrix, Euler

HERE = os.path.dirname(os.path.abspath(__file__))
PROJECT = os.path.dirname(HERE)
OUT_MODELS = os.path.join(PROJECT, "web", "assets", "models")
OUT_THUMBS = os.path.join(PROJECT, "web", "assets", "thumbs")
OUT_BLEND = os.path.join(PROJECT, "blender", "circuit_parts.blend")
os.makedirs(OUT_MODELS, exist_ok=True)
os.makedirs(OUT_THUMBS, exist_ok=True)

for ob in list(bpy.data.objects):
    bpy.data.objects.remove(ob, do_unlink=True)
scene = bpy.context.scene
coll = scene.collection


# ================================================================= materials
def set_input(node, name, value):
    if name in node.inputs:
        node.inputs[name].default_value = value


def material(name, color, metallic=0.0, rough=0.5, transmission=0.0, coat=0.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    try:
        m.use_nodes = True
    except Exception:
        pass
    bsdf = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    set_input(bsdf, "Base Color", (*color, 1.0))
    set_input(bsdf, "Metallic", metallic)
    set_input(bsdf, "Roughness", rough)
    set_input(bsdf, "Transmission Weight", transmission)
    set_input(bsdf, "Coat Weight", coat)
    m.diffuse_color = (*color, 1.0)
    return m


M = {
    "bb": material("Breadboard_Plastic", (0.86, 0.86, 0.83), rough=0.55),
    "hole": material("Breadboard_Hole", (0.03, 0.03, 0.03), rough=0.9),
    "print": material("Breadboard_Print", (0.25, 0.25, 0.28), rough=0.7),
    "red": material("Line_Red", (0.8, 0.05, 0.05), rough=0.6),
    "blue": material("Line_Blue", (0.05, 0.2, 0.75), rough=0.6),
    "lead": material("Lead_Metal", (0.78, 0.78, 0.8), metallic=1.0, rough=0.3),
    "epoxy": material("LED_Epoxy", (0.9, 0.04, 0.03), rough=0.08, transmission=0.6),
    "led_inner": material("LED_Internal", (0.55, 0.55, 0.58), metallic=1.0, rough=0.4),
    "res_body": material("Resistor_Body", (0.82, 0.68, 0.47), rough=0.55),
    "band1": material("Band1", (0.9, 0.45, 0.02), rough=0.5),
    "band2": material("Band2", (0.9, 0.45, 0.02), rough=0.5),
    "band3": material("Band3", (0.3, 0.15, 0.05), rough=0.5),
    "band4": material("Band4", (0.75, 0.6, 0.2), metallic=0.8, rough=0.35),
    "bat_body": material("Battery_Body", (0.06, 0.06, 0.07), metallic=0.5, rough=0.4),
    "bat_label": material("Battery_Label", (0.95, 0.72, 0.08), rough=0.45, coat=0.5),
    "bat_text": material("Battery_Text", (0.04, 0.04, 0.04), rough=0.6),
    "steel": material("Steel", (0.8, 0.8, 0.82), metallic=1.0, rough=0.28),
    "sw_body": material("Switch_Body", (0.04, 0.04, 0.045), rough=0.5),
    "sw_knob": material("Switch_Knob", (0.08, 0.08, 0.09), rough=0.4),
    "chip": material("Chip_Body", (0.035, 0.035, 0.04), rough=0.55),
    "chip_mark": material("Chip_Mark", (0.12, 0.12, 0.13), rough=0.8),
    "tin": material("Chip_Leg", (0.82, 0.82, 0.84), metallic=1.0, rough=0.25),
    "seg_case": material("Seg_Case", (0.12, 0.12, 0.13), rough=0.6),
    "seg_face": material("Seg_Face", (0.02, 0.02, 0.025), rough=0.35, coat=0.6),
    "psu_case": material("PSU_Case", (0.2, 0.33, 0.55), metallic=0.3, rough=0.45),
    "psu_panel": material("PSU_Panel", (0.12, 0.12, 0.13), rough=0.5),
    "psu_screen": material("PSU_Screen", (0.02, 0.05, 0.03), rough=0.2, coat=0.8),
    "post_red": material("Post_Red", (0.75, 0.05, 0.04), rough=0.35),
    "post_black": material("Post_Black", (0.03, 0.03, 0.03), rough=0.35),
    "psu_text": material("PSU_Text", (0.92, 0.92, 0.92), rough=0.6),
    "isrc_case": material("ISRC_Case", (0.62, 0.34, 0.08), metallic=0.3, rough=0.45),
    "cap_sleeve": material("Cap_Sleeve", (0.05, 0.12, 0.38), rough=0.35, coat=0.4),
    "cap_stripe": material("Cap_Stripe", (0.75, 0.78, 0.82), rough=0.4),
    "cap_top": material("Cap_Top", (0.7, 0.7, 0.72), metallic=1.0, rough=0.3),
    "diode_body": material("Diode_Body", (0.03, 0.03, 0.035), rough=0.3, coat=0.5),
    "diode_band": material("Diode_Band", (0.78, 0.78, 0.8), rough=0.4),
    "btn_body": material("Button_Body", (0.06, 0.06, 0.065), rough=0.5),
    "btn_cap": material("Button_Cap", (0.85, 0.15, 0.12), rough=0.4),
    "pot_body": material("Pot_Body", (0.12, 0.3, 0.7), rough=0.45),
    "pot_knob": material("Pot_Knob", (0.93, 0.93, 0.9), rough=0.5),
    "buzz_body": material("Buzzer_Body", (0.04, 0.04, 0.045), rough=0.45),
    "servo_body": material("Servo_Body", (0.05, 0.16, 0.6), rough=0.4),
    "dip_body": material("DIP_Switch_Body", (0.75, 0.06, 0.05), rough=0.45),
    "dip_body_blue": material("DIP_Switch_Body_Blue", (0.05, 0.2, 0.72), rough=0.45),
    "dip_lever": material("DIP_Switch_Lever", (0.95, 0.95, 0.93), rough=0.4),
    "dip_slot": material("DIP_Switch_Slot", (0.05, 0.05, 0.05), rough=0.6),
}
for _s in ("a", "b", "c", "d", "e", "f", "g", "dp"):
    M[f"seg_{_s}"] = material(f"Seg_{_s}", (0.62, 0.6, 0.58), rough=0.45)


# ================================================================= bmesh builders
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


def _cone(bm, segs, r1, r2, depth):
    try:
        bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r1, radius2=r2, depth=depth)
    except TypeError:
        bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, diameter1=r1, diameter2=r2, depth=depth)


def bm_cyl(r, depth, loc, axis="Z", segs=32, r2=None):
    bm = bmesh.new()
    _cone(bm, segs, r, r if r2 is None else r2, depth)
    if axis == "X":
        bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, "Y"), verts=bm.verts)
    elif axis == "Y":
        bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, "X"), verts=bm.verts)
    bmesh.ops.translate(bm, vec=Vector(loc), verts=bm.verts)
    return bm


def bm_sphere(r, loc, top_half=False, segs=32):
    bm = bmesh.new()
    try:
        bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=segs // 2, radius=r)
    except TypeError:
        bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=segs // 2, diameter=r)
    if top_half:
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -1e-4], context="VERTS")
    bmesh.ops.translate(bm, vec=Vector(loc), verts=bm.verts)
    return bm


def bm_rod(p0, p1, r, segs=10, square=False):
    """A wire/leg segment from p0 to p1 (round, or square like real LED legs)."""
    p0, p1 = Vector(p0), Vector(p1)
    d = p1 - p0
    bm = bmesh.new()
    if square:
        bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.scale(bm, vec=Vector((r * 2, r * 2, d.length)), verts=bm.verts)
    else:
        _cone(bm, segs, r, r, d.length)
    q = Vector((0, 0, 1)).rotation_difference(d.normalized())
    bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=q.to_matrix(), verts=bm.verts)
    bmesh.ops.translate(bm, vec=(p0 + p1) / 2, verts=bm.verts)
    return bm


def bm_polyline(points, r, square=False):
    """Bent leg: rods between points with small joints so bends look solid."""
    bm = bmesh.new()
    for a, b in zip(points, points[1:]):
        merge(bm, bm_rod(a, b, r, square=square))
    for p in points[1:-1]:
        merge(bm, bm_box((r * 2, r * 2, r * 2), p) if square else bm_sphere(r, p, segs=10))
    return bm


def bm_lathe(profile, steps=36):
    """Spin an (x, radius) profile around the X axis."""
    bm = bmesh.new()
    verts = [bm.verts.new((x, 0, r)) for x, r in profile]
    edges = [bm.edges.new((a, b)) for a, b in zip(verts, verts[1:])]
    bmesh.ops.spin(bm, geom=verts + edges, cent=(0, 0, 0), axis=(1, 0, 0),
                   angle=math.tau, steps=steps, use_merge=True)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def bm_text(body, size, loc, rot=(0, 0, 0), extrude=0.01, align="CENTER"):
    cu = bpy.data.curves.new("txt", "FONT")
    cu.body = body
    cu.size = size
    cu.extrude = extrude
    cu.align_x = align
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


def bm_prism(points, z0, z1):
    """Extrude a flat 2D outline (x, y) from z0 up to z1."""
    bm = bmesh.new()
    vs = [bm.verts.new((x, y, z0)) for x, y in points]
    f = bm.faces.new(vs)
    ext = bmesh.ops.extrude_face_region(bm, geom=[f])
    top = [e for e in ext["geom"] if isinstance(e, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, vec=(0, 0, z1 - z0), verts=top)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def world_loc(ob):
    loc = Vector()
    while ob is not None:
        loc += ob.location
        ob = ob.parent
    return loc


def make(name, pieces, mat, parent, smooth=False, bevel=0.0, sharp_angle=35):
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
        try:
            me.set_sharp_from_angle(angle=math.radians(sharp_angle))
        except Exception:
            pass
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


# ================================================================= BREADBOARD
BB_COLS = 60                 # a full-size breadboard
BB_TOP = 3.3                 # 8.4 mm tall
BB_HALF_W, BB_HALF_D = BB_COLS / 2 + 1.0, 10.5
ROWS = {"a": -5.5, "b": -4.5, "c": -3.5, "d": -2.5, "e": -1.5,
        "f": 1.5, "g": 2.5, "h": 3.5, "i": 4.5, "j": 5.5}
# power rails: (key prefix, blender y, polarity)
RAILS = [("Np", -8.5, "+"), ("Nn", -7.5, "-"), ("Fp", 7.5, "+"), ("Fn", 8.5, "-")]


def col_x(c):  # c = 0..BB_COLS-1
    return c - (BB_COLS - 1) / 2


def build_breadboard():
    root = empty("Breadboard", (0, 0, 0), None, kind="breadboard")
    holes = []
    for c in range(BB_COLS):
        for row, y in ROWS.items():
            half = "bot" if y < 0 else "top"
            holes.append({"key": f"{row}{c + 1}", "x": col_x(c), "y": y, "group": f"c{c + 1}{half}",
                          "label": f"{row}{c + 1}"})
        if c % 6 != 5:  # rail holes come in groups of five
            for prefix, y, pol in RAILS:
                side = "near" if y < 0 else "far"
                holes.append({"key": f"{prefix}{c + 1}", "x": col_x(c) + 0.5, "y": y,   # between two columns, as on a real board
                              "group": prefix,
                              "label": f"{pol} rail ({side})"})

    # body: two raised halves with the centre channel between rows e and f
    halves = [bm_box((BB_HALF_W * 2, BB_HALF_D - 0.6, BB_TOP), (0, s * (BB_HALF_D + 0.6) / 2, BB_TOP / 2)) for s in (-1, 1)]
    make("Breadboard_Body", halves + [bm_box((BB_HALF_W * 2, 1.3, BB_TOP - 0.6), (0, 0, (BB_TOP - 0.6) / 2))],
         M["bb"], root, bevel=0.12)

    # holes: dark square sockets sitting on the surface
    hb = bmesh.new()
    s, z = 0.21, BB_TOP + 0.004
    for h in holes:
        x, y = h["x"], h["y"]
        vs = [hb.verts.new((x + dx, y + dy, z)) for dx, dy in ((-s, -s), (s, -s), (s, s), (-s, s))]
        hb.faces.new(vs)
    make("Breadboard_Holes", hb, M["hole"], root)

    # red / blue rail stripes
    span = BB_COLS - 1 + 1.0
    for sy in (-1, 1):
        make("Breadboard_RedLine", bm_box((span, 0.12, 0.01), (0, sy * 6.85, BB_TOP + 0.004)), M["red"], root)
        make("Breadboard_BlueLine", bm_box((span, 0.12, 0.01), (0, sy * 9.15, BB_TOP + 0.004)), M["blue"], root)

    # printed row letters, column numbers and rail signs
    txt = []
    for row, y in ROWS.items():
        for sx in (-1, 1):
            txt.append(bm_text(row, 0.6, (sx * (BB_HALF_W - 0.65), y, BB_TOP)))
    for n in [1] + list(range(5, BB_COLS + 1, 5)):
        for sy in (-1, 1):
            txt.append(bm_text(str(n), 0.5, (col_x(n - 1), sy * 6.25, BB_TOP)))
    for prefix, y, pol in RAILS:
        for sx in (-1, 1):
            txt.append(bm_text(pol, 0.8, (sx * (BB_HALF_W - 0.65), y, BB_TOP)))
    make("Breadboard_Print", txt, M["print"], root)

    layout = {
        "topY": BB_TOP,
        "holes": [{"key": h["key"], "x": h["x"], "z": -h["y"], "group": h["group"], "label": h["label"]} for h in holes],
    }
    return root, layout


# ================================================================= 9V BATTERY
def build_battery():
    root = empty("Battery9V", (0, 0, 0), None, kind="battery")
    W, D, H = 10.4, 6.9, 18.2              # 26.5 x 17.5 x 46.5 mm case
    make("Battery_Case", bm_box((W, D, H), (0, 0, H / 2)), M["bat_body"], root, bevel=0.45)
    make("Battery_Label", bm_box((W + 0.04, D + 0.04, 11.5), (0, 0, 8.2)), M["bat_label"], root, bevel=0.4)
    make("Battery_Text", [bm_text("9V", 4.2, (0, -D / 2 - 0.03, 9.2), rot=(math.pi / 2, 0, 0), extrude=0.02),
                          bm_text("BATTERY", 1.1, (0, -D / 2 - 0.03, 5.6), rot=(math.pi / 2, 0, 0), extrude=0.02),
                          bm_text("9V", 4.2, (0, D / 2 + 0.03, 9.2), rot=(math.pi / 2, 0, math.pi), extrude=0.02)],
         M["bat_text"], root)
    make("Battery_TopPlate", bm_box((W - 0.5, D - 0.5, 0.3), (0, 0, H + 0.15)), M["steel"], root, bevel=0.1)
    top = H + 0.3
    # positive: small round stud, negative: larger octagonal socket (real snap terminals)
    make("Battery_PosStud", [bm_cyl(0.85, 0.6, (2.5, 0, top + 0.3), segs=32),
                             bm_cyl(1.05, 0.5, (2.5, 0, top + 0.85), segs=32)], M["steel"], root, smooth=True, bevel=0.05)
    make("Battery_NegSocket", [bm_cyl(1.55, 1.1, (-2.5, 0, top + 0.55), segs=8)], M["steel"], root, bevel=0.05)
    make("Battery_NegHole", bm_cyl(1.05, 0.05, (-2.5, 0, top + 1.11), segs=8), M["bat_body"], root)
    make("Battery_Signs", [bm_text("+", 1.3, (2.5, -2.6, top), extrude=0.02),
                           bm_text("-", 1.3, (-2.5, -2.6, top), extrude=0.02)], M["bat_text"], root)
    empty("Battery_Pos", (2.5, 0, top + 1.1), root, pin="pos")
    empty("Battery_Neg", (-2.5, 0, top + 1.1), root, pin="neg")
    return root


# ================================================================= 5mm LED
LED_LEG_BELOW = 1.2


def build_led():
    root = empty("LED", (0, 0, 0), None, kind="led")
    r, z_fl = 0.98, 2.3                      # 5 mm lens, sits ~6 mm above the board
    # flange (rim) with the flat on the cathode (-X) side
    fl = bm_cyl(1.14, 0.4, (0, 0, z_fl + 0.2), segs=40)
    bmesh.ops.bisect_plane(fl, geom=fl.verts[:] + fl.edges[:] + fl.faces[:], plane_co=(-0.95, 0, 0),
                           plane_no=(-1, 0, 0), clear_outer=True)
    bmesh.ops.holes_fill(fl, edges=[e for e in fl.edges if e.is_boundary], sides=0)
    body = bm_cyl(r, 2.0, (0, 0, z_fl + 0.4 + 1.0), segs=40)
    dome = bm_sphere(r, (0, 0, z_fl + 2.4), top_half=True, segs=40)
    make("LED_Lens", [fl, body, dome], M["epoxy"], root, smooth=True)
    # anvil (cathode) and post (anode) visible inside the lens
    make("LED_Internals", [bm_box((0.55, 0.12, 0.9), (-0.25, 0, z_fl + 0.95)),
                           bm_box((0.14, 0.12, 0.9), (0.25, 0, z_fl + 0.95)),
                           bm_rod((-0.05, 0, z_fl + 1.4), (0.25, 0, z_fl + 1.4), 0.03)],
         M["led_inner"], root)
    # legs: anode (+X) has the classic bend, cathode (-X) is straight
    zb = -LED_LEG_BELOW
    anode = [(0.5, 0, zb), (0.5, 0, 0.6), (0.78, 0, 0.95), (0.5, 0, 1.3), (0.25, 0, 1.65), (0.25, 0, z_fl + 0.3)]
    cathode = [(-0.5, 0, zb), (-0.5, 0, 1.3), (-0.25, 0, 1.65), (-0.25, 0, z_fl + 0.3)]
    make("LED_Legs", [bm_polyline(anode, 0.09, square=True), bm_polyline(cathode, 0.09, square=True)], M["lead"], root)
    empty("LED_Anode", (0.5, 0, 0), root, pin="anode")
    empty("LED_Cathode", (-0.5, 0, 0), root, pin="cathode")
    return root


# ================================================================= RESISTOR
RES_LEG_BELOW = 1.0


def build_resistor():
    root = empty("Resistor", (0, 0, 0), None, kind="resistor")
    zc = 1.15                                # body axis height above the board
    profile = [(-1.25, 0.08), (-1.24, 0.3), (-1.18, 0.45), (-1.02, 0.53), (-0.8, 0.52), (-0.62, 0.43),
               (0.62, 0.43), (0.8, 0.52), (1.02, 0.53), (1.18, 0.45), (1.24, 0.3), (1.25, 0.08)]
    body = bm_lathe(profile)
    bmesh.ops.translate(body, vec=Vector((0, 0, zc)), verts=body.verts)
    make("Resistor_Body", body, M["res_body"], root, smooth=True, sharp_angle=60)
    bands = [(-0.85, 0.545, 0.17), (-0.38, 0.445, 0.17), (-0.08, 0.445, 0.17), (0.86, 0.545, 0.15)]
    for i, (x, br, w) in enumerate(bands):
        make(f"Resistor_Band{i + 1}", bm_cyl(br, w, (x, 0, zc), axis="X", segs=36), M[f"band{i + 1}"], root, smooth=True)
    zb = -RES_LEG_BELOW
    for sx in (-1, 1):
        pts = [(sx * 1.2, 0, zc), (sx * 1.72, 0, zc), (sx * 1.95, 0, zc - 0.23), (sx * 2.0, 0, zc - 0.6), (sx * 2.0, 0, zb)]
        make("Resistor_Lead", bm_polyline(pts, 0.065), M["lead"], root, smooth=True)
    empty("Resistor_P1", (-2, 0, 0), root, pin="p1")
    empty("Resistor_P2", (2, 0, 0), root, pin="p2")
    return root


# ================================================================= SLIDE SWITCH (SPDT)
SW_LEG_BELOW = 1.0


def build_switch():
    root = empty("SlideSwitch", (0, 0, 0), None, kind="switch")
    make("Switch_Body", bm_box((3.4, 1.4, 1.0), (0, 0, 0.55)), M["sw_body"], root, bevel=0.05)
    make("Switch_Cover", [bm_box((3.5, 1.5, 0.45), (0, 0, 1.25)),
                          bm_box((0.25, 1.5, 0.9), (-1.62, 0, 0.75)), bm_box((0.25, 1.5, 0.9), (1.62, 0, 0.75))],
         M["steel"], root, bevel=0.03)
    make("Switch_Slot", bm_box((1.75, 0.75, 0.02), (0, 0, 1.48)), M["sw_body"], root)
    slider = empty("Switch_Slider", (0, 0, 1.48), root, role="slider")
    make("Switch_Knob", [bm_box((0.6, 0.6, 1.0), (0, 0, 1.98)),
                         bm_box((0.66, 0.66, 0.08), (0, 0, 1.5))], M["sw_knob"], slider, bevel=0.04)
    for name, x in (("left", -1), ("common", 0), ("right", 1)):
        make(f"Switch_Pin_{name}", bm_box((0.28, 0.08, SW_LEG_BELOW + 0.1), (x, 0, -SW_LEG_BELOW / 2 + 0.05)), M["lead"], root)
        empty(f"Switch_{name}", (x, 0, 0), root, pin=name)
    return root


# ================================================================= DIP LOGIC CHIPS (14 / 16 pin)
IC_LEG_BELOW = 1.0


def build_dip(n):
    """Standard 0.3" DIP: pin 1 bottom-left (row e side), numbered counter-clockwise."""
    half = n // 2
    root = empty(f"DIP{n}", (0, 0, 0), None, kind=f"ic{n}")
    L, W, z0, z1 = half - 0.4, 2.5, 0.35, 1.65
    make(f"DIP{n}_Body", bm_box((L, W, z1 - z0), (0, 0, (z0 + z1) / 2)), M["chip"], root, bevel=0.06)
    # half-moon notch at the pin-1 end and the pin-1 dot
    notch = bm_cyl(0.32, 0.02, (-L / 2, 0, z1 + 0.005), segs=24)
    bmesh.ops.bisect_plane(notch, geom=notch.verts[:] + notch.edges[:] + notch.faces[:], plane_co=(-L / 2, 0, 0),
                           plane_no=(-1, 0, 0), clear_outer=True)
    make(f"DIP{n}_Marks", [notch, bm_cyl(0.16, 0.02, (-L / 2 + 0.6, -0.75, z1 + 0.005), segs=20)], M["chip_mark"], root)
    off = (half - 1) / 2
    legs = []
    for k in range(1, n + 1):
        if k <= half:
            x, sy = (k - 1) - off, -1
        else:
            x, sy = (n - k) - off, 1
        y = sy * 1.5
        legs += [bm_box((0.5, 0.3, 0.1), (x, sy * 1.4, 0.95)),                    # shoulder out of the body
                 bm_box((0.5, 0.1, 0.75), (x, y, 0.6)),                          # wide part
                 bm_box((0.2, 0.1, IC_LEG_BELOW + 0.3), (x, y, (0.25 - IC_LEG_BELOW) / 2))]  # narrow tip
        empty(f"DIP{n}_Pin{k}", (x, y, 0), root, pin=str(k))
    make(f"DIP{n}_Legs", legs, M["tin"], root)
    return root


# ================================================================= DIP SWITCH BOX (4 or 8 switches)
def build_dipswitch(n=4, body=None, kind="dipswitch"):
    """An n-position DIP switch that straddles the channel like a chip. Switch k joins pin k
    (row e side) to pin 2n+1-k (row f side, same column). Levers slide towards the ON side (row f)."""
    off = (n - 1) / 2
    root = empty(f"DIPSwitch{n}", (0, 0, 0), None, kind=kind)
    L, W, z0, z1 = n - 0.4, 2.6, 0.35, 1.25
    make(f"DIPSW{n}_Body", bm_box((L, W, z1 - z0), (0, 0, (z0 + z1) / 2)), body or M["dip_body"], root, bevel=0.06)
    slots, txt = [], []
    for k in range(n):
        x = k - off
        slots.append(bm_box((0.5, 1.3, 0.04), (x, 0, z1 + 0.01)))
        txt.append(bm_text(str(k + 1), 0.42, (x, -1.0, z1 + 0.005)))
        lever = empty(f"DIPSW{n}_Lever{k + 1}", (x, -0.3, z1), root, role=f"lever{k + 1}")
        make(f"DIPSW{n}_LeverCap{k + 1}", bm_box((0.4, 0.5, 0.32), (x, -0.3, z1 + 0.16)), M["dip_lever"], lever, bevel=0.04)
    txt.append(bm_text("ON", 0.42, (-off + 0.3, 1.0, z1 + 0.005)))
    make(f"DIPSW{n}_Slots", slots, M["dip_slot"], root)
    make(f"DIPSW{n}_Print", txt, M["psu_text"], root)
    legs = []
    for k in range(1, 2 * n + 1):
        x, sy = ((k - 1) - off, -1) if k <= n else ((2 * n - k) - off, 1)
        y = sy * 1.5
        legs += [bm_box((0.5, 0.3, 0.1), (x, sy * 1.4, 0.7)),
                 bm_box((0.5, 0.1, 0.5), (x, y, 0.45)),
                 bm_box((0.2, 0.1, IC_LEG_BELOW + 0.3), (x, y, (0.25 - IC_LEG_BELOW) / 2))]
        empty(f"DIPSW{n}_Pin{k}", (x, y, 0), root, pin=str(k))
    make(f"DIPSW{n}_Legs", legs, M["tin"], root)
    return root


# ================================================================= 7-SEGMENT DISPLAY (0.56", 10 pins)
SEG_LEG_BELOW = 1.0
SEG_PINS_BOTTOM = ["e", "d", "com", "c", "dp"]          # pins 1-5, left to right (front row)
SEG_PINS_TOP = ["g", "f", "com2", "a", "b"]             # pins 10-6, left to right (back row)


def build_sevenseg():
    root = empty("SevenSegment", (0, 0, 0), None, kind="sevenseg")
    W, D, H = 5.0, 7.6, 3.1
    make("Seg_Housing", bm_box((W, D, H - 0.05), (0, 0, (H - 0.05) / 2 + 0.1)), M["seg_case"], root, bevel=0.05)
    make("Seg_FacePlate", bm_box((W - 0.2, D - 0.2, 0.06), (0, 0, H + 0.08)), M["seg_face"], root)
    top = H + 0.11
    w, h, t, slant = 2.5, 4.6, 0.5, 0.14

    def bar(cx, cy, length, vertical):
        hl, ht = length / 2, t / 2
        pts = [(-hl, 0), (-hl + ht, ht), (hl - ht, ht), (hl, 0), (hl - ht, -ht), (-hl + ht, -ht)]
        if vertical:
            pts = [(-py, px) for px, py in pts]
        return [(cx + px + (cy + py) * slant, cy + py) for px, py in pts]

    segs = {
        "a": bar(0, h / 2, w - 0.15, False), "g": bar(0, 0, w - 0.15, False), "d": bar(0, -h / 2, w - 0.15, False),
        "f": bar(-w / 2, h / 4, h / 2 - 0.15, True), "b": bar(w / 2, h / 4, h / 2 - 0.15, True),
        "e": bar(-w / 2, -h / 4, h / 2 - 0.15, True), "c": bar(w / 2, -h / 4, h / 2 - 0.15, True),
    }
    for name, pts in segs.items():
        make(f"Seg_{name}", bm_prism(pts, top - 0.02, top + 0.025), M[f"seg_{name}"], root)
    make("Seg_dp", bm_cyl(0.3, 0.045, (w / 2 + 0.55 - h / 2 * slant, -h / 2, top), segs=20), M["seg_dp"], root)
    legs = []
    for row, names, y in ((0, SEG_PINS_BOTTOM, -3.5), (1, SEG_PINS_TOP, 3.5)):
        for i, name in enumerate(names):
            x = i - 2
            legs.append(bm_box((0.2, 0.12, SEG_LEG_BELOW + 0.4), (x, y, (0.4 - SEG_LEG_BELOW) / 2)))
            empty(f"Seg_Pin_{name}", (x, y, 0), root, pin=name)
    make("Seg_Legs", legs, M["tin"], root)
    return root


# ================================================================= BENCH POWER SUPPLY (adjustable, 5 V default)
def build_supply():
    root = empty("PowerSupply", (0, 0, 0), None, kind="supply")
    W, D, H = 15.0, 10.0, 6.5
    make("PSU_Case", bm_box((W, D, H), (0, 0, H / 2)), M["psu_case"], root, bevel=0.35)
    make("PSU_Front", bm_box((W - 0.8, 0.12, H - 0.8), (0, -D / 2 - 0.02, H / 2)), M["psu_panel"], root, bevel=0.05)
    make("PSU_Screen", bm_box((6.4, 0.1, 2.6), (-3.2, -D / 2 - 0.1, H / 2 + 0.6)), M["psu_screen"], root)
    knob = bm_cyl(1.0, 0.8, (3.6, -D / 2 - 0.45, H / 2 + 0.3), axis="Y", segs=32)
    make("PSU_Knob", [knob, bm_cyl(0.75, 0.3, (3.6, -D / 2 - 0.95, H / 2 + 0.3), axis="Y", segs=32)], M["post_black"], root, smooth=True)
    make("PSU_Text", [bm_text("DC POWER SUPPLY", 0.62, (-3.2, -D / 2 - 0.1, 1.15), rot=(math.pi / 2, 0, 0), extrude=0.01),
                      bm_text("VOLTS", 0.5, (3.6, -D / 2 - 0.1, 1.15), rot=(math.pi / 2, 0, 0), extrude=0.01)],
         M["psu_text"], root)
    # binding posts on top: red (+) and black (-)
    for name, x, mat, label in (("pos", 3.0, M["post_red"], "+"), ("neg", 6.0, M["post_black"], "-")):
        make(f"PSU_Post_{name}", [bm_cyl(0.75, 0.5, (x, -2.5, H + 0.25), segs=24),
                                  bm_cyl(0.55, 0.9, (x, -2.5, H + 0.95), segs=24)], mat, root, smooth=True, bevel=0.04)
        make(f"PSU_Stud_{name}", bm_cyl(0.18, 0.5, (x, -2.5, H + 1.6), segs=12), M["steel"], root)
        make(f"PSU_Sign_{name}", bm_text(label, 1.2, (x, -4.0, H), extrude=0.02), M["psu_text"], root)
        empty(f"PSU_{name}", (x, -2.5, H + 1.6), root, pin=name)
    make("PSU_Vents", [bm_box((0.25, 0.05, 2.4), (-6.2 + i * 0.6, D / 2 + 0.01, H / 2)) for i in range(8)], M["psu_panel"], root)
    return root


# ================================================================= BENCH CURRENT SOURCE (adjustable amps)
def build_isource():
    root = empty("CurrentSource", (0, 0, 0), None, kind="isource")
    W, D, H = 15.0, 10.0, 6.5
    make("ISRC_Case", bm_box((W, D, H), (0, 0, H / 2)), M["isrc_case"], root, bevel=0.35)
    make("ISRC_Front", bm_box((W - 0.8, 0.12, H - 0.8), (0, -D / 2 - 0.02, H / 2)), M["psu_panel"], root, bevel=0.05)
    make("ISRC_Screen", bm_box((6.4, 0.1, 2.6), (-3.2, -D / 2 - 0.1, H / 2 + 0.6)), M["psu_screen"], root)
    knob = bm_cyl(1.0, 0.8, (3.6, -D / 2 - 0.45, H / 2 + 0.3), axis="Y", segs=32)
    make("ISRC_Knob", [knob, bm_cyl(0.75, 0.3, (3.6, -D / 2 - 0.95, H / 2 + 0.3), axis="Y", segs=32)], M["post_black"], root, smooth=True)
    make("ISRC_Text", [bm_text("CURRENT SOURCE", 0.62, (-3.2, -D / 2 - 0.1, 1.15), rot=(math.pi / 2, 0, 0), extrude=0.01),
                       bm_text("AMPS", 0.5, (3.6, -D / 2 - 0.1, 1.15), rot=(math.pi / 2, 0, 0), extrude=0.01)],
         M["psu_text"], root)
    # an arrow on the lid shows which way the current is pushed (out of +)
    make("ISRC_Arrow", [bm_box((0.25, 3.0, 0.04), (-3.5, 0, H + 0.02)),
                        bm_prism([(-4.3, 1.4), (-2.7, 1.4), (-3.5, 2.6)], H, H + 0.04)], M["psu_text"], root)
    for name, x, mat, label in (("pos", 3.0, M["post_red"], "+"), ("neg", 6.0, M["post_black"], "-")):
        make(f"ISRC_Post_{name}", [bm_cyl(0.75, 0.5, (x, -2.5, H + 0.25), segs=24),
                                   bm_cyl(0.55, 0.9, (x, -2.5, H + 0.95), segs=24)], mat, root, smooth=True, bevel=0.04)
        make(f"ISRC_Stud_{name}", bm_cyl(0.18, 0.5, (x, -2.5, H + 1.6), segs=12), M["steel"], root)
        make(f"ISRC_Sign_{name}", bm_text(label, 1.2, (x, -4.0, H), extrude=0.02), M["psu_text"], root)
        empty(f"ISRC_{name}", (x, -2.5, H + 1.6), root, pin=name)
    return root


# ================================================================= ELECTROLYTIC CAPACITOR (radial, 100 uF)
CAP_LEG_BELOW = 1.0


def build_capacitor():
    root = empty("Capacitor", (0, 0, 0), None, kind="capacitor")
    r, z0, z1 = 1.0, 0.5, 4.4                       # 5 mm x 10 mm can
    make("Cap_Can", bm_cyl(r, z1 - z0, (0, 0, (z0 + z1) / 2), segs=40), M["cap_sleeve"], root, smooth=True)
    stripe = bm_cyl(r + 0.01, z1 - z0 - 0.1, (0, 0, (z0 + z1) / 2), segs=40)
    bmesh.ops.bisect_plane(stripe, geom=stripe.verts[:] + stripe.edges[:] + stripe.faces[:], plane_co=(-0.55, 0, 0),
                           plane_no=(1, 0, 0), clear_outer=True)
    make("Cap_Stripe", stripe, M["cap_stripe"], root, smooth=True)
    make("Cap_Top", bm_cyl(r - 0.06, 0.05, (0, 0, z1 + 0.01), segs=40), M["cap_top"], root, smooth=True)
    make("Cap_Text", [bm_text("-", 0.9, (-0.62, -r - 0.02, 3.4), rot=(math.pi / 2, 0, math.pi / 2), extrude=0.01)], M["cap_sleeve"], root)
    legs = [bm_box((0.12, 0.12, z0 + CAP_LEG_BELOW), (x, 0, (z0 - CAP_LEG_BELOW) / 2)) for x in (-0.5, 0.5)]
    make("Cap_Legs", legs, M["lead"], root)
    empty("Cap_Neg", (-0.5, 0, 0), root, pin="neg")        # stripe side = negative
    empty("Cap_Pos", (0.5, 0, 0), root, pin="pos")
    return root


# ================================================================= DIODE (1N4001, axial)
def build_diode():
    root = empty("Diode", (0, 0, 0), None, kind="diode")
    zc = 1.0
    make("Diode_Body", bm_cyl(0.5, 2.0, (0, 0, zc), axis="X", segs=32), M["diode_body"], root, smooth=True)
    make("Diode_Band", bm_cyl(0.515, 0.3, (0.72, 0, zc), axis="X", segs=32), M["diode_band"], root, smooth=True)
    zb = -RES_LEG_BELOW
    for sx in (-1, 1):
        pts = [(sx * 0.95, 0, zc), (sx * 1.72, 0, zc), (sx * 1.95, 0, zc - 0.23), (sx * 2.0, 0, zc - 0.6), (sx * 2.0, 0, zb)]
        make("Diode_Lead", bm_polyline(pts, 0.065), M["lead"], root, smooth=True)
    empty("Diode_Anode", (-2, 0, 0), root, pin="anode")
    empty("Diode_Cathode", (2, 0, 0), root, pin="cathode")         # the silver band end
    return root


# ================================================================= PUSHBUTTON (6 mm tactile, straddles the channel)
def build_pushbutton():
    root = empty("Pushbutton", (0, 0, 0), None, kind="pushbutton")
    make("Button_Body", bm_box((3.0, 3.0, 1.4), (0, 0, 0.9)), M["btn_body"], root, bevel=0.06)
    make("Button_Plate", bm_box((3.05, 3.05, 0.12), (0, 0, 1.66)), M["steel"], root, bevel=0.03)
    plunger = empty("Button_Plunger", (0, 0, 1.72), root, role="plunger")
    make("Button_Cap", bm_cyl(0.75, 0.9, (0, 0, 2.17), segs=32), M["btn_cap"], plunger, smooth=True, bevel=0.05)
    legs = []
    for name, x, y in (("1a", -1, -1.5), ("1b", -1, 1.5), ("2a", 1, -1.5), ("2b", 1, 1.5)):
        legs.append(bm_box((0.25, 0.1, 1.2 + SW_LEG_BELOW), (x, y, (1.2 - SW_LEG_BELOW) / 2)))
        empty(f"Button_{name}", (x, y, 0), root, pin=name)
    make("Button_Legs", legs, M["lead"], root)
    return root


# ================================================================= POTENTIOMETER (10 k rotary, 3 legs)
def build_pot():
    root = empty("Potentiometer", (0, 0, 0), None, kind="pot")
    make("Pot_Body", bm_box((3.8, 3.6, 1.6), (0, 0.4, 1.1)), M["pot_body"], root, bevel=0.1)
    knob = empty("Pot_Knob_Pivot", (0, 0.4, 1.9), root, role="knob")
    make("Pot_Knob", [bm_cyl(1.3, 0.9, (0, 0.4, 2.35), segs=40),
                      bm_box((0.25, 1.1, 0.12), (0, 0.4 + 0.55, 2.84))], M["pot_knob"], knob, smooth=True, bevel=0.04)
    legs = []
    for name, x in (("end1", -1), ("wiper", 0), ("end2", 1)):
        legs.append(bm_box((0.25, 0.1, 0.3 + SW_LEG_BELOW), (x, -1.0, (0.3 - SW_LEG_BELOW) / 2)))
        empty(f"Pot_{name}", (x, -1.0, 0), root, pin=name)
    make("Pot_Legs", legs, M["lead"], root)
    return root


# ================================================================= PIEZO BUZZER (12 mm, legs 3 holes apart)
def build_buzzer():
    root = empty("Buzzer", (0, 0, 0), None, kind="buzzer")
    make("Buzzer_Body", bm_cyl(2.35, 3.0, (0, 0, 1.6), segs=48), M["buzz_body"], root, smooth=True, bevel=0.08)
    make("Buzzer_Hole", bm_cyl(0.35, 0.03, (0, 0, 3.11), segs=20), M["seg_face"], root)
    make("Buzzer_Text", [bm_text("+", 0.9, (1.5, 0, 3.11), extrude=0.01)], M["psu_text"], root)
    legs = [bm_box((0.12, 0.12, 0.2 + SW_LEG_BELOW), (x, 0, (0.2 - SW_LEG_BELOW) / 2)) for x in (-1.5, 1.5)]
    make("Buzzer_Legs", legs, M["lead"], root)
    empty("Buzzer_Neg", (-1.5, 0, 0), root, pin="neg")
    empty("Buzzer_Pos", (1.5, 0, 0), root, pin="pos")
    return root


# ================================================================= TRANSISTORS (TO-92)
TR_LEG_BELOW = 1.0


def to92_outline(r, flat_y, steps=28):
    """The D-shaped top view of a TO-92: a circle of radius r with its front cut flat at y = flat_y."""
    a = math.asin(flat_y / r)
    return [(r * math.cos(a + (math.pi - 2 * a) * i / steps), r * math.sin(a + (math.pi - 2 * a) * i / steps))
            for i in range(steps + 1)]


def build_transistor(kind):
    """TO-92 with the legs spread to breadboard pitch: emitter, base, collector left to right
    when you look at the flat face."""
    pnp = kind == "pnp"
    root = empty("PNP" if pnp else "NPN", (0, 0, 0), None, kind=kind)
    z0, z1, r, flat = 1.1, 3.0, 1.2, -0.7
    body = bm_prism(to92_outline(r, flat), z0, z1)
    bmesh.ops.recalc_face_normals(body, faces=body.faces[:])
    make(f"{kind}_Body", body, M["chip"], root, smooth=True, sharp_angle=40)
    make(f"{kind}_Mark", [bm_text("PNP" if pnp else "NPN", 0.55, (0, flat - 0.02, (z0 + z1) / 2), rot=(math.pi / 2, 0, 0))],
         M["psu_text"], root)
    legs = []
    for name, x in (("e", -1), ("b", 0), ("c", 1)):
        legs.append(bm_box((0.14, 0.14, TR_LEG_BELOW + z0 + 0.2), (x, 0, (z0 + 0.2 - TR_LEG_BELOW) / 2)))
        empty(f"{kind}_{name}", (x, 0, 0), root, pin=name)
    make(f"{kind}_Legs", legs, M["lead"], root)
    return root


# ================================================================= DC MOTOR (130-size hobby motor standing on its two leads)
MOT_LEG_BELOW = 1.0

M["copper"] = material("Copper_Tab", (0.86, 0.52, 0.28), metallic=1.0, rough=0.3)
M["bronze"] = material("Bronze_Bushing", (0.72, 0.55, 0.25), metallic=1.0, rough=0.35)
M["motor_cap"] = material("Motor_EndCap_Plastic", (0.08, 0.08, 0.09), rough=0.45)
M["motor_dark"] = material("Motor_Vent", (0.05, 0.05, 0.055), rough=0.8)
M["prop"] = material("Motor_Prop", (0.95, 0.62, 0.05), rough=0.4)
M["wire_red"] = material("Wire_Red", (0.78, 0.06, 0.05), rough=0.45)
M["wire_black"] = material("Wire_Black", (0.04, 0.04, 0.045), rough=0.45)
M["wire_brown"] = material("Wire_Brown", (0.3, 0.15, 0.07), rough=0.45)
M["wire_orange"] = material("Wire_Orange", (0.95, 0.45, 0.04), rough=0.45)
M["servo_body"].diffuse_color = (0.08, 0.3, 0.85, 1)
for _n in M["servo_body"].node_tree.nodes:
    if _n.type == "BSDF_PRINCIPLED":
        set_input(_n, "Base Color", (0.08, 0.3, 0.85, 1))
        set_input(_n, "Roughness", 0.3)
        set_input(_n, "Coat Weight", 0.5)
M["servo_label"] = material("Servo_Label", (0.95, 0.95, 0.95), rough=0.5)
M["servo_label_text"] = material("Servo_Label_Text", (0.08, 0.1, 0.25), rough=0.6)
M["horn"] = material("Servo_Horn_Plastic", (0.97, 0.97, 0.95), rough=0.45)


def flat_circle(r, flat, steps=64):
    """A circle of radius r with two flats at y = +-flat (the shape of a hobby motor can)."""
    pts = []
    for i in range(steps):
        a = math.tau * i / steps
        x, y = r * math.cos(a), r * math.sin(a)
        if abs(y) > flat:
            y = math.copysign(flat, y)
            x = math.copysign(math.sqrt(max(r * r - flat * flat, 0)), x) if abs(x) > math.sqrt(max(r * r - flat * flat, 0)) else x
        pts.append((x, y))
    out = []                                         # drop repeated points the clipping made
    for p in pts:
        if not out or (abs(p[0] - out[-1][0]) > 1e-4 or abs(p[1] - out[-1][1]) > 1e-4):
            out.append(p)
    return out


def build_motor():
    """A 130-size hobby motor (20 mm across, 25 mm long) standing on its two leads, shaft up.
    The shaft and propeller turn with the current; swapping the leads reverses the direction."""
    root = empty("Motor", (0, 0, 0), None, kind="motor")
    R, FLAT = 3.94, 2.95                             # 20 mm round, 15 mm across the flats
    zc0, zc1 = 1.7, 3.2                              # plastic end cap (terminal end)
    z1 = 11.1                                        # top of the steel can
    make("Motor_EndCap", bm_prism(flat_circle(R - 0.06, FLAT - 0.05), zc0, zc1), M["motor_cap"], root,
         smooth=True, bevel=0.12, sharp_angle=50)
    make("Motor_Can", bm_prism(flat_circle(R, FLAT), zc1, z1), M["steel"], root, smooth=True, bevel=0.18, sharp_angle=50)
    # crimp ring where the can is rolled over the cap, and the stamped vent slots near the top
    make("Motor_Crimp", bm_prism(flat_circle(R + 0.04, FLAT + 0.04), zc1, zc1 + 0.25), M["steel"], root, smooth=True, sharp_angle=50)
    vents = []
    for sx in (-1, 1):
        for sy in (-1, 1):
            vents.append(bm_box((0.9, 0.08, 0.35), (sx * 1.6, sy * (FLAT + 0.02), z1 - 1.4)))
    make("Motor_Vents", vents, M["motor_dark"], root)
    # top: raised boss, bronze bushing, shaft
    make("Motor_Boss", bm_cyl(1.25, 0.4, (0, 0, z1 + 0.2), segs=40), M["steel"], root, smooth=True, bevel=0.08)
    make("Motor_Bushing", bm_cyl(0.55, 0.3, (0, 0, z1 + 0.55), segs=24), M["bronze"], root, smooth=True)
    make("Motor_TopVents", [bm_box((0.35, 0.7, 0.04), (sx * 2.3, 0, z1 + 0.01)) for sx in (-1, 1)], M["motor_dark"], root)
    rotor = empty("Motor_Rotor", (0, 0, z1 + 0.7), root, role="rotor")
    make("Motor_Shaft", bm_cyl(0.2, 2.2, (0, 0, z1 + 1.6), segs=16), M["lead"], rotor, smooth=True)
    # push-on propeller so the spin is easy to see
    hub_z = z1 + 2.3
    prop = [bm_cyl(0.55, 0.7, (0, 0, hub_z), segs=24), bm_cyl(0.35, 0.25, (0, 0, hub_z + 0.45), segs=20)]
    for i in range(3):
        blade = bmesh.new()
        L, w0, w1 = 3.3, 0.8, 1.3
        outline = [(0.4, -w0 / 2), (L * 0.75, -w1 / 2), (L, -w1 * 0.25), (L, w1 * 0.25), (L * 0.75, w1 / 2), (0.4, w0 / 2)]
        merge(blade, bm_prism(outline, -0.06, 0.06))
        bmesh.ops.rotate(blade, cent=(0, 0, 0), matrix=Matrix.Rotation(math.radians(22), 3, "X"), verts=blade.verts)
        bmesh.ops.rotate(blade, cent=(0, 0, 0), matrix=Matrix.Rotation(i * math.tau / 3, 3, "Z"), verts=blade.verts)
        bmesh.ops.translate(blade, vec=(0, 0, hub_z), verts=blade.verts)
        prop.append(blade)
    make("Motor_Prop", prop, M["prop"], rotor, smooth=True, sharp_angle=30)
    # brass terminal tabs on the end cap, then a red and a black lead bent down into the board
    tabs = [bm_box((0.6, 0.12, 0.9), (sx * 2.2, 0, zc0 - 0.3)) for sx in (-1, 1)]
    make("Motor_Tabs", tabs, M["copper"], root)
    make("Motor_Solder", [bm_sphere(0.2, (sx * 2.2, 0, zc0 - 0.62), segs=12) for sx in (-1, 1)], M["lead"], root, smooth=True)
    for sx, mat, nm in ((-1, M["wire_red"], "Red"), (1, M["wire_black"], "Black")):
        pts = [(sx * 2.2, 0, zc0 - 0.62), (sx * 2.0, 0, 0.75), (sx * 1.0, 0, 0.35), (sx * 1.0, 0, 0.0)]
        make(f"Motor_Lead{nm}", bm_polyline(pts, 0.13), mat, root, smooth=True)
    legs = [bm_box((0.12, 0.12, MOT_LEG_BELOW + 0.1), (x, 0, (0.1 - MOT_LEG_BELOW) / 2)) for x in (-1, 1)]
    make("Motor_Legs", legs, M["lead"], root)
    make("Motor_Plus", [bm_text("+", 0.7, (-2.2, -(FLAT - 0.05) - 0.01, (zc0 + zc1) / 2), rot=(math.pi / 2, 0, 0))], M["post_red"], root)
    empty("Motor_Pos", (-1, 0, 0), root, pin="pos")
    empty("Motor_Neg", (1, 0, 0), root, pin="neg")
    return root


# ================================================================= MICRO SERVO (9 g servo; its cable ends in a 3-pin plug: GND, VCC, SIG)
SV_LEG_BELOW = 1.0


def build_servo():
    """A 9 g micro servo (22.2 x 11.8 x 22.7 mm, tabs 32 mm) standing beside the 3-pin plug its
    brown / red / orange cable ends in. The plug sits on the three pins; the horn turns on the shaft."""
    root = empty("Servo", (0, 0, 0), None, kind="servo")
    W, L = 4.65, 8.74                                 # across (x), along (y)
    y0 = 1.7                                          # near end of the case (the cable end)
    yc = y0 + L / 2
    zb, zm, zt = 1.55, 7.55, 8.94                     # seams: bottom cover | middle | top cover
    g = 0.05
    shells = [bm_box((W, L, zb - g), (0, yc, (zb - g) / 2)),
              bm_box((W, L, zm - zb - g), (0, yc, (zb + zm) / 2)),
              bm_box((W, L, zt - zm), (0, yc, (zm + zt) / 2))]
    make("Servo_Body", shells, M["servo_body"], root, bevel=0.1)
    make("Servo_Seams", [bm_box((W - 0.12, L - 0.12, 0.12), (0, yc, z)) for z in (zb - g / 2, zm - g / 2)], M["motor_dark"], root)
    # mounting tabs with their screw holes and slots
    tz = 6.4
    tabs = []
    for sy in (-1, 1):
        tabs.append(bm_box((W, 1.95, 0.95), (0, yc + sy * (L / 2 + 0.97), tz)))
    make("Servo_Tabs", tabs, M["servo_body"], root, bevel=0.06)
    make("Servo_TabHoles", [bm_cyl(0.42, 0.97, (0, yc + sy * (L / 2 + 1.05), tz), segs=20) for sy in (-1, 1)]
         + [bm_box((0.32, 0.9, 0.97), (0, yc + sy * (L / 2 + 1.55), tz)) for sy in (-1, 1)], M["motor_dark"], root)
    # top: the round gear boss over the output shaft, plus the small idler bump
    sy_shaft = yc + L / 2 - W / 2                      # output shaft centred over the far end
    make("Servo_Boss", bm_cyl(W / 2 - 0.02, 1.55, (0, sy_shaft, zt + 0.77), segs=48), M["servo_body"], root, smooth=True, bevel=0.08)
    make("Servo_Bump", bm_cyl(1.05, 1.55, (0, sy_shaft - 2.2, zt + 0.77), segs=32), M["servo_body"], root, smooth=True, bevel=0.06)
    make("Servo_Spline", bm_cyl(0.48, 0.55, (0, sy_shaft, zt + 1.8), segs=24), M["horn"], root, smooth=True)
    # stick-on label on both wide faces
    for sx in (-1, 1):
        rot = (math.pi / 2, 0, sx * math.pi / 2)
        make(f"Servo_Label{'R' if sx > 0 else 'L'}", bm_box((0.02, L - 1.2, 3.0), (sx * (W / 2 + 0.01), yc, (zb + zm) / 2 + 0.2)),
             M["servo_label"], root)
        make(f"Servo_Text{'R' if sx > 0 else 'L'}",
             [bm_text("MICRO SERVO", 0.62, (sx * (W / 2 + 0.03), yc, (zb + zm) / 2 + 0.75), rot=rot),
              bm_text("9g", 0.95, (sx * (W / 2 + 0.03), yc, (zb + zm) / 2 - 0.45), rot=rot)], M["servo_label_text"], root)
    # horn: a white two-arm horn with its little holes, on the splined shaft
    hz = zt + 2.15
    horn = empty("Servo_Horn", (0, sy_shaft, hz), root, role="horn")
    arms = [bm_cyl(1.3, 0.75, (0, sy_shaft, hz - 0.05), segs=32)]
    for direction, length in ((1, 6.2), (-1, 4.2)):
        arc = [(length + 0.55 * math.sin(math.pi * i / 10), -0.55 * math.cos(math.pi * i / 10)) for i in range(1, 10)]
        pts = [(0.0, -1.0), (length, -0.55)] + arc + [(length, 0.55), (0.0, 1.0)]
        bm = bm_prism([(direction * x, y) for x, y in pts] if direction > 0 else [(direction * x, y) for x, y in reversed(pts)], -0.25, 0.25)
        bmesh.ops.translate(bm, vec=(0, sy_shaft, hz + 0.05), verts=bm.verts)
        arms.append(bm)
    make("Servo_HornArms", arms, M["horn"], horn, smooth=True, sharp_angle=40)
    holes = [bm_cyl(0.19, 0.06, (d * x, sy_shaft, hz + 0.31), segs=12) for d, n in ((1, 6), (-1, 4)) for x in [1.4 + i * 0.95 for i in range(n)]]
    holes.append(bm_cyl(0.42, 0.06, (0, sy_shaft, hz + 0.31), segs=20))
    make("Servo_HornHoles", holes, M["motor_dark"], horn)
    # the cable: brown (GND), red (+5 V), orange (signal) leaving the near end, into a black plug on the pins
    for i, (mat, nm) in enumerate(((M["wire_brown"], "Brown"), (M["wire_red"], "Red"), (M["wire_orange"], "Orange"))):
        o = i - 1
        pts = [(o * 0.36, y0 + 0.3, 1.0), (o * 0.36, y0 - 0.25, 1.0), (o * 0.45, y0 - 0.85, 1.5),
               (o * 0.8, 0.75, 2.55), (o * 1.0, 0.2, 2.8), (o * 1.0, 0.0, 2.5)]
        make(f"Servo_Wire{nm}", bm_polyline(pts, 0.17), mat, root, smooth=True)
    make("Servo_Plug", bm_box((3.0, 1.0, 2.5), (0, 0, 1.25)), M["post_black"], root, bevel=0.06)
    make("Servo_PlugWindows", [bm_box((0.35, 0.04, 0.6), (x, -0.51, 1.6)) for x in (-1, 0, 1)], M["motor_dark"], root)
    legs = [bm_box((0.16, 0.16, SV_LEG_BELOW + 0.1), (x, 0, (0.1 - SV_LEG_BELOW) / 2)) for x in (-1, 0, 1)]
    make("Servo_Legs", legs, M["lead"], root)
    for name, x in (("gnd", -1), ("vcc", 0), ("sig", 1)):
        empty(f"Servo_{name}", (x, 0, 0), root, pin=name)
    return root


bb_root, bb_layout = build_breadboard()
parts = {
    "breadboard": bb_root,
    "battery": build_battery(),
    "led": build_led(),
    "resistor": build_resistor(),
    "switch": build_switch(),
    "ic14": build_dip(14),
    "ic16": build_dip(16),
    "sevenseg": build_sevenseg(),
    "dipswitch": build_dipswitch(4, M["dip_body_blue"], "dipswitch"),
    "dipswitch8": build_dipswitch(8, M["dip_body"], "dipswitch8"),
    "supply": build_supply(),
    "isource": build_isource(),
    "capacitor": build_capacitor(),
    "diode": build_diode(),
    "pushbutton": build_pushbutton(),
    "pot": build_pot(),
    "buzzer": build_buzzer(),
    "npn": build_transistor("npn"),
    "pnp": build_transistor("pnp"),
    "motor": build_motor(),
    "servo": build_servo(),
}
bpy.context.view_layer.update()


def hierarchy(root):
    return [root] + list(root.children_recursive)


# ================================================================= export
for key, root in parts.items():
    for ob in bpy.context.view_layer.objects:
        ob.select_set(False)
    for ob in hierarchy(root):
        ob.select_set(True)
    bpy.context.view_layer.objects.active = root
    path = os.path.join(OUT_MODELS, f"{key}.glb")
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True,
                              export_apply=True, export_yup=True, export_extras=True)
    print(f"[parts] exported {path}")

meta = {
    "units": "1 unit = 2.54 mm (one breadboard hole pitch)",
    "breadboard": bb_layout,
    "legBelow": {"led": LED_LEG_BELOW, "resistor": RES_LEG_BELOW, "switch": SW_LEG_BELOW, "battery": 0, "breadboard": 0,
                 "ic14": IC_LEG_BELOW, "ic16": IC_LEG_BELOW, "sevenseg": SEG_LEG_BELOW, "supply": 0,
                 "isource": 0, "capacitor": CAP_LEG_BELOW, "diode": RES_LEG_BELOW, "pushbutton": SW_LEG_BELOW,
                 "pot": SW_LEG_BELOW, "buzzer": SW_LEG_BELOW, "dipswitch": IC_LEG_BELOW, "dipswitch8": IC_LEG_BELOW,
                 "npn": TR_LEG_BELOW, "pnp": TR_LEG_BELOW, "motor": MOT_LEG_BELOW, "servo": SV_LEG_BELOW},
}
with open(os.path.join(OUT_MODELS, "parts.json"), "w") as f:
    json.dump(meta, f, indent=1)
print("[parts] wrote parts.json")


# ================================================================= thumbnails
def set_engine():
    for eng in ("BLENDER_EEVEE", "BLENDER_EEVEE_NEXT", "CYCLES"):
        try:
            scene.render.engine = eng
            return eng
        except TypeError:
            continue
    return scene.render.engine


try:
    eng = set_engine()
    if eng == "CYCLES":
        scene.cycles.samples = 32
    scene.render.resolution_x = 320
    scene.render.resolution_y = 240
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    world = scene.world or bpy.data.worlds.new("World")
    scene.world = world
    try:
        world.use_nodes = True
    except Exception:
        pass
    bg = next((n for n in world.node_tree.nodes if n.type == "BACKGROUND"), None)
    if bg:
        bg.inputs[0].default_value = (0.8, 0.85, 0.9, 1)
        bg.inputs[1].default_value = 1.0

    def area(name, energy, loc, rot, size, color=(1, 1, 1)):
        lamp = bpy.data.objects.new(name, bpy.data.lights.new(name, "AREA"))
        lamp.data.energy = energy
        lamp.data.size = size
        lamp.data.color = color
        lamp.location = loc
        lamp.rotation_euler = rot
        coll.objects.link(lamp)
        return lamp

    cam = bpy.data.objects.new("ThumbCam", bpy.data.cameras.new("ThumbCam"))
    cam.data.type = "ORTHO"
    coll.objects.link(cam)
    scene.camera = cam
    lights = []

    for key, root in parts.items():
        for other in parts.values():
            for ob in hierarchy(other):
                ob.hide_render = other is not root
        pts = []
        for ob in hierarchy(root):
            if ob.type == "MESH":
                pts += [ob.matrix_world @ Vector(c) for c in ob.bound_box]
        lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
        hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
        center = (lo + hi) / 2
        size = (hi - lo).length
        for lamp in lights:
            bpy.data.objects.remove(lamp, do_unlink=True)
        lights = [area("Key", 40 * size * size, center + Vector((1, -1.2, 1.6)) * size, (math.radians(40), 0, math.radians(40)), size),
                  area("Fill", 15 * size * size, center + Vector((-1.4, -0.4, 0.8)) * size, (math.radians(60), 0, math.radians(-70)), size, (0.85, 0.92, 1))]
        direction = Vector((0.55, -1.0, 0.8)).normalized()
        cam.location = center + direction * size * 3
        cam.rotation_euler = (center - cam.location).to_track_quat("-Z", "Y").to_euler()
        cam.data.ortho_scale = size * 1.2
        cam.data.clip_end = size * 10
        scene.render.filepath = os.path.join(OUT_THUMBS, f"{key}.png")
        bpy.ops.render.render(write_still=True)
        print(f"[parts] rendered thumbnail {scene.render.filepath} with {eng}")
    for other in parts.values():
        for ob in hierarchy(other):
            ob.hide_render = False
except Exception as exc:  # thumbnails are a nice-to-have
    import traceback
    traceback.print_exc()
    print(f"[parts] thumbnail rendering skipped: {exc!r}")

# lay the parts out side by side in the .blend so they are easy to look at / edit
parts["battery"].location = (-40, 0, 0)
parts["led"].location = (-4, -16, 0)
parts["resistor"].location = (2, -16, 0)
parts["switch"].location = (8, -16, 0)
parts["ic14"].location = (-6, -26, 0)
parts["ic16"].location = (4, -26, 0)
parts["sevenseg"].location = (14, -26, 0)
parts["supply"].location = (-40, -26, 0)
parts["isource"].location = (-40, -40, 0)
parts["capacitor"].location = (-4, -36, 0)
parts["diode"].location = (2, -36, 0)
parts["pushbutton"].location = (8, -36, 0)
parts["pot"].location = (14, -36, 0)
parts["buzzer"].location = (20, -36, 0)
parts["dipswitch"].location = (26, -36, 0)
parts["dipswitch8"].location = (36, -36, 0)
parts["npn"].location = (26, -48, 0)
parts["pnp"].location = (31, -48, 0)
parts["motor"].location = (38, -48, 0)
parts["servo"].location = (48, -48, 0)
bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
print(f"[parts] saved {OUT_BLEND}")
print("[parts] done")
