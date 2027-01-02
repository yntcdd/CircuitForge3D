"""Draws the pictures the 3D parts wear: circuit boards, breadboard print, labels, leather grain.

Run with ordinary Python (needs Pillow and numpy) before remodel_parts.py:
    python blender/part_art.py            all pictures
    python blender/part_art.py nano rfid  only some
"""
import math
import os
import random
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from part_boards import BOARDS, INK, pads  # noqa: E402

OUT = os.path.join(HERE, "textures")
os.makedirs(OUT, exist_ok=True)
FONTS = "C:/Windows/Fonts/"
SILK = (236, 240, 240)
GOLD = (214, 176, 92)
TIN = (196, 200, 204)


def font(size, name="arialbd.ttf"):
    return ImageFont.truetype(FONTS + name, max(6, int(size)))


def mul(c, k):
    return tuple(max(0, min(255, int(v * k))) for v in c)


def words(im, text, x, y, size, colour, turn=0, name="arialbd.ttf"):
    """text centred on a spot, turned counter-clockwise"""
    f = font(size, name)
    l, t, r, b = f.getbbox(text)
    tile = Image.new("L", (r - l + 8, b - t + 8), 0)
    ImageDraw.Draw(tile).text((4 - l, 4 - t), text, font=f, fill=255)
    if turn:
        tile = tile.rotate(turn, expand=True, resample=Image.BICUBIC)
    im.paste(Image.new("RGB", tile.size, colour), (int(x - tile.width / 2), int(y - tile.height / 2)), tile)


