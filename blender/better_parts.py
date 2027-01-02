"""The parts that were remade in January 2027. remodel_parts.py runs this file in its own namespace, so the shapes,
materials and `builds` used here are the ones described there.

Rules for every model: each piece touches the next one, a wire starts inside its body and ends at its pin, openings are
really hollow, and working pieces keep the role the editor moves them by.
"""


# ------------------------------------------------------------------ tools
def knurl(r, n, d=0.07):
    """the outline of a ribbed knob"""
    return [(q * math.cos(math.tau * (i + o) / n), q * math.sin(math.tau * (i + o) / n)) for i in range(n) for o, q in ((0.0, r - d), (0.18, r), (0.5, r), (0.68, r - d))]


def thread(r, x0, x1, pitch=0.2, d=0.07):
    """the (radius, height) steps of a screw thread"""
    n = max(2, round((x1 - x0) / pitch))
    return [(r - d * (i % 2), x0 + (x1 - x0) * i / (2 * n)) for i in range(2 * n + 1)]


def pipe(side, ri, depth, y=0, x=0, z=0, axis="X", seg=40):
    """a turned body given by its outside, open at both ends; `depth` is how far you can look in"""
    a, b = side[0][1], side[-1][1]
    return lathe([(0, a + depth), (ri, a + depth), (ri, a)] + side + [(ri, b), (ri, b - depth), (0, b - depth)], x, y, z, axis, seg, close=False)


def cup(side, ri, depth, x=0, y=0, z=0, axis="Z", seg=40):
    """a turned body that is open at its high end only"""
    b = side[-1][1]
    return lathe([(0, side[0][1])] + side + [(ri, b), (ri, b - depth), (0, b - depth)], x, y, z, axis, seg, close=False)


def lead(p, name, mat, *via, r=0.11, grow=None):
    """an insulated wire from the body (the first point lies inside it) down to its pin, with a bare tinned end"""
    x, y, _ = p.pins[name]
    p.add(M[mat], tube(curve([*via, (x, y, 0.95), (x, y, 0.42)], 8), r, 10, 0), name="Leads")
    p.add(M["tin"], cyl(r * 0.72, 0.5, x, y, 0, seg=10, b=0.02), name="Leads")


def leads2(p, y, z, s=0.45, names=None, cols=("red", "black"), out=0.5):
    """two wires leaving a body side by side through a grommet: y is its front face, z the height"""
    names = names or ("pos", "neg")
    for n, c in zip(names, cols):
        x = p.pins[n][0]
        k = math.copysign(s, x)
        p.add(M["rubber"], cyl(0.19, 0.16, k, y - 0.1, z, "Y", 16, 0.03), name="Grommet")
        lead(p, n, c, (k, y + 0.25, z), (k, y - 0.15, z), ((k + x) / 2, (y - out) * 0.5, max(1.0, z * 0.85)))


def screw(p, x, y, z, r=0.2, cross=True, on=None, mat="steel"):
    p.add(M[mat], cyl(r, r * 0.45, x, y, z - 0.02, seg=18, b=r * 0.14), on=on, name="Screws")
    t = z - 0.02 + r * 0.45
    bars = [box(r * 1.25, r * 0.26, 0.012, x, y, t)] + ([box(r * 0.26, r * 1.25, 0.012, x, y, t)] if cross else [])
    p.add(M["slot"], *bars, on=on, name="Screws")


def facing(p, y, x=0.0, z=0.0):
    """from now on things are drawn on a wall that looks to the front: x right, y up, z out of the wall"""
    p.at = Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(90), 4, "X")


def flat(p):
    p.at = Matrix.Identity(4)


def shell(w, d, z0, z1, t, x=0, y=0, r=0.05):
    """four walls without top or bottom"""
    h, zc = z1 - z0, (z0 + z1) / 2
    return [box(w, t, h, x, y + s * (d - t) / 2, zc, r, 2) for s in (-1, 1)] + [box(t, d - t, h, x + s * (w - t) / 2, y, zc, r * 0.6, 1) for s in (-1, 1)]


def wound(R, r, a0, a1, turns, rw, x=0, y=0, z=0, flatter=1.0):
    """wire wound round part of a ring (angles in degrees); gives the shape and both ends"""
    n = int(turns * 12)
    pts = []
    for i in range(n + 1):
        a = math.radians(a0 + (a1 - a0) * i / n)
        b = math.pi + math.tau * turns * i / n
        q = R - (r + rw) * math.cos(b) * -1
        pts.append((x + q * math.cos(a), y + q * math.sin(a), z + (r + rw) * flatter * math.sin(b)))
    return tube(pts, rw, 7, 0), pts[0], pts[-1]


def blade(p, name, via_y, z, w=0.42, t=0.09, mat="tin"):
    """a stamped leg: out of the body at (x, via_y, z), then straight down to the pin"""
    x, y, _ = p.pins[name]
    p.add(M[mat], tube([(x, via_y, z), (x, y, z), (x, y, 0.45)], fillet=0.12, flat=(w, t)), prism([(x - w / 2, y - t / 2), (x + w / 2, y - t / 2), (x + w / 2, y + t / 2), (x - w / 2, y + t / 2)], 0.3, 0.5), name="Leads")
    p.add(M[mat], pin(x, y, 0, 0.4, 0.17), name="Leads")


# ------------------------------------------------------------------ connectors
@builds("jst2")
def jst2(k):
    p = part(k)
    for x in (-1, 1):                                  # a shrouded header with its plug pushed in
        p.add(M["white"], *shell(1.94, 1.7, 0.3, 1.75, 0.17, x), slab(1.9, 1.66, 0.3, 0.6, x, 0, 0.04, 1))
        p.add(M["white"], *[box(0.3, 0.1, 0.55, x + s * 0.5, -0.86, 1.3, 0.03, 1) for s in (-1, 1)])
        p.add(M["cream"], slab(1.56, 1.3, 0.55, 2.35, x, 0, 0.07, 2), *[box(0.34, 0.14, 1.1, x + s * 0.42, -0.7, 1.75, 0.04, 1) for s in (-1, 1)], box(1.4, 0.16, 0.26, x, -0.68, 2.2, 0.05, 1))
        p.add(M["slot"], *[cyl(0.2, 0.012, x + s * 0.5, 0.1, 2.35, seg=16) for s in (-1, 1)])
    for n in p.pins:
        p.add(M["tin"], pin(p.pins[n][0], 0, 0, 0.5, 0.2), name="Leads")
    for s, m in ((-0.5, "red"), (0.5, "black")):
        e = s * 0.5
        p.add(M[m], tube(curve([(-1 + s, 0.1, 2.05), (-1 + s, 0.1, 2.75), (-0.75 + e, 0.35 + e, 3.6), (0.0 + e * 0.4, 0.5 + e, 3.95), (0.75 + e, 0.35 + e, 3.6), (1 + s, 0.1, 2.75), (1 + s, 0.1, 2.05)], 10), 0.15, 12, 0), name="Cable")
    return p


@builds("alligator")
def alligator(k):
    p = part(k)
    for a, b, m, back in (("r1", "r2", "red", 0.0), ("k1", "k2", "black", 0.0)):
        xs = (p.pins[a][0], p.pins[b][0])
        for x in xs:
            for s in (-1, 1):                          # two toothed jaws that close on the pin
                jaw = [(0.05, 0.0), (0.13, 0.0), (0.3, 0.55), (0.34, 1.5), (0.06, 1.5), (0.1, 0.95), (0.05, 0.84), (0.1, 0.73), (0.05, 0.62), (0.1, 0.51), (0.05, 0.4), (0.1, 0.29), (0.05, 0.18)]
                pts = [(x + s * q, z) for q, z in jaw]
                p.add(M["nickel"], move(prism(pts if s > 0 else pts[::-1], -0.17, 0.17, 0.015, 1), rx=90), name="Jaws")
            p.add(M["nickel"], cyl(0.13, 0.62, x, -0.31, 1.28, "Y", 14, 0.03), name="Jaws")
            p.add(M["tin"], pin(x, 0, 0, 1.3, 0.12), name="Jaws")
            p.add(M[m], lathe([(0, 1.35), (0.4, 1.35), (0.43, 1.45), (0.41, 1.9), (0.44, 2.3), (0.36, 2.75), (0.25, 3.1), (0.24, 3.3), (0, 3.3)], x, 0, 0, seg=24), *[lathe([(0.41, 1.72 + i * 0.2), (0.455, 1.77 + i * 0.2), (0.41, 1.82 + i * 0.2)], x, 0, 0, seg=24, close=False) for i in range(4)], name="Boot")
        mid = sum(xs) / 2
        p.add(M[m], tube(curve([(xs[0], 0, 3.0), (xs[0], 0, 3.6), (xs[0] - 0.1, 0.5, 4.5), (mid, 1.1, 5.0), (xs[1] + 0.1, 0.5, 4.5), (xs[1], 0, 3.6), (xs[1], 0, 3.0)], 10), 0.15, 12, 0), name="Cable")
    return p


@builds("fuseholder")
def fuseholder(k):
    p = part(k)
    z = 1.55
    p.add(M["black"], lathe([(0, -1.5), (0.22, -1.5), (0.3, -1.38), (0.62, -1.18), (0.74, -1.02), (0.78, -0.9), (0.78, 0.28), (0, 0.28)], 0, 0, z, "X", 40), name="Body")
    cap = prism(knurl(0.9, 26, 0.05), 0.3, 0.98, 0.02, 1)
    p.add(M["gloss"], move(cap, (0, 0, z), ry=90), lathe([(0, 0.95), (0.84, 0.95), (0.74, 1.08), (0.3, 1.38), (0.22, 1.5), (0, 1.5)], 0, 0, z, "X", 40), name="Cap")
    p.add(M["red"], lathe([(0.77, 0.24), (0.86, 0.27), (0.86, 0.33), (0.77, 0.36)], 0, 0, z, "X", 40, close=False), name="Seal")
    p.add(M["ink"], text("5A 250V", 0.3, -0.32, -0.783, z + 0.06, "front"), text("5 x 20", 0.19, -0.32, -0.77, z - 0.25, "front", bold=False))
    for n in ("p1", "p2"):
        s = math.copysign(1, p.pins[n][0])
        p.add(M["red"], tube([(s * 1.2, 0, z), (s * 1.85, 0, z), (s * 1.85, 0, 0.95), (s * 1.5, 0, 0.75), (s * 1.5, 0, 0.42)], 0.15, 12, 0.3), name="Leads")
        p.add(M["tin"], cyl(0.1, 0.5, s * 1.5, 0, 0, seg=12, b=0.02), name="Leads")
    return p


@builds("screwterm2", "screwterm3")
def screwterm(k):
    p = part(k)
    xs = sorted(v[0] for v in p.pins.values())
    step = xs[1] - xs[0]
    w, L = step, step * len(xs) + 0.12
    u = min(step, 1.55)                                # the size of one clamp
    d, h = 1.0, 2.1
    prof = [(-d, 0.2), (d, 0.2), (d, 1.35), (d * 0.62, h), (-d * 0.62, h), (-d, 1.35)]
    p.add(M["blue"], move(prism(prof, -L / 2, L / 2, 0.05, 2), rx=90, rz=90))
    p.add(M["blue"], box(0.14, 0.26, 0.9, L / 2 + 0.05, 0.3, 0.85, 0.03, 1))
    for i in range(1, len(xs)):
        x = (xs[i - 1] + xs[i]) / 2
        p.add(M["slot"], box(0.035, 0.02, 1.1, x, -d - 0.002, 0.78), box(0.035, d * 1.2, 0.02, x, 0, h + 0.001))
    for x in xs:
        p.add(M["blue"], *[box(u * 0.8, 0.12, 0.1, x, -d - 0.03, 0.72 + s * u * 0.3, 0.02, 1) for s in (-1, 1)], *[box(0.1, 0.12, u * 0.6, x + s * u * 0.35, -d - 0.03, 0.72, 0.02, 1) for s in (-1, 1)])
        p.add(M["slot"], box(u * 0.66, 0.02, u * 0.56, x, -d - 0.004, 0.72))
        p.add(M["nickel"], box(u * 0.56, 0.05, u * 0.1, x, -d - 0.02, 0.72 - u * 0.2, 0.01, 1), box(u * 0.56, 0.05, u * 0.14, x, -d - 0.02, 0.72 + u * 0.17, 0.01, 1))
        p.add(M["slot"], cyl(u * 0.33, 0.012, x, 0, h, seg=28))
        p.add(M["blue"], lathe([(u * 0.32, h), (u * 0.38, h), (u * 0.38, h + 0.04), (u * 0.32, h + 0.04), (u * 0.32, h)], x, 0, 0, seg=28, close=False))
        screw(p, x, 0, h + 0.015, u * 0.29, False)
        p.add(M["tin"], pin(x, 0, 0, 0.3, 0.3), name="Leads")
    return p


@builds("rj45")
def rj45(k):
    p = part(k)
    W, H, D = 8.3, 5.2, 6.2
    y0, zc = -1.5, 0.3 + H / 2
    yc = y0 + D / 2
    p.add(M["steel"], *[box(0.14, D, H, s * (W / 2 - 0.07), yc, zc, 0.04, 1) for s in (-1, 1)], box(W, D, 0.14, 0, yc, 0.3 + H - 0.07, 0.04, 1), box(W, 0.14, H, 0, y0 + D - 0.07, zc, 0.04, 1), name="Shield")
    p.add(M["black"], slab(W - 0.26, D - 0.3, 0.3, 0.75, 0, yc), box(W - 0.3, 3.4, H - 0.3, 0, y0 + D - 1.85, zc), name="Insert")
    facing(p, y0 + 0.02)
    o = zc + 0.1                                       # the opening: a rim, the key for the latch, the eight contacts
    p.add(M["black"], *frame((W - 0.24, H - 0.3), (5.1, 3.0), o, -2.9, 0.0, r=0.03), name="Insert")
    p.add(M["slot"], box(5.1, 3.0, 0.02, 0, o, -2.72), name="Insert")
    p.add(M["slot"], box(2.7, 0.5, 0.05, 0, o + 1.72, 0.0, 0.0), box(1.5, 0.28, 0.05, 0, o + 2.05, 0.0), name="Insert")
    for s, m in ((-1, "led_g"), (1, "led_y")):
        p.add(M[m], box(0.85, 0.62, 0.12, s * 3.45, o + 1.62, 0.0, 0.05, 2), name="Leds")
    p.add(M["steel"], box(0.1, 1.6, 0.4, -W / 2 - 0.02, zc, -2.0, 0.03, 1), box(0.1, 1.6, 0.4, W / 2 + 0.02, zc, -2.0, 0.03, 1), name="Shield")
    flat(p)
    for x in off(8, 0.52):
        p.add(M["gold"], tube([(x, y0 + 0.45, o - 1.42), (x, y0 + 2.75, o - 0.35)], 0.07, 6, 0), name="Contacts")
    p.add(M["slot"], box(1.0, 0.04, 0.5, 0, y0 + 4.6, 0.3 + H + 0.0), name="Shield")
    p.add(M["inkd"], text("8P8C  10/100", 0.5, 0, y0 + 2.6, 0.3 + H + 0.004))
    p.add(M["tin"], *[pin(v[0], 0, 0, 0.5, 0.2) for v in p.pins.values()], name="Leads")
    return p


