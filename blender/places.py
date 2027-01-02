"""Builds the places behind the circuit on the Animate screen, with their light worked out by Cycles.

    blender -b --factory-startup --python blender/places.py                        (all four)
    blender -b --factory-startup --python blender/places.py -- office --fast       (one, with little light: to look at the shapes)

Everything is made here from simple shapes, centimetres, at the size it has in real life. See places_kit.py.
"""
import math
import os
import random
import sys

import bmesh
import numpy as np
from mathutils import Matrix, Vector, noise

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import ball, bevel, box, curve, cyl, helix, lathe, move, ngon, prism, round_rect, slab, text, tube  # noqa: E402
from places_kit import Place, cut, paint, rough  # noqa: E402

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
FAST = "--fast" in ARGS
WOOD, EARTH, ROCK, BARK = (.33, .2, .115), (.13, .1, .07), (.2, .19, .175), (.085, .053, .033)          # the mean colours of the pictures


def common(p):
    p.mat("steel", (.6, .61, .63), .32, 1); p.mat("dark", (.035, .037, .042), .45); p.mat("black", (.016, .016, .018), .5)
    p.mat("white", (.78, .77, .74), .45); p.mat("grey", (.3, .31, .32), .55); p.mat("light", (.55, .56, .56), .5)
    p.mat("chrome", (.8, .8, .8), .14, 1); p.mat("brass", (.7, .48, .2), .3, 1); p.mat("gloss", (.012, .012, .014), .12)
    p.mat("paper", (.8, .78, .72), .85); p.mat("rubber", (.022, .022, .024), .85)
    for n, c in dict(red=(.5, .035, .025), blue=(.03, .12, .36), green=(.04, .22, .1), yellow=(.75, .45, .04), orange=(.7, .2, .03), teal=(.04, .25, .27), sand=(.55, .42, .27), brown=(.13, .06, .03)).items():
        p.mat(n, c, .5)


def books(p, x0, x1, y, z, depth=17, high=(19, 27), group="room"):
    """a row of books, spines to the front"""
    x, cols = x0, ("red", "blue", "green", "yellow", "teal", "sand", "brown", "white", "grey", "dark", "orange", "paper")
    while x < x1 - 2:
        w, h, d = p.rnd.uniform(1.6, 4.4), p.rnd.uniform(*high), depth * p.rnd.uniform(.82, 1)
        if p.rnd.random() < .07:
            x += w * 2
            continue
        lean = p.rnd.choice((0, 0, 0, 0, 0, 3.5))
        c = p.rnd.choice(cols)
        for m, b in ((c, box(w, d, h, w / 2, -d / 2, h / 2, .25, 1)), ("paper", box(w * .8, d - 1, .1, w / 2, -d / 2, h + .02))):
            p.add(m, move(b, (x, y, z), ry=lean), group=group)
        if p.rnd.random() < .7:
            for q in (.2, .78):
                p.add("paper" if c not in ("paper", "white") else "dark", move(box(w * .74, .06, p.rnd.uniform(.4, 3), w / 2, -d - .02, h * q), (x, y, z), ry=lean), group=group)
        x += w + .15 + (h * math.sin(math.radians(lean)))


def binder(p, x, y, z, c, group="room"):
    p.add(c, box(7, 28, 31, x, y - 14, z + 15.5, .5, 2), group=group)
    p.add("paper", box(4.4, .1, 12, x, y - 28.05, z + 20), group=group)
    p.add("chrome", move(lathe([(1, 0), (1.5, .1), (1.5, .4), (1, .4)], seg=16, close=False), (x, y - 28, z + 6), rx=90), group=group)


def monitor(p, x, y, z, rz, lines, w=56, h=33, group="near"):
    M = Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(rz), 4, "Z")
    was, p.at = p.at, M
    p.add("dark", prism(round_rect(24, 18, 3, 0, 4), 0, 1.1, .4), box(5, 1.6, 26, 0, 8, 13, .6), box(12, 5, 12, 0, 5.5, 14 + h / 2 - 4, 1.4), group=group)
    p.add("black", box(w, 3.2, h, 0, 2, 12 + h / 2, .8, 3), group=group)
    p.add("gloss", box(w - 1.4, .2, h - 1.4, 0, .36, 12 + h / 2), group=group)
    p.add("screen", box(w - 2.4, .1, h - 3.2, 0, .24, 12.6 + h / 2), group=group)
    lines(w - 2.4, h - 3.2, 12.6 + h / 2)
    p.at = was


def code_lines(p, group="near"):
    def f(w, h, zc):
        r = random.Random(4)
        p.add("scr_bar", box(w, .1, 1.6, 0, .2, zc + h / 2 - .8), box(w * .16, .1, h - 1.6, -w * .42, .2, zc - .8), group=group)
        z = zc + h / 2 - 3.4
        while z > zc - h / 2 + 1:
            x = -w * .31 + r.choice((0, 1.6, 3.2, 3.2, 4.8))
            for _ in range(r.choice((0, 1, 2, 3, 4))):
                l = r.uniform(1.5, 7)
                if x + l > w * .47:
                    break
                p.add(r.choice(("scr_a", "scr_b", "scr_c", "scr_d")), box(l, .1, .42, x + l / 2, .16, z), group=group)
                x += l + .7
            z -= 1.05
    return f


def screens(p):
    p.mat("screen", (0, 0, 0), .2, emit=(.018, .024, .036)); p.mat("scr_bar", (0, 0, 0), .2, emit=(.05, .06, .085))
    for n, c in dict(a=(.62, .68, .74), b=(.2, .55, .85), c=(.75, .45, .2), d=(.3, .62, .32)).items():
        p.mat("scr_" + n, (0, 0, 0), .3, emit=c)


def leaves(p, mat, at, n, size, spread, flat=.5, tint=((.7, 1.2), (.8, 1.15), (.6, 1.1)), aim=None, wide=(.2, .3), fine=False):
    """n loose leaves around points `at`: folded along the middle, bent and pointed, turned outwards; fine: rounder ones, for near by"""
    r = np.random.default_rng(p.rnd.randrange(1 << 30))
    at = np.asarray(at, float).reshape(-1, 3)
    c = at[r.integers(0, len(at), n)] + r.normal(0, 1, (n, 3)) * np.asarray(spread, float)
    d = r.normal(0, 1, (n, 3)); d[:, 2] = d[:, 2] * flat + .1
    if aim is not None:
        d += np.asarray(aim)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    s = np.cross(d, r.normal(0, .35, (n, 3)) + [0, 0, 1]); s /= np.linalg.norm(s, axis=1, keepdims=True) + 1e-9
    up = np.cross(s, d)
    L = (size * r.uniform(.6, 1.25, n))[:, None]
    W = L * r.uniform(*wide, n)[:, None]
    sag = r.uniform(.05, .32, n)[:, None]
    steps = ((.12, .34), (.3, .85), (.5, 1.), (.7, .8), (.87, .42)) if fine else ((.42, 1.),)
    rows = [c]
    for t, w in steps:
        m = c + d * L * t - up * L * sag * t * t
        rows += [m + s * W * w + up * W * w * .35, m, m - s * W * w + up * W * w * .35]
    rows.append(c + d * L - up * L * sag)
    pts, m = np.stack(rows, 1), len(rows)
    q = [(0, 1, 2), (0, 2, 3)]
    for i in range(len(steps) - 1):
        a, b = 1 + i * 3, 4 + i * 3
        q += [(a, b, b + 1), (a, b + 1, a + 1), (a + 1, b + 1, b + 2), (a + 1, b + 2, a + 2)]
    e = 1 + (len(steps) - 1) * 3
    q += [(e, m - 1, e + 1), (e + 1, m - 1, e + 2)]
    k = np.arange(n)[:, None] * m
    t = np.stack([r.uniform(*a, n) for a in tint], 1) * r.uniform(.75, 1.2, (n, 1))
    p.raw(mat, pts.reshape(-1, 3), np.concatenate([k + list(i) for i in q]), np.repeat(t, m, 0))


def plant(p, x, y, z, r, h, n=230, pot="white", size=13, group="room"):
    p.add(pot, lathe([(r * .72, 0), (r * .78, .4), (r, r * 1.7), (r * 1.04, r * 1.75), (r * 1.04, r * 1.9), (r * .92, r * 1.9), (r * .88, r * 1.6), (0, r * 1.6)], x, y, z, seg=36), group=group)
    p.add("soil", rough(lathe([(r * .9, 0), (r * .5, .5), (0, .6)], x, y, z + r * 1.62, seg=24, close=False), .5, 1.2), group=group)
    ends = []
    for i in range(9):
        a, k = i * 2.4 + p.rnd.random(), p.rnd.uniform(.35, 1)
        e = [(x + math.cos(a) * r * .2, y + math.sin(a) * r * .2, z + r * 1.6), (x + math.cos(a) * h * .16 * k, y + math.sin(a) * h * .16 * k, z + r * 1.6 + h * .45 * k), (x + math.cos(a) * h * .36 * k, y + math.sin(a) * h * .36 * k, z + r * 1.6 + h * k)]
        c = curve(e, 6)
        p.add("stem", tube(c, r * .035, 5, 0), group=group)
        ends += c[5:]
    leaves(p, "leaf", ends, n, size, (h * .06, h * .06, h * .05), .6, fine=True)


def chair(p, x, y, z, rz, cloth="cloth"):
    was, p.at = p.at, Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(rz), 4, "Z")
    for i in range(5):
        a = i * 72 + 18
        p.add("dark", move(box(31, 4.5, 3, 16, 0, 0, 1, 2), (0, 0, 9), rz=a, ry=5))
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        p.add("black", move(cyl(3, 2, -1, 0, 0, "X", 18, .5), (30 * c - 0, 30 * s, 3), rz=a + 60), move(cyl(3, 2, 1.6, 0, 0, "X", 18, .5), (30 * c, 30 * s, 3), rz=a + 60))
    p.add("chrome", cyl(2.4, 24, 0, 0, 20)); p.add("dark", cyl(3.6, 16, 0, 0, 8), box(24, 24, 4, 0, 0, 43, 1.5))
    p.add(cloth, prism(round_rect(50, 48, 12), 45, 53, 3.2, 4))
    b = cut(box(46, 5, 54, 0, 0, 0, 2.2, 3), 1)
    for v in b.verts:
        v.co.y += (v.co.x / 23) ** 2 * -4 + (v.co.z / 27) ** 2 * -2
    p.add(cloth, move(b, (0, 26, 86), rx=-8))
    p.add("dark", tube(curve([(0, 14, 43), (0, 30, 46), (0, 32, 62), (0, 31, 84)], 6), 2.4, 8, 0, (6, 2)))
    for s in (-1, 1):
        p.add("dark", tube([(s * 20, 2, 44), (s * 29, 2, 45), (s * 29, 2, 66)], 1.5, 8, 5)); p.add("black", box(7, 26, 3, s * 29, 0, 68, 1.4, 3))
    p.at = was


