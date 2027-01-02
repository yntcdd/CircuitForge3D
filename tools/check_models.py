"""Finds pieces that touch nothing else in a part's model, so nothing floats in the air.

    blender -b --factory-startup --python tools/check_models.py            (every part)
    blender -b --factory-startup --python tools/check_models.py -- led nano
    ... -- --of=0/4                                                         (a quarter of them, to run four at once)
"""
import glob
import os
import sys

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
DIR = next((a[6:] for a in ARGS if a.startswith("--dir=")), HERE + "/web/assets/models")
of = next((a[5:].split("/") for a in ARGS if a.startswith("--of=")), None)
ids = [a for a in ARGS if not a.startswith("--")] or sorted(os.path.basename(f)[:-4] for f in glob.glob(DIR + "/*.glb"))
if of:
    ids = ids[int(of[0])::int(of[1])]
NEAR = 0.06
PRINT = ("Print_", "Display_Screen")


def islands(ob):
    me = ob.data
    at = {}
    spot = [at.setdefault(tuple(round(c, 4) for c in v.co), i) for i, v in enumerate(me.vertices)]      # glTF splits vertices along hard edges
    up = list(range(len(spot)))

    def find(i):
        while up[i] != i:
            up[i] = up[up[i]]
            i = up[i]
        return i
    for f in me.polygons:
        a = find(spot[f.vertices[0]])
        for v in f.vertices[1:]:
            up[find(spot[v])] = a
    out = {}
    for f in me.polygons:
        out.setdefault(find(spot[f.vertices[0]]), []).append([spot[v] for v in f.vertices])
    for polys in out.values():
        used = sorted({v for q in polys for v in q})
        new = {v: i for i, v in enumerate(used)}
        vs = [ob.matrix_world @ me.vertices[v].co for v in used]
        yield vs, [[new[v] for v in q] for q in polys if len(set(q)) > 2]


def touching(a, b):
    (va, ta, la, ha), (vb, tb, lb, hb) = a[:4], b[:4]
    if any(la[i] > hb[i] + NEAR or lb[i] > ha[i] + NEAR for i in range(3)):
        return False
    if ta.overlap(tb):
        return True
    for vs, tree, lo, hi in ((va, tb, lb, hb), (vb, ta, la, ha)):
        for v in vs:
            if tree.find_nearest(v, NEAR)[0] is not None:
                return True
        v, hits = Vector(vs[0]), 0                     # is one inside the other?
        for _ in range(40):
            spot, _, _, _ = tree.ray_cast(v, Vector((0.123, 0.217, 0.968)))
            if spot is None:
                break
            hits += 1
            v = spot + Vector((0.123, 0.217, 0.968)) * 1e-4
        if hits % 2:
            return True
    return False


bad = 0
for key in ids:
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    bpy.ops.import_scene.gltf(filepath=f"{DIR}/{key}.glb")
    bits = []
    for ob in list(bpy.data.objects):
        if ob.type != "MESH" or not ob.data.materials or ob.data.materials[0].name.startswith(PRINT):
            continue
        for vs, polys in islands(ob):
            if not polys:
                continue
            lo, hi = [min(v[i] for v in vs) for i in range(3)], [max(v[i] for v in vs) for i in range(3)]
            bits.append((vs, BVHTree.FromPolygons(vs, polys), lo, hi, ob.data.materials[0].name))
    if len(bits) > 900:
        print("[models]", key, "skipped, pieces:", len(bits), flush=True)
        continue
    bits.sort(key=lambda b: -sum(b[3][i] - b[2][i] for i in range(3)))
    rest = bits[1:]
    todo = bits[:1]
    while todo:
        a = todo.pop()
        near = [b for b in rest if touching(a, b)]
        if near:
            ids_ = {id(b) for b in near}
            rest = [b for b in rest if id(b) not in ids_]
            todo += near
    if rest:
        bad += 1
        print("[models]", key, len(rest), "loose:", "; ".join(f"{b[4]} at {', '.join(f'{(b[2][i] + b[3][i]) / 2:.2f}' for i in range(3))} size {' x '.join(f'{b[3][i] - b[2][i]:.2f}' for i in range(3))}" for b in rest[:4]), flush=True)
print("[models] checked", len(ids), "with loose pieces:", bad)