@builds("audiojack3")
def audiojack3(k):
    p = part(k)
    z, yf = 1.65, -1.1
    p.add(M["black"], slab(2.9, 3.6, 0.3, 3.0, 0, 0.75, 0.1, 2), box(2.3, 0.16, 2.2, 0, yf + 0.02, z, 0.06, 1), name="Body")
    p.add(M["black"], slab(2.3, 0.3, 2.9, 3.12, 0, 0.3, 0.04, 1), slab(2.3, 0.3, 2.9, 3.12, 0, 1.3, 0.04, 1), name="Body")
    p.add(M["nickel"], lathe([(0.45, 0.1), (0.45, -1.55), (0.5, -1.6), (0.66, -1.6), (0.72, -1.54)] + thread(0.74, -1.5, -0.55, 0.16, 0.06) + [(0.74, 0.1)], 0, yf, z, "Y", 40, close=False), name="Bushing")
    p.add(M["nickel"], move(prism(ngon(6, 1.04), 0, 0.34, 0.03, 1), (0, yf - 0.05, z), rx=90), name="Nut")
    p.add(M["slot"], cyl(0.46, 0.05, 0, yf - 0.55, z, "Y", 28), name="Bushing")
    p.add(M["gold"], box(0.16, 0.5, 0.08, 0.2, yf - 0.75, z - 0.36, 0.02, 1), box(0.16, 0.5, 0.08, -0.2, yf - 0.75, z + 0.36, 0.02, 1), name="Contacts")
    p.add(M["ink"], text("3.5mm TRS", 0.36, 0, 1.95, 3.004))
    for n in p.pins:
        blade(p, n, 0.0, 0.6, 0.34)
    return p


@builds("banana_jack")
def banana_jack(k):
    p = part(k)
    p.add(M["black"], slab(5.3, 2.5, 0.35, 0.85, 0, 0, 0.14, 3), name="Plate")
    for n, m in (("red", "red"), ("black", "gloss")):
        x = p.pins[n][0]
        p.add(M[m], lathe([(0, 0.8), (0.95, 0.8), (0.98, 0.88), (0.98, 1.1), (0.9, 1.18), (0.62, 1.22), (0.62, 1.34), (0, 1.34)], x, 0, 0, seg=36), prism([(x + a, b) for a, b in knurl(0.86, 20, 0.07)], 1.72, 2.6, 0.04, 1), lathe([(0, 2.58), (0.8, 2.58), (0.72, 2.84), (0.58, 2.9), (0, 2.9)], x, 0, 0, seg=36), name="Post")
        p.add(M["gold"], cyl(0.3, 0.55, x, 0, 1.25, seg=24), cyl(0.7, 0.1, x, 0, 1.3, seg=30), cyl(0.7, 0.1, x, 0, 1.63, seg=30), cup([(0.44, 2.85), (0.44, 3.04), (0.4, 3.08)], 0.27, 0.7, x, seg=28), name="Stud")
        p.add(M["slot"], cyl(0.26, 0.02, x, 0, 2.5, seg=24), name="Stud")
        p.add(M["tin"], pin(x, 0, 0, 0.45, 0.3), cyl(0.4, 0.12, x, 0, 0.26, seg=6), name="Leads")
        p.add(M["ink"], text("+" if n == "red" else "-", 0.6, x + (0.0), -1.07, 0.853))
    return p


@builds("header2x5")
def header2x5(k):
    p = part(k)
    p.add(M["black"], *shell(6.4, 4.8, 0.3, 2.3, 0.42), slab(6.3, 4.7, 0.3, 0.72, 0, 0, 0.04, 1), name="Shroud")
    p.add(M["slot"], box(1.0, 0.03, 1.3, 0, -2.4, 1.64), box(1.0, 0.03, 1.3, 0, -1.975, 1.64), box(1.0, 0.45, 0.012, 0, -2.19, 2.302), name="Notch")
    p.add(M["ink"], prism([(-2.95, -2.3), (-2.55, -2.3), (-2.75, -2.05)], 2.3, 2.306), name="Mark")
    for x, y, z in p.pins.values():
        p.add(M["gold"], pin(x, y, 0.0, 0.8, 0.24), move(pin(0, 0, 0, 1.45, 0.24), (x, y, 2.1), rx=180), name="Pins")
    return p


# ------------------------------------------------------------------ resistors, coils and capacitors
@builds("trimpot_multi")
def trimpot_multi(k):
    p = part(k)
    p.add(M["blue"], slab(3.9, 1.95, 0.45, 4.2, 0, 0.1, 0.08, 2), *[slab(0.5, 1.7, 0.28, 0.5, s * 1.6, 0.1, 0.05, 1) for s in (-1, 1)])
    p.add(M["slot"], cyl(0.5, 0.012, -1.3, 0.1, 4.2, seg=28))
    p.add(M["brass"], cyl(0.44, 0.22, -1.3, 0.1, 4.18, seg=28, b=0.04))
    p.add(M["slot"], move(box(0.72, 0.12, 0.014, 0, 0, 0), (-1.3, 0.1, 4.402), rz=25))
    p.add(M["ink"], text("3296W", 0.62, 0, -0.878, 2.95, "front"), text("103", 0.62, 0, -0.878, 2.05, "front"), text("10 TURNS", 0.3, 0, -0.878, 1.3, "front", bold=False))
    p.add(M["tin"], *[pin(v[0], v[1], 0, 0.55, 0.2) for v in p.pins.values()], name="Leads")
    return p


@builds("pot_dual")
def pot_dual(k):
    p = part(k)
    for z in (0.75, 1.95):                             # two gangs, one on the other
        p.add(M["brown"], slab(4.4, 2.5, z, z + 0.3, 0, 0, 0.05, 1), name="Wafer")
        p.add(M["steel"], lathe([(0, z + 0.28), (1.85, z + 0.28), (1.9, z + 0.34), (1.9, z + 1.0), (1.82, z + 1.1), (0, z + 1.1)], seg=48), name="Can")
        p.add(M["steel"], *[box(0.5, 0.2, 0.5, s * 1.1, t * 1.62, z + 0.22, 0.03, 1) for s in (-1, 1) for t in (-1, 1)], name="Can")
    p.add(M["brass"], lathe([(0, 3.0), (0.85, 3.0), (0.85, 3.15)] + thread(0.62, 3.15, 3.75, 0.14, 0.05) + [(0, 3.75)], seg=36), name="Bushing")
    p.add(M["nickel"], prism(ngon(6, 0.95), 3.16, 3.4, 0.03, 1), name="Nut")
    p.add(M["black"], prism(knurl(1.3, 30, 0.06), 3.7, 4.75, 0.03, 1), lathe([(0, 4.7), (1.18, 4.7), (1.1, 4.95), (0.95, 5.0), (0, 5.0)], seg=40), name="Knob")
    p.add(M["ink"], box(0.12, 0.9, 0.012, 0, 0.55, 5.004), name="Knob")
    p.add(M["inkd"], text("B10K x 2", 0.3, 0, -1.907, 1.38, "front", wide=1.6))
    for n, (x, y, _) in p.pins.items():
        zt = 0.9 if y < 0 else 2.1
        s = math.copysign(1, y)
        p.add(M["tin"], tube([(x * 0.7, s * 1.0, zt), (x * 0.95, s * 1.32, zt), (x, y, zt - 0.1), (x, y, 0.35)], fillet=0.12, flat=(0.34, 0.08)), pin(x, y, 0, 0.4, 0.17), name="Leads")
    return p


@builds("shunt", "shunt_50a")
def shunt(k):
    p = part(k)
    big = k == "shunt_50a"
    L = 2.75 if big else 2.45
    p.add(M["epoxy"], slab(2 * L, 1.9, 0.4, 0.9, 0, 0, 0.1, 2), name="Base")
    metal = M["brass"]
    for s in (-1, 1):
        x = s * (L - 0.72)
        p.add(metal, slab(1.25, 1.5, 0.86, 1.75, x, 0, 0.06, 2), name="Blocks")
        p.add(M["steel"], cyl(0.5, 0.06, x + s * 0.1, 0, 1.74, seg=28), prism(ngon(6, 0.42, x + s * 0.1, 0, 0.3), 1.79, 2.15, 0.04, 2), name="Bolts")
        screw(p, x - s * 0.42, -0.5, 1.76, 0.13, False)
        p.add(M["copper"], box(0.34, 0.2, 0.55, s * 1.5, 0, 0.62, 0.02, 1), name="Leads")
        p.add(M["copper"], pin(s * 1.5, 0, 0, 0.5, 0.26), name="Leads")
    strip = material("Manganin", (0.6, 0.4, 0.27), 1, 0.34)
    n = 5 if big else 3
    p.add(strip, *[box(2 * L - 2.2, 0.08, 0.6, 0, y, 1.32, 0.01, 1) for y in off(n, 1.1 / (n - 1))], name="Strips")
    p.add(M["ink"], text("50A 75mV" if big else "0.01\u03a9 5W", 0.34, 0, -0.953, 0.65, "front", wide=3.4))
    return p


@builds("capacitor_film")
def capacitor_film(k):
    p = part(k)
    body = material("Film_Cap", (0.52, 0.1, 0.05), 0, 0.38)
    p.add(body, box(4.4, 1.75, 3.0, 0, 0, 1.95, 0.16, 3))
    p.add(body, slab(4.1, 1.45, 0.34, 0.6, 0, 0, 0.05, 1))
    p.add(M["ink"], text("1\u00b5F", 0.95, -0.55, -0.879, 2.3, "front"), text("63V~", 0.5, 1.35, -0.879, 2.35, "front"), text("K  MKT  2438", 0.34, 0, -0.879, 1.3, "front", bold=False))
    for n in p.pins:
        p.add(M["tin"], cyl(0.1, 0.6, p.pins[n][0], 0, 0, seg=12, b=0.03), name="Leads")
    return p


@builds("resnet")
def resnet(k):
    p = part(k)
    body = material("SIP_Orange", (0.78, 0.32, 0.05), 0, 0.42)
    p.add(body, box(9.5, 0.95, 2.0, 0, 0, 1.65, 0.3, 4))
    xs = sorted(v[0] for v in p.pins.values())
    p.add(body, *[lathe([(0, 0.52), (0.2, 0.55), (0.3, 0.75), (0, 0.9)], x, 0, 0, seg=14) for x in xs])
    p.add(M["inkd"], cyl(0.17, 0.012, -4.0, -0.47, 1.15, "Y", 18), text("A103J", 0.75, 0.1, -0.48, 1.95, "front"), text("9 x 10k\u03a9 BUS", 0.34, 0.1, -0.48, 1.3, "front", bold=False))
    p.add(M["tin"], *[tube([(x, 0, 0.8), (x, 0, 0.5)], 0.13, 8, 0) for x in xs], *[pin(x, 0, 0, 0.62, 0.17) for x in xs], name="Leads")
    return p


@builds("crystal32")
def crystal32(k):
    p = part(k)
    can = material("Crystal_Can", (0.78, 0.78, 0.8), 1, 0.24)
    p.add(can, lathe([(0, 1.15), (0.5, 1.15), (0.55, 1.19), (0.55, 1.33), (0.48, 1.38), (0.48, 3.25), (0.42, 3.36), (0.3, 3.4), (0, 3.4)], seg=40))
    p.add(M["smoke"], cyl(0.4, 0.06, 0, 0, 1.11, seg=24))
    p.add(M["inkd"], text("32.768", 0.26, 0, -0.485, 2.35, "front", turn=90))
    for n in p.pins:
        s = p.pins[n][0]
        p.add(M["tin"], tube([(s * 0.2, 0, 1.3), (s * 0.2, 0, 0.95), (s, 0, 0.62), (s, 0, 0)], 0.055, 10, 0.16), name="Leads")
    return p


@builds("choke")
def choke(k):
    p = part(k)
    zc, R, r = 1.55, 1.3, 0.42
    p.add(M["black"], slab(4.9, 4.0, 0.35, 0.72, 0, 0.9, 0.12, 2), name="Base")
    p.add(material("Ferrite_Green", (0.03, 0.17, 0.09), 0, 0.5), torus(R, r, 0, 0.9, zc, 56, 16), name="Core")
    p.add(M["black"], box(0.18, 3.5, 1.15, 0, 0.9, 1.2, 0.04, 1), name="Divider")
    for s, a0, a1, lo, hi in ((-1, 245, 115, "1", "2"), (1, 295, 425, "4", "3")):
        sh, a, b = wound(R, r, a0, a1, 9, 0.1, 0, 0.9, zc)
        p.add(M["enamel"], sh, name="Winding")
        for end, n in ((a, lo), (b, hi)):
            x = p.pins[n][0]
            far = end is b
            p.add(M["enamel"], tube(curve([end, ((end[0] + x) / 2 + (s * 0.25 if far else 0), 0.15 if not far else 0.35, 1.15), (x, 0, 0.72)], 8), 0.1, 8, 0), name="Winding")
    for n in p.pins:
        p.add(M["solder"], lathe([(0.24, 0.7), (0.14, 0.82), (0, 0.9)], p.pins[n][0], 0, 0, seg=14), name="Leads")
        p.add(M["tin"], pin(p.pins[n][0], 0, 0, 0.5, 0.2), name="Leads")
    p.add(M["ink"], text("2 x 10mH 1A", 0.26, 0, -0.85, 0.724))
    return p


@builds("ind_power")
def ind_power(k):
    p = part(k)
    body = material("Inductor_Grey", (0.12, 0.13, 0.15), 0.3, 0.5)
    c = 0.62
    w = 1.75
    pts = [(-w + c, -w), (w - c, -w), (w, -w + c), (w, w - c), (w - c, w), (-w + c, w), (-w, w - c), (-w, -w + c)]
    p.add(body, prism(pts, 0.38, 2.0, 0.1, 3), name="Shield")
    p.add(M["slot"], cyl(1.25, 0.012, 0, 0, 2.0, seg=44), name="Shield")
    p.add(body, cyl(1.12, 0.06, 0, 0, 1.98, seg=44, b=0.02), name="Shield")
    p.add(M["ink"], text("100", 0.85, 0, 0.1, 2.046), text("3A", 0.34, 0, -0.55, 2.046, bold=False))
    for n in p.pins:
        x = p.pins[n][0]
        p.add(M["tin"], box(0.62, 2.2, 0.12, x * 1.45, 0, 0.36, 0.02, 1), pin(x, 0, 0, 0.42, 0.24), box(0.5, 0.3, 0.1, x * 1.2, 0, 0.36), name="Leads")
    return p


@builds("fuse_blade")
def fuse_blade(k):
    p = part(k)
    body = material("Blade_Fuse", (0.88, 0.12, 0.05), 0, 0.3, 0.78)
    out = [(-1.75, 1.35), (1.75, 1.35), (1.75, 3.2), (1.95, 3.2), (1.95, 4.1), (-1.95, 4.1), (-1.95, 3.2), (-1.75, 3.2)]
    p.add(body, move(prism(out, -0.42, 0.42, 0.09, 2), rx=90), name="Body")
    p.add(body, move(prism([(-1.55, 3.9), (1.55, 3.9), (1.45, 4.35), (-1.45, 4.35)], -0.3, 0.3, 0.06, 2), rx=90), name="Body")
    for s in (-1, 1):
        p.add(M["nickel"], move(prism([(s * 1.5 - 0.5, 0.95), (s * 1.5 + 0.28, 0.95), (s * 1.5 + 0.28, 3.3), (s * 1.5 - 0.5, 3.3)], -0.07, 0.07, 0.015, 1), rx=90), pin(s * 1.5, 0, 0, 1.05, 0.26), name="Blades")
    p.add(M["nickel"], move(tube([(-1.1, 3.1, 0), (-0.7, 3.1, 0), (-0.55, 2.3, 0), (0, 2.05, 0), (0.55, 2.3, 0), (0.7, 3.1, 0), (1.1, 3.1, 0)], fillet=0.25, flat=(0.05, 0.24)), rx=90), name="Blades")
    p.add(M["ink"], text("10", 1.0, 0, -0.43, 2.75, "front"), text("10", 0.42, 0, 0, 4.353))
    return p


