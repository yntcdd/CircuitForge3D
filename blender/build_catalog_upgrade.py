"""High-detail visual upgrade for the catalogue parts that shipped as generic placeholders.

Run (rebuilds every upgraded model + its thumbnail):
    blender -b --factory-startup --python blender/build_catalog_upgrade.py
Only a few:
    blender -b --factory-startup --python blender/build_catalog_upgrade.py -- --only=inductor,transformer --no-thumbs
"""
import json
import math
import os
import sys

import bpy
import bmesh
from mathutils import Euler, Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
PROJECT = os.path.dirname(HERE)
OUT_MODELS = os.path.join(PROJECT, "web", "assets", "models")
OUT_THUMBS = os.path.join(PROJECT, "web", "assets", "thumbs")
SPECS = json.load(open(os.path.join(HERE, "catalog_specs.json"), encoding="utf-8"))
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ONLY = next((set(a.split("=", 1)[1].split(",")) for a in ARGS if a.startswith("--only=")), None)
NO_THUMBS = "--no-thumbs" in ARGS
NO_EXPORT = "--no-export" in ARGS

for ob in list(bpy.data.objects):
    bpy.data.objects.remove(ob, do_unlink=True)
scene = bpy.context.scene
coll = scene.collection


# ================================================================== materials + primitives
def set_input(node, name, value):
    if name in node.inputs:
        node.inputs[name].default_value = value


def material(name, color, metallic=0.0, rough=0.5, coat=0.0, transmission=0.0, emit=None, emit_strength=1.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    try:
        m.use_nodes = True
    except Exception:
        pass
    bsdf = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    set_input(bsdf, "Base Color", (*color, 1.0))
    set_input(bsdf, "Metallic", metallic)
    set_input(bsdf, "Roughness", rough)
    set_input(bsdf, "Coat Weight", coat)
    set_input(bsdf, "Transmission Weight", transmission)
    if emit:
        set_input(bsdf, "Emission Color", (*emit, 1.0))
        set_input(bsdf, "Emission Strength", emit_strength)
    m.diffuse_color = (*color, 1.0)
    return m


M = {
    "pcb_blue": material("Up_PCB_Blue", (0.025, 0.16, 0.48), rough=0.34, coat=0.45),
    "pcb_dark": material("Up_PCB_Dark", (0.025, 0.03, 0.04), rough=0.38, coat=0.35),
    "pcb_green": material("Up_PCB_Green", (0.03, 0.30, 0.15), rough=0.36, coat=0.35),
    "pcb_teal": material("Up_PCB_Teal", (0.02, 0.32, 0.33), rough=0.36, coat=0.4),
    "pcb_red": material("Up_PCB_Red", (0.42, 0.04, 0.035), rough=0.38, coat=0.4),
    "pcb_purple": material("Up_PCB_Purple", (0.16, 0.07, 0.36), rough=0.36, coat=0.35),
    "pcb_black": material("Up_PCB_Black", (0.018, 0.024, 0.032), rough=0.32, coat=0.5),
    "pcb_yellow": material("Up_PCB_Yellow", (0.58, 0.42, 0.12), rough=0.5),
    "gold": material("Up_Gold", (0.9, 0.68, 0.25), metallic=1.0, rough=0.25),
    "gold_dark": material("Up_GoldDark", (0.65, 0.47, 0.16), metallic=1.0, rough=0.32),
    "tin": material("Up_Tin", (0.78, 0.79, 0.82), metallic=1.0, rough=0.24),
    "steel": material("Up_Steel", (0.62, 0.64, 0.68), metallic=0.92, rough=0.32),
    "steel_dark": material("Up_SteelDark", (0.2, 0.22, 0.25), metallic=0.85, rough=0.36),
    "aluminium": material("Up_Aluminium", (0.78, 0.8, 0.83), metallic=0.95, rough=0.26),
    "copper": material("Up_Copper", (0.82, 0.42, 0.18), metallic=1.0, rough=0.24),
    "copper_dark": material("Up_CopperDark", (0.52, 0.25, 0.09), metallic=1.0, rough=0.32),
    "black": material("Up_Black", (0.028, 0.03, 0.036), rough=0.42),
    "black_gloss": material("Up_BlackGloss", (0.02, 0.022, 0.028), rough=0.2, coat=0.6),
    "carbon": material("Up_Carbon", (0.09, 0.09, 0.10), rough=0.5),
    "white": material("Up_White", (0.92, 0.92, 0.9), rough=0.38, coat=0.25),
    "white_matte": material("Up_WhiteMatte", (0.86, 0.86, 0.82), rough=0.62),
    "cream": material("Up_Cream", (0.9, 0.86, 0.72), rough=0.5),
    "silk": material("Up_Silk", (0.94, 0.95, 0.97), rough=0.55),
    "silk_dim": material("Up_SilkDim", (0.62, 0.68, 0.75), rough=0.6),
    "red": material("Up_Red", (0.8, 0.06, 0.04), rough=0.36, coat=0.25),
    "green": material("Up_Green", (0.06, 0.52, 0.18), rough=0.38, coat=0.25),
    "blue": material("Up_Blue", (0.06, 0.25, 0.78), rough=0.36, coat=0.25),
    "yellow": material("Up_Yellow", (0.92, 0.72, 0.08), rough=0.38, coat=0.25),
    "orange": material("Up_Orange", (0.92, 0.42, 0.07), rough=0.38, coat=0.25),
    "pot_blue": material("Up_PotBlue", (0.06, 0.24, 0.66), rough=0.35, coat=0.35),
    "pot_orange": material("Up_PotOrange", (0.78, 0.3, 0.06), rough=0.38, coat=0.3),
    "green_term": material("Up_TerminalGreen", (0.05, 0.36, 0.17), rough=0.45),
    "blue_term": material("Up_TerminalBlue", (0.06, 0.2, 0.55), rough=0.45),
    "glass": material("Up_Glass", (0.88, 0.93, 0.95), rough=0.05, transmission=0.92, coat=0.6),
    "lens_clear": material("Up_LensClear", (0.86, 0.9, 0.95), rough=0.08, transmission=0.75, coat=0.8),
    "lens_red": material("Up_LensRed", (0.8, 0.03, 0.02), rough=0.12, transmission=0.35, coat=0.5, emit=(0.5, 0.02, 0.01), emit_strength=0.25),
    "lens_ir": material("Up_LensIR", (0.24, 0.06, 0.32), rough=0.16, transmission=0.25, coat=0.5),
    "lens_rgb": material("Up_LensRGB", (0.88, 0.88, 0.92), rough=0.08, transmission=0.65, coat=0.7),
    "lens_white": material("Up_LensWhite", (0.94, 0.95, 0.96), rough=0.1, transmission=0.55, coat=0.6),
    "ceramic": material("Up_Ceramic", (0.86, 0.44, 0.08), rough=0.28, coat=0.5),
    "ldr_face": material("Up_LdrFace", (0.9, 0.86, 0.76), rough=0.55),
    "ldr_trace": material("Up_LdrTrace", (0.42, 0.2, 0.08), rough=0.6),
    "therm_blue": material("Up_ThermBlue", (0.04, 0.14, 0.36), rough=0.2, coat=0.65),
    "ferrite": material("Up_Ferrite", (0.12, 0.13, 0.15), rough=0.62),
    "ferrite_dark": material("Up_FerriteDark", (0.055, 0.06, 0.07), rough=0.66),
    "screen": material("Display_Screen", (0.015, 0.02, 0.028), rough=0.16, coat=0.5),
    "bezel": material("Up_Bezel", (0.045, 0.05, 0.06), rough=0.34, coat=0.35),
    "bezel_silver": material("Up_BezelSilver", (0.56, 0.58, 0.62), metallic=0.85, rough=0.34),
    "lcd_blue": material("Up_LcdBlue", (0.02, 0.22, 0.52), rough=0.34, coat=0.45),
    "lcd_white": material("Up_LcdSilk", (0.9, 0.94, 0.98), rough=0.55),
    "neo_pcb": material("NeoPixel_StripMat", (0.03, 0.035, 0.04), rough=0.45),
    "neo_led": material("NeoPixel_LED", (0.95, 0.95, 0.9), rough=0.25, emit=(0.8, 0.75, 0.5), emit_strength=0.2),
    "rubber": material("Up_Rubber", (0.045, 0.048, 0.055), rough=0.8),
    "brass": material("Up_Brass", (0.82, 0.62, 0.24), metallic=0.9, rough=0.3),
    "edison": material("Up_Edison", (0.34, 0.36, 0.4), metallic=0.85, rough=0.38),
    "screen_glass": material("Up_ScreenGlass", (0.01, 0.01, 0.015), rough=0.05, coat=0.9),
    "flower": material("Up_Marker", (0.88, 0.72, 0.3), rough=0.35, coat=0.2),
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
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r, radius2=r if r2 is None else r2, depth=depth)
    if axis == "X":
        bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Euler((0, math.radians(90), 0)).to_matrix(), verts=bm.verts)
    elif axis == "Y":
        bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Euler((math.radians(90), 0, 0)).to_matrix(), verts=bm.verts)
    bmesh.ops.translate(bm, vec=Vector(loc), verts=bm.verts)
    return bm


def bm_sphere(r, loc, segs=22, scale=None, top_half=False):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=max(8, segs // 2), radius=r)
    if top_half:
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -1e-4], context="VERTS")
    if scale:
        bmesh.ops.scale(bm, vec=Vector(scale), verts=bm.verts)
    bmesh.ops.translate(bm, vec=Vector(loc), verts=bm.verts)
    return bm


def bm_rod(p0, p1, r, segs=10, square=False):
    p0, p1 = Vector(p0), Vector(p1)
    d = p1 - p0
    if d.length < 1e-6:
        return bm_sphere(r, p0, 8)
    bm = bmesh.new()
    if square:
        bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.scale(bm, vec=Vector((r * 2, r * 2, d.length)), verts=bm.verts)
    else:
        bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r, radius2=r, depth=d.length)
    q = Vector((0, 0, 1)).rotation_difference(d.normalized())
    bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=q.to_matrix(), verts=bm.verts)
    bmesh.ops.translate(bm, vec=(p0 + p1) / 2, verts=bm.verts)
    return bm


def bm_polyline(points, r, segs=10, square=False):
    bm = bmesh.new()
    for a, b in zip(points, points[1:]):
        merge(bm, bm_rod(a, b, r, segs=segs, square=square))
    for p in points[1:-1]:
        merge(bm, bm_box((r * 2, r * 2, r * 2), p) if square else bm_sphere(r, p, 8))
    return bm


def bm_ring(radius, tube, center, axis="Z", segs=28):
    cx, cy, cz = center
    bm = bmesh.new()
    pts = []
    for i in range(segs):
        a = math.tau * i / segs
        if axis == "Z":
            pts.append((cx + radius * math.cos(a), cy + radius * math.sin(a), cz))
        elif axis == "Y":
            pts.append((cx + radius * math.cos(a), cy, cz + radius * math.sin(a)))
        else:
            pts.append((cx, cy + radius * math.cos(a), cz + radius * math.sin(a)))
    for i in range(segs):
        merge(bm, bm_rod(pts[i], pts[(i + 1) % segs], tube, segs=8))
        merge(bm, bm_sphere(tube, pts[i], 8))
    return bm


def bm_helix(radius, z0, z1, turns, tube, center=(0, 0), steps=None, segs=6):
    cx, cy = center
    steps = steps or max(12, int(turns * 22))
    bm = bmesh.new()
    pts = []
    for i in range(steps + 1):
        t = i / steps
        a = math.tau * turns * t
        pts.append((cx + radius * math.cos(a), cy + radius * math.sin(a), z0 + (z1 - z0) * t))
    for a, b in zip(pts, pts[1:]):
        merge(bm, bm_rod(a, b, tube, segs=segs))
    return bm