def desk_lamp(p, x, y, z, a, c="white", group="near", head=(26, 40)):
    """a jointed lamp; the head hangs over towards the circuit; returns where the bulb is"""
    ca, sa = math.cos(math.radians(a)), math.sin(math.radians(a))
    P = lambda u, h, s=0: (x + ca * u - sa * s, y + sa * u + ca * s, z + h)
    p.add(c, cyl(9, 2, x, y, z, seg=40, b=.6), cyl(1.6, 4, x, y, z + 2, seg=20, b=.3), group=group)
    j = [P(0, 5), P(-13, 32), P(head[0] - 9, head[1] + 12), P(head[0], head[1] + 6)]
    for s in (-1, 1):
        for q, w in zip(j, j[1:3]):
            d = Vector((-sa, ca, 0)) * s * 1.1
            p.add("steel", tube([Vector(q) + d, Vector(w) + d], .42, 8, 0), group=group)
    for q in j[:3]:
        p.add("dark", move(cyl(1.5, 3.4, 0, 0, -1.7, seg=18, b=.3), q, rz=a, rx=90), group=group)
    p.add("steel", tube([j[2], j[3]], .7, 8, 0), group=group)
    sh = lathe([(2.2, 6.5), (2.6, 5.6), (3.4, 4.4), (7.6, -3.6), (8.2, -5), (7.9, -5), (7.2, -3.6), (3.1, 4), (0, 4.4)], seg=40, close=False)
    p.add(c, move(sh, j[3], rz=a, ry=-16), group=group)
    p.add("bulb", move(ball(2.7, 0, 0, -1.6, seg=18), j[3], rz=a, ry=-16), group=group)
    return j[3]


def mug(p, x, y, z, c, rz=0, group="near"):
    p.add(c, lathe([(3.6, 0), (4, .4), (4.1, 9.2), (3.9, 9.4), (3.7, 9.1), (3.6, 1), (0, .8)], x, y, z, seg=36), move(tube(curve([(3.9, 0, 7.6), (6.6, 0, 7.4), (7, 0, 4.6), (4, 0, 2.2)], 6), .6, 8, 0), (x, y, z), rz=rz), group=group)
    p.add("coffee", cyl(3.65, .1, x, y, z + 7.8, seg=30), group=group)


def desk(p, x, y, w, d, z, top="wood", legs="dark", group="room"):
    p.add(top, box(w, d, 3, x, y, z - 1.5, .5, 2), group=group)
    for a in (-1, 1):
        for b in (-1, 1):
            p.add(legs, box(5, 5, 71 - .2, x + a * (w / 2 - 6), y + b * (d / 2 - 6), z - 3 - 35.4, .4, 1), group="room")
        p.add(legs, box(4, d - 16, 4, x + a * (w / 2 - 6), y, z - 6, .3, 1), group="room")
    p.add(legs, box(w - 16, 4, 4, x, y + d / 2 - 6, z - 6, .3, 1), group="room")


def shell(p, x0, x1, y0, y1, z0, z1, wall="wall", floor="floor", ceil="ceiling", holes=()):
    """a room; holes: (side, from, to, bottom, top) with side n (back), w (left), s, e"""
    p.add(floor, box(x1 - x0, y1 - y0, 4, (x0 + x1) / 2, (y0 + y1) / 2, z0 - 2)); p.add(ceil, box(x1 - x0, y1 - y0, 4, (x0 + x1) / 2, (y0 + y1) / 2, z1 + 2))
    for side, lo, hi, at, out in (("n", x0, x1, y1, 1), ("s", x0, x1, y0, -1), ("w", y0, y1, x0, -1), ("e", y0, y1, x1, 1)):
        def piece(a, b, c, d):
            if b - a < .1 or d - c < .1:
                return
            sx, sy = (b - a, 16) if side in "ns" else (16, b - a)
            mid = (a + b) / 2
            p.add(wall, box(sx, sy, d - c, mid if side in "ns" else at + out * 8, at + out * 8 if side in "ns" else mid, (c + d) / 2))
        mine = sorted(h[1:] for h in holes if h[0] == side)
        a = lo
        for h0, h1, b0, b1 in mine:
            piece(a, h0, z0, z1); piece(h0, h1, z0, b0); piece(h0, h1, b1, z1)
            a = h1
        piece(a, hi, z0, z1)
        # the skirting
        for q0, q1 in zip([lo] + [m[1] for m in mine if m[2] <= z0 + 1], [m[0] for m in mine if m[2] <= z0 + 1] + [hi]):
            sx, sy = (q1 - q0, 1.6) if side in "ns" else (1.6, q1 - q0)
            p.add("white", box(sx, sy, 9, (q0 + q1) / 2 if side in "ns" else at - out * .8, at - out * .8 if side in "ns" else (q0 + q1) / 2, z0 + 4.5, .4, 1))


def window(p, side, at, a, b, z0, z1, panes=2, rows=2, frame="white", blind=0.0):
    """a frame with bars in a hole of the wall, a sill, and slats let down over the part `blind`"""
    n = side in "ns"
    out = 1 if side in "ne" else -1
    P = lambda u, d, z, su, sd, sz, r=.4: box(su if n else sd, sd if n else su, sz, u if n else at + out * d, at + out * d if n else u, z, r, 1)
    m, h = (a + b) / 2, (z0 + z1) / 2
    p.add(frame, P(m, 8, z1 - 2.5, b - a, 7, 5), P(m, 8, z0 + 2.5, b - a, 7, 5), *[P(u, 8, h, 5, 7, z1 - z0) for u in (a + 2.5, b - 2.5)], P(m, 3, z0 - 1.4, b - a + 10, 20, 2.8, .8))
    for i in range(1, panes):
        p.add(frame, P(a + (b - a) * i / panes, 8, h, 5, 6, z1 - z0 - 6))
    for i in range(1, rows):
        p.add(frame, P(m, 8, z0 + (z1 - z0) * (.72 if rows == 2 else i / rows), b - a - 6, 5, 4))
    p.add("pane", P(m, 9, h, b - a - 8, .5, z1 - z0 - 8, 0))
    if blind:
        p.add(frame, P(m, 0, z1 - 2, b - a - 8, 4, 4))
        z = z1 - 6
        while z > z1 - (z1 - z0) * blind:
            s = P(m, 0, 0, b - a - 9, 2.6, .16, 0)
            c = at
            s2 = move(s, (0, -c, 0)) if n else move(s, (-c, 0, 0))
            s2 = move(s2, rx=28 * out) if n else move(s2, ry=-28 * out)
            p.add("slat", move(s2, (0, c, z) if n else (c, 0, z)))
            z -= 2.5
        p.add(frame, P(m, 0, z, b - a - 9, 2.4, 1.6))