# ------------------------------------------------------------------ LEDs
def led5(p, lens, legs, inside=()):
    """a 5 mm LED like the normal one, on legs that go where its pins are"""
    r = 0.99
    dome = [(r, 2.62), (r, 4.62)] + [(r * math.cos(math.radians(a)), 4.62 + 1.04 * math.sin(math.radians(a))) for a in range(12, 90, 13)] + [(0, 5.68)]
    p.add(lens, lathe([(0, 2.3), (0.95, 2.3)] + dome, seg=36), name="Lens")
    p.add(lens, prism([(1.1 * math.cos(math.radians(a)), 1.1 * math.sin(math.radians(a))) for a in range(-152, 153, 8)], 2.3, 2.68, 0.04, 2), name="Lens")
    n = len(legs)
    for x0, name in zip(off(n, 1.0 if n == 2 else 0.46), legs):
        x = p.pins[name][0]
        p.add(M["tin"], tube([(x0, 0, 3.1), (x0, 0, 1.9), (x, 0, 1.2), (x, 0, 0)] if abs(x - x0) > 0.05 else [(x0, 0, 3.1), (x, 0, 0)], fillet=0.16, flat=(0.19, 0.17)), name="Leads")
    c = -0.5 if n == 2 else 0.23
    p.add(M["steel"], move(prism([(c - 0.15, 2.9), (c + 0.15, 2.9), (c + 0.3, 3.45), (c + 0.3, 3.62), (c - 0.3, 3.62), (c - 0.3, 3.45)], -0.1, 0.1, 0.02, 1), rx=90), name="Cup")
    for i, m in enumerate(inside):
        p.add(m, box(0.16, 0.16, 0.08, c + (i - (len(inside) - 1) / 2) * 0.19, 0, 3.65), name="Die")


@builds("uvled")
def uvled(k):
    p = part(k)
    led5(p, M["lens"], ["cathode", "anode"], [material("UV_Die", (0.28, 0.16, 0.72), 0, 0.3)])
    return p


@builds("phototransistor")
def phototransistor(k):
    p = part(k)
    led5(p, material("Photo_Clear", (0.72, 0.84, 0.95), 0, 0.08, 0.55), ["c", "e"], [material("Photo_Die", (0.06, 0.08, 0.16), 0.1, 0.25)])
    return p


@builds("rgbled_ca", "rgbled_cc")
def rgbled_wide(k):
    p = part(k)
    led5(p, M["lens_rgb"], ["r", "g", "b", "a" if k == "rgbled_ca" else "k"], [material("RGB_" + n, c, 0, 0.3) for n, c in (("r", (0.8, 0.08, 0.05)), ("g", (0.08, 0.65, 0.16)), ("b", (0.08, 0.2, 0.82)))])
    return p


# ------------------------------------------------------------------ sensors
@builds("mhz19")
def mhz19(k):
    p = part(k)
    z, yc = 1.0, 2.9
    p.add(material("MHZ_Board", (0.01, 0.16, 0.07), 0, 0.4), slab(10.4, 7.0, z, z + 0.2, 0, yc, 0.05, 1), name="Board")
    p.add(M["gold"], slab(9.6, 5.6, z + 0.18, z + 2.5, 0, yc + 0.45, 0.28, 3), *[slab(1.0, 0.5, z + 0.18, z + 0.5, s * 4.5, yc + t * 3.0 + 0.1, 0.06, 1) for s in (-1, 1) for t in (-1, 1)], name="Chamber")
    top = z + 2.5
    p.add(M["white"], box(6.4, 0.95, 0.03, -0.6, yc + 1.85, top + 0.002, 0.01, 1), box(6.4, 0.95, 0.03, -0.6, yc - 0.95, top + 0.002, 0.01, 1), name="Filter")      # the two membranes the air passes through
    p.add(M["slot"], *[cyl(0.13, 0.012, x, yc + y, top + 0.018, seg=12) for x in [-0.6 + q for q in off(10, 0.6)] for y in (1.85, -0.95)], name="Filter")
    p.add(M["inkd"], text("MH-Z19B", 0.75, -0.6, yc + 0.45, top + 0.004), text("CO2", 0.6, 3.9, yc + 0.45, top + 0.004))
    xs = [v[0] for v in p.pins.values()]
    header(p, xs, 0, z)
    joints(p, [(x, 0) for x in xs], z + 0.2)
    return p


@builds("pulse")
def pulse(k):
    p = part(k)
    z, yc, R = 1.45, 2.35, 3.1
    board = material("Pulse_Board", (0.014, 0.015, 0.018), 0, 0.42)
    p.add(board, prism(ngon(72, R, 0, yc), z, z + 0.22, 0.04, 2), name="Board")
    t = z + 0.22
    heart = [(0.92 * 16 * math.sin(a) ** 3 / 17, 0.92 * (13 * math.cos(a) - 5 * math.cos(2 * a) - 2 * math.cos(3 * a) - math.cos(4 * a)) / 17) for a in (math.tau * i / 48 for i in range(48))]
    for q, m, h in ((2.0, "ink", 0.006), (1.83, None, 0.012)):
        pts = [(x * q, yc + 0.45 + y * q) for x, y in heart][::-1]
        p.add(M[m] if m else board, prism(pts, t - 0.01, t + h), name="Heart")
    p.add(M["white"], box(1.0, 1.0, 0.22, 0, yc + 0.5, t + 0.11, 0.05, 2), name="Sensor")
    p.add(material("Pulse_LED", (0.08, 0.55, 0.2), 0, 0.2), cyl(0.34, 0.14, 0, yc + 0.65, t + 0.2, seg=24, b=0.05), name="Sensor")
    p.add(M["slot"], box(0.42, 0.3, 0.02, 0, yc + 0.16, t + 0.222), name="Sensor")
    for s in (-1, 1):
        p.add(M["gold"], lathe([(0.2, t - 0.01), (0.34, t - 0.01), (0.34, t + 0.02), (0.2, t + 0.02)], s * 2.45, yc + 0.5, 0, seg=24, close=False), name="Holes")
        p.add(M["slot"], cyl(0.2, 0.008, s * 2.45, yc + 0.5, t, seg=20), name="Holes")
    p.add(M["ink"], *[text(n, 0.26, v[0], 0.62, t + 0.006) for n, v in (("+", p.pins["vcc"]), ("-", p.pins["gnd"]), ("S", p.pins["sig"]))], text("PULSE", 0.34, 0, yc + 2.45, t + 0.006))
    xs = [v[0] for v in p.pins.values()]
    header(p, xs, 0, z, body=0.8)
    joints(p, [(x, 0) for x in xs], t)
    return p


@builds("waterflow")
def waterflow(k):
    p = part(k)
    y, z = 3.1, 1.55
    side = [(0.82, -4.1), (0.9, -4.02)] + thread(0.92, -4.0, -2.35, 0.24, 0.08) + [(0.78, -2.3), (0.78, 2.3)] + thread(0.92, 2.35, 4.0, 0.24, 0.08) + [(0.9, 4.02), (0.82, 4.1)]
    p.add(M["black"], pipe(side, 0.58, 1.3, y, 0, z), name="Pipe")
    p.add(M["slot"], *[cyl(0.57, 0.02, s * 2.9 - 0.01, y, z, "X", 28) for s in (-1, 1)], name="Pipe")
    p.add(M["black"], lathe([(0, 0.3), (1.75, 0.3), (1.9, 0.42), (1.9, 2.55), (0, 2.55)], 0, y, 0, seg=56), lathe([(1.55, 2.5), (2.1, 2.5), (2.16, 2.56), (2.16, 2.8), (2.1, 2.86), (1.55, 2.86)], 0, y, 0, seg=56, close=False), name="Housing")
    for a in (45, 135, 225, 315):
        x1, y1 = 2.2 * math.cos(math.radians(a)), y + 2.2 * math.sin(math.radians(a))
        p.add(M["black"], cyl(0.36, 2.0, x1, y1, 0.85, seg=20, b=0.05), name="Housing")
        screw(p, x1, y1, 2.85, 0.22)
    p.add(material("Flow_Floor", (0.16, 0.18, 0.2), 0, 0.5), cyl(1.58, 0.02, 0, y, 2.54, seg=48), name="Housing")
    wheel = p.node("Flow_Wheel", (0, y, 2.55), role="rotor")
    p.add(M["red"], cyl(0.34, 0.24, 0, y, 2.5, seg=24, b=0.03), *[move(box(1.05, 0.1, 0.2, 0.85, 0, 0, 0.02, 1), (0, y, 2.66), rz=i * 60) for i in range(6)], on=wheel, name="Wheel")
    p.add(material("Flow_Window", (0.62, 0.68, 0.73), 0, 0.08, 0.3), cyl(1.6, 0.05, 0, y, 2.79, seg=48), name="Window")
    p.add(M["ink"], text("YF-S201", 0.42, 0, y - 1.905, 1.75, "front"), text("1-30 L/min", 0.26, 0, y - 1.905, 1.3, "front", bold=False))
    p.add(M["ink"], prism([(2.55, y - 0.3), (3.0, y), (2.55, y + 0.3)], z + 0.9, z + 0.93), name="Arrow")
    p.add(M["black"], box(1.5, 0.5, 0.75, 0, y - 1.95, 0.72, 0.08, 2), name="Housing")
    for n, m, q in (("vcc", "red", -0.35), ("gnd", "black", 0), ("sig", "yellow", 0.35)):
        lead(p, n, m, (q, y - 1.8, 0.75), (q, y - 2.35, 0.78), ((q + p.pins[n][0]) / 2, 0.4, 1.05), r=0.11)
    return p


@builds("loadcell")
def loadcell(k):
    p = part(k)
    alu = material("LoadCell_Alu", (0.68, 0.7, 0.72), 0.85, 0.38)
    w, h, z = 2.3, 1.9, 1.75
    lo, hi = z - h / 2, z + h / 2
    y0 = 0.7
    sq = lambda a, b: [(a, lo), (b, lo), (b, hi), (a, hi)]                              # noqa: E731
    for a, b, hole in ((y0 + 2.1, y0 + 3.9, 0.66), (y0 + 3.9, y0 + 5.7, 0.66)):          # the two big holes the bar bends at
        q = holed(sq(a, b), ((a + b) / 2, z, hole), -w / 2, w / 2)
        p.add(alu, move(q, rx=90, rz=90), name="Bar")
    for a, ys in ((y0, (0.5, 1.5)), (y0 + 5.7, (0.6, 1.6))):
        p.add(alu, slab(w, 2.1, lo, hi, 0, a + 1.05, 0.05, 1), name="Bar")
        for d in ys:
            p.add(M["slot"], cyl(0.3, 0.012, 0, a + d, hi, seg=24), name="Holes")
            p.add(M["dark"], lathe([(0.3, hi), (0.37, hi), (0.37, hi + 0.015), (0.3, hi + 0.015)], 0, a + d, 0, seg=24, close=False), name="Holes")
    p.add(M["white"], box(w + 0.05, 2.1, 0.12, 0, y0 + 3.9, hi + 0.02, 0.05, 2), name="Sealant")
    p.add(M["inkd"], text("20 kg", 0.62, 0, y0 + 3.95, hi + 0.084))
    p.add(M["dark"], text("LOAD", 0.36, w / 2 + 0.004, y0 + 1.05, z + 0.2, "right"), text("CELL", 0.36, w / 2 + 0.004, y0 + 1.05, z - 0.3, "right"))
    p.add(M["white"], box(1.3, 0.5, 0.3, 0, y0 + 0.05, z - 0.3, 0.1, 2), name="Sealant")
    for n, m, q in (("ep", "red", -0.4), ("en", "black", -0.13), ("ap", "white", 0.13), ("an", "green", 0.4)):
        lead(p, n, m, (q, y0 + 0.2, z - 0.3), (q, y0 - 0.3, z - 0.32), ((q + p.pins[n][0]) / 2, 0.15, 1.15), r=0.09)
    return p


def probe(p, tip, colours, jacket):
    """a steel probe lying behind the pins on its cable; one wire per pin"""
    z = 0.62
    p.add(M["nickel"], lathe([(0, 3.6), (0.5, 3.6), (0.52, 3.64), (0.52, tip - 0.5)] + [(0.52 * math.cos(math.radians(a)), tip - 0.5 + 0.5 * math.sin(math.radians(a))) for a in (20, 40, 60, 78)] + [(0, tip)], 0, 0, z, "Y", 40), *[lathe([(0.5, a), (0.535, a + 0.04), (0.535, a + 0.1), (0.5, a + 0.14)], 0, 0, z, "Y", 40, close=False) for a in (3.95, 4.2)], name="Probe")
    p.add(M["black"], lathe([(0, 2.35), (0.3, 2.35), (0.34, 2.45), (0.38, 3.2), (0.56, 3.45), (0.57, 3.85), (0.5, 3.9), (0, 3.9)], 0, 0, z, "Y", 32), name="Sleeve")
    p.add(M[jacket], cyl(0.27, 1.3, 0, 1.2, z, "Y", 24, 0.03), name="Cable")
    p.add(M["black"], lathe([(0, 1.05), (0.3, 1.05), (0.32, 1.1), (0.32, 1.45), (0, 1.5)], 0, 0, z, "Y", 24), name="Sleeve")
    for n, m in colours:
        x = p.pins[n][0]
        lead(p, n, m, (x * 0.12, 1.3, z), (x * 0.3, 0.85, z + 0.1), (x * 0.8, 0.3, 1.1), r=0.1)


@builds("ds18b20_probe")
def ds18b20_probe(k):
    p = part(k)
    probe(p, 7.4, (("vcc", "red"), ("gnd", "black"), ("data", "yellow")), "black")
    p.add(M["inkd"], text("DS18B20", 0.3, 0, 5.4, 0.62 + 0.523, turn=90))
    return p


@builds("pt100")
def pt100(k):
    p = part(k)
    probe(p, 8.0, (("p1", "red"), ("p2", "white")), "light")
    p.add(M["nickel"], helix(0.34, 1.6, 2.5, 7, 0.05, 0, 0, 0.62, "Y"), name="Spring")
    p.add(M["inkd"], text("PT100", 0.34, 0, 5.6, 0.62 + 0.523, turn=90))
    return p


def mast(p, y, top, names):
    """the round foot and housing of a weather instrument, with its cable"""
    p.add(M["black"], lathe([(0, 0.3), (1.35, 0.3), (1.42, 0.38), (1.42, 0.6), (1.3, 0.72), (0.85, 0.8), (0.62, 1.1), (0.5, 1.5), (0.5, top - 0.75), (0.72, top - 0.55), (0.76, top - 0.1), (0.66, top), (0, top)], 0, y, 0, seg=48), name="Mast")
    for a in (30, 150, 270):
        screw(p, 1.1 * math.cos(math.radians(a)), y + 1.1 * math.sin(math.radians(a)), 0.74, 0.15)
    p.add(M["nickel"], cyl(0.2, 0.4, 0, y, top - 0.15, seg=20), name="Mast")
    for (n, m), q in zip(names, (-0.3, 0, 0.3)):
        lead(p, n, m, (q, y - 1.1, 0.5), (q, y - 1.6, 0.58), ((q + p.pins[n][0]) / 2, 0.35, 1.05), r=0.1)


@builds("anemometer")
def anemometer(k):
    p = part(k)
    y, zt = 2.4, 3.6
    mast(p, y, zt, (("vcc", "red"), ("gnd", "black"), ("out", "yellow")))
    ro = p.node("Anemometer_Rotor", (0, y, zt + 0.2), role="rotor")
    zc = zt + 0.42
    p.add(M["black"], lathe([(0, zt + 0.1), (0.5, zt + 0.1), (0.55, zt + 0.18), (0.55, zt + 0.62), (0.4, zt + 0.82), (0, zt + 0.92)], 0, y, 0, seg=36), on=ro, name="Hub")
    for i in range(3):
        a = 120 * i + 20
        p.add(M["steel"], move(cyl(0.07, 1.75, 0.35, 0, 0, "X", 12), (0, y, zc), rz=a), on=ro, name="Arms")
        n, R, t = 8, 0.72, 0.07                        # a thin half ball, open to one side
        half = [(R * math.sin(math.radians(90 * j / n)), -R * math.cos(math.radians(90 * j / n))) for j in range(n + 1)]
        inner = [((R - t) * math.sin(math.radians(90 * j / n)), -(R - t) * math.cos(math.radians(90 * j / n))) for j in range(n, -1, -1)]
        c = lathe(half + inner, seg=32, close=False, axis="Y")
        bmesh.ops.recalc_face_normals(c, faces=c.faces)
        p.add(M["black"], move(move(c, (2.65, 0, 0)), (0, y, zc), rz=a), on=ro, name="Cups")
    return p