def bm_text(body, size, loc, rot=(0, 0, 0), extrude=0.008, align="CENTER"):
    cu = bpy.data.curves.new("txt", "FONT")
    cu.body = str(body)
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
    bm = bmesh.new()
    vs = [bm.verts.new((x, y, z0)) for x, y in points]
    f = bm.faces.new(vs)
    ext = bmesh.ops.extrude_face_region(bm, geom=[f])
    top = [e for e in ext["geom"] if isinstance(e, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, vec=(0, 0, z1 - z0), verts=top)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def bm_round_rect(w, d, r=0.3, z0=0.0, z1=0.2, steps=5):
    pts = []
    for cx, cy, a0 in ((w / 2 - r, d / 2 - r, 0), (-w / 2 + r, d / 2 - r, 90), (-w / 2 + r, -d / 2 + r, 180), (w / 2 - r, -d / 2 + r, 270)):
        for i in range(steps + 1):
            a = math.radians(a0 + 90 * i / steps)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return bm_prism(pts, z0, z1)


def make_obj(root, name, pieces, mat, smooth=False, bevel=0.0, sharp_angle=38):
    bm = bmesh.new()
    for p in pieces if isinstance(pieces, list) else [pieces]:
        merge(bm, p)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    coll.objects.link(ob)
    ob.parent = root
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


def empty(name, loc=(0, 0, 0)):
    ob = bpy.data.objects.new(name, None)
    ob.empty_display_type = "SPHERE"
    ob.empty_display_size = 0.2
    coll.objects.link(ob)
    ob.location = Vector(loc)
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


def remove_obj(ob):
    if ob is None:
        return
    for c in list(ob.children_recursive):
        bpy.data.objects.remove(c, do_unlink=True)
    bpy.data.objects.remove(ob, do_unlink=True)


CURRENT_ROOT = None


def new_root(key, pins=None):
    spec = SPECS[key]
    name = spec["roots"][0]
    kind = spec["kinds"][0] if spec["kinds"] else key
    remove_obj(bpy.data.objects.get(name))
    root = empty(name, (0, 0, 0))
    root["kind"] = kind
    if pins is None:
        pins = {p: (v[0], -v[1], v[2]) for p, v in spec["pins"].items()}
    for p, loc in pins.items():
        pin_empty(f"{name}_{p}", loc, root, p)
    return root


def spec_blender_pins(key):
    return {p: (v[0], -v[1], v[2]) for p, v in SPECS[key]["pins"].items()}


# ================================================================== shared detail builders
def pcb(root, name, cx, cy, w, d, ztop, thick=0.22, mat=None, bevel=0.12, holes=False, hole_inset=0.5, hole_mat=None):
    make_obj(root, name + "_PCB", bm_box((w, d, thick), (cx, cy, ztop - thick / 2)), mat or M["pcb_blue"], bevel=bevel)
    if holes:
        ring_mat = hole_mat or M["gold"]
        outer, inner, holes_l = [], [], []
        for sx in (-1, 1):
            for sy in (-1, 1):
                x, y = cx + sx * (w / 2 - hole_inset), cy + sy * (d / 2 - hole_inset)
                holes_l.append(bm_cyl(0.3, 0.035, (x, y, ztop + 0.018), segs=18))
                outer.append(bm_cyl(0.17, 0.045, (x, y, ztop + 0.03), segs=14))
        make_obj(root, name + "_MountGold", holes_l, ring_mat, smooth=True)
        make_obj(root, name + "_MountHoles", outer, M["pcb_black"] if mat != M["pcb_black"] else M["gold"], smooth=False)
    return ztop


def header(root, name, xs, y=0.0, ztop=1.75, leg_bottom=0.0, block_mat=None, pin_mat=None, block_h=0.42, pin_h=0.55,
           block_d=0.66, block_w=None, pin_r=0.12, start_mat=None):
    if not xs:
        return
    xs = list(xs)
    lo, hi = min(xs), max(xs)
    cx = (lo + hi) / 2
    make_obj(root, name + "_HeaderBlock", bm_box((block_w or (hi - lo + 0.72), block_d, block_h), (cx, y, ztop + block_h / 2)),
             block_mat or M["black"], bevel=0.045)
    legs, posts = [], []
    for x in xs:
        legs.append(bm_box((pin_r * 2, pin_r * 2, ztop), (x, y, ztop / 2 + leg_bottom / 2)))
        posts.append(bm_box((pin_r * 1.75, pin_r * 1.75, pin_h), (x, y, ztop + block_h + pin_h / 2)))
    make_obj(root, name + "_HeaderLegs", legs, pin_mat or M["gold"])
    make_obj(root, name + "_HeaderPosts", posts, pin_mat or M["gold"])


def mount_screw(root, name, x, y, ztop, r=0.3, mat=None):
    make_obj(root, name, [bm_cyl(r, 0.06, (x, y, ztop + 0.03), segs=18), bm_box((r * 1.25, 0.08, 0.035), (x, y, ztop + 0.07))],
             mat or M["tin"], bevel=0.02)


def smd_chip(root, name, x, y, ztop, w=0.9, d=0.9, h=0.2, mat=None, pins=8, rot=0.0):
    parts = [bm_box((w, d, h), (0, 0, h / 2))]
    legs = []
    for s in (-1, 1):
        n = max(2, pins // 2)
        for i in range(n):
            yy = (i - (n - 1) / 2) * (d * 0.72 / max(1, n - 1))
            legs.append(bm_box((0.16, 0.09, 0.045), (s * (w / 2 + 0.07), yy, 0.035)))
    make_obj(root, name + "_Body", parts, mat or M["black"], bevel=0.05)
    make_obj(root, name + "_Legs", legs, M["tin"])
    obj = bpy.data.objects[name + "_Body"]
    # the tiny legs are separate world coordinates around origin; move both to x,y,ztop
    for nm in (name + "_Body", name + "_Legs"):
        ob = bpy.data.objects.get(nm)
        if ob:
            ob.location = (x, y, ztop)


def mini_led(root, name, x, y, ztop, color_mat, r=0.22, h=0.34):
    make_obj(root, name, [bm_cyl(r, h, (x, y, ztop + h / 2), segs=16), bm_sphere(r, (x, y, ztop + h + r * 0.25), 16, top_half=True)],
             color_mat, smooth=True, bevel=0.02)


def mini_cap(root, name, x, y, ztop, r=0.36, h=0.8, body_mat=None):
    make_obj(root, name + "_Body", bm_cyl(r, h, (x, y, ztop + h / 2), segs=20), body_mat or M["blue"], smooth=True, bevel=0.04)
    make_obj(root, name + "_Top", [bm_cyl(r * 0.94, 0.06, (x, y, ztop + h + 0.02), segs=20), bm_box((r * 0.55, 0.05, 0.045), (x - r * 0.42, y, ztop + h + 0.06))], M["tin"])


def trim_pot(root, name, x, y, ztop, mat=None, size=0.74):
    make_obj(root, name + "_Body", bm_box((size, size, 0.42), (x, y, ztop + 0.21)), mat or M["pot_blue"], bevel=0.08)
    make_obj(root, name + "_Rotor", [bm_cyl(size * 0.29, 0.09, (x, y, ztop + 0.46), segs=18), bm_box((size * 0.42, 0.075, 0.05), (x, y, ztop + 0.51))], M["tin"])


def gold_trace(root, name, pts, ztop, r=0.045, mat=None):
    p3 = [(x, y, ztop + 0.02) for x, y in pts]
    make_obj(root, name, bm_polyline(p3, r, segs=6, square=True), mat or M["gold"])


def meander(x0, y0, x1, y1, teeth, amp):
    """A simple zig-zag antenna trace between two points."""
    out = []
    for i in range(teeth * 2 + 1):
        t = i / (teeth * 2)
        x = x0 + (x1 - x0) * t
        y = y0 + (amp if i % 2 else -amp) * (0 if i in (0, teeth * 2) else 1)
        out.append((x, y))
    return out


def module(key, w=None, d=4.2, mat=None, label=None, ztop=2.0, holes=True, label_size=0.36, build_header=True, label_y=None):
    global CURRENT_ROOT
    if CURRENT_ROOT is not None:
        root, CURRENT_ROOT = CURRENT_ROOT, None
        # make sure the root still belongs to this key (same canonical name)
        if root.name != SPECS[key]["roots"][0]:
            root = new_root(key)
    else:
        root = new_root(key)
    pins = SPECS[key]["pins"]
    xs = [v[0] for v in pins.values()]
    cx = (min(xs) + max(xs)) / 2
    w = w or max(4.2, max(xs) - min(xs) + 2.5)
    pcb(root, key, cx, 0, w, d, ztop, mat=mat or M["pcb_blue"], holes=holes, hole_inset=0.42)
    if build_header:
        header(root, key, xs, y=0.0, ztop=ztop)
    if label:
        make_obj(root, key + "_Label", bm_text(label, label_size, (cx, label_y if label_y is not None else d / 2 - 0.55, ztop + 0.022), extrude=0.006), M["silk"])
    return root, cx, w, d, ztop, xs


# ================================================================== passives / discrete
def build_inductor(root):
    # radial drum inductor: ferrite drum, visible copper winding, labelled top
    make_obj(root, "Ind_Base", bm_cyl(1.28, 0.34, (0, 0, 1.36), segs=34), M["ferrite_dark"], smooth=True, bevel=0.06)
    make_obj(root, "Ind_Drum", bm_cyl(0.98, 1.55, (0, 0, 2.32), segs=34), M["ferrite"], smooth=True, bevel=0.1)
    coil = bm_helix(1.04, 1.62, 3.02, 4.2, 0.085, steps=90)
    make_obj(root, "Ind_Coil", coil, M["copper"], smooth=True)
    make_obj(root, "Ind_Lid", [bm_cyl(0.86, 0.16, (0, 0, 3.22), segs=30), bm_box((0.5, 0.5, 0.05), (0.0, -0.66, 3.2))], M["ferrite_dark"], smooth=True)
    make_obj(root, "Ind_Label", bm_text("100", 0.42, (0, 0.04, 3.37), extrude=0.006), M["silk"])
    leads = [bm_rod((0, 0.86, 2.0), (0, 0.86, 0.55), 0.11), bm_rod((-0.9, 0.0, 2.3), (-0.9, 0.0, 0.45), 0.11),
             bm_rod((0.9, 0.0, 2.3), (0.9, 0.0, 0.45), 0.11)]
    make_obj(root, "Ind_Leads", leads, M["copper"], smooth=True)
    make_obj(root, "Ind_Legs", [bm_rod((-1.0, 0, 0.5), (-1.0, 0, 0), 0.12), bm_rod((1.0, 0, 0.5), (1.0, 0, 0), 0.12)], M["tin"], smooth=True)


def build_transformer(root):
    # laminated EI core with copper windings on both legs, black bobbins and brass terminals
    cy_core = 0.95                         # laminated core sits behind the windings
    for sx in (-1, 1):
        for i in range(5):
            y = cy_core - 1.25 + i * 0.5
            make_obj(root, f"Tr_Lam{sx}_{i}", bm_box((1.15, 0.44, 4.15), (sx * 1.86, y, 3.25)), M["steel"] if i % 2 else M["steel_dark"], bevel=0.035)
    for sz in (-1, 1):
        for i in range(5):
            y = cy_core - 1.25 + i * 0.5
            make_obj(root, f"Tr_Yoke{sz}_{i}", bm_box((3.7, 0.44, 0.58), (0, y, 3.25 + sz * 1.66)), M["steel"] if i % 2 else M["steel_dark"], bevel=0.035)
    make_obj(root, "Tr_Center", [bm_box((0.72, 2.45, 3.5), (0, cy_core, 3.25))], M["steel_dark"], bevel=0.06)
    cy = -0.82                             # coils and bobbins stand proud in front of the core
    for sx, rad in ((-1, 1.04), (1, 0.88)):
        cx = sx * 1.06
        make_obj(root, f"Tr_Bobbin{sx}", [bm_box((rad * 2.15, 2.45, 0.28), (cx, cy, 2.48)), bm_box((rad * 2.15, 2.45, 0.28), (cx, cy, 4.12)),
                                           bm_box((rad * 0.85, 2.2, 3.4), (cx, cy + 0.05, 3.3))], M["black"], bevel=0.05)
        make_obj(root, f"Tr_Coil{sx}", bm_cyl(rad, 1.33, (cx, cy, 3.3), segs=34), M["copper"], smooth=True)
        ridges = [bm_ring(rad * 1.015, 0.075, (cx, cy, 2.72 + k * 0.19), axis="Z", segs=26) for k in range(7)]
        make_obj(root, f"Tr_Wind{sx}", ridges, M["copper_dark"], smooth=True)
        make_obj(root, f"Tr_Tape{sx}", bm_box((rad * 0.55, 2.46, 0.42), (cx, cy, 3.32)), M["yellow"] if sx < 0 else M["black_gloss"], bevel=0.04)
    make_obj(root, "Tr_Terms", [bm_box((0.42, 0.5, 0.55), (x, -0.3, 1.2)) for x in (-2, -1, 1, 2)], M["brass"], bevel=0.05)
    for x in (-2, -1, 1, 2):
        make_obj(root, f"Tr_Leg{x}", bm_rod((x, 0, 1.05), (x, 0, 0), 0.13), M["tin"], smooth=True)
    wires = [bm_polyline([(-1.7, -0.4, 1.4), (-2, -0.4, 1.5), (-2, 0, 1.4)], 0.06), bm_polyline([(1.7, -0.4, 1.4), (2, -0.4, 1.5), (2, 0, 1.4)], 0.06)]
    make_obj(root, "Tr_Leads", wires, M["copper"], smooth=True)


def build_crystal(root):
    # HC-49S metal can: stadium prism with rolled base flange, marked top, two wire leads
    make_obj(root, "Xtal_Can", bm_box((2.95, 1.45, 1.12), (0, 0, 2.62)), M["tin"], bevel=0.62)
    make_obj(root, "Xtal_Flange", bm_box((3.25, 1.72, 0.22), (0, 0, 2.0)), M["aluminium"], bevel=0.1)
    make_obj(root, "Xtal_Band", bm_box((0.11, 1.48, 1.13), (0, 0, 2.63)), M["steel"], bevel=0.02)
    make_obj(root, "Xtal_Text", bm_text("16.000", 0.36, (0, 0.0, 3.185), extrude=0.005), M["steel_dark"])
    make_obj(root, "Xtal_Leads", [bm_rod((-1, 0, 1.95), (-1, 0, 0.35), 0.11), bm_rod((1, 0, 1.95), (1, 0, 0.35), 0.11),
                                    bm_rod((-1, 0, 0.35), (-1, 0, 0), 0.12), bm_rod((1, 0, 0.35), (1, 0, 0), 0.12)], M["tin"], smooth=True)


def build_ceramic(root):
    make_obj(root, "Ceramic_Disc", bm_cyl(1.3, 0.46, (0, 0, 2.22), segs=36), M["ceramic"], smooth=True, bevel=0.12)
    make_obj(root, "Ceramic_Label", bm_text("104", 0.42, (0, 0.02, 2.465), extrude=0.005), M["silk"])
    make_obj(root, "Ceramic_Leads", [bm_rod((-1, 0, 2.0), (-1, 0, 0.25), 0.12), bm_rod((1, 0, 2.0), (1, 0, 0.25), 0.12),
                                      bm_rod((-1, 0, 0.25), (-1, 0, 0), 0.12), bm_rod((1, 0, 0.25), (1, 0, 0), 0.12)], M["tin"], smooth=True)


def build_ldr(root):
    make_obj(root, "LDR_Base", bm_cyl(1.7, 0.28, (0, 0, 1.96), segs=36), M["orange"], smooth=True, bevel=0.06)
    make_obj(root, "LDR_Disc", bm_cyl(1.62, 0.24, (0, 0, 2.2), segs=36), M["ldr_face"], smooth=True, bevel=0.05)
    pts = []
    n = 6
    for i in range(n):
        x = -1.15 + i * 0.46
        pts += [(x, -0.82), (x, 0.82)] if i == 0 else [(x - 0.23, 0.82 if i % 2 else -0.82), (x, -0.82 if i % 2 else 0.82)]
    # serpentine: build the polyline properly
    pts = [(-1.2, -0.86), (-1.2, 0.86)]
    for i in range(1, 6):
        x = -1.2 + i * 0.48
        pts += [(x, 0.86 if i % 2 == 0 else -0.86), (x, -0.86 if i % 2 == 0 else 0.86)]
    pts += [(1.2, 0.86)] if 5 % 2 else []
    make_obj(root, "LDR_Trace", bm_polyline([(x, y, 2.34) for x, y in pts], 0.07, segs=6, square=True), M["ldr_trace"])
    make_obj(root, "LDR_Leads", [bm_rod((-1, 0, 1.86), (-1, 0, 0.25), 0.12), bm_rod((1, 0, 1.86), (1, 0, 0.25), 0.12),
                                  bm_rod((-1, 0, 0.25), (-1, 0, 0), 0.12), bm_rod((1, 0, 0.25), (1, 0, 0), 0.12)], M["tin"], smooth=True)


def build_thermistor(root):
    make_obj(root, "Therm_Bead", [bm_cyl(1.02, 1.15, (0, 0, 2.25), segs=32), bm_sphere(1.02, (0, 0, 2.82), 28, scale=(1, 1, 0.68))],
             M["therm_blue"], smooth=True, bevel=0.05)
    make_obj(root, "Therm_Tip", bm_cyl(0.63, 0.28, (0, 0, 3.36), segs=24), M["therm_blue"], smooth=True)
    make_obj(root, "Therm_Text", bm_text("NTC", 0.36, (0, -0.02, 3.51), extrude=0.005), M["silk"])
    make_obj(root, "Therm_Leads", [bm_rod((-1, 0, 1.7), (-1, 0, 0.25), 0.12), bm_rod((1, 0, 1.7), (1, 0, 0.25), 0.12),
                                   bm_rod((-1, 0, 0.25), (-1, 0, 0), 0.12), bm_rod((1, 0, 0.25), (1, 0, 0), 0.12)], M["tin"], smooth=True)


def build_fuse(root):
    make_obj(root, "Fuse_Glass", bm_cyl(0.68, 3.4, (0, 0, 2.25), axis="X", segs=30), M["glass"], smooth=True)
    make_obj(root, "Fuse_Caps", [bm_cyl(0.8, 0.6, (-1.75, 0, 2.25), axis="X", segs=28), bm_cyl(0.8, 0.6, (1.75, 0, 2.25), axis="X", segs=28)], M["tin"], smooth=True, bevel=0.05)
    make_obj(root, "Fuse_Element", [bm_rod((-1.45, 0, 2.25), (-0.3, 0, 2.25), 0.05), bm_rod((0.3, 0, 2.25), (1.45, 0, 2.25), 0.05),
                                    bm_rod((-0.3, 0, 2.25), (0, 0.12, 2.25), 0.04), bm_rod((0, 0.12, 2.25), (0.3, 0, 2.25), 0.04)], M["copper_dark"])
    make_obj(root, "Fuse_Leads", [bm_polyline([(-2.3, 0, 2.25), (-2.36, 0, 1.6), (-2.0, 0, 0.25), (-2.0, 0, 0)], 0.11),
                                  bm_polyline([(2.3, 0, 2.25), (2.36, 0, 1.6), (2.0, 0, 0.25), (2.0, 0, 0)], 0.11)], M["tin"], smooth=True)


def build_to220(key, label, body_mat):
    root = new_root(key)
    pins = spec_blender_pins(key)
    xs = sorted(set(round(v[0], 2) for v in pins.values()))
    # upright TO-220: tab behind, plastic body, bevelled front and mounting hole
    make_obj(root, "TO220_Tab", bm_box((2.45, 0.18, 2.9), (0, 0.42, 3.8)), M["tin"], bevel=0.05)
    make_obj(root, "TO220_Hole", bm_cyl(0.34, 0.24, (0, 0.43, 4.65), axis="Y", segs=20), M["black"])
    make_obj(root, "TO220_Body", [bm_box((2.85, 0.92, 2.55), (0, 0, 2.95)), bm_box((2.7, 0.6, 0.45), (0, 0.05, 1.62))],
             body_mat, bevel=0.11)
    make_obj(root, "TO220_Face", bm_box((2.28, 0.04, 1.8), (0, -0.48, 3.06)), M["carbon"], bevel=0.03)
    make_obj(root, "TO220_Text", bm_text(label, 0.55, (0, -0.515, 3.22), rot=(math.pi / 2, 0, 0), extrude=0.01), M["silk"])
    make_obj(root, "TO220_Pin1", bm_cyl(0.16, 0.06, (-0.84, -0.515, 2.45), axis="Y", segs=14), M["tin"])
    leegs = []
    for p, (x, y, z) in pins.items():
        leegs.append(bm_polyline([(x * 0.78, -0.26, 1.5), (x * 0.86, -0.34, 0.8), (x, 0, 0.3), (x, 0, 0)], 0.125, segs=8, square=True))
    make_obj(root, "TO220_Legs", leegs, M["tin"], smooth=False)


def build_dip(key, label):
    root = new_root(key)
    pins = spec_blender_pins(key)
    xs = [v[0] for v in pins.values()]
    ys = [v[1] for v in pins.values()]
    x0, x1 = min(xs), max(xs)
    y0, y1 = min(ys), max(ys)
    n_rows = sum(1 for y in ys if abs(y - y0) < 0.05)
    W = (x1 - x0) + 1.3
    D = (y1 - y0) - 0.1
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    ztop = 2.0
    make_obj(root, key + "_Body", bm_box((W, D, 0.95), (cx, cy, ztop - 0.475)), M["chip"] if "chip" in M else M["black"], bevel=0.11)
    make_obj(root, key + "_TopFace", bm_box((W - 0.35, D - 0.42, 0.055), (cx, cy, ztop + 0.012)), M["black_gloss"], bevel=0.035)
    # notch + pin-1 dimple
    make_obj(root, key + "_Notch", bm_box((0.9, 0.16, 0.06), (cx, y0 + 1.0, ztop + 0.04)), M["carbon"], bevel=0.025)
    make_obj(root, key + "_Dimple", bm_cyl(0.17, 0.06, (x0 + 0.78, y0 + 0.7, ztop + 0.045), segs=16), M["carbon"])
    # label lies along the body, readable from the front
    make_obj(root, key + "_Label", bm_text(label, 0.52 if W > 7 else 0.42, (cx, cy + D * 0.08, ztop + 0.048), extrude=0.008), M["silk"])
    legs = []
    for p, (x, y, z) in pins.items():
        sy = -1 if y < cy else 1
        legs.append(bm_polyline([(x, y - sy * 0.28, 1.2), (x, y - sy * 0.05, 0.86), (x, y, 0.72), (x, y, 0.0)], 0.125, segs=6, square=True))
    make_obj(root, key + "_Legs", legs, M["tin"])


# ================================================================== sensor modules
def build_pir(root, kind="pir"):
    root2, cx, w, d, zt, xs = module(kind, w=4.9, d=5.2, mat=M["pcb_green"] if kind == "pir" else M["pcb_blue"], label=None)
    if kind == "pir":
        # Pyroelectric PIR: small round white Fresnel dome on a black can, blue PCB
        base = (cx, -0.85, 2.0)
        make_obj(root, "PIR_Socket", bm_cyl(1.3, 0.35, (base[0], base[1], zt + 0.18), segs=28), M["black"], smooth=True)
        make_obj(root, "PIR_Dome", [bm_cyl(1.22, 0.9, (base[0], base[1], zt + 0.8), segs=32), bm_sphere(1.22, (base[0], base[1], zt + 1.25), 32, scale=(1, 1, 0.85))],
                 M["white"], smooth=True, bevel=0.06)
        for k in range(3):
            make_obj(root, f"PIR_Ring{k}", bm_ring(1.235, 0.045, (base[0], base[1], zt + 0.55 + k * 0.36), axis="Z", segs=30), M["white_matte"])
        for k, ang in enumerate(range(0, 360, 45)):
            a = math.radians(ang)
            r = 1.22
            make_obj(root, f"PIR_Seg{k}", bm_box((0.05, 0.05, 0.82), (base[0] + math.cos(a) * r * 0.82, base[1] + math.sin(a) * r * 0.82, zt + 0.86)), M["white_matte"])
        make_obj(root, "PIR_Label", bm_text("PIR", 0.36, (cx, d / 2 - 0.5, zt + 0.025)), M["silk"])
    else:
        # HC-SR501: big white faceted dome, red PCB, two trim pots
        bx, by = cx, -0.9
        make_obj(root, "PIR501_Base", bm_cyl(1.45, 0.32, (bx, by, zt + 0.15), segs=32), M["white_matte"], smooth=True)
        dome = [bm_sphere(1.62, (bx, by, zt + 1.15), 36, scale=(1.0, 1.0, 1.02), top_half=True)]
        # bottom half cylinder
        dome = [bm_cyl(1.62, 0.9, (bx, by, zt + 0.72), segs=36), bm_sphere(1.62, (bx, by, zt + 1.17), 36, scale=(1, 1, 0.95), top_half=True)]
        make_obj(root, "PIR501_Dome", dome, M["white"], smooth=True)
        for k in range(4):
            zz = zt + 0.42 + k * 0.42
            rr = 1.635 if k < 3 else 1.48
            make_obj(root, f"PIR501_Ring{k}", bm_ring(rr, 0.055, (bx, by, zz + (0.18 if k == 3 else 0)), axis="Z", segs=36), M["white_matte"])
        for k in range(10):
            a = math.tau * k / 10
            make_obj(root, f"PIR501_Rib{k}", bm_box((0.055, 0.055, 1.55), (bx + math.cos(a) * 1.5, by + math.sin(a) * 1.5, zt + 1.02)), M["white_matte"])
        trim_pot(root, "PIR501_PotX", cx - 1.45, -0.25, zt, M["pot_blue"], 0.7)
        trim_pot(root, "PIR501_PotY", cx + 1.75, 0.1, zt, M["pot_orange"], 0.62)
        smd_chip(root, "PIR501_IC", cx + 0.5, -0.35, zt, 0.7, 0.55, 0.16, M["black"], 6)
        make_obj(root, "PIR501_Label", bm_text("HC-SR501", 0.34, (cx, d / 2 - 0.48, zt + 0.025)), M["silk"])


def build_ir(root):
    root2, cx, w, d, zt, xs = module("ir", w=4.6, d=3.6, label=None)
    for sx, mat, nm in ((-0.95, M["lens_clear"], "Emitter"), (0.95, M["black_gloss"], "Receiver")):
        x = cx + sx
        make_obj(root, "IR_" + nm, [bm_cyl(0.58, 0.18, (x, -1.25, zt + 0.1), segs=24), bm_cyl(0.42, 0.78, (x, -1.25, zt + 0.45), axis="Y", segs=24),
                                    bm_sphere(0.42, (x, -1.68, zt + 0.45), 22, scale=(1, 0.5, 1))], mat, smooth=True)
    trim_pot(root, "IR_Pot", cx + 1.5, -0.65, zt, M["pot_blue"], 0.66)
    smd_chip(root, "IR_IC", cx - 0.55, -0.45, zt, 0.62, 0.5, 0.16, M["black"], 6)
    mini_led(root, "IR_Led", cx - 1.45, -0.55, zt, M["lens_red"], 0.16, 0.22)
    make_obj(root, "IR_Label", bm_text("IR OBSTACLE", 0.32, (cx, d / 2 - 0.48, zt + 0.025), extrude=0.006), M["silk"])


def build_sound(root):
    root2, cx, w, d, zt, xs = module("sound", w=4.9, d=3.9, label=None)
    mx, my = cx - 0.55, -0.82
    make_obj(root, "Sound_Mic", [bm_cyl(0.84, 0.55, (mx, my, zt + 0.28), axis="Y", segs=28), bm_cyl(0.7, 0.08, (mx, my - 0.3, zt + 0.28), axis="Y", segs=24)], M["aluminium"], smooth=True)
    make_obj(root, "Sound_Mesh", bm_cyl(0.62, 0.05, (mx, my - 0.35, zt + 0.28), axis="Y", segs=24), M["carbon"])
    make_obj(root, "Sound_MeshDots", [bm_cyl(0.055, 0.03, (mx + dx, my - 0.385, zt + 0.28 + dz), axis="Y", segs=8) for dx in (-0.3, 0, 0.3) for dz in (-0.3, 0, 0.3)], M["black"])
    trim_pot(root, "Sound_Pot", cx + 1.2, -0.58, zt, M["pot_blue"], 0.7)
    smd_chip(root, "Sound_IC", cx + 0.35, -0.45, zt, 0.68, 0.52, 0.16, M["black"], 6)
    mini_led(root, "Sound_Led", cx - 1.55, -0.55, zt, M["lens_red"], 0.15, 0.2)
    make_obj(root, "Sound_Label", bm_text("SOUND", 0.34, (cx, d / 2 - 0.48, zt + 0.025)), M["silk"])


def build_soil(root):
    root2, cx, w, d, zt, xs = module("soil", w=4.9, d=3.4, label="SOIL MOISTURE")
    for sx in (-0.78, 0.78):
        make_obj(root, f"Soil_Prong{sx}", [bm_box((0.42, 2.6, 0.12), (cx + sx, -d / 2 - 1.15, zt - 0.02)), bm_box((0.6, 0.28, 0.14), (cx + sx, -d / 2 - 0.12, zt - 0.02))], M["silver"] if "silver" in M else M["gold"], bevel=0.05)
    trim_pot(root, "Soil_Pot", cx + 1.45, -0.62, zt, M["pot_blue"], 0.68)
    smd_chip(root, "Soil_IC", cx - 0.4, -0.55, zt, 0.66, 0.5, 0.16, M["black"], 6)
    mini_led(root, "Soil_Led", cx - 1.5, -0.62, zt, M["lens_red"], 0.15, 0.2)


def build_hall(root):
    root2, cx, w, d, zt, xs = module("hall", w=4.4, d=3.6, label="HALL")
    # hall sensor: small black flat TO-92 style package with 3 little legs
    hx, hy = cx - 0.3, -0.78
    make_obj(root, "Hall_TO92", [bm_box((0.95, 0.34, 1.15), (hx, hy, zt + 0.2)), bm_cyl(0.47, 0.34, (hx, hy, zt + 0.2), axis="Y", segs=24, r2=0.47)], M["black"], bevel=0.12)
    make_obj(root, "Hall_Legs", [bm_rod((hx + dx, hy - 0.18, zt + 0.1), (hx + dx, hy - 0.18, zt + 0.02), 0.055) for dx in (-0.25, 0, 0.25)], M["tin"], smooth=True)
    make_obj(root, "Hall_Text", bm_text("3144", 0.22, (hx, hy - 0.2, zt + 0.55), rot=(math.pi / 2, 0, 0), extrude=0.006), M["silk_dim"])
    smd_chip(root, "Hall_IC", cx + 0.95, -0.5, zt, 0.6, 0.5, 0.15, M["black"], 6)
    mini_led(root, "Hall_Led", cx + 1.5, -0.68, zt, M["lens_red"], 0.15, 0.2)


def build_captouch(root):
    root2, cx, w, d, zt, xs = module("captouch", w=4.8, d=4.0, label="TOUCH")
    # big solder-mask-free copper touch pad with interleaved fingers
    px, py = cx, -0.72
    make_obj(root, "Touch_Pad", bm_box((2.9, 2.35, 0.045), (px, py, zt + 0.025)), M["gold"], bevel=0.3)
    make_obj(root, "Touch_Inset", bm_box((2.45, 1.92, 0.035), (px, py, zt + 0.058)), M["gold_dark"], bevel=0.24)
    fingers = [bm_box((0.12, 1.25, 0.03), (px - 0.68 + i * 0.44, py, zt + 0.085)) for i in range(5)]
    make_obj(root, "Touch_Traces", fingers, M["pcb_blue"])
    make_obj(root, "Touch_TraceBack", bm_box((1.9, 0.12, 0.03), (px, py + 0.72, zt + 0.085)), M["pcb_blue"])
    make_obj(root, "Touch_Label2", bm_text("TOUCH PAD", 0.28, (px, py - 0.35, zt + 0.1)), M["gold_dark"])
    smd_chip(root, "Touch_IC", cx + 1.4, -0.46, zt, 0.55, 0.55, 0.15, M["black"], 6)
    mini_led(root, "Touch_Led", cx - 1.65, -0.48, zt, M["lens_red"], 0.15, 0.2)


def build_mq2(root):
    root2, cx, w, d, zt, xs = module("mq2", w=5.6, d=4.9, label="MQ-2", label_y=2.0)
    sx, sy = cx, -0.82
    make_obj(root, "MQ2_Base", bm_cyl(1.42, 0.28, (sx, sy, zt + 0.14), segs=32), M["black"], smooth=True)
    make_obj(root, "MQ2_Can", bm_cyl(1.3, 1.5, (sx, sy, zt + 1.03), segs=36), M["aluminium"], smooth=True, bevel=0.05)
    make_obj(root, "MQ2_Top", bm_cyl(1.22, 0.13, (sx, sy, zt + 1.82), segs=34), M["steel_dark"], smooth=True)
    for k in range(4):
        make_obj(root, f"MQ2_Ring{k}", bm_ring(1.305, 0.035, (sx, sy, zt + 0.52 + k * 0.32), axis="Z", segs=34), M["steel_dark"])
    make_obj(root, "MQ2_Coil", bm_helix(1.33, zt + 0.48, zt + 1.6, 6.5, 0.033, center=(sx, sy), steps=70), M["copper_dark"])
    trim_pot(root, "MQ2_Pot", cx + 1.85, -0.5, zt, M["pot_blue"], 0.64)
    smd_chip(root, "MQ2_IC", cx - 1.65, -0.55, zt, 0.62, 0.5, 0.15, M["black"], 6)
    mini_led(root, "MQ2_Led", cx - 1.9, -1.18, zt, M["lens_red"], 0.14, 0.2)


def build_hcsr04(root):
    root2, cx, w, d, zt, xs = module("hcsr04", w=9.4, d=5.0, label="HC-SR04", label_y=0.55)
    for sx, nm in ((-2.25, "T"), (2.25, "R")):
        x = cx + sx
        make_obj(root, "Ultra_" + nm, [bm_cyl(1.5, 1.15, (x, -0.85, zt + 0.95), axis="Y", segs=40), bm_cyl(1.56, 0.12, (x, -1.42, zt + 0.95), axis="Y", segs=40),
                                       bm_cyl(1.26, 0.08, (x, -1.49, zt + 0.95), axis="Y", segs=36), bm_cyl(0.3, 0.05, (x, -1.54, zt + 0.95), axis="Y", segs=20)], M["aluminium"], smooth=True)
        make_obj(root, "Ultra_Mesh" + nm, [bm_cyl(1.15, 0.035, (x, -1.53, zt + 0.95), axis="Y", segs=34), bm_cyl(0.74, 0.045, (x, -1.56, zt + 0.95), axis="Y", segs=30)], M["steel_dark"], smooth=True)
        make_obj(root, "Ultra_Dot" + nm, bm_cyl(0.22, 0.05, (x, -1.59, zt + 0.95), axis="Y", segs=18), M["aluminium"], smooth=True)
    make_obj(root, "HCSR_Crystal", bm_box((1.1, 0.4, 0.55), (cx - 0.25, -0.25, zt + 0.28)), M["tin"], bevel=0.1)
    make_obj(root, "HCSR_CrystalBand", bm_box((0.16, 0.42, 0.57), (cx - 0.25, -0.25, zt + 0.28)), M["steel"], bevel=0.02)
    smd_chip(root, "HCSR_IC", cx + 0.55, -0.25, zt, 0.8, 0.62, 0.16, M["black"], 16)
    make_obj(root, "HCSR_Pots", [bm_cyl(0.18, 0.7, (cx - 0.55, 0.0, zt + 0.35), segs=14), bm_cyl(0.18, 0.7, (cx + 0.1, 0.0, zt + 0.35), segs=14)], M["tin"], smooth=True)


def build_dht11(root):
    root2, cx, w, d, zt, xs = module("dht11", w=5.4, d=3.6, label=None)
    make_obj(root, "DHT_Housing", bm_box((2.5, 1.55, 2.0), (cx, -0.72, zt + 1.0)), M["blue"] if False else material("Up_DHTBlue", (0.14, 0.42, 0.7), rough=0.45, coat=0.25), bevel=0.2)
    holes = []
    for iy in range(4):
        for ix in range(5):
            holes.append(bm_box((0.22, 0.04, 0.22), (cx - 0.76 + ix * 0.38, -1.505, zt + 1.12 + iy * 0.0 - 0.0 + (iy - 1.5) * 0.0)))
    # 4 x 4 grille on the front face
    holes = [bm_box((0.22, 0.045, 0.22), (cx - 0.75 + ix * 0.5, -1.5, zt + 0.45 + iy * 0.4)) for ix in range(4) for iy in range(4)]
    make_obj(root, "DHT_Grille", holes, M["steel_dark"])
    make_obj(root, "DHT_Tab", bm_box((2.56, 1.6, 0.18), (cx, -0.72, zt + 2.03)), M["white_matte"], bevel=0.06)
    make_obj(root, "DHT_Label", bm_text("DHT11", 0.32, (cx, 0.95, zt + 0.025)), M["silk"])
    make_obj(root, "DHT_Pin1", bm_cyl(0.1, 0.05, (cx - 0.45, -1.412, zt + 0.28), axis="Y", segs=10), M["tin"])


def build_bmp280(root):
    root2, cx, w, d, zt, xs = module("bmp280", w=3.8, d=3.2, mat=M["pcb_purple"], label="BMP280")
    make_obj(root, "BMP_Lid", bm_box((1.55, 1.45, 0.34), (cx, -0.62, zt + 0.17)), M["aluminium"], bevel=0.12)
    make_obj(root, "BMP_Hole", bm_cyl(0.22, 0.05, (cx + 0.32, -0.72, zt + 0.35), segs=18), M["steel_dark"])
    make_obj(root, "BMP_Text", bm_text("BMP280", 0.22, (cx - 0.05, -0.62, zt + 0.365), extrude=0.005), M["steel_dark"])
    make_obj(root, "BMP_Caps", [bm_box((0.3, 0.18, 0.15), (cx - 1.28, -0.42, zt + 0.08)), bm_box((0.3, 0.18, 0.15), (cx + 1.28, -0.42, zt + 0.08))], M["cream"], bevel=0.04)


def build_ds18b20(root):
    # black TO-92 style thermometer bead on three formed leads
    root = new_root("ds18b20")
    make_obj(root, "DS_Body", [bm_box((2.25, 1.3, 0.9), (0, -0.55, 2.35)), bm_cyl(0.66, 1.3, (0, -0.55, 2.35), axis="Y", segs=24)], M["black"], bevel=0.32)
    make_obj(root, "DS_Face", bm_box((1.55, 0.08, 0.42), (0, -1.22, 2.48)), M["black_gloss"], bevel=0.06)
    make_obj(root, "DS_Text", bm_text("18B20", 0.3, (0, -1.27, 2.48), rot=(math.pi / 2, 0, 0), extrude=0.006), M["silk"])
    pins = spec_blender_pins("ds18b20")
    legs = []
    for p, (x, y, z) in pins.items():
        legs.append(bm_polyline([(x * 0.55, -0.55, 1.95), (x * 0.75, -0.4, 1.2), (x, 0, 0.25), (x, 0, 0)], 0.1, segs=8))
    make_obj(root, "DS_Legs", legs, M["tin"], smooth=True)


def build_rotaryencoder(root):
    root2, cx, w, d, zt, xs = module("rotaryencoder", w=5.0, d=4.0, label="ROTARY ENCODER")
    ex, ey = cx, -0.72
    make_obj(root, "Enc_Base", bm_box((2.3, 2.0, 0.72), (ex, ey, zt + 0.36)), M["steel"], bevel=0.12)
    make_obj(root, "Enc_Side", bm_box((0.55, 1.7, 0.9), (ex + 1.45, ey, zt + 0.42)), M["steel_dark"], bevel=0.1)
    make_obj(root, "Enc_Bush", bm_cyl(0.75, 0.35, (ex, ey, zt + 0.9), segs=28), M["aluminium"], smooth=True)
    make_obj(root, "Enc_Shaft", bm_cyl(0.3, 0.65, (ex, ey, zt + 1.32), segs=20), M["tin"], smooth=True)
    make_obj(root, "Enc_Knob", [bm_cyl(0.83, 1.15, (ex, ey, zt + 1.95), segs=24), bm_cyl(0.88, 0.14, (ex, ey, zt + 2.52), segs=24)], M["black"], smooth=True, bevel=0.07)
    for k in range(12):
        a = math.tau * k / 12
        make_obj(root, f"Enc_Knurl{k}", bm_box((0.1, 0.15, 0.92), (ex + math.cos(a) * 0.82, ey + math.sin(a) * 0.82, zt + 1.95)), M["carbon"])
    make_obj(root, "Enc_Marker", bm_box((0.1, 0.34, 0.08), (ex, ey - 0.52, zt + 2.62)), M["gold"], bevel=0.025)
    make_obj(root, "Enc_Switch", bm_box((0.35, 0.35, 0.25), (ex - 1.42, ey, zt + 0.62)), M["black_gloss"], bevel=0.07)
    mini_cap(root, "Enc_Cap", cx + 1.85, -0.45, zt, 0.24, 0.5)


def build_joystick(root):
    root2, cx, w, d, zt, xs = module("joystick", w=5.6, d=4.9, label="JOYSTICK", label_y=1.82)
    jx, jy = cx, -0.7
    make_obj(root, "Joy_Base", bm_box((2.95, 2.95, 0.72), (jx, jy, zt + 0.36)), M["black"], bevel=0.18)
    make_obj(root, "Joy_TopPlate", bm_box((2.35, 2.35, 0.14), (jx, jy, zt + 0.78)), M["carbon"], bevel=0.12)
    make_obj(root, "Joy_Gimbal", [bm_sphere(0.82, (jx, jy, zt + 0.92), 24, scale=(1, 1, 0.5)), bm_cyl(0.3, 0.7, (jx, jy, zt + 1.2), segs=18)], M["steel"], smooth=True)
    make_obj(root, "Joy_Stick", bm_cyl(0.24, 1.05, (jx, jy, zt + 1.85), segs=18), M["steel_dark"], smooth=True)
    make_obj(root, "Joy_Cap", [bm_cyl(0.9, 0.72, (jx, jy, zt + 2.62), segs=26), bm_sphere(0.9, (jx, jy, zt + 2.97), 26, scale=(1, 1, 0.5))], M["black"], smooth=True, bevel=0.12)
    make_obj(root, "Joy_CapDish", bm_cyl(0.58, 0.08, (jx, jy, zt + 3.31), segs=24), M["carbon"], smooth=True)
    mini_led(root, "Joy_Led", cx - 2.2, -0.55, zt, M["lens_red"], 0.15, 0.2)


def build_rfid(root):
    root2, cx, w, d, zt, xs = module("rfid", w=8.4, d=5.7, label="RFID-RC522", label_y=2.28)
    # copper planar antenna coil: four concentric rounded rectangles
    ay, ax = -1.25, cx
    for k in range(4):
        ww, dd = 5.9 - k * 0.38, 2.35 - k * 0.36
        pts = [(ax + ww / 2, ay - dd / 2), (ax + ww / 2, ay + dd / 2), (ax - ww / 2, ay + dd / 2), (ax - ww / 2, ay - dd / 2), (ax + ww / 2, ay - dd / 2), (ax + ww / 2 - 0.3, ay - dd / 2 - 0.0)]
        gold_trace(root, f"RFID_Coil{k}", pts[:5], zt + 0.012, r=0.065, mat=M["gold"])
    smd_chip(root, "RFID_IC", ax, ay, zt, 1.05, 1.15, 0.22, M["black"], 32)
    make_obj(root, "RFID_Xtal", [bm_box((1.0, 0.42, 0.25), (ax - 1.85, ay, zt + 0.125)), bm_box((0.18, 0.44, 0.27), (ax - 1.85, ay, zt + 0.125))], M["tin"], bevel=0.09)
    make_obj(root, "RFID_Led", bm_box((0.38, 0.24, 0.12), (ax + 2.2, ay, zt + 0.06)), M["lens_red"], bevel=0.05)
    make_obj(root, "RFID_Label2", bm_text("13.56 MHz", 0.3, (ax - 1.9, ay + 0.72, zt + 0.025)), M["silk_dim"])


def build_hc05(root):
    root2, cx, w, d, zt, xs = module("hc05", w=6.3, d=3.8, label="HC-05", label_y=1.28)
    # green daughterboard with castellations, chip, antenna meander
    make_obj(root, "HC05_Daughter", bm_box((4.2, 2.2, 0.26), (cx - 0.4, -0.55, zt + 0.16)), M["pcb_green"], bevel=0.09)
    smd_chip(root, "HC05_IC", cx - 0.8, -0.6, zt + 0.3, 1.1, 0.95, 0.15, M["black"], 28)
    make_obj(root, "HC05_Xtal", [bm_box((0.9, 0.4, 0.22), (cx - 1.75, -0.35, zt + 0.41)), bm_box((0.15, 0.42, 0.24), (cx - 1.75, -0.35, zt + 0.41))], M["tin"], bevel=0.08)
    gold_trace(root, "HC05_Ant", meander(cx + 0.2, -0.55, cx + 1.35, -0.55, 5, 0.35), zt + 0.31, r=0.055)
    pads = [bm_box((0.16, 0.28, 0.06), (cx - 2.42, -1.42 + k * 0.3, zt + 0.3)) for k in range(7)]
    make_obj(root, "HC05_Castle", pads, M["gold"])
    mini_led(root, "HC05_Led", cx - 1.5, 0.1, zt, M["lens_red"], 0.15, 0.2)
    make_obj(root, "HC05_Led2", bm_text("STATE", 0.2, (cx + 1.05, 0.15, zt + 0.025)), M["silk_dim"])


def build_nrf24(root):
    root2, cx, w, d, zt, xs = module("nrf24", w=5.9, d=4.0, label="NRF24L01+", label_y=1.42)
    ax = cx + 1.65
    make_obj(root, "NRF_IC", bm_box((1.5, 1.15, 0.22), (cx - 0.55, -0.55, zt + 0.11)), M["black"], bevel=0.07)
    make_obj(root, "NRF_Xtal", [bm_box((0.9, 0.42, 0.25), (cx - 1.65, -0.55, zt + 0.125)), bm_box((0.15, 0.44, 0.27), (cx - 1.65, -0.55, zt + 0.125))], M["tin"], bevel=0.08)
    gold_trace(root, "NRF_Ant", meander(cx + 0.65, -0.55, cx + 2.25, -0.55, 6, 0.3), zt + 0.02, r=0.055)
    make_obj(root, "NRF_AntPad", bm_box((0.16, 0.16, 0.05), (cx + 2.32, -0.55, zt + 0.03)), M["gold"])
    make_obj(root, "NRF_Silk", [bm_box((2.7, 0.06, 0.03), (cx - 0.2, -1.0, zt + 0.02)), bm_box((0.5, 0.36, 0.04), (cx + 1.1, -1.0, zt + 0.025))], M["silk_dim"])


def build_ds3231(root):
    root2, cx, w, d, zt, xs = module("ds3231", w=5.9, d=4.5, label="DS3231", label_y=1.78)
    bx, by = cx, -0.78
    make_obj(root, "RTC_Holder", bm_box((2.85, 2.25, 0.32), (bx, by, zt + 0.16)), M["black"], bevel=0.42)
    make_obj(root, "RTC_Cell", bm_cyl(1.22, 0.32, (bx, by, zt + 0.47), segs=36), M["aluminium"], smooth=True, bevel=0.07)
    make_obj(root, "RTC_CellTop", bm_cyl(1.0, 0.035, (bx, by, zt + 0.65), segs=34), M["tin"], smooth=True)
    make_obj(root, "RTC_Plus", [bm_text("+", 0.55, (bx, by, zt + 0.675), extrude=0.01), bm_text("CR2032", 0.26, (bx, by - 0.32, zt + 0.675), extrude=0.006)], M["steel_dark"])
    smd_chip(root, "RTC_IC", cx + 1.65, -1.1, zt, 0.72, 0.62, 0.15, M["black"], 16)
    make_obj(root, "RTC_Pads", [bm_box((0.35, 0.22, 0.08), (cx + 1.35, -0.35, zt + 0.04)), bm_box((0.35, 0.22, 0.08), (cx + 1.95, -0.35, zt + 0.04))], M["gold"], bevel=0.03)


def build_microsd(root):
    root2, cx, w, d, zt, xs = module("microsd", w=5.9, d=3.8, label="MICRO SD", label_y=1.35)
    sx, sy = cx - 0.1, -0.58
    make_obj(root, "SD_Slot", bm_box((2.65, 1.72, 0.42), (sx, sy, zt + 0.21)), M["tin"], bevel=0.08)
    make_obj(root, "SD_Card", bm_box((1.65, 0.5, 0.12), (sx - 0.18, sy - 0.96, zt + 0.27)), M["black_gloss"], bevel=0.04)
    make_obj(root, "SD_Gold", [bm_box((0.11, 0.04, 0.16), (sx - 0.72 + k * 0.18, sy - 1.215, zt + 0.27)) for k in range(7)], M["gold"])
    make_obj(root, "SD_Open", bm_box((2.15, 0.52, 0.06), (sx, sy - 0.52, zt + 0.435)), M["steel_dark"], bevel=0.04)
    smd_chip(root, "SD_IC", cx + 1.72, -0.35, zt, 0.6, 0.72, 0.15, M["black"], 8)
    make_obj(root, "SD_Text", bm_text("microSD", 0.25, (sx, sy + 0.48, zt + 0.435), extrude=0.005), M["steel_dark"])


def build_relay(root):
    root2, cx, w, d, zt, xs = module("relay", w=8.6, d=5.9, mat=M["pcb_blue"], label="5V RELAY MODULE", label_y=2.6, build_header=False)
    xs = sorted(xs)
    # pins: vcc, gnd, in | no, com, nc; three green screw terminals at each side of the front edge
    for side, px in (("L", xs[:3]), ("R", xs[-3:])):
        x0, x1 = min(px), max(px)
        make_obj(root, f"Relay_Term{side}", bm_box((x1 - x0 + 0.74, 0.95, 0.86), ((x0 + x1) / 2, 0.4, zt + 0.43)), M["green_term"], bevel=0.08)
        for x in px:
            make_obj(root, f"Relay_Screw{side}{x}", [bm_cyl(0.22, 0.08, (x, 0.12, zt + 0.89), segs=18), bm_box((0.32, 0.05, 0.05), (x, 0.12, zt + 0.94))], M["tin"], smooth=True)
            make_obj(root, f"Relay_Pin{side}{x}", bm_rod((x, 0.4, zt), (x, 0, 0.0), 0.13, segs=6, square=True), M["gold"])
    bx, by = cx - 0.35, -0.78
    make_obj(root, "Relay_Box", bm_box((3.0, 2.35, 2.2), (bx, by, zt + 1.1)), M["blue_term"], bevel=0.14)
    make_obj(root, "Relay_Top", bm_box((2.55, 1.9, 0.14), (bx, by, zt + 2.21)), M["blue_term"], bevel=0.06)
    make_obj(root, "Relay_Text", [bm_text("SONGLE", 0.36, (bx, by + 0.25, zt + 2.29), extrude=0.006), bm_text("SRD-05VDC-SL-C", 0.21, (bx, by - 0.25, zt + 2.29), extrude=0.005)], M["silk"])
    # driver side: transistor, diode, resistors, LEDs
    dx, dy = cx + 2.35, -1.32
    make_obj(root, "Relay_Driver", bm_box((0.62, 0.46, 0.95), (dx, dy, zt + 0.48)), M["black"], bevel=0.11)
    make_obj(root, "Relay_DriverFace", bm_box((0.46, 0.05, 0.32), (dx, dy - 0.25, zt + 0.55)), M["carbon"])
    make_obj(root, "Relay_Diode", [bm_box((0.9, 0.36, 0.05), (cx + 2.5, -0.35, zt + 0.03)), bm_cyl(0.26, 0.22, (cx + 2.5, -0.35, zt + 0.14), axis="Y", segs=16), bm_box((0.08, 0.24, 0.04), (cx + 2.36, -0.35, zt + 0.26))], M["black_gloss"])
    for k, x in enumerate((cx - 2.5, cx - 2.95)):
        make_obj(root, f"Relay_Led{k}", [bm_box((0.28, 0.34, 0.22), (x, -1.05, zt + 0.11)), bm_box((0.2, 0.12, 0.12), (x - 0.2, -1.05, zt + 0.07))], M["lens_red"])
    make_obj(root, "Relay_Res", [bm_box((0.7, 0.28, 0.16), (cx - 1.4, -2.1, zt + 0.08)), bm_box((0.7, 0.28, 0.16), (cx - 0.5, -2.1, zt + 0.08))], M["cream"], bevel=0.04)


def build_l298n(root):
    root2, cx, w, d, zt, xs = module("l298n", w=11.6, d=6.6, mat=M["pcb_red"], label="L298N DUAL H-BRIDGE", label_y=2.88)
    xs = sorted(xs)
    # terminal blocks for motor power / outputs at both ends
    for side, px in (("L", xs[:3]), ("R", xs[-3:])):
        x0, x1 = min(px), max(px)
        make_obj(root, f"L298_Term{side}", bm_box((x1 - x0 + 0.72, 1.05, 0.95), ((x0 + x1) / 2, 0.15, zt + 0.475)), M["green_term"], bevel=0.08)
        for x in px:
            make_obj(root, f"L298_Screw{side}{x}", [bm_cyl(0.22, 0.07, (x, -0.08, zt + 0.98), segs=16), bm_box((0.3, 0.05, 0.05), (x, -0.08, zt + 1.02))], M["tin"], smooth=True)
    # blue input header for ena/in1..4/enb (middle pins)
    middle = xs[3:-3]
    header(root, "L298_Inputs", middle, y=0.15, ztop=zt, block_mat=M["blue_term"], pin_mat=M["gold"], pin_h=0.62)
    for x in xs:
        make_obj(root, f"L298_Leg{x}", bm_rod((x, 0, zt), (x, 0, 0), 0.13, square=True), M["gold"])
    # big black heatsink with fins
    hx, hy = cx - 0.15, -1.15
    make_obj(root, "L298_SinkBase", bm_box((4.2, 1.25, 0.22), (hx, hy, zt + 0.12)), M["steel_dark"], bevel=0.05)
    fins = [bm_box((4.2, 0.09, 2.35), (hx, hy - 0.5 + k * 0.25, zt + 1.3)) for k in range(5)]
    make_obj(root, "L298_Fins", fins, M["steel_dark"], bevel=0.03)
    make_obj(root, "L298_Chip", bm_box((2.5, 0.55, 0.95), (hx, hy - 0.92, zt + 0.48)), M["black"], bevel=0.06)
    make_obj(root, "L298_Led", bm_box((0.26, 0.3, 0.18), (cx + 2.9, -2.55, zt + 0.09)), M["lens_red"], bevel=0.04)
    make_obj(root, "L298_Caps", [bm_cyl(0.24, 0.55, (cx - 3.6, -2.5, zt + 0.275), segs=16), bm_cyl(0.24, 0.55, (cx - 2.9, -2.5, zt + 0.275), segs=16)], M["blue"], smooth=True)


# ================================================================== displays
DISPLAY_STYLES = {
    "lcd1602": dict(pcb=M["pcb_blue"], sw=7.2, sh=2.45, bezel=M["bezel"], label="LCD 1602", accent=M["lcd_blue"], pcbw=9.2),
    "lcd2004": dict(pcb=M["pcb_blue"], sw=8.5, sh=3.55, bezel=M["bezel"], label="LCD 2004", accent=M["lcd_blue"], pcbw=10.8),
    "oled096": dict(pcb=M["pcb_black"], sw=2.7, sh=1.55, bezel=M["bezel"], label="0.96 OLED", accent=M["blue"], pcbw=4.6),
    "oled130": dict(pcb=M["pcb_black"], sw=2.85, sh=1.9, bezel=M["bezel"], label="1.3 OLED", accent=M["blue"], pcbw=4.6),
    "tft24": dict(pcb=M["pcb_blue"], sw=5.2, sh=3.9, bezel=M["bezel"], label="TFT 2.4", accent=M["tin"], pcbw=6.8),
    "tft35": dict(pcb=M["pcb_blue"], sw=7.5, sh=5.3, bezel=M["bezel"], label="TFT 3.5", accent=M["tin"], pcbw=9.6),
    "nokia5110": dict(pcb=M["pcb_blue"], sw=3.2, sh=2.1, bezel=M["bezel_silver"], label="NOKIA 5110", accent=M["blue"], pcbw=4.9),
    "epaper": dict(pcb=M["pcb_green"], sw=3.35, sh=2.25, bezel=M["white_matte"], label="E-PAPER", accent=M["white_matte"], pcbw=4.9),
}


def build_display(key):
    st = DISPLAY_STYLES[key]
    root = new_root(key)
    xs = sorted(v[0] for v in SPECS[key]["pins"].values())
    cx = (min(xs) + max(xs)) / 2
    w = st["pcbw"]
    zbase, thick = 1.72, 0.22
    zt = pcb(root, key, cx, 0, w, 2.85, zbase + thick / 2, 0.22, mat=st["pcb"], holes=True, hole_inset=0.46)
    zt = zbase + thick / 2
    header(root, key, xs, y=0.0, ztop=zt, block_h=0.4, pin_h=0.5)
    sw, sh = st["sw"], st["sh"]
    zc = zt + 0.25 + sh / 2
    by = -0.25
    # metal/plastic bezel facing the camera, upright in the XZ plane
    make_obj(root, key + "_Bezel", bm_box((sw + 0.62, 0.2, sh + 0.58), (cx, by, zc)), st["bezel"], bevel=0.12)
    make_obj(root, key + "_Glass", bm_box((sw + 0.2, 0.08, sh + 0.17), (cx, by - 0.105, zc)), st["accent"], bevel=0.06)
    # the actual display face uses the material the web app swaps for the canvas texture
    make_obj(root, key + "_Screen", bm_box((sw, 0.085, sh), (cx, by - 0.145, zc)), M["screen"], bevel=0.03)
    # four little bezel screws + corner mounting holes on the PCB
    make_obj(root, key + "_Screws", [bm_cyl(0.11, 0.05, (cx + sx * (sw / 2 + 0.16), by - 0.13, zc + sz * (sh / 2 + 0.14)), axis="Y", segs=10) for sx in (-1, 1) for sz in (-1, 1)], M["steel"])
    # a soft backlight strip under the LCD glass
    if key.startswith("lcd"):
        make_obj(root, key + "_Backlight", bm_box((sw, 0.06, 0.1), (cx, by - 0.12, zc - sh / 2 - 0.08)), material("Up_LcdBacklight", (0.2, 0.55, 0.3), rough=0.3, emit=(0.25, 0.85, 0.4), emit_strength=0.8))
    make_obj(root, key + "_Label", bm_text(st["label"], 0.32, (cx, 1.18, zt + 0.02), extrude=0.006), M["silk"])
    # little silkscreen marks at the pins
    for i, x in enumerate(xs):
        make_obj(root, f"{key}_PinMark{i}", bm_box((0.16, 0.16, 0.025), (x, 0.62, zt + 0.025)), M["silk_dim"])


def build_seg4(root):
    key = "seg4"
    root = new_root(key)
    xs = sorted(v[0] for v in SPECS[key]["pins"].values())
    cx = (min(xs) + max(xs)) / 2
    w = 13.2
    zt = 1.84
    pcb(root, key, cx, 0, w, 3.3, zt, mat=M["pcb_black"], holes=True, hole_inset=0.42)
    header(root, key, xs, y=0.15, ztop=zt, block_h=0.4, pin_h=0.46, block_w=(max(xs) - min(xs) + 0.7))
    # tall black 4-digit display module, upright like the other displays
    sw, sh = 11.4, 3.15
    zc = zt + 0.18 + sh / 2
    by = -0.3
    make_obj(root, "Seg4_Bezel", bm_box((sw + 0.55, 0.42, sh + 0.42), (cx, by, zc)), M["bezel"], bevel=0.14)
    make_obj(root, "Seg4_Screen", bm_box((sw, 0.1, sh), (cx, by - 0.22, zc)), M["screen"], bevel=0.04)
    # thin silver divider lines between digits
    for k in range(1, 4):
        make_obj(root, f"Seg4_Div{k}", bm_box((0.055, 0.045, sh * 0.82), (cx - sw / 2 + k * sw / 4, by - 0.275, zc)), M["steel_dark"])
    make_obj(root, "Seg4_Label", bm_text("4-DIGIT 7-SEGMENT", 0.3, (cx, 1.3, zt + 0.02), extrude=0.006), M["silk"])
    for i in range(8):
        make_obj(root, f"Seg4_Mark{i}", bm_box((0.14, 0.14, 0.025), (xs[i] if i < len(xs) else 0, 0.92, zt + 0.02)), M["silk_dim"])


def build_matrix(root):
    key = "matrix8x8"
    root = new_root(key)
    xs = sorted(v[0] for v in SPECS[key]["pins"].values())
    cx = (min(xs) + max(xs)) / 2
    w = 16.6
    zt = 1.84
    pcb(root, key, cx, 0, w, 3.05, zt, mat=M["pcb_black"], holes=True, hole_inset=0.42)
    header(root, key, xs, y=0.15, ztop=zt, block_h=0.4, pin_h=0.46)
    sw = sh = 5.25
    zc = zt + 0.16 + sh / 2
    by = -0.28
    make_obj(root, "Matrix_Back", bm_box((sw + 0.52, 0.34, sh + 0.52), (cx, by, zc)), M["black"], bevel=0.16)
    make_obj(root, "Matrix_Screen", bm_box((sw, 0.1, sh), (cx, by - 0.2, zc)), M["screen"], bevel=0.05)
    # subtle grid ribs around the LED field
    make_obj(root, "Matrix_Label", bm_text("8 x 8 LED MATRIX", 0.32, (cx, 1.18, zt + 0.02), extrude=0.006), M["silk"])
    make_obj(root, "Matrix_Corner", [bm_cyl(0.2, 0.07, (cx + sx * (sw / 2 + 0.2), by - 0.2, zc + sz * (sh / 2 + 0.2)), axis="Y", segs=12) for sx in (-1, 1) for sz in (-1, 1)], M["gold"])


# ================================================================== development boards
BOARD_PINS = {
    "m2560": (30.0, 10.6, "front"),
    "leonardo": (21.0, 8.6, "front"),
    "nano": (13.0, 4.8, "twelve"),
    "esp32": (21.5, 9.6, "twelve"),
    "esp8266": (21.0, 9.0, "twelve"),
    "pico": (19.0, 7.0, "twelve"),
}


def dev_pins(key):
    w, d, layout = BOARD_PINS[key]
    yf, yb = -(d / 2 - 0.7), d / 2 - 0.7
    if layout == "twelve":
        front = ["3v3", "5v", "gnd", "vin", "a0", "a1", "a2", "a3", "a4", "a5", "d13", "d12"]
        back = [f"d{i}" for i in range(12)]
        n = 12
        span = w - 3.0
        xs = [(-span / 2) + i * (span / (n - 1)) for i in range(n)]
        pins = {p: (xs[i], yf, 2.35) for i, p in enumerate(front)}
        pins.update({p: (xs[i], yb, 2.35) for i, p in enumerate(back)})
        return (w, d), pins
    front = ["a0", "a1", "a2", "a3", "a4", "a5", "gnd", "vin", "5v", "3v3"]
    back = [f"d{i}" for i in range(14)]
    span_f = w - 4.2
    span_b = w - 3.0
    pins = {p: ((-span_f / 2) + i * (span_f / 9), yf, 2.35) for i, p in enumerate(front)}
    pins.update({p: ((-span_b / 2) + i * (span_b / 13), yb, 2.35) for i, p in enumerate(back)})
    return (w, d), pins


def board_base(root, key, w, d, pcb_mat, pcb_top=0.9, thickness=0.17):
    # sits a little above the bench with rubber feet, like a real dev board
    zc = pcb_top - thickness / 2
    make_obj(root, key + "_PCB", bm_round_rect(w, d, 0.45, zc - thickness / 2, zc + thickness / 2), pcb_mat, bevel=0.05)
    make_obj(root, key + "_PCBTop", bm_box((w - 0.75, d - 0.75, 0.03), (0, 0, pcb_top + 0.015)), pcb_mat, bevel=0.04)
    for sx in (-1, 1):
        for sy in (-1, 1):
            make_obj(root, f"{key}_Hole{sx}{sy}", bm_cyl(0.28, 0.04, (sx * (w / 2 - 0.55), sy * (d / 2 - 0.55), pcb_top + 0.03), segs=16), M["gold"])
            make_obj(root, f"{key}_HoleIn{sx}{sy}", bm_cyl(0.16, 0.05, (sx * (w / 2 - 0.55), sy * (d / 2 - 0.55), pcb_top + 0.045), segs=14), M["pcb_black"])
    # little rubber feet
    make_obj(root, key + "_Feet", [bm_cyl(0.3, 0.2, (sx * (w / 2 - 1.1), sy * (d / 2 - 1.1), 0.45), segs=14) for sx in (-1, 1) for sy in (-1, 1)], M["rubber"], smooth=True)


def board_headers(root, key, w, d, pins, yf, yb):
    for label, y in (("F", yf), ("B", yb)):
        xs = sorted({round(x, 3) for (x, yy, zz) in pins.values() if abs(yy - y) < 0.05})
        if not xs:
            continue
        # split into groups of max 10 for natural header blocks
        groups = [xs[i:i + 8] for i in range(0, len(xs), 8)]
        for gi, grp in enumerate(groups):
            x0, x1 = min(grp), max(grp)
            make_obj(root, f"{key}_Hdr{label}{gi}", bm_box((x1 - x0 + 0.7, 0.66, 0.44), ((x0 + x1) / 2, y, 1.34)), M["black"], bevel=0.05)
            posts = [bm_box((0.15, 0.15, 1.0), (x, y, 1.38)) for x in xs if x0 - 0.01 <= x <= x1 + 0.01]
            make_obj(root, f"{key}_Posts{label}{gi}", posts, M["gold"])
    for p, (x, y, z) in pins.items():
        sy = 1 if y > 0 else -1
        make_obj(root, f"{key}_PinLeg_{p}", bm_rod((x, y, 1.15), (x, y, z), 0.075, segs=6, square=True), M["gold"])


def board_usb(root, key, x, y, mat_metal=None, usb_type="c"):
    # USB connector on the front edge (near the camera, -Y)
    if usb_type == "c":
        make_obj(root, key + "_USB", bm_box((1.85, 1.15, 0.72), (x, y, 1.17)), M["tin"], bevel=0.2)
        make_obj(root, key + "_USBSlot", bm_box((1.35, 0.08, 0.3), (x, y - 0.585, 1.17)), M["black"], bevel=0.12)
    elif usb_type == "micro":
        make_obj(root, key + "_USB", bm_box((1.25, 0.82, 0.55), (x, y, 1.1)), M["tin"], bevel=0.14)
        make_obj(root, key + "_USBSlot", bm_box((0.9, 0.08, 0.22), (x, y - 0.42, 1.1)), M["black"], bevel=0.1)
    else:
        make_obj(root, key + "_USB", bm_box((2.2, 1.6, 1.35), (x, y, 1.45)), M["tin"], bevel=0.12)
        make_obj(root, key + "_USBSlot", bm_box((1.55, 0.1, 0.55), (x, y - 0.82, 1.45)), M["black"], bevel=0.05)


def build_dev_boards():
    # Arduino Mega 2560 ----------------------------------------------------------------
    (w, d), pins = dev_pins("m2560")
    root = new_root("m2560", pins=pins)
    make_obj(root, "Mega_Board", bm_round_rect(w, d, 0.5, 0.64, 0.92), M["pcb_teal"], bevel=0.05)
    make_obj(root, "Mega_Top", bm_box((w - 0.8, d - 0.8, 0.035), (0, 0, 0.935)), M["pcb_teal"], bevel=0.04)
    yf, yb = -d / 2 + 0.68, d / 2 - 0.68
    board_headers(root, "Mega", w, d, pins, yf, yb)
    # second double-row header block (decorative) + big chip, USB-B, barrel jack, headers
    make_obj(root, "Mega_ExtraHdr", bm_box((4.2, 1.35, 0.52), (w / 2 - 3.7, -1.0, 1.23)), M["black"], bevel=0.06)
    make_obj(root, "Mega_ExtraPins", [bm_box((0.15, 0.15, 0.4), (w / 2 - 5.3 + i * 0.62, -1.35 + j * 0.62, 1.66)) for i in range(6) for j in range(2)], M["gold"])
    make_obj(root, "Mega_IC", bm_box((5.1, 1.05, 0.32), (-2.0, 2.25, 1.12)), M["black"], bevel=0.08)
    make_obj(root, "Mega_IC2", bm_box((1.4, 1.1, 0.3), (-6.4, 2.2, 1.1)), M["black"], bevel=0.08)
    make_obj(root, "Mega_USB", bm_box((2.3, 1.75, 1.25), (-8.6, -d / 2 + 0.7, 1.45)), M["tin"], bevel=0.12)
    make_obj(root, "Mega_USBSlot", bm_box((1.6, 0.1, 0.5), (-8.6, -d / 2 - 0.2, 1.45)), M["black"], bevel=0.05)
    make_obj(root, "Mega_Jack", bm_box((2.1, 1.65, 1.2), (-11.7, -d / 2 + 0.72, 1.42)), M["black"], bevel=0.1)
    make_obj(root, "Mega_JackTop", bm_cyl(0.6, 0.1, (-11.7, -d / 2 + 0.72, 2.04), segs=18), M["tin"], smooth=True)
    make_obj(root, "Mega_Btn", [bm_cyl(0.42, 0.28, (w / 2 - 1.8, -d / 2 + 1.1, 1.08), segs=18), bm_cyl(0.25, 0.2, (w / 2 - 1.8, -d / 2 + 1.1, 1.3), segs=16)], M["black"], smooth=True)
    make_obj(root, "Mega_Text", [bm_text("ARDUINO", 0.52, (2.5, 2.55, 0.958), extrude=0.006), bm_text("MEGA 2560", 0.42, (2.5, 1.95, 0.958), extrude=0.006)], M["silk"])
    for k, (x, c) in enumerate(((-5.0, M["lens_red"]), (-4.1, M["lens_white"]), (-3.2, M["lens_red"]))):
        mini_led(root, f"Mega_Led{k}", x, 3.6, 0.95, c, 0.16, 0.22)

    # Arduino Leonardo ----------------------------------------------------------------
    (w, d), pins = dev_pins("leonardo")
    root = new_root("leonardo", pins=pins)
    make_obj(root, "Leo_Board", bm_round_rect(w, d, 0.5, 0.64, 0.92), M["pcb_teal"], bevel=0.05)
    make_obj(root, "Leo_Top", bm_box((w - 0.8, d - 0.8, 0.035), (0, 0, 0.935)), M["pcb_teal"], bevel=0.04)
    yf, yb = -d / 2 + 0.68, d / 2 - 0.68
    board_headers(root, "Leo", w, d, pins, yf, yb)
    make_obj(root, "Leo_IC", bm_box((4.2, 1.0, 0.3), (-2.0, 2.0, 1.11)), M["black"], bevel=0.08)
    board_usb(root, "Leo", -7.4, -d / 2 + 0.2, usb_type="c")
    make_obj(root, "Leo_Jack", bm_box((1.8, 1.5, 1.05), (0.5, -d / 2 + 0.72, 1.35)), M["black"], bevel=0.1)
    make_obj(root, "Leo_JackTop", bm_cyl(0.52, 0.1, (0.5, -d / 2 + 0.72, 1.9), segs=18), M["tin"], smooth=True)
    make_obj(root, "Leo_Btn", [bm_cyl(0.42, 0.28, (w / 2 - 1.7, -d / 2 + 1.1, 1.08), segs=18), bm_cyl(0.25, 0.2, (w / 2 - 1.7, -d / 2 + 1.1, 1.3), segs=16)], M["black"], smooth=True)
    make_obj(root, "Leo_Text", [bm_text("ARDUINO", 0.46, (2.0, 2.25, 0.958), extrude=0.006), bm_text("LEONARDO", 0.34, (2.0, 1.68, 0.958), extrude=0.006)], M["silk"])
    for k, x in enumerate((-4.6, -3.8)):
        mini_led(root, f"Leo_Led{k}", x, 3.15, 0.95, M["lens_red"] if k == 0 else M["lens_white"], 0.15, 0.2)

    # Arduino Nano --------------------------------------------------------------------
    (w, d), pins = dev_pins("nano")
    root = new_root("nano", pins=pins)
    make_obj(root, "Nano_Board", bm_round_rect(w, d, 0.37, 0.82, 1.04), M["pcb_blue"], bevel=0.045)
    make_obj(root, "Nano_Top", bm_box((w - 0.62, d - 0.62, 0.03), (0, 0, 1.055)), M["pcb_blue"], bevel=0.035)
    yf, yb = -d / 2 + 0.7, d / 2 - 0.7
    for lbl, y in (("F", yf), ("B", yb)):
        xs = sorted({round(x, 3) for (x, yy, _) in pins.values() if abs(yy - y) < 0.05})
        make_obj(root, "Nano_Hdr" + lbl, bm_box((xs[-1] - xs[0] + 0.6, 0.48, 0.34), (0, y, 1.21)), M["black"], bevel=0.04)
        make_obj(root, "Nano_Posts" + lbl, [bm_box((0.13, 0.13, 0.55), (x, y, 1.62)) for x in xs], M["gold"])
    for p, (x, y, z) in pins.items():
        make_obj(root, f"Nano_Leg_{p}", bm_box((0.13, 0.13, 1.0), (x, y, 0.82)), M["gold"])
    make_obj(root, "Nano_IC", bm_box((3.5, 0.95, 0.24), (-0.3, 0.25, 1.19)), M["black"], bevel=0.07)
    board_usb(root, "Nano", -w / 2 + 0.55, 0.0, usb_type="micro")
    make_obj(root, "Nano_Btn", [bm_box((0.68, 0.5, 0.2), (w / 2 - 0.75, 0.25, 1.16)), bm_cyl(0.24, 0.18, (w / 2 - 0.75, 0.25, 1.32), segs=14)], M["black"], bevel=0.07)
    make_obj(root, "Nano_Text", [bm_text("ARDUINO", 0.23, (1.4, 0.92, 1.075), extrude=0.004), bm_text("NANO", 0.34, (1.4, 0.58, 1.075), extrude=0.005)], M["silk"])
    for k, x in enumerate((-4.1, -3.5, -2.9)):
        mini_led(root, f"Nano_Led{k}", x, 1.05, 1.065, M["lens_red"] if k != 1 else M["lens_white"], 0.12, 0.16)

    # ESP32 DevKit --------------------------------------------------------------------
    (w, d), pins = dev_pins("esp32")
    root = new_root("esp32", pins=pins)
    make_obj(root, "Esp32_Board", bm_round_rect(w, d, 0.35, 0.72, 0.94), M["pcb_black"], bevel=0.045)
    make_obj(root, "Esp32_Top", bm_box((w - 0.65, d - 0.65, 0.03), (0, 0, 0.955)), M["pcb_black"], bevel=0.035)
    yf, yb = -d / 2 + 0.62, d / 2 - 0.62
    board_headers(root, "Esp32", w, d, pins, yf, yb)
    # silver RF shield over the right-hand end
    sx = w / 2 - 3.6
    make_obj(root, "Esp32_ShieldBase", bm_box((4.6, 4.1, 0.12), (sx, 0, 0.99)), M["black"], bevel=0.06)
    make_obj(root, "Esp32_Shield", bm_box((4.25, 3.75, 0.42), (sx, 0, 1.22)), M["aluminium"], bevel=0.11)
    make_obj(root, "Esp32_ShieldMark", [bm_text("ESP32-WROOM", 0.37, (sx - 0.25, 0.55, 1.445), extrude=0.006), bm_text("32", 0.55, (sx - 0.6, -0.25, 1.445), extrude=0.007), bm_text("WiFi+BLE", 0.26, (sx + 0.15, -0.62, 1.442), extrude=0.005)], M["steel_dark"])
    # meander PCB antenna at the far right end
    ax0, ax1 = sx + 2.55, w / 2 - 0.6
    gold_trace(root, "Esp32_Ant", [(ax0, 0.9), (ax1, 0.9), (ax1, -0.9), (ax0 + 0.45, -0.9), (ax0 + 0.45, 0.45), (ax1 - 0.45, 0.45), (ax1 - 0.45, 0.0), (ax0 + 0.8, 0.0), (ax0 + 0.8, -0.45), (ax1 - 0.8, -0.45)], 0.965, r=0.09, mat=M["gold"])
    board_usb(root, "Esp32", -w / 2 + 0.7, -d / 2 + 0.15, usb_type="micro")
    make_obj(root, "Esp32_Btn1", [bm_box((0.72, 0.5, 0.18), (-w / 2 + 2.3, -d / 2 + 1.2, 1.05)), bm_cyl(0.24, 0.22, (-w / 2 + 2.3, -d / 2 + 1.2, 1.25), segs=16)], M["black"], bevel=0.07)
    make_obj(root, "Esp32_Btn2", [bm_box((0.72, 0.5, 0.18), (-w / 2 + 1.4, -d / 2 + 1.2, 1.05)), bm_cyl(0.24, 0.22, (-w / 2 + 1.4, -d / 2 + 1.2, 1.25), segs=16)], M["black"], bevel=0.07)
    make_obj(root, "Esp32_Text", [bm_text("ESP32", 0.34, (-1.9, -0.15, 0.972), extrude=0.006), bm_text("DEVKIT V1", 0.25, (-1.9, -0.55, 0.972), extrude=0.005)], M["silk"])
    for k, x in enumerate((-1.0, -1.55, -2.1)):
        mini_led(root, f"Esp32_Led{k}", x, 1.4, 0.98, M["lens_red"] if k == 0 else M["lens_white"], 0.14, 0.18)

    # NodeMCU ESP8266 -----------------------------------------------------------------
    (w, d), pins = dev_pins("esp8266")
    root = new_root("esp8266", pins=pins)
    make_obj(root, "Nodemcu_Board", bm_round_rect(w, d, 0.4, 0.68, 0.9), M["pcb_blue"], bevel=0.045)
    make_obj(root, "Nodemcu_Top", bm_box((w - 0.7, d - 0.7, 0.03), (0, 0, 0.915)), M["pcb_blue"], bevel=0.035)
    yf, yb = -d / 2 + 0.6, d / 2 - 0.6
    board_headers(root, "Nodemcu", w, d, pins, yf, yb)
    sx = w / 2 - 3.45
    make_obj(root, "Nodemcu_Shield", bm_box((3.9, 3.5, 0.42), (sx, 0, 1.2)), M["aluminium"], bevel=0.12)
    make_obj(root, "Nodemcu_ShieldMark", [bm_text("WiFi", 0.62, (sx - 0.45, 0.45, 1.415), extrude=0.007), bm_text("ESP8266", 0.38, (sx - 0.1, -0.25, 1.415), extrude=0.006), bm_text("ISM 2.4GHz", 0.24, (sx + 0.1, -0.68, 1.415), extrude=0.005)], M["steel_dark"])
    gold_trace(root, "Nodemcu_Ant", [(sx + 2.1, 0.72), (w / 2 - 0.55, 0.72), (w / 2 - 0.55, -0.72), (sx + 2.45, -0.72), (sx + 2.45, 0.3), (w / 2 - 0.95, 0.3), (w / 2 - 0.95, -0.25), (sx + 2.8, -0.25), (sx + 2.8, -0.05)], 0.93, r=0.085, mat=M["gold"])
    board_usb(root, "Nodemcu", -w / 2 + 0.7, -d / 2 + 0.15, usb_type="micro")
    for k, x in enumerate((-w / 2 + 2.2, -w / 2 + 1.4)):
        make_obj(root, f"Nodemcu_Btn{k}", [bm_box((0.68, 0.48, 0.18), (x, -d / 2 + 1.2, 1.02)), bm_cyl(0.23, 0.2, (x, -d / 2 + 1.2, 1.22), segs=16)], M["black"], bevel=0.07)
    make_obj(root, "Nodemcu_Text", [bm_text("ESP8266", 0.42, (-1.7, 0.0, 0.94), extrude=0.006), bm_text("NodeMCU", 0.3, (-1.7, -0.5, 0.94), extrude=0.005)], M["silk"])
    for k, x in enumerate((-0.9, -1.4, -1.9)):
        mini_led(root, f"Nodemcu_Led{k}", x, 1.35, 0.95, M["lens_red"] if k == 0 else M["lens_white"], 0.14, 0.18)

    # Raspberry Pi Pico ---------------------------------------------------------------
    (w, d), pins = dev_pins("pico")
    root = new_root("pico", pins=pins)
    make_obj(root, "Pico_Board", bm_round_rect(w, d, 0.3, 0.84, 1.05), M["pcb_green"], bevel=0.04)
    make_obj(root, "Pico_Top", bm_box((w - 0.65, d - 0.65, 0.03), (0, 0, 1.065)), M["pcb_green"], bevel=0.035)
    # castellated edges: gold pads along both long sides
    for sy in (-1, 1):
        pads = [bm_box((0.44, 0.36, 0.045), (x, sy * (d / 2 - 0.22), 1.06)) for x in sorted({round(xx, 3) for (xx, yy, _) in pins.values() if abs(yy - sy * (d / 2 - 0.65)) < 0.05})]
        make_obj(root, "Pico_Castle" + ("F" if sy < 0 else "B"), pads, M["gold"])
    for p, (x, y, z) in pins.items():
        make_obj(root, f"Pico_Foot_{p}", bm_box((0.22, 0.22, 0.74), (x, y, 0.67)), M["gold"])
    # centre module: RP2040, flash, crystal, BOOTSEL, USB at the left short end
    make_obj(root, "Pico_RP2040", bm_box((1.45, 1.45, 0.26), (2.2, 0, 1.2)), M["black"], bevel=0.08)
    make_obj(root, "Pico_Flash", bm_box((0.9, 0.72, 0.2), (-1.6, -0.55, 1.13)), M["black"], bevel=0.06)
    make_obj(root, "Pico_Xtal", [bm_box((0.85, 0.4, 0.2), (-1.5, 0.55, 1.13)), bm_box((0.15, 0.42, 0.22), (-1.5, 0.55, 1.13))], M["tin"], bevel=0.06)
    make_obj(root, "Pico_Btn", [bm_box((0.62, 0.42, 0.16), (-3.2, 0.0, 1.15)), bm_cyl(0.2, 0.16, (-3.2, 0, 1.3), segs=14)], M["white"], bevel=0.06)
    board_usb(root, "Pico", -w / 2 + 0.45, 0.0, usb_type="micro")
    make_obj(root, "Pico_Text", [bm_text("Raspberry Pi", 0.3, (2.0, 1.2, 1.09), extrude=0.005), bm_text("Pico", 0.55, (2.0, -1.1, 1.09), extrude=0.007)], M["silk"])
    mini_led(root, "Pico_Led", 4.8, 0.0, 1.095, M["lens_green"] if "lens_green" in M else M["green"], 0.18, 0.22)


# ================================================================== motors / power / inputs
def build_stepper(root):
    # NEMA-17: aluminium end caps, laminated steel stack, shaft, 5-pin lead frame
    make_obj(root, "Nema_Stack", [bm_box((3.95, 3.95, 0.28), (0, 0, 1.86 + k * 0.31)) for k in range(6)], M["steel"], bevel=0.08)
    make_obj(root, "Nema_StackDark", [bm_box((4.02, 4.02, 0.12), (0, 0, 2.01 + k * 0.31)) for k in range(6)], M["steel_dark"], bevel=0.03)
    for sz in (-1, 1):
        make_obj(root, f"Nema_Cap{sz}", bm_round_rect(4.55, 4.55, 0.55, 2.05 + sz * 1.22 - 0.26, 2.05 + sz * 1.22 + 0.26), M["aluminium"], bevel=0.1)
        for sx in (-1, 1):
            for sy in (-1, 1):
                make_obj(root, f"Nema_Bolt{sz}{sx}{sy}", bm_cyl(0.23, 0.12, (sx * 1.72, sy * 1.72, 2.05 + sz * 1.42), segs=14), M["steel_dark"], smooth=True)
    make_obj(root, "Nema_Front", bm_cyl(1.25, 0.3, (0, 0, 3.55), segs=30), M["steel"], smooth=True, bevel=0.08)
    make_obj(root, "Nema_Shaft", bm_cyl(0.34, 1.55, (0, 0, 4.42), segs=20), M["tin"], smooth=True)
    make_obj(root, "Nema_ShaftFlat", bm_box((0.25, 0.68, 1.1), (0, 0, 4.5)), M["steel_dark"], bevel=0.05)
    make_obj(root, "Nema_Label", [bm_text("NEMA 17", 0.55, (0, -2.06, 3.05), rot=(math.pi / 2, 0, 0), extrude=0.008), bm_text("1.8 deg / 1.5 A", 0.25, (0, -2.065, 2.55), rot=(math.pi / 2, 0, 0), extrude=0.005)], M["silk"])
    for x, mat in ((-2, M["red"]), (-1, M["blue"]), (0, M["green"]), (1, M["black"]), (2, M["yellow"])):
        make_obj(root, f"Nema_Lead{x}", bm_polyline([(x, -1.9, 2.8), (x * 0.95, -2.25, 2.3), (x, -2.2, 1.1), (x, -1.9, 0.35), (x, -1.5, 0.0)], 0.09), mat, smooth=True)
    make_obj(root, "Nema_Connector", bm_box((4.6, 0.35, 0.55), (0, -1.95, 2.85)), M["white"], bevel=0.08)


def build_bldc(root):
    # brushless outrunner: black base, aluminium bell with vents, shaft, three leads
    make_obj(root, "Bldc_Base", bm_cyl(2.72, 0.82, (0, 0, 2.02), segs=40), M["black"], smooth=True, bevel=0.1)
    make_obj(root, "Bldc_BaseRing", bm_cyl(2.82, 0.18, (0, 0, 1.72), segs=40), M["steel_dark"], smooth=True)
    make_obj(root, "Bldc_Bell", bm_cyl(2.58, 2.15, (0, 0, 3.55), segs=42), M["aluminium"], smooth=True, bevel=0.16)
    make_obj(root, "Bldc_BellTop", bm_cyl(2.35, 0.34, (0, 0, 4.76), segs=40), M["aluminium"], smooth=True, bevel=0.1)
    for k in range(6):
        a = math.tau * k / 6
        make_obj(root, f"Bldc_Vent{k}", bm_box((0.72, 0.5, 0.12), (math.cos(a) * 1.55, math.sin(a) * 1.55, 4.9)), M["steel_dark"], bevel=0.1)
        make_obj(root, f"Bldc_Rib{k}", bm_box((0.72, 0.12, 2.0), (math.cos(a + 0.26) * 2.56, math.sin(a + 0.26) * 2.56, 3.5)), M["steel_dark"], bevel=0.08)
    make_obj(root, "Bldc_Shaft", bm_cyl(0.32, 1.35, (0, 0, 5.45), segs=20), M["tin"], smooth=True)
    make_obj(root, "Bldc_Hub", bm_cyl(0.62, 0.38, (0, 0, 5.05), segs=24), M["steel_dark"], smooth=True)
    make_obj(root, "Bldc_Label", bm_text("BRUSHLESS 1000KV", 0.3, (0, -2.59, 3.55), rot=(math.pi / 2, 0, 0), extrude=0.005), M["steel_dark"])
    for x, mat, nm in ((-1, M["red"], "A"), (0, M["yellow"], "B"), (1, M["blue"], "C")):
        make_obj(root, "Bldc_Wire" + nm, bm_polyline([(x * 0.9, -1.35, 1.65), (x * 1.1, -2.1, 1.45), (x, -2.25, 0.8), (x, -1.9, 0.35), (x, -1.6, 0.0)], 0.1), mat, smooth=True)
    make_obj(root, "Bldc_Conn", bm_box((2.9, 0.35, 0.5), (0, -1.9, 2.0)), M["black"], bevel=0.08)


def build_aabattery(root):
    make_obj(root, "AA_Holder", bm_round_rect(12.6, 4.6, 0.55, 1.12, 2.02), M["black"], bevel=0.12)
    make_obj(root, "AA_Floor", bm_box((11.7, 3.75, 0.1), (0, 0, 2.06)), M["carbon"], bevel=0.05)
    for sy, mat, label in ((-0.95, M["yellow"], "AA 1.5V"), (0.95, M["white"], "AA 1.5V")):
        make_obj(root, f"AA_Cell{sy}", [bm_cyl(0.94, 4.9, (-0.1, sy, 2.94), axis="X", segs=32), bm_cyl(0.94, 0.18, (-2.62, sy, 2.94), axis="X", segs=26), bm_cyl(0.94, 0.16, (2.42, sy, 2.94), axis="X", segs=26)], mat if sy < 0 else M["black"], smooth=True, bevel=0.06)
        make_obj(root, f"AA_Cap{sy}", [bm_cyl(0.88, 0.14, (-2.72, sy, 2.94), axis="X", segs=24), bm_cyl(0.34, 0.22, (-2.88, sy, 2.94), axis="X", segs=18), bm_cyl(0.86, 0.12, (2.56, sy, 2.94), axis="X", segs=24)], M["tin"], smooth=True)
        make_obj(root, f"AA_Band{sy}", bm_cyl(0.955, 0.82, (1.0, sy, 2.94), axis="X", segs=34), M["copper_dark"] if sy > 0 else M["black_gloss"], smooth=True)
        make_obj(root, f"AA_Label{sy}", bm_text(label, 0.34, (-0.5, sy - 0.0, 3.895), extrude=0.004), M["carbon"] if sy < 0 else M["silk"])
    make_obj(root, "AA_Springs", [bm_helix(0.5, 3.25, 4.05, 3, 0.07, center=(-0.3, -1.0), steps=40)], M["tin"], smooth=True)
    make_obj(root, "AA_Screw", bm_cyl(0.3, 0.09, (5.45, 0.0, 2.06), segs=16), M["tin"], smooth=True)
    # red / black leads to the pins at +/-1
    make_obj(root, "AA_Leads", [bm_polyline([(-1, 2.25, 1.95), (-1, 2.65, 1.7), (-1, 2.65, 0.3), (-1, 2.2, 0.0), (-1, 1.6, 0.0)], 0.1),
                                bm_polyline([(1, 2.25, 1.95), (1, 2.65, 1.7), (1, 2.65, 0.3), (1, 2.2, 0.0), (1, 1.6, 0.0)], 0.1)], M["red"], smooth=True)
    make_obj(root, "AA_LeadsBlack", bm_polyline([(1.35, 2.24, 1.92), (1.55, 2.62, 1.65), (1.55, 2.6, 0.32), (1.35, 2.1, 0.0), (1.35, 1.6, 0.0)], 0.095), M["black_gloss"], smooth=True)


def build_usbpower(root):
    # white USB wall charger with a USB-A port and foldable pins
    make_obj(root, "Usb_Charger", bm_round_rect(4.5, 2.85, 0.5, 1.72, 4.95), M["white"], bevel=0.22)
    make_obj(root, "Usb_Face", bm_box((3.15, 0.08, 1.35), (0, -1.44, 3.6)), material("Up_ChargerFace", (0.82, 0.83, 0.84), rough=0.35), bevel=0.06)
    make_obj(root, "Usb_Port", bm_box((1.55, 0.1, 0.62), (-0.6, -1.49, 3.62)), M["black"], bevel=0.05)
    make_obj(root, "Usb_Tongue", bm_box((1.25, 0.11, 0.2), (-0.6, -1.51, 3.62)), M["blue"], bevel=0.03)
    make_obj(root, "Usb_Led", bm_box((0.18, 0.06, 0.12), (1.3, -1.49, 4.0)), M["lens_green"] if "lens_green" in M else M["green"], bevel=0.02)
    make_obj(root, "Usb_Text", [bm_text("USB", 0.34, (1.15, -1.495, 3.35), rot=(math.pi / 2, 0, 0), extrude=0.006), bm_text("5V 1A", 0.26, (1.15, -1.495, 3.05), rot=(math.pi / 2, 0, 0), extrude=0.005)], M["steel_dark"])
    make_obj(root, "Usb_Prongs", [bm_box((0.42, 1.1, 0.12), (-0.95, 1.85, 3.6), ), bm_box((0.42, 1.1, 0.12), (0.95, 1.85, 3.6))], M["tin"], bevel=0.03)
    make_obj(root, "Usb_Leads", [bm_polyline([(-0.7, 0, 1.72), (-0.7, 0.2, 1.25), (-1, 0.2, 0.55), (-1, 0, 0.0)], 0.11), bm_polyline([(0.7, 0, 1.72), (0.7, 0.2, 1.25), (1, 0.2, 0.55), (1, 0, 0.0)], 0.11)], M["black"], smooth=True)


def build_barreljack(root):
    root = new_root("barreljack")
    make_obj(root, "Jack_Body", bm_round_rect(4.2, 3.4, 0.4, 1.25, 3.7), M["black"], bevel=0.14)
    make_obj(root, "Jack_Top", bm_box((3.45, 2.65, 0.12), (0, 0, 3.75)), M["black_gloss"], bevel=0.08)
    make_obj(root, "Jack_Ring", bm_cyl(0.92, 0.2, (0, -1.68, 2.5), axis="Y", segs=30), M["tin"], smooth=True)
    make_obj(root, "Jack_Tube", bm_cyl(0.76, 0.26, (0, -1.72, 2.5), axis="Y", segs=28), M["steel_dark"], smooth=True)
    make_obj(root, "Jack_Hole", bm_cyl(0.52, 0.28, (0, -1.77, 2.5), axis="Y", segs=24), M["black_gloss"], smooth=True)
    make_obj(root, "Jack_Pin", bm_cyl(0.2, 0.3, (0, -1.86, 2.5), axis="Y", segs=16), M["gold"], smooth=True)
    make_obj(root, "Jack_Side", bm_box((0.18, 0.65, 0.72), (-2.16, -0.3, 2.5)), M["steel"], bevel=0.05)
    make_obj(root, "Jack_Text", [bm_text("DC 5.5x2.1", 0.3, (0, 0.25, 3.83), extrude=0.005), bm_text("CENTER +", 0.22, (0, -0.2, 3.83), extrude=0.004)], M["silk_dim"])
    for x in (-1, 1):
        make_obj(root, f"Jack_Leg{x}", bm_polyline([(x * 0.7, 0.3, 1.3), (x, 0.35, 0.9), (x, 0.15, 0.45), (x, 0, 0.0)], 0.12, segs=8, square=True), M["tin"])


def build_keypad(root):
    key = "keypad44"
    xs = sorted(v[0] for v in SPECS[key]["pins"].values())
    cx = (min(xs) + max(xs)) / 2
    # membrane pad sits just in front of the pin header
    kx, ky = cx, -1.15
    w, d = 7.6, 8.6
    make_obj(root, "Keypad_Body", bm_box((w, d, 0.32), (kx, ky, 1.74)), M["pcb_black"], bevel=0.2)
    make_obj(root, "Keypad_Film", bm_box((w - 0.35, d - 0.35, 0.08), (kx, ky, 1.94)), M["black_gloss"], bevel=0.14)
    make_obj(root, "Keypad_Flex", bm_box((w + 0.5, 1.9, 0.08), (kx, 1.0, 1.64)), material("Up_KeypadFlex", (0.42, 0.24, 0.05), rough=0.35, coat=0.4), bevel=0.12)
    make_obj(root, "Keypad_Stiff", bm_box((w + 0.3, 1.1, 0.1), (kx, 1.35, 1.68)), M["pcb_dark"], bevel=0.06)
    # 4 x 4 keypad: columns C1..C4 left-to-right, rows R1..R4 back-to-front (1..12,* ,0,#)
    labels = [["1", "2", "3", "A"], ["4", "5", "6", "B"], ["7", "8", "9", "C"], ["*", "0", "#", "D"]]
    pitch = 1.72
    for r in range(4):
        for c in range(4):
            x = kx + (c - 1.5) * pitch
            y = ky + (r - 1.5) * pitch
            make_obj(root, f"Key_{r}_{c}", bm_round_rect(1.42, 1.42, 0.22, 2.0, 2.22), M["white"], bevel=0.06)
            make_obj(root, f"KeyFace_{r}_{c}", bm_round_rect(1.26, 1.26, 0.18, 2.2, 2.245), material("Up_KeyFace", (0.9, 0.9, 0.87), rough=0.42), bevel=0.05)
            make_obj(root, f"KeyText_{r}_{c}", bm_text(labels[r][c], 0.62, (x, y, 2.27), extrude=0.006), M["steel_dark"])
    # traces and header at the back
    for x in xs:
        make_obj(root, f"Keypad_Trace{x}", bm_box((0.1, 0.42, 0.035), (x, 0.2, 1.86)), M["gold_dark"])
    make_obj(root, "Keypad_Header", bm_box((xs[-1] - xs[0] + 0.65, 0.7, 0.42), (cx, 0.15, 1.72)), M["black"], bevel=0.05)
    make_obj(root, "Keypad_Posts", [bm_box((0.15, 0.15, 0.85), (x, 0.15, 1.25)) for x in xs], M["gold"])


def build_rotary(root):
    key = "rotary"
    root = new_root(key)
    pins = spec_blender_pins(key)
    xs = sorted({v[0] for v in pins.values()})
    cx = (min(xs) + max(xs)) / 2
    zt = 1.82
    pcb(root, key, cx, 0, 4.9, 4.3, zt, mat=M["pcb_blue"], holes=True, hole_inset=0.42)
    header(root, key, xs, y=0.25, ztop=zt, block_h=0.38, pin_h=0.44)
    bx, by = cx, -0.75
    make_obj(root, "Rotary_Base", bm_cyl(1.35, 0.32, (bx, by, zt + 0.16), segs=32), M["black"], smooth=True)
    make_obj(root, "Rotary_Body", bm_cyl(1.08, 0.85, (bx, by, zt + 0.62), segs=32), M["steel_dark"], smooth=True, bevel=0.06)
    make_obj(root, "Rotary_Bush", bm_cyl(0.5, 0.25, (bx, by, zt + 1.14), segs=24), M["aluminium"], smooth=True)
    make_obj(root, "Rotary_Shaft", bm_cyl(0.25, 0.45, (bx, by, zt + 1.42), segs=18), M["tin"], smooth=True)
    make_obj(root, "Rotary_Knob", [bm_cyl(0.68, 0.88, (bx, by, zt + 1.95), segs=26), bm_cyl(0.72, 0.1, (bx, by, zt + 2.42), segs=26)], M["black"], smooth=True, bevel=0.06)
    make_obj(root, "Rotary_Pointer", bm_box((0.1, 0.38, 0.07), (bx, by - 0.36, zt + 2.5)), M["silk"], bevel=0.025)
    make_obj(root, "Rotary_Label", bm_text("ROTARY", 0.3, (cx, 1.6, zt + 0.022), extrude=0.006), M["silk"])
    for k, x in enumerate((-1.5, -0.5, 0.5, 1.5)):
        make_obj(root, f"Rotary_Mark{k}", bm_text(str(k + 1), 0.28, (bx + x, by + 1.55, zt + 0.025), extrude=0.005), M["silk_dim"])


def build_vibmotor(root):
    key = "vibmotor"
    root = new_root(key)
    pins = spec_blender_pins(key)
    mx, my = 0.0, 0.0
    make_obj(root, "Vib_Base", bm_round_rect(2.9, 2.6, 0.5, 1.34, 1.5), M["black"], bevel=0.08)
    make_obj(root, "Vib_Coin", bm_cyl(1.12, 0.52, (mx, my, 1.78), segs=36), M["aluminium"], smooth=True, bevel=0.08)
    make_obj(root, "Vib_CoinTop", bm_cyl(0.96, 0.06, (mx, my, 2.06), segs=32), M["tin"], smooth=True)
    make_obj(root, "Vib_Weight", [bm_cyl(0.36, 0.22, (mx + 0.35, my, 2.18), segs=22), bm_box((0.72, 0.42, 0.22), (mx + 0.72, my, 2.18))], M["brass"], smooth=True, bevel=0.08)
    make_obj(root, "Vib_Label", bm_text("VIB", 0.24, (mx, my - 0.55, 2.095), extrude=0.005), M["steel_dark"])
    make_obj(root, "Vib_Leads", [bm_polyline([(-0.75, -0.75, 1.5), (-1.35, -1.15, 1.35), (-1.6, -1.1, 0.65), (-1.3, -0.9, 0.22), (-1.0, -0.95, 0.0)], 0.08),
                                 bm_polyline([(0.75, -0.75, 1.5), (1.35, -1.15, 1.35), (1.6, -1.1, 0.65), (1.3, -0.9, 0.22), (1.0, -0.95, 0.0)], 0.08)], M["red"], smooth=True)
    make_obj(root, "Vib_Leads2", [bm_polyline([(1.05, -0.72, 1.46), (1.6, -1.05, 1.3), (1.85, -1.0, 0.62), (1.45, -0.88, 0.0)], 0.07)], M["black"], smooth=True)
    mini_cap(root, "Vib_Pad", -0.05, -1.02, 2.05, 0.3, 0.08, M["rubber"])


def build_solenoid(root):
    key = "solenoid"
    root = new_root(key)
    # C-frame solenoid: steel U bracket, copper coil around a sliding plunger, spring return, two screw terminals
    make_obj(root, "Sol_FrameBack", bm_box((3.7, 0.42, 3.35), (0, 2.05, 2.82)), M["steel_dark"], bevel=0.08)
    for sx in (-1, 1):
        make_obj(root, f"Sol_Side{sx}", bm_box((0.42, 3.7, 0.48), (sx * 1.72, 0.45, 4.25)), M["steel"], bevel=0.08)
        make_obj(root, f"Sol_Foot{sx}", [bm_box((0.95, 0.9, 0.32), (sx * 1.72, -1.2, 1.35)), bm_cyl(0.29, 0.34, (sx * 1.72, -1.25, 1.74), axis="Z", segs=18)], M["steel"], bevel=0.07)
    make_obj(root, "Sol_Coil", bm_cyl(1.15, 2.3, (0, 0.3, 2.95), axis="Y", segs=36), M["copper"], smooth=True, bevel=0.1)
    ridges = [bm_ring(1.17, 0.085, (0, -0.7 + k * 0.25, 2.95), axis="Y", segs=28) for k in range(9)]
    make_obj(root, "Sol_Windings", ridges, M["copper_dark"], smooth=True)
    make_obj(root, "Sol_Bobbin", [bm_box((2.85, 0.25, 2.78), (0, -0.95, 2.95)), bm_box((2.85, 0.25, 2.78), (0, 1.55, 2.95))], M["black"], bevel=0.07)
    make_obj(root, "Sol_Plunger", [bm_cyl(0.52, 2.25, (0, -1.65, 2.95), axis="Y", segs=28), bm_sphere(0.52, (0, -2.78, 2.95), 24, scale=(1, 0.5, 1)),
                                   bm_cyl(0.27, 3.3, (0, -0.95, 2.95), axis="Y", segs=20)], M["aluminium"], smooth=True, bevel=0.06)
    make_obj(root, "Sol_Core", bm_cyl(0.27, 1.8, (0, 1.72, 2.95), axis="Y", segs=20), M["steel_dark"], smooth=True)
    # coil return spring visible in front of the plunger
    make_obj(root, "Sol_Spring", bm_helix(0.36, -2.7, -2.95, 0.0, 0.0, steps=2), M["tin"]) if False else None
    spring = bmesh.new()
    pts = []
    for i in range(46):
        t = i / 45
        a = math.tau * 5 * t
        pts.append((0.43 * math.cos(a), -1.9 - t * 0.8, 2.95 + 0.43 * math.sin(a)))
    for a, b in zip(pts, pts[1:]):
        merge(spring, bm_rod(a, b, 0.055, segs=6))
    make_obj(root, "Sol_SpringCoil", spring, M["tin"], smooth=True)
    # terminal block at the back with the two pins (+/-)
    make_obj(root, "Sol_Terms", bm_box((2.3, 0.55, 0.55), (0, 1.95, 1.28)), M["black"], bevel=0.08)
    for x, mat, nm in ((-1, M["red"], "P"), (1, M["black"], "N")):
        make_obj(root, "Sol_Lead" + nm, bm_polyline([(x * 0.9, 1.65, 1.3), (x * 1.25, 1.2, 1.15), (x, 0.8, 0.55), (x, 0.4, 0.22), (x, 0.0, 0.0)], 0.09), mat, smooth=True)
        make_obj(root, "Sol_Screw" + nm, bm_cyl(0.18, 0.1, (x, 1.95, 1.58), segs=14), M["tin"], smooth=True)


def build_abuzzer(root):
    key = "abuzzer"
    root = new_root(key)
    # black active buzzer with white "REMOVE SEAL" sticker, gold sound port
    make_obj(root, "ABuzz_Body", bm_cyl(1.05, 1.25, (0, 0, 2.0), segs=34), M["black"], smooth=True, bevel=0.1)
    make_obj(root, "ABuzz_Top", bm_cyl(0.93, 0.08, (0, 0, 2.66), segs=32), M["black_gloss"], smooth=True)
    make_obj(root, "ABuzz_Seal", bm_cyl(0.62, 0.045, (0, 0, 2.71), segs=28), M["yellow"], smooth=True)
    make_obj(root, "ABuzz_Port", bm_cyl(0.14, 0.06, (0, 0, 2.74), segs=16), M["black"])
    make_obj(root, "ABuzz_Plus", bm_text("+", 0.48, (-1.5, -0.15, 2.06), rot=(math.pi / 2, 0, 0), extrude=0.008), M["red"])
    for x, nm in ((-1.5, "neg"), (1.5, "pos")):
        make_obj(root, "ABuzz_Leg" + nm, bm_rod((x, 0, 1.7), (x, 0, 0.25), 0.11), M["tin"], smooth=True)
        make_obj(root, "ABuzz_Tip" + nm, bm_rod((x, 0, 0.25), (x, 0, 0.0), 0.12), M["tin"], smooth=True)


# ================================================================== breadboard variants / small boards
def build_small_board(root, key, cols, x0, rails, half_w, half_d):
    root = new_root(key)
    # two plastic halves with a centre channel and rounded outer corners
    def half(sign):
        y = sign * (half_d + 0.55) / 2
        return bm_box((half_w * 2, half_d - 0.35, 3.3), (0, y, 1.65))
    make_obj(root, key + "_Body", [half(-1), half(1), bm_box((half_w * 2 - 0.3, 1.0, 2.8), (0, 0, 1.4))], M["white_matte"], bevel=0.16)
    make_obj(root, key + "_LabelArea", bm_box((half_w * 2 - 2.2, 0.85, 0.035), (0, 0, 2.82)), M["white"], bevel=0.08)
    hb, rails_m = bmesh.new(), bmesh.new()
    z = 3.32
    rows = [5.5, 4.5, 3.5, 2.5, 1.5, -1.5, -2.5, -3.5, -4.5, -5.5]
    for c in cols:
        x = x0 - 29.5 + c
        for hz in rows:
            vs = [hb.verts.new((x + dx, -hz + dy, z)) for dx, dy in ((-0.21, -0.21), (0.21, -0.21), (0.21, 0.21), (-0.21, 0.21))]
            hb.faces.new(vs)
        if rails and c % 6 != 5:
            for rz in (7.5, 8.5, -7.5, -8.5):
                vs = [rails_m.verts.new((x + dx, -rz + dy, z)) for dx, dy in ((-0.21, -0.21), (0.21, -0.21), (0.21, 0.21), (-0.21, 0.21))]
                rails_m.faces.new(vs)
    make_obj(root, key + "_Holes", hb, M["black"])
    make_obj(root, key + "_RailHoles", rails_m, M["black"])
    if rails:
        for sy, mat in ((-7.5, M["red"]), (-8.5, M["blue"]), (7.5, M["red"]), (8.5, M["blue"])):
            make_obj(root, f"{key}_RailLine{sy}", [bm_box((half_w * 1.82, 0.06, 0.02), (0, -sy, 3.31))], mat)
        for sx in (-1, 1):
            make_obj(root, f"{key}_RailSign{sx}p", bm_text("+", 0.65, (sx * (half_w - 0.65), 7.5, 3.325), extrude=0.005), M["red"])
            make_obj(root, f"{key}_RailSign{sx}n", bm_text("-", 0.65, (sx * (half_w - 0.65), 8.5, 3.325), extrude=0.005), M["blue"])


def build_proto(root, key, w, d, mat, nx, ny, pitch, zc, holes=True, label=""):
    root = new_root(key)
    make_obj(root, key + "_Body", bm_round_rect(w, d, 0.32, zc - 0.2, zc + 0.2), mat, bevel=0.07)
    pads, holes_m = [], []
    for i in range(nx):
        for j in range(ny):
            x = (i - (nx - 1) / 2) * pitch
            y = (j - (ny - 1) / 2) * pitch
            pads.append(bm_cyl(0.3, 0.035, (x, y, zc + 0.215), segs=16))
            if holes:
                holes_m.append(bm_cyl(0.13, 0.04, (x, y, zc + 0.235), segs=10))
    make_obj(root, key + "_Pads", pads, M["gold"], smooth=True)
    make_obj(root, key + "_PadHoles", holes_m, M["black"])
    if holes:
        for i in range(nx):
            for j in range(ny):
                x = (i - (nx - 1) / 2) * pitch
                y = (j - (ny - 1) / 2) * pitch
                make_obj(root, f"{key}_Ring{i}_{j}", bm_ring(0.23, 0.035, (x, y, zc + 0.235), axis="Z", segs=12), M["gold_dark"])
    make_obj(root, key + "_Text", bm_text(label, 0.42, (0, d / 2 - 0.62, zc + 0.225), extrude=0.005), M["silk"])
    for sx in (-1, 1):
        for sy in (-1, 1):
            make_obj(root, f"{key}_Hole{sx}{sy}", [bm_cyl(0.24, 0.04, (sx * (w / 2 - 0.5), sy * (d / 2 - 0.5), zc + 0.22), segs=16), bm_cyl(0.13, 0.05, (sx * (w / 2 - 0.5), sy * (d / 2 - 0.5), zc + 0.235), segs=12)], M["tin"], smooth=True)


def build_bbps(root):
    key = "bbps"
    root = new_root(key)
    xs = sorted(v[0] for v in SPECS[key]["pins"].values())
    # mini breadboard power module: blue PCB, DC barrel jack, regulator, capacitors, power LED
    w, d = 6.9, 3.6
    zt = 2.12
    pcb(root, key, 0, 0, w, d, zt, mat=M["pcb_blue"], holes=True, hole_inset=0.4)
    header(root, key, xs, y=0.0, ztop=zt, block_h=0.38, pin_h=0.48)
    make_obj(root, "Bb_Jack", [bm_round_rect(2.3, 1.9, 0.25, zt, zt + 1.15), bm_cyl(0.62, 0.22, (-w / 2 + 1.35, -0.55, zt + 0.58), axis="X", segs=24)], M["black"], bevel=0.08)
    make_obj(root, "Bb_JackHole", bm_cyl(0.38, 0.05, (-w / 2 + 0.23, -0.55, zt + 0.58), axis="X", segs=18), M["steel_dark"])
    make_obj(root, "Bb_Reg", [bm_box((1.4, 0.65, 0.42), (0.3, -0.65, zt + 0.21)), bm_box((1.35, 0.35, 0.1), (0.3, -0.72, zt + 0.45))], M["black"], bevel=0.1)
    make_obj(root, "Bb_RegTab", bm_box((1.0, 0.12, 0.42), (0.3, -0.98, zt + 0.22)), M["tin"], bevel=0.04)
    mini_cap(root, "Bb_Cap1", 1.45, -0.62, zt, 0.38, 0.73, M["blue"])
    mini_cap(root, "Bb_Cap2", 2.25, -0.62, zt, 0.32, 0.62, M["blue"])
    mini_led(root, "Bb_Led", 2.85, -0.5, zt, M["lens_red"], 0.16, 0.2)
    make_obj(root, "Bb_Text", [bm_text("BREADBOARD POWER", 0.27, (0.2, 1.25, zt + 0.025), extrude=0.005), bm_text("3V3 / 5V", 0.24, (1.9, 0.72, zt + 0.025), extrude=0.005)], M["silk"])


def build_atmega(root):
    key = "atmega328p"
    root = new_root(key)
    pins = spec_blender_pins(key)
    xs = [v[0] for v in pins.values()]
    ys = [v[1] for v in pins.values()]
    x0, x1 = min(xs), max(xs)
    y0, y1 = min(ys), max(ys)
    cx, cy = (x0 + x1) / 2, 0.0
    W = (x1 - x0) + 1.1
    D = 3.0
    ztop = 1.95
    make_obj(root, "Atmega_Body", bm_box((W, D, 0.95), (cx, cy, ztop - 0.475)), M["chip"] if "chip" in M else M["black"], bevel=0.13)
    make_obj(root, "Atmega_Top", bm_box((W - 0.35, D - 0.42, 0.055), (cx, cy, ztop + 0.012)), M["black_gloss"], bevel=0.035)
    make_obj(root, "Atmega_Notch", bm_cyl(0.42, 0.06, (x0 + 0.9, cy, ztop + 0.04), segs=20), M["carbon"])
    make_obj(root, "Atmega_Dot", bm_cyl(0.16, 0.06, (x0 + 0.9, cy - 0.8, ztop + 0.045), segs=16), M["carbon"])
    make_obj(root, "Atmega_Text", [bm_text("ATMEL", 0.36, (cx, cy + 0.3, ztop + 0.05), extrude=0.006), bm_text("ATMEGA328P-PU", 0.29, (cx, cy - 0.05, ztop + 0.05), extrude=0.005), bm_text("2438", 0.24, (cx, cy - 0.38, ztop + 0.05), extrude=0.005)], M["silk"])
    legs = []
    for p, (x, y, z) in pins.items():
        sy = -1 if y < 0 else 1
        legs.append(bm_polyline([(x, sy * 1.55, 1.15), (x, sy * 1.75, 0.85), (x, sy * 1.9, 0.3), (x, sy * 1.9, 0.0)], 0.125, segs=6, square=True))
    make_obj(root, "Atmega_Legs", legs, M["tin"])


# ================================================================== wiring
def build_jumpers(root):
    key = "jumpers"
    pins = {f"l{k}": (-4.5 + k, 0, 0.0) for k in range(1, 5)}
    pins.update({f"r{k}": (4.5 - k, 0, 0.0) for k in range(1, 5)})
    root = new_root(key, pins=pins)
    colors = [M["red"], M["yellow"], M["green"], M["blue"]]
    # four really connected jumpers: nested parallel arcs, L1-R1 (outer) ... L4-R4 (inner)
    lxs = [-3.5, -2.5, -1.5, -0.5]
    rxs = [3.5, 2.5, 1.5, 0.5]
    for k in range(4):
        x0, x1 = lxs[k], rxs[k]
        # flat flexible jumper arcs above the board, ends seated in the holes
        pts = [(x0, 0, 0.25), (x0, 0, 1.0), (x0 + 0.25, 0, 1.85), (x0 + 1.0, 0, 2.45), ((x0 + x1) / 2, 0, 2.72),
               (x1 - 1.0, 0, 2.45), (x1 - 0.25, 0, 1.85), (x1, 0, 1.0), (x1, 0, 0.25)]
        bm = bmesh.new()
        prev = None
        for i in range(len(pts) - 1):
            a, b = pts[i], pts[i + 1]
            make_p = bm_rod(a, b, 0.16, segs=10)
            merge(bm, make_p)
            if prev is not None:
                merge(bm, bm_sphere(0.16, prev, 8))
            prev = b
        make_obj(root, f"Jumper_{k + 1}", bm, colors[k], smooth=True)
        for sx, nm in ((x0, "L"), (x1, "R")):
            make_obj(root, f"Jumper_{k + 1}_{nm}_Boot", bm_cyl(0.23, 0.72, (sx, 0, 0.62), segs=14), M["black"], smooth=True, bevel=0.04)
            make_obj(root, f"Jumper_{k + 1}_{nm}_Plug", bm_cyl(0.19, 0.3, (sx, 0, 0.15), segs=12), M["gold"], smooth=True)
            make_obj(root, f"Jumper_{k + 1}_{nm}_Tip", bm_box((0.16, 0.16, 0.2), (sx, 0, 0.12)), M["gold"])


# ================================================================== build map
BUILDERS = {
    "inductor": build_inductor, "transformer": build_transformer, "crystal": build_crystal, "ceramic": build_ceramic,
    "ldr": build_ldr, "thermistor": build_thermistor, "fuse": build_fuse,
    "regulator": lambda r: build_to220("regulator", "7805", M["black"]),
    "lm317": lambda r: build_to220("lm317", "LM317T", M["black"]),
    "timer555": lambda r: build_dip("timer555", "NE555P"),
    "dff7474": lambda r: build_dip("dff7474", "SN7474N"),
    "adder7483": lambda r: build_dip("adder7483", "SN7483AN"),
    "l293d": lambda r: build_dip("l293d", "L293D"),
    "lm358": lambda r: build_dip("lm358", "LM358P"),
    "pir": lambda r: build_pir(r, "pir"), "hcsr501": lambda r: build_pir(r, "hcsr501"),
    "ir": build_ir, "sound": build_sound, "soil": build_soil, "hall": build_hall, "captouch": build_captouch,
    "mq2": build_mq2, "hcsr04": build_hcsr04, "dht11": build_dht11, "bmp280": build_bmp280,
    "ds18b20": build_ds18b20, "rotaryencoder": build_rotaryencoder, "joystick": build_joystick,
    "rfid": build_rfid, "hc05": build_hc05, "nrf24": build_nrf24, "ds3231": build_ds3231, "microsd": build_microsd,
    "relay": build_relay, "l298n": build_l298n,
    "lcd1602": lambda r: build_display("lcd1602"), "lcd2004": lambda r: build_display("lcd2004"),
    "oled096": lambda r: build_display("oled096"), "oled130": lambda r: build_display("oled130"),
    "tft24": lambda r: build_display("tft24"), "tft35": lambda r: build_display("tft35"),
    "nokia5110": lambda r: build_display("nokia5110"), "epaper": lambda r: build_display("epaper"),
    "seg4": build_seg4, "matrix8x8": build_matrix,
    "m2560": lambda r: build_dev_boards(),  # placeholder replaced below; dev boards build all six in one pass
    "nano": lambda r: None, "leonardo": lambda r: None, "esp32": lambda r: None, "esp8266": lambda r: None, "pico": lambda r: None,
    "stepper": build_stepper, "bldc": build_bldc, "aabattery": build_aabattery, "usbpower": build_usbpower,
    "barreljack": build_barreljack, "keypad44": build_keypad, "rotary": build_rotary, "vibmotor": build_vibmotor,
    "solenoid": build_solenoid, "abuzzer": build_abuzzer, "jumpers": build_jumpers, "bbps": build_bbps,
    "solderboard": lambda r: None, "perfboard": lambda r: None, "protoboard": lambda r: None,
    "miniboard": lambda r: None, "halfboard": lambda r: None, "atmega328p": build_atmega,
}


def build_one(key):
    if key == "m2560":
        build_dev_boards()
        return "m2560"
    if key in ("nano", "leonardo", "esp32", "esp8266", "pico"):
        return None                      # built with m2560
    if key == "solderboard":
        build_proto(new_root(key), key, 20.0, 11.0, M["pcb_yellow"], 19, 9, 1.0, 1.7, holes=False, label="SOLDERABLE BREADBOARD")
    elif key == "perfboard":
        build_proto(new_root(key), key, 15.0, 9.5, M["pcb_yellow"], 14, 8, 1.0, 1.7, holes=True, label="PERFBOARD")
    elif key == "protoboard":
        build_proto(new_root(key), key, 16.0, 10.0, M["pcb_blue"], 14, 8, 1.0, 1.7, holes=True, label="PROTO BOARD")
    elif key == "miniboard":
        build_small_board(None, key, list(range(22, 39)), 29.5, False, 10.0, 6.4)
    elif key == "halfboard":
        build_small_board(None, key, list(range(15, 45)), 29.5, True, 16.0, 10.5)
    else:
        BUILDERS[key](None)
    return key


# ================================================================== export + thumbnails
def hierarchy(root):
    return [root] + list(root.children_recursive)


def export_root(root, key):
    for ob in list(bpy.data.objects):
        ob.select_set(False)
    for ob in hierarchy(root):
        ob.select_set(True)
    bpy.context.view_layer.objects.active = root
    glb = os.path.join(OUT_MODELS, f"{key}.glb")
    bpy.ops.export_scene.gltf(filepath=glb, export_format="GLB", use_selection=True, export_apply=True, export_yup=True, export_extras=True)
    print("[upgrade] exported", glb)


# thumbnail setup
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
    bg.inputs[1].default_value = 0.55

thumb_cam = bpy.data.objects.new("ThumbCamUp", bpy.data.cameras.new("ThumbCamUp"))
coll.objects.link(thumb_cam)
thumb_cam.data.type = "ORTHO"
scene.camera = thumb_cam
thumb_lights = []


def area_light(name, energy, loc, target, size, color=(1, 1, 1)):
    ob = bpy.data.objects.new(name, bpy.data.lights.new(name, "AREA"))
    coll.objects.link(ob)
    ob.data.energy = energy
    ob.data.size = size
    ob.data.color = color
    ob.location = loc
    ob.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return ob


def render_thumb(root, key):
    global thumb_lights
    for l in thumb_lights:
        bpy.data.objects.remove(l, do_unlink=True)
    thumb_lights = []
    pts = []
    for ob in hierarchy(root):
        if ob.type == "MESH":
            pts += [ob.matrix_world @ Vector(c) for c in ob.bound_box]
    if not pts:
        return
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    center = (lo + hi) / 2
    span = max((hi - lo).length, 1.0)
    direction = Vector((0.55, -1.0, 0.78)).normalized()
    thumb_cam.location = center + direction * span * 3.0
    thumb_cam.rotation_euler = (center - thumb_cam.location).to_track_quat("-Z", "Y").to_euler()
    thumb_cam.data.ortho_scale = span * 1.16
    thumb_cam.data.clip_end = span * 12
    thumb_lights = [area_light("UpKey", 3.4 * span * span, center + Vector((1.3, -1.5, 1.9)) * span * 0.55, center, span * 0.85),
                     area_light("UpFill", 1.5 * span * span, center + Vector((-1.5, -0.5, 0.9)) * span * 0.55, center, span * 0.75, (0.85, 0.92, 1))]
    scene.render.resolution_x = 320
    scene.render.resolution_y = 240
    scene.render.filepath = os.path.join(OUT_THUMBS, f"{key}.png")
    bpy.ops.render.render(write_still=True)


DEV_KEYS = ("m2560", "nano", "leonardo", "esp32", "esp8266", "pico")


def clear_roots():
    for ob in list(bpy.data.objects):
        try:
            if ob.parent is None and ob.type == "EMPTY" and "kind" in ob.keys():
                remove_obj(ob)
        except ReferenceError:
            pass


def process(keys):
    for key in keys:
        if key not in SPECS:
            print("[upgrade] unknown", key)
            continue
        clear_roots()
        try:
            if key == "m2560":
                # the six development boards are built together, then exported one by one
                build_dev_boards()
                subs = [k for k in DEV_KEYS if ONLY is None or k in ONLY or k == "m2560"]
                for sub in subs:
                    root = bpy.data.objects.get(SPECS[sub]["roots"][0])
                    if root is None:
                        continue
                    for ob in hierarchy(root):
                        ob.hide_render = False
                    for other_name in DEV_KEYS:
                        if other_name == sub:
                            continue
                        other_root = bpy.data.objects.get(SPECS[other_name]["roots"][0])
                        if other_root is not None:
                            for ob in hierarchy(other_root):
                                ob.hide_render = True
                    if not NO_EXPORT:
                        export_root(root, sub)
                    if not NO_THUMBS:
                        render_thumb(root, sub)
                continue
            if key in DEV_KEYS:
                continue
            root = new_root(key)
            global CURRENT_ROOT
            CURRENT_ROOT = root
            if key == "solderboard":
                build_proto(root, key, 20.0, 11.0, M["pcb_yellow"], 19, 9, 1.0, 1.7, holes=False, label="SOLDERABLE BREADBOARD")
            elif key == "perfboard":
                build_proto(root, key, 15.0, 9.5, M["pcb_yellow"], 14, 8, 1.0, 1.7, holes=True, label="PERFBOARD")
            elif key == "protoboard":
                build_proto(root, key, 16.0, 10.0, M["pcb_blue"], 14, 8, 1.0, 1.7, holes=True, label="PROTO BOARD")
            elif key == "miniboard":
                build_small_board(root, key, list(range(22, 39)), 29.5, False, 10.0, 6.4)
            elif key == "halfboard":
                build_small_board(root, key, list(range(15, 45)), 29.5, True, 16.0, 10.5)
            else:
                built = BUILDERS[key](root)
            CURRENT_ROOT = None
            # a few builders create their own root; look it up by the canonical name
            root = bpy.data.objects.get(SPECS[key]["roots"][0]) or root
            if root is not None and not NO_EXPORT:
                export_root(root, key)
            if not NO_THUMBS:
                render_thumb(root, key)
        except Exception as exc:
            import traceback
            traceback.print_exc()
            print(f"[upgrade] FAILED {key}: {exc!r}")


if ONLY is None:
    KEYS = [k for k in BUILDERS if k not in ("nano", "leonardo", "esp32", "esp8266", "pico")]
elif any(k in ONLY for k in ("esp32", "esp8266", "pico", "nano", "leonardo")):
    KEYS = [("m2560" if k == "m2560" else k) for k in BUILDERS if k in ONLY or (k == "m2560" and any(x in ONLY for x in ("esp32", "esp8266", "pico", "nano", "leonardo")))]
else:
    KEYS = [k for k in BUILDERS if k in ONLY]
process(KEYS)
clear_roots()
print("[upgrade] done")