# ================================================================== the office
def office():
    p = Place("office", 3)
    common(p); screens(p)
    p.mat("wood", (1.4, 1.8, 2.25), .5, tex="wood", tile=100, avg=WOOD); p.mat("oak", (1.05, 1.2, 1.3), .55, tex="wood", tile=95, avg=WOOD)
    p.mat("floor", (.8, .95, 1.05), .42, tex="wood", tile=140, avg=WOOD)
    p.mat("wall", (.74, .72, .67), .9); p.mat("ceiling", (.8, .79, .77), .95); p.mat("accent", (.1, .2, .2), .85)
    p.mat("cloth", (.075, .1, .13), .95); p.mat("cloth2", (.3, .2, .12), .95); p.mat("rug", (.42, .37, .3), 1)
    p.mat("pane", (.9, .95, .96), .04, alpha=.06); p.mat("slat", (.75, .74, .7), .6, through=.25)
    p.mat("bulb", (1, 1, 1), .5, emit=(9, 7.2, 5), glow=(1.7, 1.5, 1.2)); p.mat("tubelight", (1, 1, 1), .5, emit=(3.2, 3, 2.8), glow=(1.35, 1.3, 1.22))
    p.mat("soil", (.035, .024, .016), .95); p.mat("stem", (.09, .13, .04), .7); p.mat("leaf", (.055, .17, .045), .45, through=.35); p.mat("coffee", (.03, .013, .006), .15)
    p.mat("board", (.85, .85, .84), .2); p.mat("lawn", (.09, .17, .045), .9); p.mat("brick", (.36, .2, .14), .9); p.mat("tree", (.07, .15, .04), .8, through=.35); p.mat("cork", (.42, .27, .15), .95)
    p.mat("panes", (.02, .025, .03), .1); p.mat("lime", (.7, .68, .62), .8); p.mat("trunk", (.13, .08, .05), .9)
    F, C = -74, 206
    X0, X1, Y0, Y1 = -285, 265, -250, 340
    wins = [("n", -190, -20, 12, 176), ("n", 6, 176, 12, 176), ("w", -120, 60, 12, 176), ("w", 96, 276, 12, 176)]
    shell(p, X0, X1, Y0, Y1, F, C, holes=wins + [("s", 100, 192, F, 132)])
    for i, (s, a, b, z0, z1) in enumerate(wins):
        window(p, s, Y1 if s == "n" else X0, a, b, z0, z1, 2, 2, "white", (.3, .16, .4, .22)[i])
    p.add("oak", box(90, 5, 204, 146, Y0 - 6, F + 102, .5)); p.add("chrome", cyl(1.1, 13, 180, Y0 + 2, F + 100, "X", 14, .3))
    # radiators under the windows
    for a, b in ((-180, -30), (16, 166)):
        p.add("white", *[box(4.6, 7, 52, a + 3 + i * 5.4, Y1 - 9, F + 42, 1.2, 2) for i in range(int((b - a) / 5.4))])
    # outside: lawn, a brick house, trees
    p.add("lawn", box(6000, 6000, 10, 0, 2200, F - 220)); p.add("brick", box(900, 300, 700, 520, 2100, 130), box(700, 300, 460, -700, 2400, 10))
    for i in range(7):
        for k in range(4):
            p.add("panes", box(60, 4, 100, 150 + i * 118, 1949, -90 + k * 160)); p.add("lime", box(72, 8, 8, 150 + i * 118, 1947, -145 + k * 160))
    for x, y, s in ((-420, 1150, 1.3), (-60, 1500, 1.5), (260, 1250, 1.1), (-1000, 300, 1.4), (-1200, 800, 1.6), (-900, -260, 1.2)):
        p.add("trunk", cyl(16 * s, 420 * s, x, y, F - 215, seg=10, r2=9 * s))
        c = [(x + p.rnd.gauss(0, 90) * s, y + p.rnd.gauss(0, 90) * s, F + 200 * s + p.rnd.gauss(0, 80) * s) for _ in range(40)]
        leaves(p, "tree", c, 5000, 21 * s, 42 * s)
    # our desk
    p.add("wood", box(196, 92, 3.4, 4, 7, -1.7, .5, 3), group="near")
    for a in (-1, 1):
        p.add("dark", *[box(5, 5, 70.4, 4 + a * 90, 7 + b * 38, F + 35.3, .4, 1) for b in (-1, 1)], box(4, 72, 4, 4 + a * 90, 7, -6, .3, 1))
    p.add("dark", box(176, 4, 4, 4, 45, -6, .3, 1))
    monitor(p, 60, 36, 0, -24, code_lines(p))
    p.add("light", prism(round_rect(36, 12.4, 1.6), .1, 1.1, .4), group="near") if False else None
    K = Matrix.Translation((61, 8, 0)) @ Matrix.Rotation(math.radians(-24), 4, "Z")
    p.at = K
    p.add("light", prism(round_rect(38, 13, 1.6), .2, 1.3, .35), group="near")
    p.add("white", *[box(2.1, 2, .7, -17.2 + i * 2.46 + (r % 2) * .3, -4.6 + r * 2.4, 1.6, .28, 2) for r in range(1, 5) for i in range(15)], box(14, 2, .7, -2, -4.6, 1.6, .28, 2),
          *[box(2.6, 2, .7, x, -4.6, 1.6, .28, 2) for x in (-16.8, -13.6, 7.2, 10.4, 13.6, 16.8)], group="near")
    p.at = None
    p.add("cloth", prism(round_rect(24, 20, 1.5, 88, -14), 0, .3), group="near"); p.add("white", move(ball(3.2, seg=28), (88, -13, 1.4), scale=(1, 1.75, .62)), group="near")
    bulb = desk_lamp(p, -66, 30, 0, -12, "teal", head=(24, 38))
    p.lamp(6, (bulb[0] + .5, bulb[1], bulb[2] - 6), (0, 0, 1), (9, 9), (1, .8, .58), spread=130)
    mug(p, -42, 40, 0, "white", 200)
    for i, (w, d, h, c, r) in enumerate(((25, 18, 3, "teal", 6), (23, 16, 2.2, "sand", -3), (21, 15, 2.6, "red", 10))):
        z = (0, 3, 5.2)[i]
        p.add(c, move(box(w, d, .3, 0, 0, .15), (-74, 2, z), rz=r + 80), move(box(w, d, .3, 0, 0, h - .15), (-74, 2, z), rz=r + 80), move(box(.4, d, h, -w / 2, 0, h / 2, .15), (-74, 2, z), rz=r + 80), group="near")
        p.add("paper", move(box(w - .8, d - .8, h - .5, .1, 0, h / 2), (-74, 2, z), rz=r + 80), group="near")
    # a pot of pencils, a notebook, a small plant
    p.add("steel", lathe([(4, 0), (4.2, .2), (4.2, 10.5), (3.95, 10.5), (3.95, .5), (0, .5)], 30, 46, 0, seg=32), group="near")
    for i, c in enumerate(("yellow", "red", "blue", "yellow", "green", "dark", "orange")):
        a = i * .9 + .3
        q = Vector((30 + math.cos(a) * 1.4, 46 + math.sin(a) * 1.4, .8)); e = Vector((30 + math.cos(a) * 4.3, 46 + math.sin(a) * 4.3, 16.5 + i % 3 * 1.3))
        d = (e - q).normalized()
        p.add(c, tube([q, e], .36, 6, 0), group="near"); p.add("sand", move(cyl(.36, 1.2, seg=6, r2=.08), e, rx=0), group="near") if False else p.add("sand", tube([e, e + d * .9], .2, 6, 0), group="near")
    plant(p, -86, 44, 0, 5.6, 20, 150, "sand", 7, "near")
    p.add("paper", move(box(15, 21, 1, 0, 0, .5, .15, 1), (-50, -14, 0), rz=14), group="near"); p.add("dark", move(tube([(-6, -6, 1.5), (6, 5, 1.5)], .42, 8, 0), (-50, -14, 0)), group="near")
    # the other desks
    for x, y, r in ((-120, 226, 0), (110, 232, 0)):
        desk(p, x, y, 160, 78, 0, "oak")
        monitor(p, x - 10, y + 14, 0, 180 + r, code_lines(p, "room"), group="room"); monitor(p, x + 48, y + 8, 0, 160, code_lines(p, "room"), group="room")
        chair(p, x + 6, y - 74 + 152 - 14, F, 170); mug(p, x - 58, y + 5, 0, "red", 40, "room")
        p.add("paper", *[box(21, 29.7, .3, x + 62 - i, y - 18, .2 + i * .3) for i in range(5)])
    # shelves on the right
    for y0 in (40, 142):
        p.add("oak", box(34, 2.6, 190, X1 - 18, y0, F + 95, .3, 1), box(34, 2.6, 190, X1 - 18, y0 + 98, F + 95, .3, 1), box(1.4, 98, 190, X1 - 1.4, y0 + 49, F + 95), *[box(34, 96, 2.6, X1 - 18, y0 + 49, F + 6 + i * 36.5, .3, 1) for i in range(6)])
        for i in range(5):
            z = F + 7.4 + i * 36.5
            p.at = Matrix.Translation((X1 - 3, y0 + 96, z)) @ Matrix.Rotation(math.radians(-90), 4, "Z")
            k = p.rnd.random()
            if k < .3 and i < 4:
                for j in range(11):
                    binder(p, 6 + j * 7.4, 0, 0, p.rnd.choice(("blue", "blue", "dark", "grey", "red", "teal")))
            elif k < .82:
                books(p, 1, p.rnd.uniform(55, 92), -4, 0, 21)
            else:
                books(p, 1, 40, -4, 0, 21); p.add("sand", box(34, 24, 20, 68, -16, 10, .5))
            p.at = None
    plant(p, X1 - 52, 292, F, 19, 118, 420, "grey", 25); plant(p, X0 + 42, 306, F, 17, 100, 380, "white", 24)
    # a sofa, a whiteboard, pictures, a clock
    p.add("board", box(3, 170, 104, X1 - 1.6, -100, 66)); p.add("steel", box(4, 174, 2.4, X1 - 2, -100, 119, .5), box(4, 174, 2.4, X1 - 2, -100, 13, .5), box(9, 170, 1.4, X1 - 5, -100, 11, .4), *[box(4, 2.4, 108, X1 - 2, -100 + s * 87, 66, .5) for s in (-1, 1)])
    rr = random.Random(8)
    for i, c in enumerate(("blue", "red", "blue", "green", "dark")):
        pts = [(X1 - 3.4, -165 + i * 28 + j * 3.4, 92 - i % 3 * 24 + rr.uniform(-5, 5)) for j in range(8)]
        p.add(c, tube(curve(pts, 4), .4, 5, 0))
        p.add(c, tube([(X1 - 3.4, -168 + i * 28, 76 - i % 3 * 22), (X1 - 3.4, -142 + i * 28, 76 - i % 3 * 22), (X1 - 3.4, -142 + i * 28, 100 - i % 3 * 22), (X1 - 3.4, -168 + i * 28, 100 - i % 3 * 22), (X1 - 3.4, -168 + i * 28, 76 - i % 3 * 22)], .3, 5, 0))
    p.add("cloth2", box(190, 84, 26, -110, Y0 + 50, F + 26, 6, 4), box(190, 22, 48, -110, Y0 + 20, F + 60, 7, 4), *[box(22, 84, 42, -110 + s * 94, Y0 + 50, F + 36, 7, 4) for s in (-1, 1)], *[box(82, 62, 14, -110 + s * 42, Y0 + 60, F + 44, 5, 4) for s in (-1, 1)])
    p.add("rug", box(230, 170, 1.4, 0, 120, F + .7, .4)); p.add("cork", box(150, 2, 80, -100, Y0 + 1, 70)); p.add("oak", box(154, 3, 3, -100, Y0 + 1.5, 111), box(154, 3, 3, -100, Y0 + 1.5, 29))
    for i in range(12):
        p.add(rr.choice(("paper", "yellow", "white", "sand")), move(box(14, .2, 18), (-160 + i % 6 * 24, Y0 + 2.4, 88 - i // 6 * 34), ry=rr.uniform(-6, 6)))
    # lamps over the desks
    for x, y in ((-120, 226), (110, 232), (4, 20)):
        z = 138 if y > 100 else 172
        p.add("dark", box(120, 9, 5, x, y, z, .6)); p.add("tubelight", box(114, 6, .6, x, y, z - 2.7)); p.add("steel", *[cyl(.18, C - z, x + s * 48, y, z, seg=6) for s in (-1, 1)])
    p.sky((.25, .5, 1.1), (1.15, 1.3, 1.5), (.5, .5, .45), 1.7)
    p.sun(4, (-.8, .42, .62), (1, .87, .7), 1.2)
    return p, dict(sun=["#fff0dc", -46, 52, 18], power=1.3, bright=.52, far=7000, free=[56, 35], haze=["#dfe8f0", 700, 5000])


# ================================================================== the electronics workshop
def pliers(p, x, y, z, c, turn=0):
    was = p.at
    p.at = (was or Matrix()) @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(turn), 4, "Y")
    for s in (-1, 1):
        p.add(c, tube(curve([(s * .5, 0, -1), (s * 2.1, 0, -4), (s * 2.3, 0, -8), (s * 1.6, 0, -12)], 6), .62, 8, 0))
        p.add("steel", prism([(0, 0), (s * 1.1, .2), (s * .9, 2), (s * .25, 5.4), (0, 5.4)][::s], -.4, .4, .12)) if False else p.add("steel", move(prism([(0, -1), (s * 1.2, -.6), (s * 1, 1.6), (s * .3, 5.6), (0, 5.6)][::s], -.45, .45, .1), rx=90))
    p.add("steel", move(cyl(.9, 1.4, 0, 0, -.7, seg=18, b=.15), rx=90))
    p.at = was


def driver(p, x, y, z, c, l=9):
    p.add(c, lathe([(0, 0), (.9, .1), (1.45, 1), (1.5, 3), (1.15, 6), (1.35, 8), (.9, 9.4), (.5, 9.6)], x, y, z, seg=8), group="room")
    p.add("steel", cyl(.32, l, x, y, z - l + .2, seg=8))


def scope(p, x, y, z, rz):
    was, p.at = p.at, Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(rz), 4, "Z")
    N = dict(group="near")
    p.add("light", box(36, 13, 19, 0, 7, 11, 1.2, 3), **N); p.add("dark", box(34.4, .6, 17.4, 0, .3, 11, .2, 1), **N); p.add("black", box(20.4, .5, 14, -6, 0, 11.8, .3, 2), *[cyl(.9, 1.6, s * 14, 5, 0, seg=14) for s in (-1, 1)], **N)
    p.add("screen", box(18.6, .1, 12.2, -6, -.3, 11.8), **N)
    for i in range(11):
        p.add("scr_bar", box(.05, .06, 11.4, -15 + i * 1.8, -.36, 11.8), **N)
    for i in range(7):
        p.add("scr_bar", box(18, .06, .05, -6, -.36, 6.1 + i * 1.9), **N)
    p.add("scr_y", tube([(-15 + i * .18, -.42, 14 + 2.6 * math.sin(i * .19)) for i in range(101)], .09, 4, 0), **N)
    q = []
    for i in range(6):
        q += [(-15 + i * 3, -.42, 7.4), (-13.5 + i * 3, -.42, 7.4), (-13.5 + i * 3, -.42, 10), (-12 + i * 3, -.42, 10)]
    p.add("scr_b", tube(q, .09, 4, 0), **N)
    for i in range(3):
        for k in range(2):
            p.add("light", move(cyl(1.15 if k else .8, 1.5, seg=22, b=.2), (7.2 + i * 4, 0, 15 - k * 4), rx=90), **N); p.add("black", box(.16, .1, .7, 7.2 + i * 4, -1.55, 15.4 - k * 4), **N)
        p.add(("yellow", "blue", "green")[i], box(1.5, .5, .8, 7.2 + i * 4, -.1, 8.4, .15, 1), **N)
        p.add("steel", move(cyl(.75, 2, seg=16, b=.1), (7.2 + i * 4, 0, 5.4), rx=90), **N); p.add("black", move(cyl(.35, .1, seg=12), (7.2 + i * 4, -2, 5.4), rx=90), **N)
    p.add("laser", move(text("SCOPE 2CH", .9, 0, 0, 0, "front"), (-11.4, -.32, 3.6)), **N)
    p.add("black", tube(curve([(7.2, -2, 5.4), (7.2, -6, 4.6), (4, -9, .6), (-6, -10, .4), (-16, -13, .4)], 8), .28, 7, 0), **N)
    p.add("dark", tube([(-16, -13, .5), (-23, -15.6, .7)], .55, 9, 0), **N)
    p.at = was


def supply(p, x, y, z, rz):
    was, p.at = p.at, Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(rz), 4, "Z")
    N = dict(group="near")
    p.add("grey", box(22, 25, 15, 0, 12.5, 8.6, .7, 2), **N); p.add("white", box(21, .6, 14, 0, -.1, 8.6, .3, 2), **N); p.add("black", *[cyl(1, 1.2, a * 9, 12 + b * 10, 0, seg=14) for a in (-1, 1) for b in (-1, 1)], **N)
    for i, (c, s) in enumerate((("scr_r", "12.0"), ("scr_g", "0.85"))):
        p.add("gloss", box(8.6, .4, 3.6, -5 + i * 10, -.4, 13, .2, 1), **N); p.add(c, move(text(s, 3, 0, 0, 0, "front"), (-5 + i * 10, -.64, 13)), **N)
        p.add("black", move(cyl(1.5, 1.7, seg=24, b=.3), (-7 + i * 9.4, -.3, 7.6), rx=90), **N); p.add("white", box(.2, .1, 1.1, -7 + i * 9.4, -2.05, 8.1), **N)
        p.add(("black", "red")[i], move(lathe([(1.1, 0), (1.1, .8), (.8, 1), (1, 1.6), (1, 2.6), (.5, 2.7)], seg=18), (1 + i * 5, -.3, 3.6), rx=90), **N)
        p.add(("black", "red")[i], tube(curve([(1 + i * 5, -2.6, 3.6), (1 + i * 5, -6, 3), (-1 + i * 4, -9, .5), (-9 + i * 2, -14, .4), (-15 + i * 5, -18, .4)], 8), .26, 7, 0), **N)
    p.add("red", box(1.6, .7, 2.4, -8.6, -.4, 3.4, .2, 1), **N)
    p.at = was