@builds("windvane")
def windvane(k):
    p = part(k)
    y, zt = 2.4, 3.6
    mast(p, y, zt, (("vcc", "red"), ("gnd", "black"), ("out", "yellow")))
    ro = p.node("Windvane_Rotor", (0, y, zt + 0.2), role="rotor")
    zc = zt + 0.5
    p.add(M["black"], lathe([(0, zt + 0.1), (0.5, zt + 0.1), (0.55, zt + 0.18), (0.55, zt + 0.7), (0.4, zt + 0.9), (0, zt + 1.0)], 0, y, 0, seg=36), on=ro, name="Hub")
    p.add(M["steel"], cyl(0.1, 5.2, -2.6, y, zc, "X", 14), on=ro, name="Arm")
    p.add(M["black"], lathe([(0, -3.5), (0.12, -3.4), (0.34, -2.75), (0.3, -2.5), (0, -2.45)], 0, y, zc, "X", 24), on=ro, name="Tip")
    fin = [(1.35, zc - 0.12), (1.9, zc - 0.85), (3.1, zc - 0.95), (2.75, zc), (3.1, zc + 0.95), (1.9, zc + 0.85), (1.35, zc + 0.12)]
    p.add(M["red"], move(prism(fin, -0.06, 0.06, 0.02, 1), (0, y, 0), rx=90), on=ro, name="Fin")
    return p


@builds("raingauge")
def raingauge(k):
    p = part(k)
    y = 3.0
    p.add(M["black"], lathe([(0, 0.3), (2.15, 0.3), (2.25, 0.4), (2.25, 0.95), (2.1, 1.05), (0, 1.05)], 0, y, 0, seg=56), name="Base")
    for s in (-1, 1):
        p.add(M["black"], slab(0.8, 0.9, 0.3, 0.55, s * 2.4, y, 0.1, 2), name="Base")
        screw(p, s * 2.5, y, 0.56, 0.17)
    wall = [(0, 1.0), (1.95, 1.0), (1.95, 3.3), (2.25, 3.6), (2.25, 4.65), (2.18, 4.72), (2.08, 4.72), (2.05, 4.6)]
    p.add(M["white"], lathe(wall + [(1.95, 4.3), (0.5, 3.55), (0.28, 3.5), (0, 3.5)], 0, y, 0, seg=56, close=False), name="Funnel")
    p.add(M["slot"], cyl(0.26, 0.02, 0, y, 3.5, seg=24), name="Funnel")
    p.add(M["steel"], *[move(box(0.95, 0.05, 0.05, 0.45, 0, 0), (0, y, 3.62), rz=a) for a in (0, 60, 120, 180, 240, 300)], name="Funnel")
    p.add(M["inkd"], text("RAIN GAUGE", 0.4, 0, y - 1.96, 2.5, "front", wide=2.3), text("0.2 mm / tip", 0.28, 0, y - 1.96, 1.95, "front", bold=False))
    for n, m, q in (("vcc", "red", -0.3), ("gnd", "black", 0), ("out", "blue", 0.3)):
        lead(p, n, m, (q, y - 2.0, 0.62), (q, y - 2.45, 0.66), ((q + p.pins[n][0]) / 2, 0.3, 1.05), r=0.1)
    return p


# ------------------------------------------------------------------ number displays: a real block with white sides, black face and room for the picture
def digits(k, w, d, y, sw, sh, x=0.0):
    p = module(k)
    z, h = ZT, 1.25
    p.add(M["white"], slab(w, d, z - 0.01, z + h - 0.06, x, y, 0.04, 1), name="Block")
    p.add(M["gloss"], slab(w, d, z + h - 0.08, z + h, x, y, 0.02, 1), name="Block")
    screen(p, sw, sh, y, z + h + 0.006)
    return p


@builds("tm1637")
def tm1637(k):
    return digits(k, 8.15, 2.75, 1.42, 7.78, 2.2)


@builds("max7219seg")
def max7219seg(k):
    return digits(k, 11.3, 2.95, 1.5, 11.1, 2.455)


@builds("ht16k33")
def ht16k33(k):
    return digits(k, 4.95, 2.05, 1.55, 4.55, 1.65)


@builds("tm1638")
def tm1638(k):
    p = digits(k, 9.35, 2.05, 1.85, 8.95, 1.78)
    return p


@builds("seg2")
def seg2(k):
    return digits(k, 4.85, 2.3, 1.62, 4.45, 1.72)


@builds("lcd12864")
def lcd12864(k):
    p = stand(part(k), k)
    cy, sw, sh = 3.35, 6.5, 3.8
    p.add(M["black"], *frame((7.7, 4.85), (sw, sh), cy, 0.0, 0.62, r=0.07), name="Bezel")
    p.add(M["blue"], box(sw + 0.1, sh + 0.1, 0.4, 0, cy, 0.21), name="Bezel")
    p.add(M["dark"], *[box(0.36, 0.2, 0.03, sx * 2.8, cy + s * 2.3, 0.62, 0.01, 1) for sx in (-1, 0, 1) for s in (-1, 1)], name="Bezel")
    screen(p, sw, sh, cy, 0.425)
    p.add(M["ink"], text("128x64 GRAPHIC LCD", 0.28, 0, 0.62, 0.004), text("SPI  ST7920", 0.2, 0, 0.35, 0.004, bold=False))
    return p


# ------------------------------------------------------------------ switches
@builds("toggle6")
def toggle6(k):
    p = part(k)
    p.add(M["red"], slab(3.3, 3.9, 0.55, 2.35, 0, 0, 0.1, 2), name="Body")
    p.add(M["black"], slab(3.1, 3.7, 0.42, 0.62, 0, 0, 0.04, 1), name="Body")
    p.add(M["steel"], box(3.42, 2.3, 0.12, 0, 0, 2.38, 0.03, 1), *[box(0.1, 2.3, 1.0, s * 1.68, 0, 1.92, 0.02, 1) for s in (-1, 1)], name="Frame")
    p.add(M["nickel"], lathe([(0, 2.4), (0.95, 2.4), (0.95, 2.52)] + thread(0.68, 2.52, 3.5, 0.14, 0.05) + [(0.5, 3.56), (0.4, 3.56), (0.3, 3.3), (0, 3.3)], seg=40, close=False), name="Bushing")
    p.add(M["nickel"], prism(ngon(6, 1.02), 2.55, 2.85, 0.04, 2), name="Nut")
    lev = p.node("Toggle_Lever", (0, 0, 3.3), role="tumbler")
    p.add(M["nickel"], lathe([(0, 3.15), (0.2, 3.15), (0.22, 3.4), (0.2, 3.7), (0.27, 5.1), (0.33, 5.5), (0.3, 5.72), (0.16, 5.84), (0, 5.86)], seg=28), on=lev, name="Lever")
    p.add(M["ink"], text("MTS-202", 0.5, 0, -1.955, 1.62, "front"), text("6A 125V", 0.36, 0, -1.955, 1.05, "front", bold=False))
    for n, (x, y, _) in p.pins.items():
        p.add(M["tin"], box(0.42, 0.12, 0.3, x, y, 0.38, 0.02, 1), pin(x, y, 0, 0.3, 0.2), name="Leads")
    return p


def slider_body(p, W, D, top, travel, kn):
    """a slide switch: a steel cover folded over a black body, with a slot the knob runs in"""
    p.add(M["black"], slab(W - 0.14, D - 0.14, 0.4, top - 0.1, 0, 0, 0.05, 1), name="Body")
    p.add(M["steel"], *shell(W, D, 0.72, top, 0.07, 0, 0, 0.02), name="Cover")
    sw, sd = travel * 2 + kn + 0.16, D * 0.4
    p.add(M["steel"], *[slab(W, (D - sd) / 2, top - 0.05, top + 0.03, 0, s * (D + sd) / 4, 0.02, 1) for s in (-1, 1)], *[slab((W - sw) / 2, sd + 0.02, top - 0.05, top + 0.03, s * (W + sw) / 4, 0, 0.01, 1) for s in (-1, 1)], name="Cover")
    p.add(M["slot"], box(sw, sd, 0.02, 0, 0, top - 0.09), name="Slot")
    sl = p.node("Slide_Knob", (0, 0, top + 0.2), role="slider")
    p.add(M["black"], slab(kn, sd * 0.86, top - 0.1, top + 0.72, 0, 0, 0.05, 2), *[box(0.07, sd * 0.86, 0.08, a, 0, top + 0.73, 0.02, 1) for a in off(4, kn / 4.6)], on=sl, name="Knob")
    p.add(M["tin"], *[pin(x, y, 0, 0.5, 0.2) for x, y, _ in p.pins.values()], *[box(0.36, 0.14, 0.2, x, y, 0.36, 0.01, 1) for x, y, _ in p.pins.values()], name="Leads")
    return sl


@builds("slide6")
def slide6(k):
    p = part(k)
    slider_body(p, 4.3, 3.7, 1.75, 0.55, 0.9)
    p.add(M["inkd"], text("SS-22F", 0.34, 0, -1.3, 1.784), text("1", 0.4, -1.75, 0, 1.784), text("2", 0.4, 1.75, 0, 1.784))
    return p


@builds("slide_spdt")
def slide_spdt(k):
    p = part(k)
    slider_body(p, 3.9, 1.6, 1.75, 0.52, 0.85)
    return p


@builds("footswitch")
def footswitch(k):
    p = part(k)
    base = material("Foot_Cast", (0.05, 0.055, 0.06), 0.4, 0.5)
    yc = 3.4
    p.add(base, slab(4.6, 5.6, 0.3, 0.75, 0, yc, 0.2, 3), *[slab(0.34, 3.0, 0.6, 1.75, s * 2.05, yc + 1.1, 0.14, 3) for s in (-1, 1)], slab(4.3, 0.5, 0.6, 1.5, 0, yc + 2.45, 0.15, 3), name="Base")
    p.add(M["steel"], cyl(0.17, 4.5, -2.25, yc + 1.9, 1.3, "X", 20, 0.04), cyl(0.5, 0.35, 0, yc - 0.6, 0.72, seg=24, b=0.05), helix(0.36, 0.9, 1.35, 3, 0.05, 0, yc - 0.6), name="Hinge")
    for s in (-1, 1):
        screw(p, s * 1.9, yc - 2.3, 0.76, 0.2)
    pedal = p.node("Foot_Pedal", (0, yc + 1.9, 1.3), role="plunger")
    yellow = material("Foot_Pedal", (0.86, 0.5, 0.02), 0.1, 0.42)
    plate = prism(round_rect(3.6, 4.5, 0.4), -0.13, 0.13, 0.06, 2)
    p.add(yellow, move(plate, (0, yc - 0.15, 1.5), rx=-5), cyl(0.34, 3.5, -1.75, yc + 1.9, 1.3, "X", 24, 0.05), on=pedal, name="Pedal")
    p.add(M["rubber"], *[move(box(2.9, 0.16, 0.12, 0, a, 0.17, 0.04, 1), (0, yc - 0.15, 1.5), rx=-5) for a in off(8, 0.42)], on=pedal, name="Grip")
    for n, m in (("p1", "black"), ("p2", "red")):
        x = p.pins[n][0]
        k_ = math.copysign(0.6, x)
        p.add(M["rubber"], cyl(0.2, 0.2, k_, yc - 2.95, 0.55, "Y", 16, 0.03), name="Grommet")
        lead(p, n, m, (k_, yc - 2.5, 0.55), (k_, yc - 3.1, 0.58), (x * 0.85, 0.15, 1.05))
    return p


@builds("keyswitch")
def keyswitch(k):
    p = part(k)
    p.add(M["black"], lathe([(0, 0.45), (1.05, 0.45), (1.1, 0.5), (1.1, 1.3), (1.0, 1.36), (0, 1.36)], seg=40), name="Base")
    p.add(M["nickel"], lathe([(0, 1.3)] + [(0.95, 1.3)] + thread(0.98, 1.34, 2.5, 0.16, 0.05) + [(1.35, 2.5), (1.42, 2.56), (1.42, 2.72), (1.25, 2.92), (0.85, 3.0), (0, 3.0)], seg=48), prism(ngon(6, 1.4), 1.75, 2.1, 0.05, 2), name="Lock")
    p.add(M["slot"], box(0.9, 0.2, 0.012, 0, 0, 3.002), name="Lock")
    p.add(M["inkd"], text("OFF", 0.24, 0, 1.12, 2.965), text("ON", 0.24, 1.12, 0, 2.965, turn=-90))
    key = p.node("Key_Rotor", (0, 0, 3.0), role="tumbler")
    p.add(M["nickel"], box(0.74, 0.12, 0.95, 0, 0, 3.4, 0.03, 1), on=key, name="Key")
    bow = [(1.0 * math.cos(math.tau * i / 40), 4.55 + 0.85 * math.sin(math.tau * i / 40)) for i in range(40)]
    p.add(M["nickel"], move(holed(bow, (0, 4.95, 0.22), -0.075, 0.075), rx=90), on=key, name="Key")
    p.add(M["black"], move(holed(bow, (0, 4.95, 0.3), -0.15, 0.15), (0, 0, 0.0), rx=90), on=key, name="Key")
    for n in p.pins:
        blade(p, n, p.pins[n][1], 0.55, 0.5)
    return p


@builds("pushbutton_illum")
def pushbutton_illum(k):
    p = part(k)
    p.add(M["black"], slab(3.5, 3.9, 0.4, 1.5, 0, 0, 0.14, 3), name="Base")
    p.add(M["nickel"], lathe([(0, 1.45), (1.6, 1.45), (1.66, 1.52), (1.66, 1.8), (1.5, 2.0), (1.32, 2.06), (1.26, 2.0), (1.26, 1.8), (0, 1.8)], seg=56, close=False), name="Bezel")
    p.add(M["lens"], lathe([(0.84, 1.78), (1.25, 1.78), (1.25, 1.98), (1.18, 2.04), (0.92, 2.04), (0.84, 1.98)], seg=48, close=False), name="Ring")
    btn = p.node("Button_Cap", (0, 0, 2.0), role="plunger")
    p.add(M["nickel"], lathe([(0, 1.6), (0.82, 1.6), (0.82, 2.2), (0.76, 2.28), (0.3, 2.25), (0, 2.24)], seg=44), on=btn, name="Button")
    for n, (x, y, _) in p.pins.items():
        p.add(M["gold" if n.startswith("led") else "tin"], box(0.3, 0.12, 0.35, x, y, 0.42, 0.02, 1), pin(x, y, 0, 0.35, 0.19), name="Lugs")
    return p


