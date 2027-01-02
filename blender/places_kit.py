"""Turns a modelled place into web/assets/backdrops: the shapes, the light Cycles works out for them, and the light that falls on the circuit.

Units are centimetres. x right, y to the back, z up; 0, 0, 0 is the middle of the free spot on the table.
Three kinds of shapes: "near" and "room" get a light picture each (the table and what stands on it needs a finer one), "leaf" keeps its light in
its corner points, for leaves and ground, which have a great many of them.
"""
import gzip
import json
import math
import os
import random
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector, noise

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import move  # noqa: E402

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "web", "assets", "backdrops")
TOP = 4.0            # the brightest light a light picture can hold


class Place:
    def __init__(self, name, seed=1):
        for ob in list(bpy.data.objects):
            bpy.data.objects.remove(ob, do_unlink=True)
        self.name, self.mats, self.bins, self.rnd, self.at = name, {}, {}, random.Random(seed), None
        self.scene = bpy.context.scene

    def mat(self, name, color, rough=.6, metal=0., tex=None, tile=60., emit=None, bump=1., alpha=1., avg=None, through=0., glow=None, facet=False):
        """tex: a picture that is laid over every side at its real size (tile centimetres wide); color then tints it, avg is its mean colour;
        emit: gives this light in the room; glow: what is seen of it, if that is not the same"""
        self.mats[name] = dict(color=color, rough=rough, metal=metal, tex=tex, tile=tile, emit=emit, bump=bump, alpha=alpha, avg=avg, through=through, glow=glow or emit, facet=facet or None)
        return name

    def add(self, mat, *shapes, group="room", loc=None, rz=0, tint=None):
        assert mat in self.mats, mat
        for bm in shapes:
            if loc is not None or rz:
                move(bm, loc or (0, 0, 0), rz=rz)
            if self.at is not None:
                bm.transform(self.at)
            if group == "room" and bm.verts and max(max(c) - min(c) for c in zip(*(v.co for v in bm.verts))) < 46:      # small things far away: light in the corners will do
                bm.normal_update()
                bmesh.ops.split_edges(bm, edges=[e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > 1.05])
                self._put("leaf", mat, bm, tint)
                continue
            self._put(group, mat, bm, tint)

    def _put(self, group, mat, bm, tint):
            if group == "leaf":
                la = bm.verts.layers.float_color.get("tint") or None
                if la is None:
                    la = bm.verts.layers.float_color.new("tint")
                    for v in bm.verts:
                        v[la] = (*(tint or (1, 1, 1)), 1)
            self.bins.setdefault((group, mat), []).append(bm)

    def raw(self, mat, verts, faces, tints=None, smooth=True):
        """many leaves at once: lists of points and faces"""
        self.bins.setdefault(("leaf", mat), []).append((np.asarray(verts, np.float32), faces, None if tints is None else np.asarray(tints, np.float32), smooth))

    # ------------------------------------------------------------------ light
    def sun(self, strength, way, color=(1, 1, 1), soft=1.0):
        """way: where it comes from"""
        li = bpy.data.lights.new("sun", "SUN")
        li.energy, li.color, li.angle = strength, color, math.radians(soft)
        ob = bpy.data.objects.new("sun", li)
        ob.rotation_euler = Vector(way).to_track_quat("Z", "Y").to_euler()
        self.scene.collection.objects.link(ob)

    def lamp(self, watts, loc, way=(0, 0, 1), size=(30, 30), color=(1, 1, 1), kind="AREA", spread=180):
        """a lamp that shines away from `way`; watts at centimetre scale"""
        li = bpy.data.lights.new("lamp", kind)
        li.energy, li.color = watts * 1e4, color
        if kind == "AREA":
            li.shape, li.size, li.size_y, li.spread = "RECTANGLE", size[0], size[1], math.radians(spread)
        else:
            li.shadow_soft_size = size[0]
        ob = bpy.data.objects.new("lamp", li)
        ob.location = loc
        ob.rotation_euler = Vector(way).to_track_quat("Z", "Y").to_euler()
        self.scene.collection.objects.link(ob)

    def sky(self, top, side, low, strength=1.0):
        self.dome = [[c * strength for c in q] for q in (top, side, low)]
        w = bpy.data.worlds.new("sky")
        self.scene.world = w
        w.use_nodes = True
        nt = w.node_tree
        bg = next(n for n in nt.nodes if n.type == "BACKGROUND")
        co, sp, rp = nt.nodes.new("ShaderNodeTexCoord"), nt.nodes.new("ShaderNodeSeparateXYZ"), nt.nodes.new("ShaderNodeValToRGB")
        mr = nt.nodes.new("ShaderNodeMapRange")
        mr.inputs["From Min"].default_value = -1
        nt.links.new(co.outputs["Generated"], sp.inputs[0])
        nt.links.new(sp.outputs["Z"], mr.inputs["Value"])
        nt.links.new(mr.outputs[0], rp.inputs[0])
        e = rp.color_ramp.elements
        e[0].position, e[0].color = .47, (*low, 1)
        e[1].position, e[1].color = .53, (*side, 1)
        m = e.new(.85)
        m.color = (*top, 1)
        nt.links.new(rp.outputs[0], bg.inputs[0])
        bg.inputs[1].default_value = strength

    # ------------------------------------------------------------------ to Blender
    def _material(self, name, group):
        d, m = self.mats[name], bpy.data.materials.new(f"{group}_{name}")
        m.use_nodes = True
        nt = m.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        c = [a * b for a, b in zip(d["color"], d["avg"] or (1, 1, 1))]
        if d["emit"]:
            s = nt.nodes.new("ShaderNodeEmission")
            s.inputs[0].default_value = (*d["emit"], 1)
        elif d["alpha"] < 1:                                   # glass lets the light through
            s = nt.nodes.new("ShaderNodeBsdfTransparent")
        else:
            s = nt.nodes.new("ShaderNodeBsdfDiffuse")
            col = None
            if group == "leaf":
                a, mx = nt.nodes.new("ShaderNodeVertexColor"), nt.nodes.new("ShaderNodeVectorMath")
                a.layer_name = "tint"
                mx.operation = "MULTIPLY"
                mx.inputs[1].default_value = c
                nt.links.new(a.outputs[0], mx.inputs[0])
                col = mx.outputs[0]
                nt.links.new(col, s.inputs[0])
            else:
                s.inputs[0].default_value = (*c, 1)
            if d["through"]:
                t, mix = nt.nodes.new("ShaderNodeBsdfTranslucent"), nt.nodes.new("ShaderNodeMixShader")
                mix.inputs[0].default_value = d["through"]
                if col:
                    nt.links.new(col, t.inputs[0])
                else:
                    t.inputs[0].default_value = (*c, 1)
                nt.links.new(s.outputs[0], mix.inputs[1])
                nt.links.new(t.outputs[0], mix.inputs[2])
                s = mix
        nt.links.new(s.outputs[0], out.inputs[0])
        return m

    def _object(self, group):
        """everything of one group as one object, every shape with its material; pictures are laid on by the way a side faces"""
        names = sorted({m for g, m in self.bins if g == group})
        if not names:
            return None
        pos, loops, starts, mats, tint, uv, smooth, n, nl = [], [], [], [], [], [], [], 0, 0
        for k, name in enumerate(names):
            tile = self.mats[name]["tile"]
            for bm in self.bins[(group, name)]:
                if isinstance(bm, tuple):
                    v, faces, t, sm = bm
                    f = np.asarray(faces, np.int64)
                    cnt = np.full(len(f), f.shape[1])
                    lv = f.reshape(-1)
                    a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]
                    fn = np.cross(b - a, c - a)
                    sh = np.full(len(f), sm)
                else:
                    bm.verts.index_update()
                    bm.normal_update()
                    v = np.array([x.co for x in bm.verts], np.float32).reshape(-1, 3)
                    cnt = np.array([len(x.verts) for x in bm.faces])
                    lv = np.array([w.index for x in bm.faces for w in x.verts])
                    fn = np.array([x.normal for x in bm.faces])
                    sh = np.ones(len(cnt), bool)
                    la = bm.verts.layers.float_color.get("tint")
                    t = np.array([x[la][:3] for x in bm.verts], np.float32) if la else None
                    bm.free()
                p, ax = v[lv], np.abs(fn).argmax(1).repeat(cnt)
                u = np.where((ax == 0)[:, None], p[:, [1, 2]], np.where((ax == 1)[:, None], p[:, [0, 2]], p[:, [0, 1]])) / tile
                pos.append(v); uv.append(u); loops.append(lv + n); starts.append(np.concatenate([[0], np.cumsum(cnt)[:-1]]) + nl)
                mats.append(np.full(len(cnt), k)); smooth.append(sh)
                tint.append(np.ones((len(v), 3), np.float32) if t is None else t)
                n += len(v); nl += len(lv)
        me = bpy.data.meshes.new(group)
        pos, loops, starts, mats, uv = np.concatenate(pos), np.concatenate(loops), np.concatenate(starts), np.concatenate(mats), np.concatenate(uv)
        me.vertices.add(len(pos)); me.loops.add(len(loops)); me.polygons.add(len(starts))
        me.vertices.foreach_set("co", pos.ravel()); me.loops.foreach_set("vertex_index", loops.astype(np.int32))
        me.polygons.foreach_set("loop_start", starts.astype(np.int32)); me.polygons.foreach_set("material_index", mats.astype(np.int32))
        me.polygons.foreach_set("use_smooth", np.concatenate(smooth))
        me.uv_layers.new(name="pic").data.foreach_set("uv", uv.astype(np.float32).ravel())
        me.update(calc_edges=True)
        if group == "leaf":
            t = me.color_attributes.new("tint", "FLOAT_COLOR", "POINT")
            t.data.foreach_set("color", np.c_[np.concatenate(tint), np.ones(len(pos))].astype(np.float32).ravel())
        for name in names:
            me.materials.append(self._material(name, group))
        ob = bpy.data.objects.new(group, me)
        self.scene.collection.objects.link(ob)
        if group == "leaf":
            me.set_sharp_from_angle(angle=math.radians(50))
        else:
            me.set_sharp_from_angle(angle=math.radians(36))
            w = ob.modifiers.new("n", "WEIGHTED_NORMAL")
            w.keep_sharp = True
            bpy.context.view_layer.objects.active = ob
            ob.select_set(True)
            bpy.ops.object.modifier_apply(modifier="n")
            ob.select_set(False)
        print(f"  {group}: {len(starts)} faces, {len(names)} materials", flush=True)
        ob["mats"] = names
        return ob

    def _only(self, ob):
        for o in bpy.data.objects:
            o.select_set(False)
        ob.select_set(True)
        bpy.context.view_layer.objects.active = ob

    # ------------------------------------------------------------------ the light, and the files
    def make(self, size=2048, samples=512, eye=(0, 0, 6), spec=None):
        sc = self.scene
        sc.render.engine = "CYCLES"
        pr = bpy.context.preferences.addons["cycles"].preferences
        for kind in ("OPTIX", "CUDA", "NONE"):
            try:
                pr.compute_device_type = kind
                pr.get_devices()
                break
            except TypeError:
                continue
        for d in pr.devices:
            d.use = d.type != "CPU"
        cy = sc.cycles
        cy.device = "GPU" if any(d.use for d in pr.devices) else "CPU"
        cy.samples, cy.use_denoising, cy.max_bounces, cy.diffuse_bounces, cy.transparent_max_bounces = samples, False, 8, 6, 24
        cy.sample_clamp_indirect = 6
        sc.render.bake.use_pass_color, sc.render.bake.use_pass_direct, sc.render.bake.use_pass_indirect = False, True, True
        sc.render.bake.margin = 6
        obs = {g: self._object(g) for g in ("near", "room", "leaf")}
        exposure = self._around(eye, (spec or {}).get("bright", .62))                      # like a camera: the table comes out equally bright everywhere
        self.dome = [[min(c * exposure, 2.2) for c in q] for q in self.dome]
        parts, blob = [], bytearray()

        def put(a):
            """every column as the steps from one point to the next, high bytes apart from low ones: that packs to about half"""
            a = a.reshape(len(a), -1).T
            u = a.astype(a.dtype.str.replace("i", "u"))
            d = np.concatenate([u[:, :1], u[:, 1:] - u[:, :-1]], 1)
            at = len(blob)
            blob.extend(d.reshape(-1).view(np.uint8).reshape(-1, a.itemsize).T.tobytes())
            return [at, a.shape[1], a.shape[0]]
        light = {}
        for g, ob in obs.items():
            if ob is None:
                continue
            me = ob.data
            self._only(ob)
            if g == "leaf":
                a = me.color_attributes.new("light", "FLOAT_COLOR", "POINT")
                me.color_attributes.active_color = a
                sc.render.bake.target = "VERTEX_COLORS"
                bpy.ops.object.bake(type="DIFFUSE")
                raw = np.empty(len(me.vertices) * 4, np.float32)
                me.color_attributes["light"].data.foreach_get("color", raw)
                light[g] = raw.reshape(-1, 4)[:, :3] * exposure
            else:
                la = me.uv_layers.new(name="light")
                me.uv_layers.active = la
                bpy.ops.object.mode_set(mode="EDIT")
                bpy.ops.mesh.select_all(action="SELECT")
                bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.0, area_weight=0.0, correct_aspect=True)
                bpy.ops.uv.select_all(action="SELECT")
                bpy.ops.uv.pack_islands(rotate=True, margin_method="FRACTION", margin=2.2 / size, shape_method="AABB")
                bpy.ops.object.mode_set(mode="OBJECT")
                im = bpy.data.images.new("light_" + g, size, size, float_buffer=True)      # every material gets this picture to write in
                for m in me.materials:
                    t = m.node_tree.nodes.new("ShaderNodeTexImage")
                    t.image = im
                    m.node_tree.nodes.active = t
                sc.render.bake.target = "IMAGE_TEXTURES"
                bpy.ops.object.bake(type="DIFFUSE")
                a = np.empty(size * size * 4, np.float32)
                im.pixels.foreach_get(a)
                self._picture(self._calm(a.reshape(size, size, 4)[..., :3]) * exposure, f"{self.name}-{g}")
            print(f"  {g}: light done", flush=True)
        for g, ob in obs.items():
            if ob is None:
                continue
            me = ob.data
            me.calc_loop_triangles()
            nt = len(me.loop_triangles)
            tri, tm = np.empty(nt * 3, np.int32), np.empty(nt, np.int32)
            me.loop_triangles.foreach_get("loops", tri); me.loop_triangles.foreach_get("material_index", tm)
            nl = len(me.loops)
            vi, nr, co = np.empty(nl, np.int32), np.empty(nl * 3, np.float32), np.empty(len(me.vertices) * 3, np.float32)
            me.loops.foreach_get("vertex_index", vi); me.corner_normals.foreach_get("vector", nr); me.vertices.foreach_get("co", co)
            co = co.reshape(-1, 3)
            nr = np.round(nr.reshape(-1, 3) * 127).astype(np.int8)
            uvs = {}
            for la in ("pic", "light"):
                if la in me.uv_layers:
                    u = np.empty(nl * 2, np.float32)
                    me.uv_layers[la].data.foreach_get("uv", u)
                    uvs[la] = u.reshape(-1, 2)
            for k, name in enumerate(ob["mats"]):
                t = tri.reshape(-1, 3)[tm == k].ravel()
                d = self.mats[name]
                if not len(t):
                    continue
                c = co[vi[t]]                                  # every piece has its own fine grid
                lo, big = c.min(0), float((c.max(0) - c.min(0)).max())
                cols = [np.round((c - lo) / big * 65535).astype(np.int64), nr[t].astype(np.int64)]
                if d["tex"]:
                    u = uvs["pic"][t]
                    u = u - np.floor(u.min(0))
                    cols.append(u.astype(np.float16).view(np.uint16).astype(np.int64))
                if g != "leaf":
                    cols.append(np.round(np.clip(uvs["light"][t], 0, 1) * 65535).astype(np.int64))
                else:
                    tn = np.empty(len(me.vertices) * 4, np.float32)
                    me.color_attributes["tint"].data.foreach_get("color", tn)
                    c = light[g] * tn.reshape(-1, 4)[:, :3]
                    cols.append(np.round(np.sqrt(np.clip(c / TOP, 0, 1)) * 255).astype(np.int64)[vi[t]])
                rows, inv = np.unique(np.concatenate(cols, 1), axis=0, return_inverse=True)
                # keep the points in the order they are used: that packs better
                first = np.full(len(rows), len(inv)); np.minimum.at(first, inv.ravel(), np.arange(len(inv)))
                order = np.argsort(first); back = np.empty_like(order); back[order] = np.arange(len(order))
                rows, idx = rows[order], back[inv.ravel()]
                p = {"group": g, "mat": name, "lo": lo.tolist(), "big": big}
                p["pos"] = put(rows[:, :3].astype(np.uint16)); p["nor"] = put(rows[:, 3:6].astype(np.int8))
                at = 6
                if d["tex"]:
                    p["uv"] = put(rows[:, at:at + 2].astype(np.uint16)); at += 2
                if g != "leaf":
                    p["uv1"] = put(rows[:, at:at + 2].astype(np.uint16))
                else:
                    p["col"] = put(rows[:, at:at + 3].astype(np.uint8))
                p["idx"] = put(idx.astype(np.uint16 if len(rows) < 65536 else np.uint32)); p["wide"] = len(rows) >= 65536
                parts.append(p)
        used = {p["mat"] for p in parts}
        head = {"top": TOP, "sky": self.dome, "parts": parts,
                "mats": {k: {a: b for a, b in v.items() if a in ("color", "rough", "metal", "tex", "bump", "alpha", "glow", "facet") and b is not None} for k, v in self.mats.items() if k in used}, **(spec or {})}
        h = json.dumps(head, separators=(",", ":")).encode()
        h += b" " * (-len(h) % 4)
        data = gzip.compress(np.uint32(len(h)).tobytes() + h + bytes(blob), 9, mtime=0)
        open(os.path.join(OUT, f"{self.name}-model.bin"), "wb").write(data)
        print(f"  {sum(p['idx'][1] for p in parts) // 3} triangles, {len(parts)} pieces, {len(data) / 1e6:.2f} MB", flush=True)

    @staticmethod
    def _calm(a):
        """takes the last grain out: every point becomes the mean of those around it that are nearly as bright"""
        out, w = a * 1.0, np.ones(a.shape[:2] + (1,), np.float32)
        lum = np.log(a.mean(2, keepdims=True) + .01)
        for dy in range(-2, 3):
            for dx in range(-2, 3):
                if dx or dy:
                    b, m = np.roll(a, (dy, dx), (0, 1)), np.roll(lum, (dy, dx), (0, 1))
                    k = np.exp(-((m - lum) / .16) ** 2 - (dx * dx + dy * dy) / 5) * (b.max(2, keepdims=True) > 0)
                    out += b * k; w += k
        return out / w

    def _picture(self, a, name):
        """light as a picture: the square root of it, so that the dark parts keep their steps"""
        sc = self.scene
        im = bpy.data.images.new(name, a.shape[1], a.shape[0], float_buffer=True)
        im.colorspace_settings.name = "Non-Color"
        px = np.ones((*a.shape[:2], 4), np.float32)
        px[..., :3] = np.sqrt(np.clip(a / TOP, 0, 1))
        im.pixels.foreach_set(px.ravel())
        sc.view_settings.view_transform = "Raw"
        im.filepath_raw, im.file_format = os.path.join(OUT, name + "-light.webp"), "WEBP"
        im.save(quality=88)

    def _around(self, eye, bright):
        """what the circuit sees all round, as half floats, 128 x 64, the way three.js lays out such a picture"""
        sc = self.scene
        cam = bpy.data.cameras.new("eye")
        cam.type, cam.panorama_type = "PANO", "EQUIRECTANGULAR"
        cam.clip_start, cam.clip_end = .1, 1e5
        ob = bpy.data.objects.new("eye", cam)
        ob.location, ob.rotation_euler = eye, (math.pi / 2, 0, 0)
        sc.collection.objects.link(ob)
        sc.camera = ob
        sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = 512, 256, 100
        path = os.path.join(bpy.app.tempdir, "eye.exr")
        sc.render.image_settings.file_format, sc.render.filepath = "OPEN_EXR", path
        bpy.ops.render.render(write_still=True)
        im = bpy.data.images.load(path)
        a = np.empty(512 * 256 * 4, np.float32)
        im.pixels.foreach_get(a)
        a = a.reshape(256, 512, 4)[..., :3].reshape(64, 4, 128, 4, 3).mean((1, 3))      # row 0 looks down
        up = np.sin((np.arange(32) + .5) / 64 * np.pi) * np.cos((np.arange(32) + .5) / 64 * np.pi)
        exposure = bright / ((a[32:].mean((1, 2)) * up).sum() / up.sum())
        a = a * exposure
        # Blender: the middle is +y (to the back), right of it +x. three: u = atan2(z, x) / 2pi + .5 with z = -y
        u = (np.arange(128) + .5) / 128
        ang = (u - .5) * 2 * np.pi
        x, y = np.cos(ang), -np.sin(ang)
        to = np.floor(((np.arctan2(x, y) / (2 * np.pi) + .5) % 1) * 128).astype(int) % 128
        rgba = np.ones((64, 128, 4), np.float16)
        rgba[..., :3] = np.minimum(a[:, to], 60)
        open(os.path.join(OUT, f"{self.name}-light.bin"), "wb").write(rgba.tobytes())
        print("  exposure %.2f, light around: mean %.2f, top %.1f" % (exposure, a.mean(), a.max()), flush=True)
        return exposure


# ------------------------------------------------------------------ rough, grown things
def rough(bm, amount, size, seed=0, along=True):
    """push the points of a shape in and out by a smooth noise"""
    bm.normal_update()
    o = Vector((seed * 17.3, seed * 5.1, seed * 9.7))
    for v in bm.verts:
        n = noise.fractal((v.co + o) / size, 1.0, 2.0, 4)
        v.co += (v.normal if along else Vector((0, 0, 1))) * n * amount
    return bm


def cut(bm, times):
    bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=times, use_grid_fill=True)
    return bm


def paint(bm, f):
    """colour every point: f(point, normal) -> (r, g, b)"""
    bm.normal_update()
    la = bm.verts.layers.float_color.get("tint") or bm.verts.layers.float_color.new("tint")
    for v in bm.verts:
        v[la] = (*f(v.co, v.normal), 1)
    return bm