def iron(p, x, y, z, rz):
    was, p.at = p.at, Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(rz), 4, "Z")
    N = dict(group="near")
    p.add("blue", box(12, 15, 10, 0, 8, 5.4, 1, 3), **N); p.add("dark", box(11, .5, 9, 0, .4, 5.4, .3, 1), **N); p.add("scr_r", move(text("350", 2.6, 0, 0, 0, "front"), (-1, .06, 7.6)), **N)
    p.add("light", move(cyl(1.3, 1.4, seg=22, b=.2), (2.8, .2, 3.4), rx=90), **N); p.add("steel", move(cyl(.8, .8, seg=16), (-3, .2, 3.2), rx=90), **N)
    # the stand with its coil, the iron in it, the sponge
    p.add("dark", prism(round_rect(9, 15, 1.2, 14, 4), 0, 1.6, .3), **N); p.add("yellow", prism(round_rect(6, 5.4, .8, 14, 0), 1.2, 2.3, .4), **N)
    A, B = Vector((14, 9, 3)), Vector((14, -1.5, 13))
    d = (B - A).normalized()
    p.add("steel", move(helix(1.7, 0, 9, 8, .16, per=16), A, rx=math.degrees(math.atan2(-d.y, d.z)) * 1), tube([(14, 9, 1.4), A], .3, 8, 0), **N)
    p.add("chrome", tube([A + d * .6, A + d * 9], .34, 10, 0), **N); p.add("black", tube([A + d * 9, A + d * 10], 1.15, 14, 0), tube([A + d * 10, A + d * 20], .85, 14, 0), **N); p.add("blue", tube([A + d * 11, A + d * 15.4], 1.05, 14, 0), **N)
    e = A + d * 20
    p.add("black", tube(curve([e, e + d * 3, (16, -13, 14), (19, -15, 4), (15, -12, .5), (4, -8, .4), (-3, -5, .5), (-3, -1, 3.2)], 9), .3, 7, 0), **N)
    p.at = was


def meter(p, x, y, z, rz):
    was, p.at = p.at, Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(rz), 4, "Z")
    N = dict(group="near")
    p.add("yellow", prism(round_rect(9, 18.5, 1.6), 0, 3.6, .7, 3), **N); p.add("dark", prism(round_rect(7.7, 17, 1.1), 3.5, 3.9, .15), **N)
    p.add("lcd", box(6.2, 3.6, .1, 0, 5.6, 3.95), **N); p.add("black", text("4.98", 2.6, .2, 5.6, 4.02), **N)
    p.add("black", cyl(2.3, .5, 0, -.4, 3.9, seg=36, b=.12), box(.9, 4.2, .9, 0, -.4, 4.6, .3, 2), **N); p.add("white", box(.16, 1.2, .05, 0, 1.1, 5.08), *[box(.12, .5, .04, 2.9 * math.sin(i * .52), -.4 + 2.9 * math.cos(i * .52), 3.92) for i in range(12)], **N)
    for i, c in enumerate(("black", "red")):
        p.add("black", cyl(.7, .3, -1.6 + i * 3.2, -6.6, 3.9, seg=16), **N); p.add(c, tube(curve([(-1.6 + i * 3.2, -6.6, 5.4), (-1.6 + i * 3.4, -9, 5), (-3 + i * 6, -13, .6), (3 + i * 4, -18, .4), (12, -15 + i * 4, .4), (15, -6 + i * 3, .5)], 8), .24, 7, 0), cyl(.62, 1.8, -1.6 + i * 3.2, -6.6, 3.9, seg=14), tube([(15, -6 + i * 3, .6), (17, 5 + i * 2, .8)], .5, 9, 0), **N); p.add("steel", tube([(17, 5 + i * 2, .8), (17.3, 6.8 + i * 2, .6)], .1, 6, 0), **N)
    p.at = was


def spool(p, x, y, z, r, w, c, axis="X", group="room"):
    p.add("dark", lathe([(r * .3, 0), (r, 0), (r, w * .07), (r * .92, w * .1), (r * .36, w * .1), (r * .36, w * .9), (r * .92, w * .9), (r, w * .93), (r, w), (r * .3, w)], x, y, z, axis, 28), group=group)
    k = 9
    prof = [(r * .4, w * .1)] + [q for i in range(k) for q in ((r * .78, w * (.1 + .8 * i / k)), (r * .82, w * (.1 + .8 * (i + .5) / k)))] + [(r * .78, w * .9), (r * .4, w * .9)]
    p.add(c, lathe(prof, x, y, z, axis, 28), group=group)