@builds("rocker")
def rocker(k):
    p = part(k)
    p.add(M["black"], slab(3.3, 2.5, 0.75, 1.75, 0, 0, 0.08, 2), name="Body")
    p.add(M["black"], *shell(3.9, 3.1, 1.7, 2.15, 0.36, 0, 0, 0.1), name="Bezel")
    p.add(M["slot"], box(3.3, 2.5, 0.02, 0, 0, 1.76), name="Bezel")
    rk = p.node("Rocker_Knob", (0, 0, 1.95), role="tumbler")
    prof = [(-1.14, 1.75), (1.14, 1.75), (1.16, 2.3), (0.55, 2.36), (0, 2.44), (-0.55, 2.36), (-1.16, 2.3)]
    p.add(M["red"], move(prism(prof, -1.5, 1.5, 0.07, 2), rx=90, rz=90), on=rk, name="Rocker")
    p.add(M["white"], move(box(0.13, 0.5, 0.014, 0, 0, 0), (0, 0.72, 2.358), rx=-6), move(lathe([(0.2, 0), (0.3, 0), (0.3, 0.014), (0.2, 0.014)], seg=28, close=False), (0, -0.72, 2.35), rx=6), on=rk, name="Marks")
    for n in p.pins:
        blade(p, n, 0, 0.72, 0.6, 0.1)
    return p


@builds("pushbutton_latch")
def pushbutton_latch(k):
    p = part(k)
    p.add(M["black"], lathe([(0, 0.55), (1.2, 0.55), (1.25, 0.62), (1.25, 1.5), (0, 1.5)], seg=44), name="Base")
    p.add(M["black"], lathe([(0, 1.48)] + thread(1.15, 1.5, 2.2, 0.16, 0.05) + [(1.62, 2.2), (1.7, 2.28), (1.7, 2.42), (1.5, 2.62), (1.12, 2.68), (1.06, 2.6), (1.06, 2.3), (0, 2.3)], seg=52, close=False), name="Bezel")
    p.add(M["nickel"], prism(ngon(6, 1.55), 1.62, 1.95, 0.05, 2), name="Nut")
    btn = p.node("Latch_Button", (0, 0, 2.6), role="plunger")
    p.add(M["red"], lathe([(0, 2.1), (1.0, 2.1), (1.0, 3.1), (0.92, 3.22), (0.5, 3.18), (0, 3.16)], seg=44), on=btn, name="Button")
    for n in p.pins:
        blade(p, n, 0, 0.55, 0.45)
    return p


@builds("microswitch")
def microswitch(k):
    p = part(k)
    W, D, lo, hi = 4.9, 1.55, 0.75, 3.1
    p.add(M["black"], slab(W, D, lo, hi, 0, 0, 0.1, 2), name="Body")
    p.add(M["slot"], *[cyl(0.3, 0.014, x, -D / 2 - 0.007, lo + 0.62, "Y", 24) for x in (-1.5, 1.5)], box(W, 0.012, 0.03, 0, -D / 2, hi - 0.55), name="Body")
    p.add(M["steel"], *[lathe([(0.3, 0), (0.37, 0), (0.37, 0.03), (0.3, 0.03)], x, -D / 2 - 0.03, lo + 0.62, "Y", 24, close=False) for x in (-1.5, 1.5)], name="Body")
    p.add(M["ink"], text("5A 125V", 0.42, 0, -D / 2 - 0.004, 2.1, "front"))
    p.add(M["red"], box(0.42, 0.5, 0.3, -0.5, 0, hi + 0.1, 0.1, 2), name="Plunger")
    p.add(M["steel"], box(0.3, 1.1, 0.34, -2.0, 0, hi + 0.1, 0.04, 1), name="Hinge")
    lev = p.node("Micro_Lever", (-2.0, 0, hi + 0.22), role="tumbler")
    p.add(M["steel"], tube([(-2.05, 0, hi + 0.22), (-1.6, 0, hi + 0.28), (1.9, 0, hi + 0.72)], fillet=0.2, flat=(0.72, 0.07)), *[box(0.5, 0.06, 0.42, 2.0, s * 0.33, hi + 0.84, 0.05, 1) for s in (-1, 1)], on=lev, name="Lever")
    p.add(M["white"], cyl(0.33, 0.56, 2.12, -0.28, hi + 0.98, "Y", 28, 0.05), on=lev, name="Roller")
    p.add(M["steel"], cyl(0.1, 0.8, 2.12, -0.4, hi + 0.98, "Y", 14), on=lev, name="Roller")
    for n in p.pins:
        blade(p, n, 0, lo, 0.5, 0.1)
    return p


# ------------------------------------------------------------------ valves, pumps and motors
@builds("solenoidvalve")
def solenoidvalve(k):
    p = part(k)
    y, z = 3.0, 1.35
    nylon = material("Valve_Nylon", (0.78, 0.79, 0.78), 0, 0.42)
    side = [(0.8, -3.7), (0.88, -3.62)] + thread(0.9, -3.6, -2.15, 0.24, 0.08) + [(1.08, -2.1), (1.08, -1.85), (0.78, -1.8), (0.78, 1.8), (1.08, 1.85), (1.08, 2.1)] + thread(0.9, 2.15, 3.6, 0.24, 0.08) + [(0.88, 3.62), (0.8, 3.7)]
    p.add(nylon, pipe(side, 0.56, 1.4, y, 0, z), lathe([(0, 0.3), (1.25, 0.3), (1.35, 0.42), (1.35, 2.0), (0, 2.0)], 0, y, 0, seg=52), name="Body")
    p.add(M["slot"], *[cyl(0.55, 0.02, s * 2.4 - 0.01, y, z, "X", 28) for s in (-1, 1)], name="Body")
    p.add(nylon, prism(round_rect(3.1, 3.1, 0.55, 0, y), 1.9, 2.2, 0.06, 2), name="Body")
    p.add(M["steel"], prism(round_rect(3.1, 3.1, 0.55, 0, y), 2.19, 2.34, 0.04, 2), name="Flange")
    for a in (-1, 1):
        for b in (-1, 1):
            screw(p, a * 1.2, y + b * 1.2, 2.35, 0.22)
    # the coil in its steel frame
    p.add(M["epoxy"], prism(round_rect(2.0, 2.1, 0.5, 0, y), 2.3, 4.25, 0.14, 3), name="Coil")
    p.add(M["steel"], tube([(-1.1, y, 2.3), (-1.1, y, 4.38), (1.1, y, 4.38), (1.1, y, 2.3)], fillet=0.2, flat=(0.13, 1.25)), name="Frame")
    p.add(M["steel"], box(2.2, 1.25, 0.1, 0, y, 4.38, 0.03, 1), box(0.1, 1.25, 1.95, -1.1, y, 3.33, 0.02, 1), box(0.1, 1.25, 1.95, 1.1, y, 3.33, 0.02, 1), cyl(0.42, 0.16, 0, y, 4.38, seg=28, b=0.05), name="Frame")
    p.add(M["ink"], text("DC 12V", 0.44, 0, y - 1.055, 3.5, "front"), text("0.02-0.8 MPa", 0.22, 0, y - 1.055, 3.05, "front", bold=False, wide=1.5))
    p.add(M["inkd"], prism([(2.35, y - 0.3), (2.85, y), (2.35, y + 0.3)], z + 0.86, z + 0.92), name="Arrow")
    for n, m in (("pos", "red"), ("neg", "black")):
        q = math.copysign(0.5, p.pins[n][0])
        p.add(M["tin"], box(0.34, 0.6, 0.07, q, y - 1.2, 2.72, 0.01, 1), name="Tabs")
        p.add(M[m], cyl(0.2, 0.62, q, y - 1.95, 2.72, "Y", 18, 0.05), name="Leads")
        lead(p, n, m, (q, y - 1.5, 2.72), (q, y - 2.05, 2.7), (q, 0.35, 1.9))
    return p


@builds("lock_solenoid")
def lock_solenoid(k):
    p = part(k)
    y, z = 2.5, 1.45
    body = material("Lock_Metal", (0.62, 0.64, 0.67), 1, 0.36)
    p.add(body, slab(5.4, 3.3, 0.3, 0.45, 0, y, 0.05, 1), *[slab(5.4, 0.16, 0.3, 2.6, 0, y + s * 1.57, 0.05, 1) for s in (-1, 1)], slab(0.16, 3.2, 0.3, 2.6, -2.62, y, 0.05, 1), name="Frame")
    p.add(body, *frame_x(2.62, y, z, 3.2, 2.3, 1.15, 1.15), name="Frame")
    p.add(M["epoxy"], cyl(1.08, 3.2, -2.5, y, z, "X", 44, 0.08), name="Coil")
    p.add(material("Coil_Tape_Blue", (0.02, 0.1, 0.3), 0, 0.35), cyl(1.1, 2.6, -2.2, y, z, "X", 44), name="Coil")
    p.add(M["black"], cyl(1.22, 0.16, -2.42, y, z, "X", 44, 0.03), cyl(1.22, 0.16, 0.5, y, z, "X", 44, 0.03), name="Coil")
    p.add(body, slab(1.6, 0.9, 0.3, 0.45, 3.0, y - 1.15, 0.05, 1), slab(1.6, 0.9, 0.3, 0.45, 3.0, y + 1.15, 0.05, 1), name="Frame")
    for s in (-1, 1):
        screw(p, 3.3, y + s * 1.15, 0.46, 0.22)
    bolt = p.node("Lock_Bolt", (1.5, y, z), role="rotor")
    p.add(M["nickel"], cyl(0.36, 2.2, 0.0, y, z, "X", 28), move(prism([(1.6, y - 0.52), (3.35, y - 0.52), (4.05, y + 0.52), (1.6, y + 0.52)], z - 0.5, z + 0.5, 0.06, 2)), on=bolt, name="Bolt")
    p.add(M["steel"], helix(0.5, 0.64, 1.62, 5, 0.06, 0, y, z, "X"), on=bolt, name="Spring")
    p.add(M["ink"], text("12V LOCK", 0.42, -0.95, y, z + 1.103))
    leads2(p, y - 1.6, 0.95)
    return p


def frame_x(x, y, z, W, H, w, h, t=0.16):
    """a plate across the x axis with a rectangular window in it"""
    a, b = (W - w) / 2, (H - h) / 2
    return [box(t, a, H, x, y + s * (w + a) / 2, z, 0.04, 1) for s in (-1, 1)] + [box(t, w + 0.02, b, x, y, z + s * (h + b) / 2, 0.04, 1) for s in (-1, 1)]


@builds("linearactuator")
def linearactuator(k):
    p = part(k)
    y, z = 2.0, 1.3
    p.add(M["black"], box(1.5, 2.7, 2.2, -3.6, y + 0.35, z + 0.1, 0.28, 4), name="Gearbox")
    p.add(M["steel"], cyl(0.78, 3.4, -2.95, y + 1.55, z + 0.1, "X", 40, 0.08), cyl(0.22, 0.14, 0.42, y + 1.55, z + 0.1, "X", 20), name="Motor")
    p.add(M["black"], lathe([(0, 0.3), (0.8, 0.3), (0.8, 0.5), (0, 0.5)], 0, y + 1.55, z + 0.1, "X", 40), name="Motor")
    p.add(M["brushed"], pipe([(0.72, -3.0), (0.78, -2.95), (0.78, 3.15), (0.72, 3.2)], 0.42, 0.6, y, 0, z, seg=44), name="Tube")
    p.add(M["black"], lathe([(0.42, 2.7), (0.9, 2.7), (0.94, 2.76), (0.94, 3.25), (0.88, 3.32), (0.42, 3.32), (0.42, 2.7)], 0, y, z, "X", 44, close=False), name="Tube")
    p.add(M["steel"], *[slab(0.5, 2.1, 0.25, 0.4, x, y, 0.06, 1) for x in (-1.2, 2.0)], *[lathe([(0.77, x - 0.25), (0.86, x - 0.25), (0.86, x + 0.25), (0.77, x + 0.25)], 0, y, z, "X", 44, close=False) for x in (-1.2, 2.0)], *[box(0.5, 0.9, 0.36, x, y, 0.52, 0.03, 1) for x in (-1.2, 2.0)], name="Mounts")
    for x in (-1.2, 2.0):
        for s in (-1, 1):
            screw(p, x, y + s * 0.85, 0.41, 0.14)
    rod = p.node("Actuator_Rod", (1.8, y, z), role="rotor")
    p.add(M["nickel"], cyl(0.4, 4.1, -0.4, y, z, "X", 32), on=rod, name="Rod")
    eye = move(holed(round_rect(1.0, 0.9, 0.44, 4.05, 0, 8), (4.1, 0, 0.2), -0.26, 0.26), (0, y, z), rx=90)
    p.add(M["nickel"], eye, cyl(0.46, 0.14, 3.5, y, z, "X", 32, 0.03), on=rod, name="Rod")
    p.add(M["steel"], move(holed(round_rect(1.1, 1.0, 0.45, -4.55, 0, 8), (-4.75, 0, 0.2), -0.28, 0.28), (0, y, z), rx=90), name="Gearbox")
    p.add(M["ink"], text("12V  4 cm", 0.36, 0.35, y - 0.785, z, "front"), text("100 N", 0.3, -3.6, y - 1.003, z + 0.2, "front"))
    p.add(M["black"], box(3.9, 0.6, 0.5, -1.0, y - 0.8, 0.75, 0.1, 2), name="Gearbox")
    leads2(p, y - 1.1, 0.75)
    return p


def tt_motor(p, cx, cy, cz, encoder, print_):
    """a yellow TT gear motor lying on the table, its motor to the back and its wheel on the right"""
    p.add(M["yellow"], box(2.1, 4.6, 2.3, cx, cy, cz, 0.3, 4), box(2.16, 0.1, 2.0, cx, cy + 0.9, cz, 0.03, 1), name="Gearbox")
    for a in (-0.7, 0.7):
        for b in (-1.9, 1.5):
            screw(p, cx + a, cy + b, cz + 1.15, 0.17)
    p.add(M["yellow"], cyl(0.55, 0.5, cx + 0.95, cy - 0.9, cz, "X", 32, 0.05), name="Gearbox")
    p.add(M["white"], cyl(0.27, 1.7, cx + 0.9, cy - 0.9, cz, "X", 24, 0.03), name="Axle")
    my = cy + 2.2
    p.add(M["steel"], move(prism(round_rect(2.0, 1.55, 0.7), 0, 2.6, 0.06, 2), (cx, my, cz), rx=-90), name="Motor")
    p.add(M["white"], move(prism(round_rect(1.9, 1.45, 0.66), 0, 0.3, 0.05, 2), (cx, my + 2.55, cz), rx=-90), name="Motor")
    if encoder:
        p.add(M["steel"], cyl(0.1, 0.9, cx, my + 2.7, cz, "Y", 14), name="Motor")
        p.add(M["dark"], cyl(0.72, 0.28, cx, my + 3.22, cz, "Y", 36, 0.03), name="Encoder")
        p.add(material("Encoder_Board", (0.01, 0.16, 0.07), 0, 0.4), box(2.0, 0.14, 2.3, cx, my + 2.95, cz + 0.35, 0.04, 1), name="Encoder")
        p.add(M["epoxy"], *[box(0.34, 0.2, 0.3, cx + s * 0.55, my + 3.08, cz + 0.95, 0.03, 1) for s in (-1, 1)], name="Encoder")
        p.add(M["white"], box(1.9, 0.6, 0.5, cx, my + 3.2, cz + 1.3, 0.05, 1), name="Encoder")
    else:
        p.add(M["brass"], cyl(0.24, 0.2, cx, my + 2.8, cz, "Y", 20, 0.03), *[box(0.3, 0.3, 0.08, cx + s * 0.5, my + 2.95, cz, 0.01, 1) for s in (-1, 1)], name="Motor")
    ro = p.node("Wheel_Rotor", (cx + 2.35, cy - 0.9, cz), role="rotor")
    wx = cx + 1.55
    p.add(M["rubber"], lathe([(1.15, 0), (1.55, 0), (1.66, 0.1), (1.66, 0.9), (1.55, 1.0), (1.15, 1.0), (1.15, 0)], wx, cy - 0.9, cz, "X", 52, close=False), *[move(move(box(0.95, 0.14, 0.12, 0, 0, 1.68, 0.03, 1), rx=i * 15), (wx + 0.5, cy - 0.9, cz)) for i in range(24)], on=ro, name="Tyre")
    p.add(M["yellow"], lathe([(1.0, 0.05), (1.18, 0.05), (1.18, 0.95), (1.0, 0.95), (1.0, 0.05)], wx, cy - 0.9, cz, "X", 48, close=False), cyl(0.42, 0.95, wx, cy - 0.9, cz, "X", 28, 0.04), *[move(move(box(0.4, 0.26, 0.8, 0, 0, 0.7, 0.03, 1), rx=i * 60), (wx + 0.5, cy - 0.9, cz)) for i in range(6)], on=ro, name="Hub")
    p.add(M["steel"], cyl(0.17, 0.05, wx + 0.94, cy - 0.9, cz, "X", 16), on=ro, name="Hub")
    p.add(M["inkd"], text(print_[0], 0.28, cx, cy - 2.304, cz + 0.2, "front", wide=1.7), text(print_[1], 0.2, cx, cy - 2.304, cz - 0.25, "front", bold=False, wide=1.6))