def board(key, b):
    S = 96 if b["w"] < 9 else 72 if b["w"] < 18 else 62
    W, H = int(b["w"] * S), int(b["d"] * S)
    X = lambda x: (x - b["cx"] + b["w"] / 2) * S
    Y = lambda y: (b["cy"] + b["d"] / 2 - y) * S
    base = INK[b["ink"]]
    dark = b["ink"] == "black"
    rnd = random.Random(key)
    im = Image.new("RGB", (W, H), base)
    d = ImageDraw.Draw(im)
    gap, track = mul(base, 0.72 if not dark else 0.62), mul(base, 1.22) if not dark else (48, 52, 58)

    spots = []                                      # every pad: (x, y, owner)
    drawn = []
    for i, (kind, x, y, turn, o) in enumerate(b["comps"]):
        ps, box = pads(kind, o)
        a = math.radians(turn)
        ca, sa = math.cos(a), math.sin(a)
        for px, py, w, h in ps:
            cx, cy = x + px * ca - py * sa, y + px * sa + py * ca
            spots.append((cx, cy, i))
            drawn.append((cx, cy, w, h, turn))
        if box:
            drawn.append((x, y, box[0], box[1], turn, "box"))
    for x, y, n in b["pins"]:
        spots.append((x, y, "pin" + n + str(x)))

    if b.get("copper", True) and len(spots) > 2:
        lines = []
        for s in spots:
            near = sorted((q for q in spots if q[2] != s[2]), key=lambda q: math.hypot(q[0] - s[0], q[1] - s[1]))[:9]
            if near:
                q = rnd.choice(near)
                dx, dy = q[0] - s[0], q[1] - s[1]
                m = min(abs(dx), abs(dy))
                mid = (s[0] + math.copysign(m, dx), s[1] + math.copysign(m, dy)) if rnd.random() < 0.5 else (q[0] - math.copysign(m, dx), q[1] - math.copysign(m, dy))
                lines.append([s[:2], mid, q[:2]])
        thick = max(3, S * 0.055)
        for col, w in ((gap, thick * 2.3), (track, thick)):
            for ln in lines:
                pts = [(X(x), Y(y)) for x, y in ln]
                d.line(pts, fill=col, width=int(w), joint="curve")
        for _ in range(int(b["w"] * b["d"] * 0.55)):    # little plated holes between the layers
            x, y = b["cx"] + (rnd.random() - 0.5) * (b["w"] - 0.5), b["cy"] + (rnd.random() - 0.5) * (b["d"] - 0.5)
            r = S * 0.07
            d.ellipse([X(x) - r, Y(y) - r, X(x) + r, Y(y) + r], fill=mul(track, 1.12))
            d.ellipse([X(x) - r * .45, Y(y) - r * .45, X(x) + r * .45, Y(y) + r * .45], fill=mul(base, 0.35))

    art = b.get("art")
    if art == "touch":
        d.rounded_rectangle([X(-1.95), Y(-0.45), X(1.95), Y(-1.55)], S * 0.3, fill=GOLD)
        d.rounded_rectangle([X(-1.8), Y(-0.6), X(1.8), Y(-1.4)], S * 0.2, fill=mul(GOLD, 0.92))
        for i in range(9):
            x = -1.5 + i * 0.375
            d.line([(X(x), Y(-0.62 - (0.22 if i % 2 else 0))), (X(x), Y(-1.38 + (0 if i % 2 else 0.22)))], fill=base, width=int(S * 0.07))
    if art == "coil":
        for k in range(4):
            q = 0.16 + k * 0.17
            d.rounded_rectangle([X(-4.2 + q), Y(-0.38 - k * 0.12), X(4.2 - q), Y(-2.85 + q)], S * 0.35, outline=GOLD, width=int(S * 0.075))
    if art == "antenna":
        x0, y0, x1, y1 = b["ant"]
        n = 6
        pts = []
        for i in range(n):
            x = x0 + (x1 - x0) * i / (n - 1)
            pts += [(X(x), Y(y0 if i % 2 else y1)), (X(x), Y(y1 if i % 2 else y0))]
        d.line(pts, fill=GOLD, width=int(S * 0.11), joint="curve")
    if art == "neo":
        for i in range(8):
            x = -4.62 + i * 1.32
            d.rectangle([X(x - .5), Y(.62), X(x + .5), Y(-.62)], outline=SILK, width=3)
        for x in (-5.02, 5.02):
            for y in (-0.55, 0, 0.55):
                d.rounded_rectangle([X(x) - S * .17, Y(y) - S * .15, X(x) + S * .17, Y(y) + S * .15], S * .08, fill=GOLD)

    for e in drawn:                                  # pads and printed boxes, turned with their component
        x, y, w, h, turn = e[:5]
        a = math.radians(turn)
        pts = [(X(x + px * math.cos(a) - py * math.sin(a)), Y(y + px * math.sin(a) + py * math.cos(a)))
               for px, py in ((-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2))]
        if len(e) == 6:
            d.line(pts + [pts[0]], fill=SILK, width=max(2, int(S * 0.03)))
        else:
            d.polygon(pts, fill=TIN)
    for x, y, r in b["holes"]:
        for q, c in ((r * 1.65, GOLD), (r, (18, 16, 14))):
            d.ellipse([X(x) - q * S, Y(y) - q * S, X(x) + q * S, Y(y) + q * S], fill=c)
    slim = b["w"] in (14.3, 12.8, 13.06)
    for i, (x, y, n) in enumerate(b["pins"]):
        r = 0.27 * S
        if b.get("castellated"):
            d.rectangle([X(x) - r, min(Y(y), Y(math.copysign(b["d"] / 2, y))) - r * .2, X(x) + r, max(Y(y), Y(math.copysign(b["d"] / 2, y))) + r * .2], fill=GOLD)
        (d.rectangle if i == 0 and not b.get("castellated") else d.ellipse)([X(x) - r, Y(y) - r, X(x) + r, Y(y) + r], fill=GOLD)
        d.ellipse([X(x) - r * .5, Y(y) - r * .5, X(x) + r * .5, Y(y) + r * .5], fill=(24, 20, 16))
        if b["names"] and n:
            off = b["names"] if (y <= 0.4 and not (b["w"] < 10 and not slim and y == 0)) else -b["names"]
            if not slim and b["w"] < 13 and y == 0:
                off = b["names"]
            sz = b.get("name_size", 0.27) * S
            words(im, n, X(x), Y(y + off), min(sz, 0.95 * S / max(2, len(n)) * 1.55), SILK)
    for s in b["silk"]:
        words(im, s[0], X(s[1]), Y(s[2]), s[3] * S * 1.3, SILK, s[4] if len(s) > 4 else 0)
    im = im.filter(ImageFilter.GaussianBlur(0.5))
    im.save(f"{OUT}/pcb_{key}.png")