def workshop():
    p = Place("workshop", 5)
    common(p); screens(p)
    p.mat("wood", (1.15, 1.35, 1.5), .6, tex="wood", tile=78, avg=WOOD); p.mat("oak", (.95, 1.0, 1.0), .6, tex="wood", tile=100, avg=WOOD); p.mat("floor", (.95, .95, .95), .8, tex="rock", tile=160, avg=ROCK, bump=.4)
    p.mat("wall", (.52, .5, .44), .95); p.mat("ceiling", (.62, .6, .56), .95); p.mat("peg", (.5, .36, .2), .85); p.mat("cloth", (.06, .07, .08), .95); p.mat("hole", (.02, .014, .01), 1)
    p.mat("bulb", (1, 1, 1), .5, emit=(11, 8.6, 5.8), glow=(1.7, 1.5, 1.2)); p.mat("tubelight", (1, 1, 1), .5, emit=(8, 7.6, 7), glow=(1.4, 1.34, 1.26))
    p.mat("scr_y", (0, 0, 0), .3, emit=(1.1, .85, .1)); p.mat("scr_r", (0, 0, 0), .3, emit=(1.3, .08, .04)); p.mat("scr_g", (0, 0, 0), .3, emit=(.15, 1.1, .3)); p.mat("lcd", (.34, .42, .32), .25); p.mat("laser", (.7, .7, .7), .6)
    p.mat("pane", (.9, .95, .96), .04, alpha=.06); p.mat("drawer", (.5, .58, .62), .15); p.mat("mat", (.02, .13, .1), .75); p.mat("matline", (.2, .42, .35), .8); p.mat("coffee", (.03, .013, .006), .15); p.mat("card", (.42, .28, .15), .95)
    p.mat("lawn", (.09, .17, .045), .9); p.mat("tree", (.07, .15, .04), .8, through=.35); p.mat("trunk", (.13, .08, .05), .9)
    F, C = -90, 180
    X0, X1, Y0, Y1 = -330, 210, -300, 84
    win = ("w", -170, 10, 10, 130)
    shell(p, X0, X1, Y0, Y1, F, C, holes=[win]); window(p, "w", X0, *win[1:], 3, 2, "white")
    p.add("lawn", box(5000, 5000, 10, -2400, 0, F - 100))
    for x, y in ((-1000, -300), (-1200, 200), (-900, 500)):
        p.add("trunk", cyl(16, 380, x, y, F - 95, seg=10, r2=9)); leaves(p, "tree", [(x + p.rnd.gauss(0, 90), y + p.rnd.gauss(0, 90), F + 300 + p.rnd.gauss(0, 80)) for _ in range(40)], 5000, 20, 42)
    # the long bench against the wall
    p.add("wood", box(430, 114, 5, -40, 26, -2.5, .6, 3), group="near")
    for x in (-240, -100, 60, 166):
        p.add("oak", *[box(9, 9, 85, x, y, F + 42, .5, 1) for y in (-22, 72)], box(6, 90, 9, x, 26, -10, .4, 1))
    p.add("oak", box(410, 5, 12, -40, -24, -11, .4, 1), box(410, 80, 3, -40, 30, F + 22, .4, 1))
    for i in range(9):
        x = -225 + i * 46
        c = p.rnd.choice(("card", "card", "grey", "blue", "dark"))
        p.add(c, box(36, 48, 26 + i % 3 * 5, x, 28, F + 37 + i % 3 * 2.5, .5 if c == "card" else 2, 2)); p.add("paper", box(14, .2, 7, x, 3.8, F + 38))
    # a cutting mat with its grid lies in front of the pegboard side of the free spot
    # pegboard with tools
    Yp = Y1 - 3
    p.at = Matrix.Translation((0, 0, -19))
    p.add("peg", box(250, 1.6, 78, -20, Yp, 63, .2, 1)); p.add("oak", box(256, 3, 4, -20, Yp - .4, 103), box(256, 3, 4, -20, Yp - .4, 23), *[box(4, 3, 84, -20 + s * 126, Yp - .4, 63) for s in (-1, 1)])
    p.add("hole", *[move(cyl(.42, .02, seg=6), (-140 + i * 5, Yp - .82, 30 + k * 5), rx=90) for i in range(49) for k in range(14)])
    hook = lambda x, z: p.add("steel", tube([(x, Yp - .8, z), (x, Yp - 4.4, z), (x, Yp - 4.8, z + 1.4)], .22, 6, .5))
    for i, c in enumerate(("red", "blue", "yellow", "orange", "red", "green")):
        hook(-130 + i * 9, 92); pliers(p, -130 + i * 9, Yp - 2.6, 88, c, 180)
    p.add("oak", box(62, 7, 1.8, -112, Yp - 4, 58, .3, 1))
    for i in range(10):
        driver(p, -139 + i * 6, Yp - 4.4, 58.6, ("red", "red", "yellow", "blue", "green", "orange", "dark", "red", "yellow", "blue")[i], 7 + i % 4 * 2.4)
    for i in range(6):
        x, L = -62 + i * 5.6, 14 + i * 2.6
        hook(x, 92); p.add("chrome", move(prism([(-.7, 0), (.7, 0), (.7, -L), (-.7, -L)][::-1], 0, .5, .12), (x, Yp - 2.4, 90), rx=90), *[move(lathe([(r0 * .55, 0), (r0, 0), (r0, .8), (r0 * .55, .8)], seg=18), (x, Yp - 2.2, zz), rx=90) for r0, zz in ((1.3, 90.6), (1.6, 90 - L))])
    # spools of wire on a rod
    p.add("steel", cyl(.7, 84, -20, Yp - 9, 84, "X", 14)); p.add("dark", *[box(1.4, 11, 4, x, Yp - 5.5, 84, .3, 1) for x in (-20, 22, 64)])
    for i, c in enumerate(("red", "black", "yellow", "blue", "green", "white", "orange", "red", "teal")):
        spool(p, -17 + i * 9, Yp - 9, 84, 6 + i % 2 * .6, 6.8, c)
    for i, c in enumerate(("red", "black", "yellow", "green", "blue", "white", "orange")):          # test leads hung in loops
        x = -18 + i * 6
        hook(x, 66); p.add(c, tube(curve([(x - .6, Yp - 3, 45 - i % 3 * 2), (x - .8, Yp - 3.4, 60), (x, Yp - 3.6, 66.6), (x + .8, Yp - 3.4, 60), (x + 1, Yp - 3, 42 + i % 2 * 3)], 7), .26, 6, 0))
        for s in (-1, 1):
            p.add(c, box(.9, .9, 5, x + s * .9, Yp - 3, 41 if s > 0 else 43 - i % 3 * 2, .25, 1))
    hook(44, 68); p.add("dark", move(lathe([(8.5, 0), (9.4, 0), (9.4, 1.6), (8.5, 1.6)], seg=36), (44, Yp - 3, 58), rx=90))
    hook(74, 70); p.add("yellow", move(lathe([(3.6, 0), (5, 0), (5, 2), (3.6, 2)], seg=30), (74, Yp - 2, 65.6), rx=90)); hook(88, 70); p.add("black", move(lathe([(3.6, 0), (5, 0), (5, 2), (3.6, 2)], seg=30), (88, Yp - 2, 65.6), rx=90))
    p.add("paper", box(21, .1, 29, 86, Yp - 1, 44)); p.add("dark", *[tube(q, .14, 4, 0) for q in ([(78, Yp - 1.2, 52), (94, Yp - 1.2, 52), (94, Yp - 1.2, 36), (78, Yp - 1.2, 36), (78, Yp - 1.2, 52)], [(82, Yp - 1.2, 52), (82, Yp - 1.2, 44), (90, Yp - 1.2, 44), (90, Yp - 1.2, 36)])], *[box(3, .1, 1.6, 86, Yp - 1.2, z, 0) for z in (52, 36)])
    p.at = None
    # drawers with small parts, on the bench at the right
    for k, (x, w) in enumerate(((128, 62),)):
        p.add("blue", box(w, 17, 58, x, Yp - 10, 29.4, .6, 2), group="near")
        for i in range(6):
            for j in range(8):
                dx, dz = x - w / 2 + (i + .5) * w / 6, 1.8 + (j + .5) * 7
                p.add("drawer", box(w / 6 - 1, .7, 6, dx, Yp - 18.8, dz, .2, 1), group="near"); p.add("light", box(3, 1.4, .8, dx, Yp - 19.6, dz - 1.6, .25, 1), group="near"); p.add("paper", box(5, .06, 1.6, dx, Yp - 19.2, dz + 1.4), group="near")
    # shelf above, with jars and boxes
    for z in (118, 150):
        p.add("oak", box(400, 26, 3, -40, Y1 - 13, z, .4, 1)); p.add("dark", *[box(2, 22, 14, -220 + i * 90, Y1 - 12, z - 8, .4, 1) for i in range(5)])
    p.mat("jar", (.8, .88, .88), .06, alpha=.22)
    x = -232
    while x < 150:
        z = 119.5 if p.rnd.random() < 2 else 0
        k = p.rnd.random()
        if k < .5:
            r = p.rnd.uniform(4.4, 5.6); h = r * 2.5
            p.add("jar", lathe([(r * .9, 0), (r, .6), (r, h * .8), (r * .8, h * .92), (r * .8, h)], x + r, Y1 - 13, z, seg=26, close=False)); p.add(p.rnd.choice(("red", "brass", "dark", "steel")), cyl(r * .86, 1.8, x + r, Y1 - 13, z + h - .8, seg=26, b=.2))
            fill = p.rnd.choice(("brass", "steel", "red", "blue", "green", "sand")); p.add(fill, rough(cut(cyl(r * .9, h * p.rnd.uniform(.3, .6), x + r, Y1 - 13, z + .5, seg=18), 1), .5, 1.2)); x += r * 2 + 1.5
        elif k < .8:
            w, h = p.rnd.uniform(14, 26), p.rnd.uniform(10, 22)
            p.add(p.rnd.choice(("card", "grey", "blue", "red", "dark")), box(w, 20, h, x + w / 2, Y1 - 13, z + h / 2, .7, 2)); p.add("paper", box(w * .5, .1, h * .3, x + w / 2, Y1 - 23.05, z + h * .5)); x += w + 2
        else:
            books(p, x, x + 26, Y1 - 3, z, 18, (18, 24)); x += 27
    x = -232
    while x < 150:
        w, h = p.rnd.uniform(22, 44), p.rnd.uniform(12, 24)
        p.add(p.rnd.choice(("card", "card", "grey", "teal")), box(w, 22, h, x + w / 2, Y1 - 13, 151.5 + h / 2, .6, 1)); x += w + 3
    # the instruments
    scope(p, -50, 52, 0, 8); supply(p, 14, 50, 0, -2); iron(p, 58, 44, 0, -16); meter(p, 50, 0, 0, -20)
    b = desk_lamp(p, -92, 48, 0, -20, "red", head=(34, 46)); p.lamp(7, (b[0] + .6, b[1], b[2] - 6), (0, 0, 1), (9, 9), (1, .84, .62), spread=140)
    # solder, tweezers, side cutters, a coil of wire
    spool(p, -56, 16, 0, 3.1, 4.4, "steel", "Z", "near"); p.add("steel", tube(curve([(-53, 15, 3), (-50, 10, 1), (-46, 9, .2), (-41, 13, .2)], 7), .07, 5, 0), group="near")
    for s in (-1, 1):
        p.add("chrome", tube(curve([(-62, -8 + s * .1, .5), (-57, -7 + s * .9, .5), (-50, -5 + s * .15, .3)], 6), .3, 6, 0, (.7, .18)), group="near")
    for i, c in enumerate(("red", "yellow", "blue")):
        p.add(c, helix(3.1 - i * .5, .25 + i * .5, 1 + i * .5, 4, .13, -72, 10, 0, per=22), group="near")
    p.add("mat", prism(round_rect(44, 32, 1, -112, 4), 0, .35, .08), group="near"); p.add("matline", *[box(.09, 29, .02, -131.6 + i * 4, 4, .37) for i in range(11)], *[box(41, .09, .02, -112, -9.4 + i * 4, .37) for i in range(8)], group="near")
    mug(p, -140, 40, 0, "blue", 200)
    # the other side of the room
    p.add("dark", cyl(17, 6, -30, -92, F + 66, seg=36, b=2)); p.add("steel", cyl(2.4, 60, -30, -92, F + 6), lathe([(20, 0), (20.6, .8), (19.4, .8), (18.8, 0)], -30, -92, F + 24, seg=36))
    for i in range(4):
        a = i * math.pi / 2 + .5
        p.add("steel", tube([(-30, -92, F + 24), (-30 + 24 * math.cos(a), -92 + 24 * math.sin(a), F + 1.4)], 1.2, 8, 0))
    for x0 in (-300, -190, -80, 30):
        p.add("grey", *[box(4, 4, 200, x0 + a, Y0 + b, F + 100) for a in (0, 104) for b in (6, 44)], *[box(104, 42, 2.4, x0 + 52, Y0 + 25, F + 12 + i * 46) for i in range(5)])
        for i in range(4):
            x = x0 + 4
            while x < x0 + 80:
                w, h = p.rnd.uniform(20, 44), p.rnd.uniform(16, 38)
                if x + w > x0 + 102:
                    break
                p.add(p.rnd.choice(("card", "card", "blue", "red", "grey", "teal", "dark", "yellow")), box(w, 34, h, x + w / 2, Y0 + 26, F + 13.4 + i * 46 + h / 2, 1, 2)); p.add("paper", box(w * .4, .2, h * .3, x + w / 2, Y0 + 43.2, F + 13 + i * 46 + h * .55)); x += w + 3
    for x, y in ((-40, 30), (-40, -150), (-220, -60)):
        p.add("dark", box(130, 10, 5, x, y, 172, .6)); p.add("tubelight", box(124, 4, 2, x, y, 168.6, .8))
    p.sky((.3, .5, 1.0), (1.2, 1.3, 1.45), (.5, .5, .45), 2.2)
    p.sun(5, (-.8, -.2, .5), (1, .86, .68), 1.2)
    return p, dict(sun=["#fff0d8", -34, 56, 16], power=1.3, far=7000, free=[60, 36], haze=["#dfe8f0", 800, 6000])


# ================================================================== grown things for the two lands
def ground(p, mat, half, step, height, col, far=1.0, grow=1.0):
    """a piece of land as a grid that gets coarser towards its edge"""
    n = int(half / step)
    q = np.linspace(-1, 1, n * 2 + 1)
    a = np.sign(q) * np.abs(q) ** 1.7 * half
    v = [(x, y, height(x, y)) for y in a for x in a]
    m = len(a)
    f = [(j * m + i, j * m + i + 1, (j + 1) * m + i + 1, (j + 1) * m + i) for j in range(m - 1) for i in range(m - 1)]
    p.raw(mat, v, np.array(f), [col(*c) for c in v])


def fern(p, x, y, z, size, n=9, tint=(1, 1, 1)):
    v, f, t = [], [], []
    for i in range(n):
        a = i * math.tau / n + p.rnd.uniform(-.3, .3); L, up = size * p.rnd.uniform(.75, 1.1), p.rnd.uniform(.55, .95)
        ca, sa = math.cos(a), math.sin(a)
        P = lambda k: Vector((x + ca * L * k * .95, y + sa * L * k * .95, z + L * (up * k * 1.25 - up * 1.05 * k * k)))
        g = p.rnd.uniform(.75, 1.2)
        for j in range(1, 17):
            k = j / 17
            c, d = P(k), (P(k + .04) - P(k)).normalized()
            w = L * .27 * math.sin(math.pi * min(1, k * 1.15 + .12)) ** .8 * (1.12 - k * .75)
            side = Vector((-sa, ca, 0))
            for s in (-1, 1):
                e = c + side * s * w + d * w * .42 - Vector((0, 0, w * .16)); h = L * .026
                o = len(v)
                v += [c - d * h * .7, c + (e - c) * .45 - d * h, e, c + (e - c) * .5 + d * h * 1.1, c + d * h * .7]
                f += [(o, o + 1, o + 4), (o + 1, o + 3, o + 4), (o + 1, o + 2, o + 3)]
                t += [[g * q * (.8 + .35 * k) for q in tint]] * 5
    p.raw("fern", v, np.array(f), t)