@builds("motor_encoder")
def motor_encoder(k):
    p = part(k)
    cx, cy, cz = 0.2, 4.2, 1.75
    tt_motor(p, cx, cy, cz, True, ("TT MOTOR 1:48", "12V + ENCODER"))
    p.add(M["black"], box(1.6, 0.35, 0.4, cx - 0.2, cy - 2.35, 0.82, 0.08, 2), name="Gearbox")
    for i, (n, m) in enumerate((("pos", "red"), ("neg", "black"), ("vcc", "orange"), ("gnd", "brown"), ("a", "green"), ("b", "blue"))):
        q = cx - 0.2 + (i - 2.5) * 0.24
        x = p.pins[n][0]
        lead(p, n, m, (q, cy - 2.3, 0.82), (q, cy - 2.75, 0.85), ((q + x) / 2, 0.75, 1.1), (x, 0.2, 1.15), r=0.1)
    return p


@builds("gearmotor")
def gearmotor(k):
    p = part(k)
    tt_motor(p, 0.0, 3.6, 1.75, False, ("TT MOTOR", "1:48  3-6V"))
    leads2(p, 1.3, 0.95, 0.4)
    return p


@builds("limit")
def limit(k):
    p = part(k)
    W, D, lo, hi = 8.0, 2.2, 0.7, 4.1
    p.add(M["black"], slab(W, D, lo, hi, 0, 0, 0.14, 2), slab(W - 0.5, 0.06, lo + 0.3, hi - 0.3, 0, -D / 2, 0.02, 1), name="Body")
    for x in (-2.7, 2.7):
        p.add(M["slot"], cyl(0.38, 0.014, x, -D / 2 - 0.044, lo + 0.8, "Y", 28), name="Body")
        p.add(M["steel"], lathe([(0.38, 0), (0.48, 0), (0.48, 0.04), (0.38, 0.04)], x, -D / 2 - 0.07, lo + 0.8, "Y", 28, close=False), name="Body")
    p.add(M["ink"], text("5A 250V~", 0.6, 0, -D / 2 - 0.034, 2.9, "front"), *[text(s, 0.34, x, -D / 2 - 0.034, lo + 0.45, "front") for s, x in (("COM", -1.5), ("NO", 0), ("NC", 1.5))])
    p.add(M["red"], box(0.6, 0.7, 0.4, -1.0, 0, hi + 0.1, 0.14, 3), name="Plunger")
    p.add(M["steel"], box(0.4, 1.5, 0.42, -3.2, 0, hi + 0.12, 0.05, 1), name="Hinge")
    lv = p.node("Limit_Lever", (-3.2, 0, hi + 0.25), role="flap")
    p.add(M["steel"], tube([(-3.25, 0, hi + 0.28), (-2.7, 0, hi + 0.36), (3.0, 0, hi + 0.95)], fillet=0.25, flat=(1.0, 0.09)), *[box(0.7, 0.08, 0.6, 3.2, s * 0.46, hi + 1.1, 0.08, 1) for s in (-1, 1)], on=lv, name="Lever")
    p.add(M["white"], cyl(0.48, 0.8, 3.35, -0.4, hi + 1.3, "Y", 36, 0.07), on=lv, name="Roller")
    p.add(M["steel"], cyl(0.14, 1.12, 3.35, -0.56, hi + 1.3, "Y", 16), on=lv, name="Roller")
    for n in p.pins:
        blade(p, n, 0, lo, 0.7, 0.12)
    return p


@builds("floatswitch")
def floatswitch(k):
    p = part(k)
    y = 2.4
    p.add(M["black"], prism(ngon(6, 1.25, 0, y), 0.3, 0.95, 0.06, 2), lathe([(0, 0.9)] + [(0.72, 0.9)] + thread(0.74, 0.95, 1.85, 0.16, 0.06) + [(0.9, 1.85), (0.9, 2.05), (0.3, 2.1), (0, 2.1)], 0, y, 0, seg=44), name="Foot")
    p.add(M["nickel"], cyl(0.26, 4.9, 0, y, 1.9, seg=28), lathe([(0, 6.7), (0.5, 6.7), (0.52, 6.76), (0.52, 6.9), (0.3, 7.0), (0, 7.02)], 0, y, 0, seg=32), name="Stem")
    fl = p.node("Float_Ring", (0, y, 0), role="plunger")
    p.add(M["white"], lathe([(0.32, 3.95), (1.1, 3.95), (1.25, 4.1), (1.25, 5.6), (1.1, 5.75), (0.32, 5.75), (0.32, 3.95)], 0, y, 0, seg=52, close=False), on=fl, name="Float")
    p.add(M["red"], lathe([(1.24, 4.75), (1.27, 4.75), (1.27, 4.95), (1.24, 4.95)], 0, y, 0, seg=52, close=False), on=fl, name="Float")
    p.add(M["inkd"], text("UP", 0.5, 0, y - 1.255, 5.3, "front"), on=fl)
    leads2(p, y - 1.0, 0.62, 0.35, ("p1", "p2"))
    return p