def breadboard(name, cols, half_w, half_d, rails, numbers, S=56):
    """row letters, column numbers and the red and blue lines, printed on ivory plastic, to be read with column 1 at the top"""
    W, H = int(half_w * 2 * S), int(half_d * 2 * S)
    X, Y = (lambda x: (x + half_w) * S), (lambda y: (half_d - y) * S)
    im = Image.new("RGB", (W, H), (240, 238, 230))
    d = ImageDraw.Draw(im)
    grey = (92, 94, 98)
    for k, y in zip("abcdefghij", (-5.5, -4.5, -3.5, -2.5, -1.5, 1.5, 2.5, 3.5, 4.5, 5.5)):
        for sx in (-1, 1):
            words(im, k, X(sx * (half_w - 0.72)), Y(y), 0.66 * S, grey, 90, "arial.ttf")
    for n, x in numbers:
        for sy in (-1, 1):
            words(im, str(n), X(x), Y(sy * 6.2), 0.56 * S, grey, 90, "arial.ttf")
    if rails:
        red, blue = (206, 44, 40), (38, 78, 190)
        # from the front to the back: +, -, a to e, f to j, +, - . Each line runs on the outside of its pair of rails
        for y, line, c, t in ((-8.5, -9.07, red, "+"), (-7.5, -6.95, blue, "\u2212"), (7.5, 6.95, red, "+"), (8.5, 9.07, blue, "\u2212")):
            d.line([(X(-half_w + 1.25), Y(line)), (X(half_w - 1.25), Y(line))], fill=c, width=int(S * 0.12))
            y += (line - y) * 0.4
            for sx in (-1, 1):
                x, y_, l, w = X(sx * (half_w - 0.72)), Y(y), 0.4 * S, 0.1 * S      # thick bars, to be read from far away
                d.rectangle([x - w, y_ - l, x + w, y_ + l], fill=c)
                if t == "+":      # the print is turned a quarter round
                    d.rectangle([x - w, y_ - l, x + w, y_ + l], fill=c)
    im.save(f"{OUT}/{name}.png")


def grain(n=512, cells=900, seed=4):
    """soft leather: pebbles from the distance to scattered points, turned into a normal map"""
    rng = np.random.default_rng(seed)
    p = rng.random((cells, 2)) * n
    yy, xx = np.mgrid[0:n, 0:n]
    best = np.full((n, n), 1e9)
    second = np.full((n, n), 1e9)
    for px, py in p:
        dx = np.abs(xx - px)
        dx = np.minimum(dx, n - dx)
        dy = np.abs(yy - py)
        dy = np.minimum(dy, n - dy)
        q = np.hypot(dx, dy)
        second = np.where(q < best, best, np.minimum(second, q))
        best = np.minimum(best, q)
    h = np.clip((second - best) / 7, 0, 1) ** 0.6
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 1.6
    gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 1.6
    k = 1 / np.sqrt(gx ** 2 + gy ** 2 + 1)
    Image.fromarray((np.dstack([-gx * k, gy * k, k]) * 127.5 + 127.5).astype("uint8")).save(f"{OUT}/leather_normal.png")
    c = 20 + 20 * h
    Image.fromarray(np.dstack([c, c, c * 1.04]).astype("uint8")).save(f"{OUT}/leather.png")