def grass(p, spots, high, mat="grass", tint=(1, 1, 1)):
    r = np.random.default_rng(p.rnd.randrange(1 << 30))
    s = np.asarray(spots, float); n = len(s)
    a, h, b = r.uniform(0, math.tau, n), high * r.uniform(.45, 1.2, n), r.uniform(.15, .7, n)
    d, w = np.stack([np.cos(a), np.sin(a), a * 0], 1), np.stack([-np.sin(a), np.cos(a), a * 0], 1) * (h * .028)[:, None]
    u = np.array([0, 0, 1.])
    m = s + u * (h * .55)[:, None] + d * (h * b * .3)[:, None]; e = s + u * (h * .95)[:, None] + d * (h * b)[:, None]
    pts = np.stack([s - w, s + w, m + w * .8, m - w * .8, e], 1).reshape(-1, 3)
    k = np.arange(n)[:, None] * 5
    t = np.stack([r.uniform(.7, 1.4, n) * tint[0], r.uniform(.75, 1.2, n) * tint[1], r.uniform(.6, 1.1, n) * tint[2]], 1)
    t = np.stack([t * .55, t * .55, t, t, t * 1.25], 1).reshape(-1, 3)
    p.raw(mat, pts, np.concatenate([k + [0, 1, 2], k + [0, 2, 3], k + [3, 2, 4]]), t)


def rock(p, x, y, z, r, seed, moss=.6, squash=.65, mat="stone", fine=3):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=fine, radius=r)
    o = Vector((seed * 3.7, seed * 1.3, seed * 7.9))
    for v in bm.verts:
        n = v.co.normalized()
        c = noise.cell_vector(n * 1.6 + o)
        k = 1 + .3 * noise.fractal(n * 1.4 + o, 1, 2, 4) + .1 * noise.fractal(n * 6 + o, 1, 2, 3)
        flat = max(0, n.dot((c - Vector((.5, .5, .5))).normalized()) - .72)
        v.co = Vector((n.x * r * k, n.y * r * k * .9, n.z * r * k * squash)) * (1 - flat * .5)
    move(bm, (x, y, z), rz=seed * 47)

    def f(c, n):
        g = max(0, min(1, (n.z - .35 + .5 * noise.fractal(c / (r * .5), 1, 2, 3)) * 2)) * moss
        s = .8 + .5 * noise.fractal(c / (r * .22) + o, 1, 2, 4)
        return tuple(a * (1 - g) + b * g for a, b in zip((s, s * .97, s * .92), (.42 * s, .72 * s, .14 * s)))
    p.add(mat, paint(bm, f), group="leaf")


def trunk(p, x, y, z, r, h, seed, lean=(0, 0), moss=.5, seg=36, rows=46, roots=5):
    """a tree: deep bark, roots that spread at the foot, moss low down"""
    o = Vector((seed * 11.3, seed * 4.9, seed * 2.7))
    v, t = [], []
    for j in range(rows + 1):
        q = (j / rows) ** 1.5
        zz = q * h
        base = r * (1 - .42 * q) * (1 + .1 * noise.noise(Vector((0, 0, zz / (r * 5))) + o))
        cx, cy = x + lean[0] * q * h + r * .5 * noise.noise(Vector((zz / (r * 9), 0, 3)) + o), y + lean[1] * q * h + r * .5 * noise.noise(Vector((0, zz / (r * 9), 7)) + o)
        for i in range(seg):
            a = math.tau * i / seg
            foot = math.exp(-zz / (r * 1.1)) * (.35 + .75 * max(0, math.cos(a * roots + seed) * .7 + .3 * math.cos(a * 2 + seed * 2)))
            u = Vector((math.cos(a) * 2.6, math.sin(a) * 2.6, zz / (r * 3.2)))
            bark = noise.ridged_multi_fractal(u * 1.7 + o, .9, 2.1, 4, 1, 2) - 1.1
            k = base * (1 + foot + .075 * bark)
            v.append((cx + math.cos(a) * k, cy + math.sin(a) * k, z + zz - r * .25))
            s = max(.35, .8 + .42 * bark)
            g = moss * max(0, min(1, 1.15 - zz / (r * 7) + .8 * noise.noise(u * 1.2 + o)))
            t.append(tuple(c * (1 - g) + e * g for c, e in zip((s, s * .9, s * .78), (s * .62, s * 1.0, s * .2))))
    f = [(j * seg + i, j * seg + (i + 1) % seg, (j + 1) * seg + (i + 1) % seg, (j + 1) * seg + i) for j in range(rows) for i in range(seg)]
    p.raw("bark", v, np.array(f), t)


def shroom(p, x, y, z, h, r, cap, glow=None, lean=(0, 0), seg=26):
    """a mushroom with gills; glow: the cap shines"""
    top = Vector((x + lean[0] * h, y + lean[1] * h, z + h))
    st = curve([(x, y, z - h * .05), (x + lean[0] * h * .2, y + lean[1] * h * .2, z + h * .4), tuple(top)], 5)
    p.add("stalk", tube(st, r * .15, 12, 0), group="leaf")
    c = lathe([(0, r * .62), (r * .3, r * .58), (r * .62, r * .43), (r * .86, r * .2), (r, -.04 * r), (r * 1.01, -.1 * r), (r * .95, -.1 * r)], seg=seg, close=False)
    bmesh.ops.recalc_face_normals(c, faces=c.faces)
    for v in c.verts:
        v.co *= 1 + .05 * noise.noise(v.co / r * 2.3 + Vector((x, y, 0)))
    p.add(cap, move(c, top), group="leaf")
    n = 90                                                      # the gills, folded like a fan
    v, f = [], []
    for i in range(n):
        a = math.tau * i / n
        q, k = Vector((math.cos(a), math.sin(a), 0)), (.05 if i % 2 else -.02) * r
        v += [tuple(top + q * r * .13 + Vector((0, 0, r * .1 + k))), tuple(top + q * r * .96 + Vector((0, 0, -r * .07 + k * .3)))]
        o, m = i * 2, (i * 2 + 2) % (n * 2)
        f.append((o, o + 1, m + 1, m))
    p.raw(glow or "gill", v, np.array(f), None, False)


# ================================================================== the forest
def forest():
    p = Place("forest", 11)
    common(p)
    p.mat("wood", (1.25, 1.65, 2.1), .75, tex="wood", tile=74, avg=WOOD, bump=1.3); p.mat("iron", (.05, .045, .04), .6, .6)
    p.mat("earth", (1.0, .95, .85), 1, tex="earth", tile=120, avg=EARTH); p.mat("fern", (.085, .2, .035), .5, through=.45); p.mat("grass", (.1, .2, .035), .6, through=.4); p.mat("leaf", (.09, .2, .035), .45, through=.5); p.mat("dead", (.3, .15, .06), .8, through=.2)
    p.mat("bark", (1.5, 1.4, 1.25), .95, tex="bark", tile=95, avg=BARK, bump=1.3); p.mat("stone", (1.25, 1.25, 1.25), .9, tex="rock", tile=130, avg=ROCK); p.mat("stalk", (.62, .54, .42), .7); p.mat("cap", (.42, .13, .04), .4); p.mat("gill", (.6, .5, .36), .8); p.mat("canopy", (.075, .16, .03), .6, through=.5)
    G = -74
    o = Vector((4, 9, 2))

    def h(x, y):
        d = math.hypot(x, y)
        s = min(1, max(0, (d - 130) / 400))
        return G + 5 * noise.fractal(Vector((x / 90, y / 90, 0)) + o, 1, 2, 4) + s * (60 * noise.noise(Vector((x / 420, y / 420, 3)) + o) + max(0, y - 300) * .1) + 1.4 * noise.noise(Vector((x / 9, y / 9, 1)))

    def path(x, y):
        return math.exp(-((x + 40 - 90 * math.sin(y / 260)) / 46) ** 2)

    def col(x, y, z):
        n = noise.fractal(Vector((x / 60, y / 60, 5)), 1, 2, 4)
        g = max(0, min(1, .55 + n * 1.3)) * (1 - path(x, y) * .9)
        s = .9 + .5 * noise.noise(Vector((x / 7, y / 7, 2)))
        return tuple(a * (1 - g) + b * g for a, b in zip((s * 1.15, s, s * .9), (.75 * s, 1.75 * s, .5 * s)))
    ground(p, "earth", 2900, 19, h, col)
    # the picnic table
    for i in range(5):
        p.add("wood", rough(cut(box(210, 15.6, 4.2, 0, -30 + i * 16.2, -2.1, .7, 2), 0), .0, 4), group="near")
    for x in (-72, 72):
        p.add("wood", box(9, 80, 6, x, 2, -7.4, .5, 1), group="near"); p.add("wood", *[move(box(9, 5, 92, 0, 0, 0, .5, 1), (x + 7, 2 + s * 34, -44), rx=s * 26) for s in (-1, 1)], box(9, 176, 9, x + 1, 2, -42, .5, 1), group="room")
        p.add("iron", *[cyl(1, .5, x + a, -30 + i * 16.2, -.1, seg=12, b=.2) for i in range(5) for a in (-2.4, 2.4)], group="near")
    for s in (-1, 1):
        p.add("wood", *[box(210, 13, 4.2, 0, 2 + s * (74 + k * 14), -35.4, .6, 1) for k in (0, 1)], group="room")
    # on the table: a flask, a mug, fallen leaves, a cone
    p.add("green", lathe([(4.2, 0), (4.6, .5), (4.6, 19), (3.6, 21.6), (3.5, 22.6), (0, 22.6)], 64, 25, 0, seg=40), group="near"); p.add("steel", lathe([(4.1, 0), (4.1, 4.6), (3.7, 5), (0, 5)], 64, 25, 22.6, seg=40), cyl(4.7, .8, 64, 25, 18.6, seg=40), group="near")
    p.mat("coffee", (.03, .013, .006), .15); mug(p, 48, 30, 0, "red", -30)
    leaves(p, "dead", [(p.rnd.uniform(-98, 98), p.rnd.choice((p.rnd.uniform(-36, -22), p.rnd.uniform(24, 35), p.rnd.uniform(24, 35))), .5) for _ in range(26)], 26, 6, (2, 2, .1), .03, ((.7, 1.6), (.6, 1.5), (.4, 1)), wide=(.26, .36), fine=True)
    was = p.at
    p.at = Matrix.Translation((-60, 27, 2.6)) @ Matrix.Rotation(1.35, 4, "Y") @ Matrix.Rotation(.5, 4, "X")
    for k in range(9):
        for i in range(8):
            a = (i + k * .5) * math.tau / 8; r = 2.5 * math.sin(math.pi * (k + 1.6) / 11.5)
            p.add("brown", move(box(1.7, 1.5, .4, r * .6, 0, 0, .18, 1), (0, 0, -3.4 + k * .85), rz=math.degrees(a), ry=-28), group="near")
    p.at = was
    # trees: a clear spot in the middle and the view along the path; the thick ones near
    r, trees = p.rnd, []
    for x, y, q in ((-190, 210, 26), (175, 250, 30), (330, 60, 27), (-360, 40, 30), (-120, -330, 26), (210, -260, 28), (60, 520, 22), (-330, 420, 27)):
        trees.append((x, y, q))
    t = 0
    while len(trees) < 190 and t < 20000:
        t += 1
        a, d = r.uniform(0, math.tau), 330 + 2100 * r.random() ** .9
        x, y = d * math.cos(a), d * math.sin(a)
        if path(x, y) > .12 and y > 0 or any(math.hypot(x - i, y - j) < 70 + d * .05 for i, j, _ in trees):
            continue
        trees.append((x, y, r.uniform(11, 26)))
    crown = []
    for i, (x, y, q) in enumerate(trees):
        d = math.hypot(x, y); near = d < 480
        H = r.uniform(900, 1300)
        trunk(p, x, y, h(x, y), q, H, i + 1, (r.uniform(-.05, .05), r.uniform(-.05, .05)), r.uniform(.3, .85), 40 if near else 14 if d < 900 else 7, 56 if near else 16 if d < 900 else 5)
        for _ in range(5):
            crown.append((x + r.gauss(0, 130), y + r.gauss(0, 130), h(x, y) + r.uniform(520, 1050)))
        for k in range(3 if d < 1000 else 0):                 # low dead branches
            a, zz = r.uniform(0, math.tau), r.uniform(140, 420)
            c = Vector((x, y, h(x, y) + zz)); e = Vector((math.cos(a), math.sin(a), .25))
            p.add("bark", tube(curve([c, c + e * 40, c + e * 85 + Vector((r.uniform(-14, 14), r.uniform(-14, 14), 12)), c + e * 130], 4), q * .09, 5, 0), group="leaf")
            leaves(p, "leaf", [c + e * z for z in (70, 90, 110, 130)], 90, 9, (16, 16, 9), .4)
    leaves(p, "canopy", crown, 14000, 40, (105, 105, 75), .35, wide=(.3, .42))
    for _ in range(95):                                         # bushes in the distance close the view
        a, d = r.uniform(0, math.tau), r.uniform(520, 1900); x, y = d * math.cos(a), d * math.sin(a)
        if path(x, y) > .3 and y > 0:
            continue
        leaves(p, "leaf", [(x + r.gauss(0, 40), y + r.gauss(0, 40), h(x, y) + abs(r.gauss(28, 26))) for _ in range(14)], 420, 18, (17, 17, 14), .5)
    n = 0
    while n < 80:
        a, d = r.uniform(0, math.tau), 150 + 700 * r.random() ** 1.5; x, y = d * math.cos(a), d * math.sin(a)
        if path(x, y) > .35:
            continue
        fern(p, x, y, h(x, y), r.uniform(42, 88), r.choice((8, 9, 11)), (r.uniform(.8, 1.35), r.uniform(.85, 1.1), .9)); n += 1
    spots = []
    while len(spots) < 10000:
        a, d = r.uniform(0, math.tau), 115 + 620 * r.random() ** 1.3; x, y = d * math.cos(a), d * math.sin(a)
        if noise.noise(Vector((x / 70, y / 70, 9))) + r.random() * .6 < .25 or path(x, y) > r.random():
            continue
        spots.append((x, y, h(x, y) - 1))
    grass(p, spots, 25)
    leaves(p, "dead", [(x, y, h(x, y) + 1) for x, y in ((r.gauss(0, 330), r.gauss(60, 330)) for _ in range(2000))], 2000, 8, (4, 4, .2), .08, ((.6, 1.6), (.5, 1.5), (.4, 1)), wide=(.26, .38))
    for i in range(26):
        a, d = r.uniform(0, math.tau), r.uniform(150, 760); x, y = d * math.cos(a), d * math.sin(a); q = r.uniform(9, 40)
        rock(p, x, y, h(x, y) + q * .15, q, i + 1, r.uniform(.4, .95), fine=4 if d < 420 and q > 18 else 3)
    rock(p, 105, 170, h(105, 170) + 16, 52, 77, .9, fine=5); rock(p, -265, 140, h(-265, 140) + 8, 40, 78, .8, fine=4)
    was, L = p.at, 330                                           # a fallen tree with mushrooms
    p.at = None
    c = curve([(-250, 330, h(-250, 330) + 20), (-90, 300, h(-90, 300) + 18), (60, 335, h(60, 335) + 20)], 14)
    log = cut(tube(c, 21, 26, 0), 1)
    log = rough(log, 2.6, 7, 3)
    p.add("bark", paint(log, lambda q, n: (lambda s, g: tuple(a * (1 - g) + b * g for a, b in zip((s, s * .9, s * .75), (s * .6, s * 1.3, s * .22))))(.85 + .5 * noise.fractal(q / 6, 1, 2, 3), max(0, min(1, (n.z + .5 * noise.noise(q / 20)) * 1.4)))), group="leaf")
    for i in range(13):
        k = r.randrange(6, len(c) - 5)
        shroom(p, c[k].x + r.uniform(-8, 8), c[k].y - r.uniform(10, 19), c[k].z + r.uniform(4, 15), r.uniform(5, 11), r.uniform(3.4, 7), "cap", lean=(r.uniform(-.2, .2), -.45))
    for i in range(14):
        x, y = r.choice(((105, 122), (-172, 172), (128, 214))); x, y = x + r.gauss(0, 13), y + r.gauss(0, 11)
        shroom(p, x, y, h(x, y), r.uniform(6, 15), r.uniform(4, 8.5), "cap", lean=(r.uniform(-.15, .15), r.uniform(-.15, .15)))
    p.sky((.5, .75, 1.0), (.95, 1.08, .78), (.5, .55, .35), 1.2)
    p.sun(16, (.5, .62, .75), (1, .86, .6), 1.6)
    return p, dict(sun=["#fff0cf", 34, 52, -34], power=1.7, far=14000, free=[62, 40], haze=["#b9c99a", 420, 1300], shade=.4)