@builds("keypad43")
def keypad43(k):
    p = part(k)
    cx, cy, W, L, lo = 0.0, -5.0, 7.4, 9.6, 0.3
    p.add(M["black"], prism(round_rect(W, L, 0.6, cx, cy), lo, lo + 0.85, 0.12, 3), box(6.9, 1.4, 0.16, 0, -0.1, 0.62, 0.03, 1), name="Body")
    p.add(M["steel"], prism(round_rect(W - 0.5, L - 0.5, 0.4, cx, cy), lo + 0.84, lo + 0.91, 0.02, 1), name="Plate")
    t = lo + 0.9
    for i, ch in enumerate("123456789*0#"):
        x, y = (i % 3 - 1) * 2.15, cy + (1.5 - i // 3) * 2.15
        cap = prism(round_rect(1.7, 1.7, 0.36, x, y), t, t + 0.55, 0.16, 4)
        p.add(M["red"] if ch in "*#" else M["white"], cap, name="Keys")
        p.add(M["ink"] if ch in "*#" else M["inkd"], text(ch, 1.25 if ch == "*" else 0.95, x, y - (0.22 if ch == "*" else 0), t + 0.554))
    xs = [v[0] for v in p.pins.values()]
    p.add(M["black"], box(7.0, 0.95, 0.5, 0, 0, 0.45, 0.05, 1), name="Header")
    p.add(M["gold"], *[pin(x, 0, 0, 0.4, 0.22) for x in xs], name="Pins")
    joints(p, [(x, 0) for x in xs], 0.69, 0.22)
    return p


@builds("stepper_nema17")
def stepper_nema17(k):
    p = part(k)
    y, W = 3.9, 5.2
    c = 0.62
    w = W / 2
    oct_ = lambda q, e: [(-q + e, -q), (q - e, -q), (q, -q + e), (q, q - e), (q - e, q), (-q + e, q), (-q, q - e), (-q, -q + e)]      # noqa: E731
    at = lambda pts: [(a, y + b) for a, b in pts]                                                                                        # noqa: E731
    alu = material("Nema_Cap", (0.66, 0.67, 0.69), 1, 0.4)
    p.add(alu, prism(at(oct_(w, c)), 0.3, 1.25, 0.06, 2), prism(at(oct_(w, c)), 4.05, 5.0, 0.06, 2), name="Caps")
    p.add(M["black"], prism(at(oct_(w - 0.05, c + 0.25)), 1.2, 4.1), name="Stack")
    p.add(M["dark"], *[prism(at(oct_(w - 0.03, c + 0.24)), 1.3 + i * 0.2, 1.4 + i * 0.2) for i in range(14)], name="Stack")
    for a in (-1, 1):
        for b in (-1, 1):
            p.add(M["slot"], cyl(0.26, 0.012, a * 1.95, y + b * 1.95, 5.0, seg=22), name="Holes")
            p.add(M["dark"], lathe([(0.26, 5.0), (0.34, 5.0), (0.34, 5.014), (0.26, 5.014)], a * 1.95, y + b * 1.95, 0, seg=22, close=False), name="Holes")
    p.add(alu, lathe([(0.45, 4.98), (1.35, 4.98), (1.35, 5.2), (1.3, 5.25), (0.45, 5.25)], 0, y, 0, seg=48, close=False), cyl(0.7, 0.2, 0, y, 4.98, seg=32), name="Caps")
    sh = p.node("Stepper_Rotor", (0, y, 5.2), role="rotor")
    d = [(0.32 * math.cos(math.radians(a)), y + 0.32 * math.sin(math.radians(a))) for a in range(-50, 231, 10)]
    p.add(M["nickel"], prism(d, 5.6, 7.9, 0.03, 1), cyl(0.32, 0.9, 0, y, 5.0, seg=28), on=sh, name="Shaft")
    p.add(M["ink"], text("NEMA 17", 0.55, 0, y - w - 0.002, 2.95, "front"), text("1.8\u00b0  12V", 0.36, 0, y - w - 0.002, 2.3, "front", bold=False))
    p.add(M["white"], box(1.9, 0.6, 0.7, 0, y - w - 0.02, 0.8, 0.06, 2), name="Plug")
    for n, m, q in (("a1", "red", -0.6), ("a2", "blue", -0.2), ("b1", "green", 0.2), ("b2", "black", 0.6)):
        lead(p, n, m, (q, y - w - 0.1, 0.8), (q, y - w - 0.6, 0.85), ((q + p.pins[n][0]) / 2, 0.35, 1.1), r=0.12)
    return p


@builds("peristalticpump")
def peristalticpump(k):
    p = part(k)
    y, x0 = 3.0, 0.0
    p.add(M["steel"], lathe([(0, 0.3), (1.3, 0.3), (1.4, 0.38), (1.4, 2.4), (0, 2.4)], x0, y, 0, seg=48), name="Motor")
    p.add(M["white"], prism(round_rect(4.6, 4.3, 0.9, x0, y), 2.35, 2.75, 0.08, 2), *[prism(round_rect(0.9, 0.9, 0.3, x0 + s * 2.35, y), 2.35, 2.6, 0.05, 2) for s in (-1, 1)], name="Mount")
    for s in (-1, 1):
        screw(p, x0 + s * 2.5, y, 2.62, 0.2)
    p.add(M["white"], lathe([(1.72, 2.7), (2.05, 2.7), (2.05, 3.75), (1.98, 3.82), (1.72, 3.82), (1.72, 2.7)], x0, y, 0, seg=60, close=False), name="Head")
    p.add(M["light"], cyl(1.75, 0.04, x0, y, 2.74, seg=48), name="Head")
    tubing = material("Pump_Tube", (0.9, 0.72, 0.5), 0, 0.3, 0.9)
    loop = [(x0 - 1.0, y - 3.0, 3.2), (x0 - 1.0, y - 1.95, 3.2)] + [(x0 + 1.5 * math.cos(math.radians(a)), y + 1.5 * math.sin(math.radians(a)), 3.2) for a in range(215, -36, -25)] + [(x0 + 1.0, y - 1.95, 3.2), (x0 + 1.0, y - 3.0, 3.2)]
    p.add(tubing, tube(curve(loop, 6), 0.24, 14, 0), name="Tube")
    p.add(M["slot"], *[cyl(0.13, 0.02, x0 + s * 1.0, y - 3.01, 3.2, "Y", 16) for s in (-1, 1)], name="Tube")
    p.add(M["white"], *[box(0.75, 0.5, 0.75, x0 + s * 1.0, y - 2.0, 3.2, 0.08, 2) for s in (-1, 1)], name="Head")
    ro = p.node("Pump_Rotor", (x0, y, 3.2), role="rotor")
    p.add(M["white"], prism([(x0 + q * math.cos(math.radians(a)), y + q * math.sin(math.radians(a))) for i in range(3) for q, a in ((1.15, i * 120 - 14), (1.15, i * 120 + 14), (0.5, i * 120 + 60))], 2.95, 3.15, 0.03, 1), prism([(x0 + q * math.cos(math.radians(a)), y + q * math.sin(math.radians(a))) for i in range(3) for q, a in ((1.15, i * 120 - 14), (1.15, i * 120 + 14), (0.5, i * 120 + 60))], 3.55, 3.72, 0.03, 1), on=ro, name="Rotor")
    p.add(M["steel"], cyl(0.3, 1.05, x0, y, 2.76, seg=24, b=0.03), on=ro, name="Rotor")
    p.add(M["sky"], *[cyl(0.33, 0.44, x0 + 0.92 * math.cos(math.tau * i / 3), y + 0.92 * math.sin(math.tau * i / 3), 3.13, seg=24) for i in range(3)], on=ro, name="Rollers")
    p.add(M["inkd"], text("12V PUMP", 0.3, x0, y - 2.155, 2.55, "front", wide=1.1))
    leads2(p, y - 1.25, 0.95)
    return p


@builds("siren")
def siren(k):
    p = part(k)
    y, z = 3.4, 2.35
    p.add(M["red"], lathe([(0, 2.9), (0.9, 2.9), (1.1, 2.75), (1.2, 2.2), (1.2, 1.1), (1.35, 0.7), (1.75, 0.15), (2.0, -0.75), (2.06, -0.85), (1.98, -0.95), (1.88, -0.85), (1.6, 0.1), (1.1, 0.75), (0.8, 1.2), (0, 1.25)], 0, y, z, "Y", 60, close=False), name="Horn")
    p.add(M["slot"], cyl(0.75, 0.02, 0, y + 1.15, z, "Y", 36), name="Horn")
    p.add(M["red"], lathe([(0, 1.3), (0.45, 1.3), (0.55, 0.7), (0.4, 0.2), (0.2, 0.0), (0, -0.05)], 0, y, z, "Y", 36, close=False), *[move(box(0.1, 0.9, 0.9, 0, 0.65, 0.75, 0.02, 1), (0, y, z), ry=a) for a in (0, 120, 240)], name="Horn")
    p.add(M["steel"], slab(1.5, 2.6, 0.3, 0.44, 0, y + 1.5, 0.05, 1), *[box(0.14, 0.8, 2.15, s * 1.26, y + 1.65, 1.36, 0.04, 1) for s in (-1, 1)], slab(2.66, 0.8, 0.3, 0.44, 0, y + 1.65, 0.04, 1), name="Bracket")
    p.add(M["steel"], *[move(cyl(0.3, 0.2, seg=6), (s * 1.3 - (0.0 if s > 0 else 0.2), y + 1.65, z), ry=90) for s in (-1, 1)], name="Bracket")
    for a in (0.65, 2.4):
        screw(p, 0, y + a, 0.45, 0.2)
    p.add(M["ink"], text("12V", 0.5, 0, y + 2.2, z + 1.204), text("110 dB", 0.34, 0, y + 1.7, z + 1.204, bold=False))
    for n, m in (("pos", "red"), ("neg", "black")):
        q = math.copysign(0.3, p.pins[n][0])
        lead(p, n, m, (q, y + 1.6, 1.3), (q, y + 0.5, 0.45), (q, y - 1.6, 0.35), (q * 1.3, 0.55, 0.75))
    return p


@builds("servo_large")
def servo_large(k):
    p = part(k)
    W, L, yc = 4.0, 8.0, 5.6
    body = material("Servo_Large_Body", (0.025, 0.035, 0.04), 0, 0.42)
    y0, y1 = yc - L / 2, yc + L / 2
    p.add(body, slab(W, L, 0.3, 1.9, 0, yc, 0.16, 3), slab(W, L, 7.0, 8.0, 0, yc, 0.16, 3), name="Body")
    alu = material("Servo_Alu", (0.05, 0.055, 0.062), 0.9, 0.38)
    p.add(alu, slab(W + 0.06, L + 0.06, 1.85, 7.05, 0, yc, 0.08, 2), *[slab(W + 0.16, L - 0.5, 2.2 + i * 0.36, 2.36 + i * 0.36, 0, yc, 0.04, 1) for i in range(5)], name="Body")
    for s in (-1, 1):
        q = yc + s * (L / 2 + 0.55)
        tab = [(-W / 2, q - 0.75), (W / 2, q - 0.75), (W / 2, q + 0.75), (-W / 2, q + 0.75)]
        p.add(alu, prism(tab, 5.7, 6.15, 0.06, 2), name="Body")
        for a in (-1.2, 1.2):
            p.add(M["brass"], lathe([(0.2, 6.13), (0.36, 6.13), (0.36, 6.2), (0.2, 6.2)], a, q + s * 0.1, 0, seg=24, close=False), name="Eyelets")
            p.add(M["slot"], cyl(0.21, 0.014, a, q + s * 0.1, 6.15, seg=20), name="Eyelets")
    for a in (-1, 1):
        for b in (-1, 1):
            screw(p, a * 1.65, yc + b * 3.65, 8.01, 0.18)
    ys = y1 - 2.05
    p.add(body, lathe([(0, 7.9), (1.7, 7.9), (1.7, 8.3), (1.6, 8.42), (0, 8.42)], 0, ys, 0, seg=48), name="Body")
    p.add(M["brass"], prism([(a, ys + b) for a, b in knurl(0.58, 25, 0.06)], 8.35, 8.8), name="Spline")
    horn = p.node("Servo_Horn", (0, ys, 8.8), role="horn")
    metal = material("Servo_Horn", (0.72, 0.73, 0.75), 1, 0.3)
    arm = [(1.05, -0.62), (3.0, -0.4), (3.25, -0.2), (3.25, 0.2), (3.0, 0.4), (1.05, 0.62)]
    p.add(metal, cyl(1.15, 0.5, 0, ys, 8.65, seg=44, b=0.06), *[move(prism(arm, 8.72, 9.08, 0.05, 2), (0, ys, 0), rz=a) for a in (0, 180)], on=horn, name="Horn")
    p.add(M["slot"], *[cyl(0.14, 0.012, s * a, ys, 9.08, seg=16) for s in (-1, 1) for a in (1.6, 2.2, 2.8)], on=horn, name="Horn")
    screw(p, 0, ys, 9.16, 0.38, True, horn)
    sticker = material("Servo_Large_Label", (0.6, 0.02, 0.02), 0, 0.4)
    for s, f in ((-1, "left"), (1, "right")):
        p.add(sticker, box(0.03, 5.6, 1.9, s * (W / 2 + 0.09), yc, 5.6, 0.01, 1), name="Label")
        p.add(M["ink"], text("DS3218", 0.9, s * (W / 2 + 0.11), yc, 5.85, f), text("20 kg.cm  DIGITAL", 0.42, s * (W / 2 + 0.11), yc, 5.1, f, bold=False))
    p.add(M["rubber"], box(1.3, 0.5, 0.6, 0, y0 - 0.02, 1.0, 0.1, 2), name="Body")
    for n, m, q in (("gnd", "brown", -0.34), ("sig", "orange", 0), ("vcc", "red", 0.34)):
        lead(p, n, m, (q, y0 + 0.1, 1.0), (q, y0 - 0.45, 1.02), ((q + p.pins[n][0]) / 2, 0.35, 1.15), r=0.15)
    return p


@builds("blower")
def blower(k):
    p = part(k)
    y, lo, hi = 3.7, 0.3, 2.1
    grey = material("Blower_Black", (0.02, 0.021, 0.024), 0, 0.42)
    # the snail: its wall runs away from the wheel towards the outlet on the right
    wall = []
    for i in range(61):
        a = math.radians(-90 - 270 * i / 60)
        q = 2.45 + 0.75 * i / 60
        wall.append((q * math.cos(a), y + q * math.sin(a)))
    top = wall[-1]
    shape = wall + [(3.9, top[1]), (3.9, y - 0.45), (2.5, y - 0.45), (1.6, y - 1.75)]
    sh = shape[::-1]
    p.add(grey, prism(sh, lo, lo + 0.18, 0.03, 1), name="Case")
    n = len(sh)
    cxy = (sum(a for a, _ in sh) / n, sum(b for _, b in sh) / n)
    opening = len(wall)
    for i in range(len(shape)):
        j = (i + 1) % len(shape)
        if i == opening:                               # the outlet stays open
            continue
        (x1, y1), (x2, y2) = shape[i], shape[j]
        d = math.hypot(x2 - x1, y2 - y1)
        if d < 1e-4:
            continue
        p.add(grey, move(box(d + 0.06, 0.12, hi - lo, 0, 0, 0), ((x1 + x2) / 2, (y1 + y2) / 2, (lo + hi) / 2), rz=math.degrees(math.atan2(y2 - y1, x2 - x1))), name="Case")
    p.add(grey, holed(sh, (0, y, 1.55), hi - 0.1, hi + 0.06), lathe([(1.5, hi + 0.04), (1.68, hi + 0.04), (1.68, hi + 0.16), (1.5, hi + 0.16), (1.5, hi + 0.04)], 0, y, 0, seg=48, close=False), name="Case")
    p.add(M["slot"], box(0.02, abs(top[1] - (y - 0.45)) - 0.2, hi - lo - 0.3, 2.6, (top[1] + y - 0.45) / 2, (lo + hi) / 2), name="Case")
    for a, b in ((-2.75, y - 2.5), (3.2, y + 2.95), (-2.9, y + 2.9)):
        q = math.hypot(a, b - y)
        s = 2.3 / q
        p.add(grey, tube([(a * s, y + (b - y) * s, lo + 0.1), (a, b, lo + 0.1)], fillet=0, flat=(0.9, 0.2)), cyl(0.5, 0.2, a, b, lo, seg=28, b=0.03), name="Case")
        p.add(M["slot"], cyl(0.22, 0.012, a, b, lo + 0.2, seg=20), name="Case")
    ro = p.node("Blower_Rotor", (0, y, lo + 0.4), role="rotor")
    p.add(M["black"], lathe([(0, lo + 0.1), (1.42, lo + 0.18), (1.42, lo + 0.3), (0.72, lo + 0.35), (0.7, hi - 0.25), (0.6, hi - 0.12), (0, hi - 0.1)], 0, y, 0, seg=44), *[move(move(box(0.34, 0.06, hi - lo - 0.5, 0, 0, 0), (1.28, 0, (lo + hi) / 2), rz=40), (0, y, 0), rz=i * 360 / 26) for i in range(26)], lathe([(1.36, hi - 0.22), (1.46, hi - 0.22), (1.46, hi - 0.12), (1.36, hi - 0.12), (1.36, hi - 0.22)], 0, y, 0, seg=44, close=False), on=ro, name="Wheel")
    p.add(M["ink"], cyl(0.5, 0.012, 0, y, hi - 0.1, seg=32), on=ro, name="Wheel")
    p.add(M["inkd"], text("12V", 0.34, 0, y + 0.08, hi - 0.085), text("0.2A", 0.2, 0, y - 0.24, hi - 0.085), on=ro)
    leads2(p, y - 2.45, 0.8)
    return p


@builds("electromagnet")
def electromagnet(k):
    p = part(k)
    y = 2.9
    p.add(M["nickel"], lathe([(0, 0.3), (1.85, 0.3), (1.95, 0.4), (1.95, 2.5), (1.85, 2.6), (1.45, 2.6), (1.45, 2.52), (0.95, 2.52), (0.95, 2.6), (0.28, 2.6), (0.28, 2.2), (0, 2.2)], 0, y, 0, seg=64, close=False), name="Shell")
    p.add(M["epoxy"], lathe([(0.94, 2.53), (1.46, 2.53), (1.46, 2.575), (0.94, 2.575)], 0, y, 0, seg=56, close=False), name="Resin")
    p.add(M["slot"], cyl(0.27, 0.02, 0, y, 2.2, seg=24), name="Shell")
    p.add(M["inkd"], text("P25/20  12V", 0.4, 0, y - 1.955, 1.5, "front", wide=1.9), text("5 kg", 0.3, 0, y - 1.955, 1.0, "front", bold=False))
    leads2(p, y - 1.85, 0.72)
    return p


@builds("peltier")
def peltier(k):
    p = part(k)
    y, W = 3.1, 4.6
    lo = 0.55
    ceramic = material("Peltier_Plate", (0.86, 0.87, 0.86), 0, 0.35)
    p.add(ceramic, slab(W, W, lo, lo + 0.2, 0, y, 0.02, 1), slab(W, W, lo + 0.95, lo + 1.15, 0, y, 0.02, 1), name="Plates")
    p.add(M["steel"], *[slab(0.42, 0.42, lo + 0.18, lo + 0.97, -W / 2 + 0.5 + i * 0.72, y - W / 2 + 0.5 + j * 0.72) for i in range(6) for j in range(6) if i in (0, 5) or j in (0, 5)], name="Legs")
    p.add(M["white"], *shell(W - 0.2, W - 0.2, lo + 0.34, lo + 0.8, 0.14, 0, y, 0.04), name="Seal")
    p.add(M["inkd"], text("TEC1-12706", 0.52, 0, y + 0.35, lo + 1.154), text("COLD SIDE", 0.34, 0, y - 0.4, lo + 1.154, bold=False))
    for n, m in (("pos", "red"), ("neg", "black")):
        q = math.copysign(1.7, p.pins[n][0])
        p.add(M["solder"], ball(0.2, q, y - W / 2 + 0.2, lo + 0.3, (1.2, 1.5, 0.7), 12), name="Seal")
        lead(p, n, m, (q, y - W / 2 + 0.35, lo + 0.36), (q, y - W / 2 - 0.25, lo + 0.4), (q * 0.75, 0.25, 1.0), r=0.14)
    return p


# ------------------------------------------------------------------ power
@builds("lipo2s", "lipo3s", "lipo4s", "lipo6s")
def lipo_pack(k):
    """the size stays as it was: these ride on the car and the drone"""
    p = part(k)
    n = {"lipo2s": 2, "lipo3s": 3, "lipo4s": 4, "lipo6s": 6}[k]
    D = n * 2.05 + 0.85
    cy, lo, hi, W = 1.0 + D / 2, 0.45, 3.35, 11.3
    wrap = material("LiPo_Wrap", (0.012, 0.03, 0.075), 0, 0.3)
    p.add(wrap, slab(W, D, lo, hi, 0, cy, 0.34, 4), *[box(0.1, D - 0.7, 0.1, s * (W / 2 - 0.55), cy, hi - 0.01, 0.04, 1) for s in (-1, 1)], name="Wrap")
    label = material("LiPo_Label", (0.9, 0.56, 0.01), 0, 0.34)
    p.add(label, box(8.4, D - 0.9, 0.05, 0, cy, hi + 0.005, 0.02, 1), name="Label")
    p.add(M["black"], box(2.3, D - 0.9, 0.05, -3.05, cy, hi + 0.012, 0.02, 1), name="Label")
    p.add(M["ink"], text(f"{n}S", 1.5, -3.05, cy, hi + 0.04))
    p.add(M["inkd"], text(f"{n * 3.7:.1f}V", 1.35, 1.15, cy + 0.55, hi + 0.033, wide=4.6), text("5000mAh  25C", 0.62, 1.15, cy - 0.65, hi + 0.033, bold=False))
    p.add(M["ink"], text("LiPo BATTERY", 0.7, 2.9, cy - D / 2 - 0.004, 1.9, "front", wide=4.4), text(f"{n}S1P", 0.6, -3.6, cy - D / 2 - 0.004, 1.9, "front"))
    yb = cy + D / 2
    for i in range(n + 1):                             # the balance lead and its plug
        x = -4.4 + i * 0.26
        p.add(M["red" if i == 0 else "black"], tube(curve([(x, yb - 0.25, 2.4), (x, yb + 0.1, 2.5), (x, yb + 0.28, 1.9), (x, yb + 0.2, 1.3)], 6), 0.1, 8, 0), name="Balance")
    p.add(M["white"], box(0.5 + n * 0.28, 0.4, 0.75, -4.4 + n * 0.13, yb + 0.2, 1.1, 0.05, 2), name="Balance")
    for nm, m in (("pos", "red"), ("neg", "black")):
        q = math.copysign(0.6, p.pins[nm][0])
        p.add(M["rubber"], cyl(0.3, 0.16, q, 0.9, 1.55, "Y", 20, 0.03), name="Grommet")
        lead(p, nm, m, (q, 1.3, 1.55), (q, 0.8, 1.55), (p.pins[nm][0] * 0.9, 0.25, 1.35), r=0.2)
    return p


@builds("usbc")
def usbc(k):
    p = part(k)
    z, yc = 1.45, 1.35
    t = z + 0.2
    board = material("UsbC_Board", (0.012, 0.014, 0.018), 0, 0.36)
    p.add(board, slab(5.2, 4.4, z, t, 0, yc, 0.06, 2), name="Board")
    w, h, l = 3.5, 1.25, 2.9
    yb = yc + 2.2 + 0.35                              # the socket looks to the back, over the edge
    hull = lambda g: round_rect(w - g, h - g, (h - g) / 2 - 0.01, 0, 0, 8)                        # noqa: E731
    zc = t + h / 2
    q = bmesh.new()
    out, inn = hull(0), hull(0.24)
    rings = [[q.verts.new((a, b, d)) for a, b in pts] for pts, d in ((out, -l), (out, 0), (inn, 0), (inn, -1.9))]
    m = len(out)
    q.faces.new(rings[0][::-1])
    for a, b in zip(rings, rings[1:]):
        for i in range(m):
            q.faces.new((a[i], a[(i + 1) % m], b[(i + 1) % m], b[i]))
    q.faces.new(rings[3])
    bmesh.ops.recalc_face_normals(q, faces=q.faces)
    p.add(M["steel"], move(q, (0, yb, zc), rx=-90), name="USB-C")
    p.add(M["black"], box(2.3, 1.7, 0.24, 0, yb - 1.1, zc, 0.06, 2), name="USB-C")
    p.add(M["gold"], *[box(0.09, 0.9, 0.02, x, yb - 0.8, zc + 0.125) for x in off(12, 0.17)], name="USB-C")
    p.add(M["steel"], *[box(0.3, 0.6, 0.12, s * (w / 2 + 0.05), yb - a, t + 0.05, 0.03, 1) for s in (-1, 1) for a in (1.1, 2.4)], name="USB-C")
    for c in (("r", -1.7, 0.62, 90, {}), ("r", -1.15, 0.62, 90, {}), ("c", 1.25, 0.62, 90, {}), ("led", 1.9, 0.62, 90, dict(c="green")), ("sot23", 0, 0.75, 0, {})):
        comp(p, c[0], c[1], c[2], c[3], c[4], t)
    xs = [v[0] for v in p.pins.values()]
    header(p, xs, 0, z)
    joints(p, [(x, 0) for x in xs], t)
    p.add(M["ink"], text("GND", 0.26, p.pins["neg"][0], -0.5, t + 0.004), text("5V", 0.26, p.pins["pos"][0], -0.5, t + 0.004))
    return p


@builds("sla12")
def sla12(k):
    p = part(k)
    W, D, lo, hi = 6.6, 4.2, 0.3, 4.3
    cy = 1.35 + D / 2
    body = material("SLA_Case", (0.05, 0.053, 0.058), 0, 0.5)
    p.add(body, slab(W, D, lo, hi - 0.5, 0, cy, 0.14, 3), slab(W + 0.16, D + 0.16, hi - 0.6, hi, 0, cy, 0.12, 3), name="Case")
    p.add(M["slot"], box(W + 0.02, D + 0.02, 0.04, 0, cy, hi - 0.62), name="Case")
    p.add(material("SLA_Label", (0.02, 0.13, 0.42), 0, 0.38), box(5.4, 0.04, 2.3, 0, cy - D / 2 - 0.005, 2.05, 0.01, 1), name="Label")
    p.add(M["ink"], text("12V 7Ah", 0.95, 0, cy - D / 2 - 0.03, 2.35, "front"), text("SEALED LEAD-ACID BATTERY", 0.3, 0, cy - D / 2 - 0.03, 1.6, "front", bold=False))
    p.add(body, slab(W - 1.2, 1.2, hi - 0.02, hi + 0.1, 0, cy + 0.9, 0.05, 2), name="Case")
    p.add(M["slot"], *[box(0.8, 0.06, 0.012, x, cy + 0.9, hi + 0.101) for x in off(5, 1.05)], name="Case")
    for n, m, s in (("neg", "black", -1), ("pos", "red", 1)):
        x = s * 2.5
        yt = cy - 0.95
        p.add(M[m], slab(1.0, 0.95, hi - 0.02, hi + 0.14, x, yt, 0.06, 2), name="Terminals")
        p.add(M["tin"], box(0.5, 0.1, 0.85, x, yt, hi + 0.45, 0.02, 1), name="Terminals")
        p.add(M[m], box(0.66, 0.3, 0.62, x, yt, hi + 0.66, 0.08, 2), name="Terminals")
        p.add(M["ink"], text("+" if s > 0 else "-", 0.8, s * 1.55, yt, hi + 0.003))
        px = p.pins[n][0]
        lead(p, n, m, (x, yt, hi + 0.75), (x, yt - 0.1, hi + 1.35), (x * 0.86, 0.85, hi + 0.55), (x * 0.62, 0.55, 2.4), r=0.15)
    return p


@builds("wall12v")
def wall12v(k):
    p = part(k)
    y, lo = 4.2, 0.3
    body = material("PSU_Black", (0.022, 0.023, 0.026), 0, 0.38)
    p.add(body, slab(4.4, 5.4, lo, 2.7, 0, y, 0.45, 5), box(4.44, 5.44, 0.05, 0, y, 1.5, 0.02, 1), name="Case")
    p.add(M["light"], box(3.2, 3.0, 0.04, 0, y - 0.55, 2.7, 0.015, 1), name="Label")
    p.add(M["inkd"], text("AC ADAPTER", 0.38, 0, y + 0.45, 2.724), text("OUTPUT 12V 2A", 0.34, 0, y - 0.2, 2.724), text("INPUT 100-240V~", 0.24, 0, y - 0.75, 2.724, bold=False), text("CE   FC", 0.28, 0, y - 1.35, 2.724))
    p.add(M["nickel"], *[box(0.24, 1.9, 0.72, s * 0.75, y + 3.5, 1.55, 0.05, 2) for s in (-1, 1)], name="Prongs")
    p.add(body, slab(2.6, 0.3, 0.95, 2.15, 0, y + 2.72, 0.08, 2), name="Case")
    yf = y - 2.7
    p.add(M["rubber"], *[lathe([(0.2, 0), (0.34, 0.03), (0.34, 0.1), (0.2, 0.14)], 0, yf - 0.55 + i * 0.16, 1.15, "Y", 20, close=False) for i in range(3)], cyl(0.24, 0.75, 0, yf - 0.6, 1.15, "Y", 20), name="Relief")
    for n, m, q in (("neg", "black", -0.1), ("pos", "red", 0.1)):
        lead(p, n, m, (q, yf + 0.1, 1.15), (q, yf - 0.55, 1.15), (q * 5.5, 0.35, 1.18), r=0.13)
    return p


@builds("solar12")
def solar12(k):
    p = part(k)
    W, H = 7.2, 9.4
    tilt = math.radians(38)
    p.at = Matrix.Translation((0, 1.5, 0.42)) @ Matrix.Rotation(tilt, 4, "X")
    alu = material("Solar_Frame", (0.7, 0.71, 0.73), 1, 0.36)
    p.add(alu, *frame((W, H), (W - 0.5, H - 0.5), H / 2, 0.0, 0.42, r=0.05), name="Frame")
    p.add(M["white"], box(W - 0.45, H - 0.45, 0.1, 0, H / 2, 0.24), name="Back")
    nx, ny = 4, 9
    cw, ch = (W - 0.9) / nx, (H - 0.9) / ny
    for i in range(nx):
        for j in range(ny):
            x, yy = (i - (nx - 1) / 2) * cw, H / 2 + (j - (ny - 1) / 2) * ch
            c = 0.1
            a, b = cw / 2 - 0.04, ch / 2 - 0.04
            p.add(M["cell"], prism([(x - a + c, yy - b), (x + a - c, yy - b), (x + a, yy - b + c), (x + a, yy + b - c), (x + a - c, yy + b), (x - a + c, yy + b), (x - a, yy + b - c), (x - a, yy - b + c)], 0.28, 0.305), name="Cells")
    p.add(M["tin"], *[box(0.035, H - 1.0, 0.008, (i - (nx - 1) / 2) * cw + s * cw * 0.22, H / 2, 0.309) for i in range(nx) for s in (-1, 1)], name="Busbars")
    p.add(M["black"], box(1.9, 1.5, 0.5, 0, 1.4, -0.06, 0.08, 2), name="Junction")
    flat(p)
    top = Vector((0, 1.5 + H * 0.8 * math.cos(tilt), 0.42 + H * 0.8 * math.sin(tilt)))
    p.add(alu, *[tube([(s * 3.42, top.y, top.z + 0.05), (s * 3.42, top.y + 0.9, 0.35)], 0.15, 12, 0) for s in (-1, 1)], tube([(-3.42, top.y + 0.9, 0.42), (3.42, top.y + 0.9, 0.42)], 0.13, 12, 0), name="Stand")
    for n, m, q in (("neg", "black", -0.5), ("pos", "red", 0.5)):
        lead(p, n, m, (q, 2.75, 1.2), (q, 1.9, 0.35), (q * 1.4, 1.0, 0.45), r=0.13)
    return p


@builds("lifepo4")
def lifepo4(k):
    p = part(k)
    y, z, R, L = 2.2, 1.62, 1.3, 7.2
    blue = material("LiFePO4_Green", (0.01, 0.3, 0.16), 0, 0.3)
    p.add(blue, lathe([(0, -L / 2), (R - 0.1, -L / 2), (R, -L / 2 + 0.1), (R, L / 2 - 0.1), (R - 0.1, L / 2), (R - 0.35, L / 2), (R - 0.35, L / 2 - 0.05), (0, L / 2 - 0.05)], 0, y, z, "X", 60, close=False), name="Wrap")
    p.add(M["nickel"], cyl(0.55, 0.28, L / 2 - 0.1, y, z, "X", 32, 0.05), cyl(R - 0.3, 0.05, -L / 2 - 0.03, y, z, "X", 40), name="Caps")
    p.add(M["white"], lathe([(0.56, L / 2 - 0.06), (R - 0.3, L / 2 - 0.06), (R - 0.3, L / 2 - 0.02), (0.56, L / 2 - 0.02)], 0, y, z, "X", 44, close=False), name="Caps")
    cradle = [(y - 1.45, 0.3), (y + 1.45, 0.3), (y + 1.45, 1.1), (y + 1.22, 1.2), (y + 0.95, 0.75), (y + 0.5, 0.42), (y - 0.5, 0.42), (y - 0.95, 0.75), (y - 1.22, 1.2), (y - 1.45, 1.1)]
    for s in (-1, 1):
        p.add(M["black"], move(prism(cradle, s * 2.5 - 0.35, s * 2.5 + 0.35, 0.03, 1), rx=90, rz=90), name="Cradle")
    p.add(M["black"], slab(5.2, 0.9, 0.3, 0.42, 0, y, 0.02, 1), name="Cradle")
    p.add(M["ink"], text("LiFePO4", 0.72, -0.2, y - R - 0.003, z + 0.2, "front"), text("3.2V 6000mAh", 0.36, -0.2, y - R + 0.05, z - 0.42, "front", bold=False), text("+", 0.9, 2.75, y - R - 0.003, z, "front"), text("-", 0.9, -2.85, y - R - 0.003, z, "front"))
    for n, m, s in (("neg", "black", -1), ("pos", "red", 1)):
        xe = s * (L / 2 + (0.16 if s > 0 else 0.02))
        p.add(M["nickel"], box(0.08, 0.45, 0.45, xe, y, z, 0.02, 1), name="Caps")
        lead(p, n, m, (xe, y, z), (xe + s * 0.3, y - 0.3, z - 0.3), (xe + s * 0.15, y - 1.3, 0.7), (s * 2.6, 0.35, 0.5), (s * 1.5, 0.15, 0.7), r=0.13)
    return p


@builds("nimh_pack")
def nimh_pack(k):
    p = part(k)
    z, R, L = 1.15, 0.84, 7.4
    wrap = material("NiMH_Green", (0.01, 0.26, 0.12), 0, 0.3)
    y0 = 1.9
    for i in range(4):
        y = y0 + i * 1.66
        s = 1 if i % 2 else -1
        p.add(wrap, cyl(R, L, -L / 2, y, z, "X", 44, 0.08), name="Cells")
        p.add(M["nickel"], cyl(0.34, 0.2, s * (L / 2 + 0.05) - 0.1, y, z, "X", 24, 0.03), cyl(0.6, 0.04, -s * (L / 2 + 0.01) - 0.02, y, z, "X", 30), name="Caps")
        p.add(M["ink"], text("+", 0.7, s * 3.1, y, z + R + 0.003), text("-", 0.7, -s * 3.1, y, z + R + 0.003))
    for i, sx in ((0, 1), (1, -1), (2, 1)):            # nickel strips join the cells
        p.add(M["nickel"], box(0.05, 2.1, 0.42, sx * (L / 2 + 0.14), y0 + (i + 0.5) * 1.66, z, 0.01, 1), *[box(0.3, 0.3, 0.3, sx * (L / 2 + 0.02), y0 + (i + q) * 1.66, z, 0.02, 1) for q in (0, 1)], name="Strips")
    film = material("NiMH_Label", (0.86, 0.5, 0.01), 0, 0.34)
    p.add(film, *[lathe([(R + 0.012, -1.9), (R + 0.012, 1.9)], 0, y0 + i * 1.66, z, "X", 44, close=False) for i in range(4)], box(3.8, 3 * 1.66, 0.05, 0, y0 + 1.5 * 1.66, z + R - 0.01), box(3.8, 3 * 1.66, 0.05, 0, y0 + 1.5 * 1.66, z - R + 0.01), name="Label")
    p.add(M["inkd"], text("4.8V", 1.1, 0, y0 + 1.5 * 1.66 + 0.55, z + R + 0.02), text("NiMH 2000mAh", 0.5, 0, y0 + 1.5 * 1.66 - 0.5, z + R + 0.02, bold=False))
    for n, m in (("neg", "black"), ("pos", "red")):
        q = math.copysign(0.45, p.pins[n][0])
        lead(p, n, m, (q, y0 - 0.5, z - 0.3), (q, y0 - R - 0.2, z - 0.3), ((q + p.pins[n][0]) / 2, 0.4, 1.0), r=0.14)
    return p


@builds("powerbank")
def powerbank(k):
    p = part(k)
    W, D, lo, hi = 6.0, 9.0, 0.3, 1.9
    cy = 1.5 + D / 2
    yf = cy - D / 2
    body = material("PowerBank_Body", (0.03, 0.035, 0.045), 0.6, 0.36)
    p.add(body, slab(W, D, lo, hi, 0, cy, 0.5, 6), name="Body")
    p.add(M["gloss"], box(W - 1.3, 0.05, 1.05, 0, yf + 0.0, 1.1, 0.02, 1), name="Front")
    facing(p, yf - 0.02)
    p.add(M["steel"], *frame((1.75, 0.72), (1.55, 0.52), 1.1, -0.4, 0.05, -1.1, r=0.03), name="Ports")
    p.add(M["white"], box(1.4, 0.16, 0.1, -1.1, 1.2, 0.0, 0.01, 1), name="Ports")
    p.add(M["slot"], box(1.56, 0.53, 0.02, -1.1, 1.1, 0.01), name="Ports")
    p.add(M["steel"], *[prism(round_rect(1.16, 0.46, 0.22, 1.15, 1.1, 8), -0.3, 0.03)], name="Ports")
    p.add(M["slot"], prism(round_rect(0.98, 0.3, 0.14, 1.15, 1.1, 8), 0.0, 0.035), name="Ports")
    p.add(M["steel"], box(0.6, 0.07, 0.02, 1.15, 1.1, 0.035), name="Ports")
    flat(p)
    p.add(M["led_b"], *[cyl(0.09, 0.02, x, yf + 1.0, hi - 0.005, seg=16) for x in off(4, 0.38)], name="Lights")
    p.add(M["ink"], text("10000 mAh", 0.7, 0, cy + 0.6, hi + 0.002), text("USB-A  5V 2A    USB-C  5V 3A", 0.28, 0, cy - 0.35, hi + 0.002, bold=False))
    for n, m, q in (("neg", "black", -0.16), ("pos", "red", 0.16)):
        x = p.pins[n][0]
        lead(p, n, m, (-1.1 + q, yf + 0.05, 1.05), (-1.1 + q, yf - 0.95, 1.05), (x * 0.9 - 0.15, 0.25, 1.1), r=0.12)
    p.add(M["white"], box(1.35, 0.95, 0.42, -1.1, yf - 0.42, 1.05, 0.08, 2), name="Plug")
    return p


@builds("barreljack")
def barreljack(k):
    p = part(k)
    z, yf = 1.95, -1.5
    p.add(M["black"], slab(3.55, 4.4, 0.3, 2.3, 0, yf + 2.9, 0.08, 2), slab(3.55, 4.4, 2.2, 3.55, 0, yf + 2.9, 0.16, 3), name="Body")
    p.add(M["black"], lathe([(0, 1.3), (1.1, 1.3), (1.1, -0.1), (1.2, -0.2), (1.6, -0.2), (1.7, -0.1), (1.7, 1.3), (0, 1.3)], 0, yf, z, "Y", 52, close=False), slab(3.5, 1.0, 0.3, 1.9, 0, yf + 0.4, 0.08, 2), name="Body")
    p.add(M["slot"], cyl(1.1, 0.02, 0, yf + 1.24, z, "Y", 44), name="Body")
    p.add(M["nickel"], lathe([(0, 1.3), (0.24, 1.3), (0.24, 0.16), (0.14, 0.04), (0, 0.02)], 0, yf, z, "Y", 28, close=False), box(0.5, 1.0, 0.08, 0, yf + 0.75, z - 1.02, 0.02, 1), name="Pin")
    p.add(M["ink"], text("DC 5.5 x 2.1", 0.36, 0, yf + 3.5, 3.554), text("CENTER +", 0.3, 0, yf + 2.8, 3.554, bold=False))
    for n in p.pins:
        p.add(M["tin"], box(0.6, 0.14, 0.4, p.pins[n][0], 0, 0.45, 0.02, 1), pin(p.pins[n][0], 0, 0, 0.45, 0.24), name="Leads")
    return p