def labels():
    # the wrap around a 9 V battery: starts at the middle of the left side and goes round the front
    W, H = 2048, 1100
    im = Image.new("RGB", (W, H), (24, 25, 28))
    d = ImageDraw.Draw(im)
    for y in range(int(H * 0.30), H):
        k = 1 - 0.13 * abs((y / H - 0.65) / 0.35)
        d.line([(0, y), (W, y)], fill=mul((246, 194, 32), k))
    d.rectangle([0, H * 0.285, W, H * 0.30], fill=(238, 238, 232))
    d.rectangle([0, H * 0.93, W, H], fill=(24, 25, 28))
    for cx in (W * 0.25, W * 0.75):
        words(im, "9V", cx, H * 0.55, 330, (22, 22, 24))
        words(im, "ALKALINE BATTERY", cx, H * 0.75, 56, (22, 22, 24))
        words(im, "6LR61   9 VOLT   550 mAh", cx, H * 0.83, 34, (60, 48, 14))
        words(im, "HEAVY DUTY", cx, H * 0.15, 74, (246, 194, 32))
        words(im, "+", cx + 180, H * 0.055, 80, (238, 238, 232))
        words(im, "\u2212", cx - 180, H * 0.055, 80, (238, 238, 232))
    for cx in (0, W * 0.5, W):
        for i, t in enumerate(("DO NOT RECHARGE", "DO NOT SHORT", "KEEP AWAY", "FROM FIRE")):
            words(im, t, cx, H * (0.45 + i * 0.05), 30, (60, 48, 14))
    im.save(f"{OUT}/battery_wrap.png")

    # one AA cell, wrapped round (left edge at the back)
    W, H = 1024, 512
    im = Image.new("RGB", (W, H), (31, 90, 158))
    d = ImageDraw.Draw(im)
    d.rectangle([W * 0.68, 0, W, H], fill=(201, 206, 212))
    d.rectangle([W * 0.665, 0, W * 0.68, H], fill=(238, 238, 232))
    for k in (0.25, 0.75):
        words(im, "AA", W * 0.42, H * k, 150, (244, 244, 240))
        words(im, "1.5V  LR6", W * 0.16, H * k, 40, (244, 244, 240))
        words(im, "+", W * 0.9, H * k, 110, (28, 29, 33))
    im.save(f"{OUT}/aa_wrap.png")

    # sleeve of an electrolytic capacitor: u runs round, the minus stripe sits on the left leg's side
    W, H = 1024, 640
    im = Image.new("RGB", (W, H), (26, 42, 92))
    d = ImageDraw.Draw(im)
    d.rectangle([-W * 0.09, 0, W * 0.09, H], fill=(196, 206, 222))
    d.rectangle([W * 0.91, 0, W, H], fill=(196, 206, 222))
    for i in range(4):
        y = H * (0.16 + i * 0.23)
        d.rounded_rectangle([-W * 0.03, y - 34, W * 0.03, y + 34], 8, fill=(26, 42, 92))
        d.rounded_rectangle([W * 0.97, y - 34, W * 1.03, y + 34], 8, fill=(26, 42, 92))
    for cx in (0.27, 0.70):
        words(im, "100\u00b5F", W * cx, H * 0.34, 92, (222, 228, 238), 0)
        words(im, "25V", W * cx, H * 0.52, 92, (222, 228, 238), 0)
        words(im, "105\u00b0C", W * cx, H * 0.72, 48, (222, 228, 238), 0)
    im.save(f"{OUT}/cap_sleeve.png")

    # woven wire mesh over the ultrasonic sensor
    n = 256
    im = Image.new("RGB", (n, n), (34, 36, 40))
    d = ImageDraw.Draw(im)
    for i in range(0, n, 16):
        d.line([(i, 0), (i, n)], fill=(150, 154, 160), width=5)
        d.line([(0, i), (n, i)], fill=(178, 182, 188), width=5)
    im.save(f"{OUT}/mesh.png")

    # the 28BYJ and micro servo stickers are plain text in 3D; the keypad is one printed sheet
    S = 72
    W, H = int(7.7 * S), int(6.6 * S)
    im = Image.new("RGB", (W, H), (30, 32, 37))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([S * .12, S * .12, W - S * .12, H - S * .12], S * .2, outline=(196, 200, 206), width=4)
    for r, line in enumerate(("123A", "456B", "789C", "*0#D")):
        for c, t in enumerate(line):
            x, y = (0.5 + (c + 0.5) * 6.7 / 4) * S, (0.4 + (r + 0.5) * 5.8 / 4) * S
            col = (196, 44, 40) if c == 3 or t in "*#" else (38, 92, 176)
            d.rounded_rectangle([x - .64 * S, y - .55 * S, x + .64 * S, y + .55 * S], S * .16, fill=col, outline=(226, 230, 234), width=3)
            words(im, t, x, y + (8 if t == "*" else 0), S * 0.72, (244, 246, 248))
    im.save(f"{OUT}/keypad.png")


if __name__ == "__main__":
    want = sys.argv[1:]
    for key, b in BOARDS.items():
        if not want or key in want:
            board(key, b)
    if not want or "other" in want:
        col = lambda c: -29.5 + c
        nums = [(n, col(n - 1)) for n in [1] + list(range(5, 61, 5))]
        breadboard("bb_full", range(60), 31, 10.5, True, nums)
        breadboard("bb_half", range(30), 16, 10.6, True, [(n, -14.5 + n - 1) for n in range(1, 31)], 64)
        breadboard("bb_mini", range(17), 10, 6.5, False, [], 64)
        grain()
        labels()
    print("pictures:", len(os.listdir(OUT)), sum(os.path.getsize(f"{OUT}/{f}") for f in os.listdir(OUT)) // 1024, "KB")