# ================================================================== the fantasy land
def crystal(p, x, y, z, h, r, lean, turn, mat):
    b = lathe([(r * .72, 0), (r, h * .18), (r * .92, h * .72), (r * .18, h), (0, h * 1.02)], seg=6, close=False)
    for v in b.verts:
        v.co.x += .12 * r * noise.noise(v.co / r + Vector((x, y, z)))
    p.add(mat, move(b, (x, y, z), rz=turn, ry=lean), group="room")


def fantasy():
    p = Place("fantasy", 21)
    common(p)
    p.mat("slab", (.72, .75, .82), .8, tex="rock", tile=88, avg=ROCK, bump=1.2); p.mat("block", (.8, .84, .92), .9, tex="rock", tile=120, avg=ROCK, bump=1.4)
    p.mat("earth", (.75, .85, .85), 1, tex="earth", tile=120, avg=EARTH); p.mat("fern", (.05, .16, .09), .5, through=.45); p.mat("grass", (.05, .15, .085), .6, through=.4); p.mat("leaf", (.08, .24, .13), .45, through=.4); p.mat("bark", (1.2, 1.2, 1.2), .95, tex="bark", tile=110, avg=BARK, bump=1.3); p.mat("stone", (1.1, 1.1, 1.15), .9, tex="rock", tile=130, avg=ROCK)
    p.mat("stalk", (.6, .56, .5), .6, through=.3); p.mat("cap_b", (.07, .16, .27), .35, through=.4); p.mat("cap_v", (.2, .1, .27), .35, through=.4); p.mat("cap", (.4, .1, .05), .35); p.mat("gill", (.6, .5, .4), .8)
    p.mat("gill_b", (0, 0, 0), .5, emit=(.35, 2.4, 3.2), glow=(.18, .95, 1.3), facet=True); p.mat("gill_v", (0, 0, 0), .5, emit=(1.9, .6, 3.2), glow=(.8, .28, 1.35), facet=True)
    p.mat("cry_b", (0, 0, 0), .1, emit=(.25, 1.3, 2.4), glow=(.12, .55, 1.0), facet=True); p.mat("cry_v", (0, 0, 0), .1, emit=(1.2, .35, 2.3), glow=(.48, .16, .95), facet=True); p.mat("cry_l", (0, 0, 0), .1, emit=(1, 2.4, 3), glow=(.55, 1.1, 1.4), facet=True)
    p.mat("flame", (0, 0, 0), .5, emit=(16, 7.5, 2), glow=(1.9, 1.25, .5)); p.mat("rune", (0, 0, 0), .5, emit=(.3, 1.9, 2.5), glow=(.2, 1.0, 1.35)); p.mat("water", (.01, .03, .04), .04); p.mat("moon", (0, 0, 0), .5, emit=(1, 1, 1), glow=(1.7, 1.65, 1.5)); p.mat("win", (0, 0, 0), .5, emit=(3, 1.6, .5), glow=(1.6, .95, .35)); p.mat("roof", (.08, .1, .16), .7); p.mat("cloud", (.3, .32, .4), 1)
    p.mat("pane", (.6, .5, .3), .1, alpha=.25)
    G, r = -78, p.rnd

    def h(x, y):
        d = math.hypot(x, y)
        s = min(1, max(0, (d - 140) / 300))
        cliff = max(0, y - 900) * -1.1 if y > 900 else 0
        pond = -34 * math.exp(-(((x - 210) / 120) ** 2 + ((y - 330) / 95) ** 2))
        return G + 4 * noise.fractal(Vector((x / 80, y / 80, 7)), 1, 2, 4) + s * 46 * noise.noise(Vector((x / 330, y / 330, 13))) + cliff + pond

    def col(x, y, z):
        n = noise.fractal(Vector((x / 50, y / 50, 15)), 1, 2, 4); g = max(0, min(1, .7 + n)); s = .9 + .5 * noise.noise(Vector((x / 7, y / 7, 4)))
        return tuple(a * (1 - g) + b * g for a, b in zip((s * 1.3, s * 1.2, s * 1.2), (.6 * s, 1.9 * s, .95 * s)))
    ground(p, "earth", 1900, 15, h, col)
    # an old altar: a thick round-cornered slab with chipped edges on a carved foot
    top = prism(round_rect(196, 96, 16, 0, 6, 8), -11, 0, 1.6, 3)
    p.add("slab", top, group="near")
    p.add("block", prism(round_rect(150, 62, 10, 0, 6, 6), G, -24, 1.4, 2), prism(round_rect(172, 78, 12, 0, 6, 6), -24, -11, 1.4, 2), prism(round_rect(180, 88, 12, 0, 6, 6), G - 4, G + 14, 1.6, 2))
    pts = round_rect(182, 82, 11, 0, 6, 10)
    p.add("rune", *[tube([(*pts[i], -.05), (*pts[(i + 1) % len(pts)], -.05)], .2, 4, 0) for i in range(len(pts))], group="near")
    for i in range(26):
        x = -84 + i * 6.7
        if abs(x) < 86:
            g = [(0, 0), (0, 2.4)], [(0, 2.4), (1.2, 1.4)], [(0, 1.2), (-1.2, .3)], [(-1.1, 2.2), (1.1, .2)], [(0, 2.4), (-1.2, 1.4)]
            for q in r.sample(g, 3):
                p.add("rune", tube([(x + a, 42.4 + b, .02) for a, b in q], .13, 4, 0), group="near")
    # on the slab: candles, small crystals, moss at the back
    for x, y, q, k in ((-66, 34, 3, 12), (-73, 29, 2.6, 7), (-59, 38, 2.4, 5), (68, 36, 3, 9)):
        p.add("paper", lathe([(q, 0), (q, k), (q * .8, k + .5), (q * .7, k - .4), (0, k - .6)], x, y, 0, seg=26), lathe([(q * 1.5, 0), (q * 1.35, .3), (q, .5)], x, y, 0, seg=20), group="near"); p.add("black", cyl(.12, 1.4, x, y, k - .6, seg=6), group="near")
        p.add("flame", lathe([(0, 0), (.45, .5), (.55, 1.1), (.3, 2.2), (0, 3.4)], x, y, k + .5, seg=12), group="near"); p.lamp(.55, (x, y, k + 6), kind="POINT", size=(1.2,), color=(1, .56, .22))
    for i in range(9):
        a = r.uniform(0, 360); crystal(p, 82 + r.gauss(0, 4), 24 + r.gauss(0, 5), -.6, r.uniform(5, 17), r.uniform(1.1, 2.6), r.uniform(4, 34), a, r.choice(("cry_b", "cry_l", "cry_b")))
    # the broken arch behind, with columns
    def column(x, y, high, broken=False):
        z = h(x, y) - 6
        p.add("block", box(50, 50, 16, x, y, z + 8, 1.6, 2), box(42, 42, 10, x, y, z + 21, 1.4, 2))
        k = 0
        while k < high:
            seg = min(44, high - k)
            fl = prism([((15.5 + (1.3 if i % 2 else 0)) * math.cos(math.tau * i / 40), (15.5 + (1.3 if i % 2 else 0)) * math.sin(math.tau * i / 40)) for i in range(40)], 0, seg - .8, .5, 1)
            p.add("block", move(fl, (x + r.uniform(-.7, .7), y + r.uniform(-.7, .7), z + 26 + k), rz=r.uniform(0, 9))); k += seg
        if not broken:
            p.add("block", box(40, 40, 9, x, y, z + 30 + high, 1.4, 2), box(48, 48, 10, x, y, z + 39 + high, 1.4, 2))
        return z + 44 + high
    zt = max(column(-140, 400, 44), column(50, 400, 44))
    for i in range(11):                                         # the stones of the arch, each a wedge
        a0, a1, d = math.pi * i / 11 + .008, math.pi * (i + 1) / 11 - .008, 3 * (i % 2)
        w = [(q * math.cos(a), q * math.sin(a)) for q, a in ((80, a0), (113 + d, a0), (114 + d, (a0 + a1) / 2), (113 + d, a1), (80, a1), (79, (a0 + a1) / 2))]
        p.add("block", move(prism(w, -20 - d, 20 + d, 1.5, 2), (-45 + r.uniform(-.8, .8), 400, zt - 14), rx=90))
    column(-330, 290, 70, True); column(255, 235, 26, True); column(-300, -160, 180); column(320, -170, 110, True); column(0, -340, 150)
    for i in range(16):
        a, d = r.uniform(0, math.tau), r.uniform(190, 520); x, y = d * math.cos(a), d * math.sin(a)
        p.add("block", move(box(r.uniform(20, 52), r.uniform(18, 36), r.uniform(14, 26), 0, 0, 0, 1.8, 2), (x, y, h(x, y) + 6), rz=r.uniform(0, 180), rx=r.uniform(-18, 18), ry=r.uniform(-18, 18)))
    for i in range(6):                                          # worn steps up to the arch
        p.add("block", move(box(150 - i * 4, 30, 14, 0, 0, 0, 1.6, 2), (-45 + r.uniform(-3, 3), 215 + i * 25, h(-45, 215 + i * 25) + 4 + i * 5), rz=r.uniform(-1.5, 1.5)))
    p.add("water", cyl(150, .4, 210, 330, G - 12, seg=60))
    # giant mushrooms and crystals
    for x, y, q, c in ((-245, 250, .78, "v"), (170, 215, .55, "b"), (130, 480, .8, "v"), (-250, 520, .95, "b"), (20, 560, .7, "b"), (330, 400, .85, "b"), (-420, 420, 2.0, "b"), (380, 480, 2.3, "v"), (150, 620, 1.7, "b"), (-190, 640, 1.8, "v"), (-120, 170, .34, "b"), (125, 130, .3, "v"), (-160, 140, .26, "v"), (260, -60, .9, "b"), (-280, -20, .8, "b"), (100, -260, 1.0, "v"), (-140, -280, .7, "b"), (-100, 178, .2, "b"), (142, 142, .2, "v")):
        H, R = 170 * q, 82 * q
        shroom(p, x, y, h(x, y), H, R, "cap_" + c, "gill_" + c, (r.uniform(-.16, .16), r.uniform(-.1, .1)), 40)
        for _ in range(int(9 * min(1, q + .3))):
            a = r.uniform(0, math.tau); cx, cy, cz = x + R * .62 * math.cos(a), y + R * .62 * math.sin(a), h(x, y) + H + R * .42
            p.add("stalk", ball(R * r.uniform(.03, .08), cx, cy, cz, (1, 1, .5), 10), group="leaf")
    for x, y, n, s in ((330, 330, 13, 1.5), (-215, 300, 9, 1.0), (175, 260, 8, .7), (-90, 480, 10, 1.6), (-330, 90, 9, 1.2), (230, 60, 7, .7), (80, 215, 7, .5), (-40, -200, 8, .9)):
        c = r.choice(("b", "v")); c = "b" if x > 0 else "v"
        for i in range(n):
            a = r.uniform(0, 360); d = r.uniform(0, 24) * s; crystal(p, x + d * math.cos(math.radians(a)), y + d * math.sin(math.radians(a)), h(x, y) - 4, r.uniform(20, 78) * s, r.uniform(4, 10) * s, 6 + d / s * 1.3, a, "cry_" + (c if r.random() < .75 else "l" if c == "b" else c))
        p.lamp(60 * s * s, (x, y - 30 * s, h(x, y) + 45 * s), kind="POINT", size=(20 * s,), color=(.2, .75, 1) if c == "b" else (.7, .3, 1))
    # old twisted trees left and right
    for i, (x, y, q, l) in enumerate(((-300, 330, 38, (.22, -.05)), (265, 400, 42, (-.16, .03)), (-520, 160, 40, (.1, 0)), (520, 100, 40, (-.1, 0)), (200, -420, 36, (0, .1)), (-330, -330, 40, (.1, .1)))):
        trunk(p, x, y, h(x, y), q, 620, i + 60, l, .7, 48, 80, 4)
        tops = []
        for k in range(8):
            a, zz = r.uniform(0, math.tau), r.uniform(230, 480); c = Vector((x + l[0] * zz, y + l[1] * zz, h(x, y) + zz)); e = Vector((math.cos(a), math.sin(a), .4))
            cv = curve([c, c + e * 70 + Vector((0, 0, r.uniform(-20, 30))), c + e * 150 + Vector((r.uniform(-30, 30), r.uniform(-30, 30), r.uniform(0, 50))), c + e * 230], 5)
            p.add("bark", tube(cv, q * .17, 7, 0), group="leaf"); tops += cv[8:]
            for j in range(3):                                   # hanging vines
                s = cv[r.randrange(5, len(cv))]; L = r.uniform(60, 190); p.add("leaf", tube(curve([s, s + Vector((6, 3, -L * .5)), s + Vector((0, 0, -L))], 4), .7, 4, 0), group="leaf"); leaves(p, "leaf", [s + Vector((3, 1, -L * f)) for f in (.2, .4, .6, .8, 1)], 26, 9, (3, 3, 9), .5)
        leaves(p, "leaf", tops, 2300, 17, (42, 42, 26), .5)
    n = 0
    while n < 60:
        a, d = r.uniform(0, math.tau), 135 + 520 * r.random() ** 1.3; x, y = d * math.cos(a), d * math.sin(a)
        if math.hypot((x - 210) / 150, (y - 330) / 120) < 1 or (abs(x + 45) < 85 and 190 < y < 350):
            continue
        fern(p, x, y, h(x, y), r.uniform(30, 74), 9, (.9, 1, r.uniform(.8, 1.6))); n += 1
    for _ in range(75):                                         # bushes and old trunks close the view
        a, d = r.uniform(0, math.tau), r.uniform(560, 1500); x, y = d * math.cos(a), d * math.sin(a)
        if y > 860 or (y > 0 and abs(x + 30) < 130):
            continue
        leaves(p, "leaf", [(x + r.gauss(0, 46), y + r.gauss(0, 46), h(x, y) + abs(r.gauss(30, 32))) for _ in range(14)], 330, 20, (19, 19, 16), .5)
        if r.random() < .5:
            trunk(p, x, y, h(x, y), r.uniform(18, 38), 800, r.randrange(999), (r.uniform(-.2, .2), r.uniform(-.1, .1)), .6, 14, 18, 4)
    spots = []
    while len(spots) < 13000:
        a, d = r.uniform(0, math.tau), 105 + 560 * r.random() ** 1.2; x, y = d * math.cos(a), d * math.sin(a)
        if math.hypot((x - 210) / 140, (y - 330) / 112) < 1 or (abs(x + 45) < 78 and 195 < y < 345):
            continue
        spots.append((x, y, h(x, y) - 1))
    grass(p, spots, 22)
    for i in range(24):
        a, d = r.uniform(0, math.tau), r.uniform(150, 640); x, y = d * math.cos(a), d * math.sin(a); q = r.uniform(10, 34); rock(p, x, y, h(x, y) + q * .1, q, i + 40, .8, fine=3)
    # floating islands and the castle, far away
    for i, (x, y, z, q) in enumerate(((-420, 2300, 150, 270), (560, 1900, 250, 130), (1500, 2700, 260, 260), (-1700, 1700, 280, 200), (250, 3600, 560, 200))):
        b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=5, radius=1)
        for v in b.verts:
            n = v.co.normalized(); k = 1 + .25 * noise.fractal(n * 2 + Vector((i, 0, 0)), 1, 2, 5)
            v.co = Vector((x + n.x * q * k, y + n.y * q * k, z + (n.z * 26 * k if n.z > 0 else -q * 1.15 * (abs(n.z) ** 1.6) * (1 + .5 * noise.fractal(n * 4, 1, 2, 4)))))
        p.add("stone", paint(b, lambda c, n: (.35, .75, .3) if n.z > .6 else (.8, .78, .85)), group="leaf")
        leaves(p, "leaf", [(x + r.gauss(0, q * .4), y + r.gauss(0, q * .4), z + 50) for _ in range(16)], 1500, 26, (22, 22, 20), .5)
    cx, cy, cz, k0 = -420, 2300, 158, .62
    for dx, dy, q, H in ((0, 0, 62, 420), (-120, -40, 40, 270), (110, -30, 42, 300), (-190, 40, 30, 190), (185, 50, 30, 210), (50, -90, 28, 180), (-60, -95, 26, 160)):
        dx, dy, q, H = dx * k0, dy * k0, q * k0, H * k0
        p.add("block", lathe([(q * 1.12, 0), (q, 20), (q * .94, H), (q * 1.16, H + 14), (q * 1.16, H + 34), (q, H + 34)], cx + dx, cy + dy, cz, seg=24, close=False)); p.add("roof", lathe([(q * 1.3, H + 30), (q * .7, H + 30 + q * 1.5), (0, H + 30 + q * 3.6)], cx + dx, cy + dy, cz, seg=24, close=False))
        for k in range(int(H / 40)):
            for a in (-1.9, -1.5, -1.1):
                if r.random() < .62:
                    p.add("win", move(box(3, q * .16, q * .36, q * .99, 0, 0), (cx + dx, cy + dy, cz + 30 + k * 38), rz=math.degrees(a + r.uniform(-.2, .2))))
    p.add("block", box(190, 16, 60, cx, cy - 62, cz + 28, 2, 1)); p.add("moon", ball(330, 1500, 9000, 1650, seg=48))
    p.sky((.02, .035, .15), (.115, .125, .3), (.03, .045, .09), 1.0)
    p.sun(2.6, (.3, .85, .55), (.62, .74, 1), 2)
    p.lamp(26, (-20, -30, 190), (0, .1, 1), (120, 120), (.8, .87, 1))
    return p, dict(sun=["#c9d6ff", 26, 56, -30], power=.9, bright=.2, far=40000, free=[62, 40], haze=["#3a4274", 520, 3400], flies=110, shade=.5)


PLACES = dict(office=office, workshop=workshop, forest=forest, fantasy=fantasy)
if __name__ == "__main__":
    import time
    for n in [a for a in ARGS if not a.startswith("--")] or list(PLACES):
        t = time.time()
        print(n, flush=True)
        place, spec = PLACES[n]()
        place.make(2048, 64 if FAST else 900, spec=spec)
        print(f"  {time.time() - t:.0f} s", flush=True)
