"""A tiny template-matching character reader for the short labels on circuit diagrams.

The OCR built into Windows reads sentences well but often skips short, isolated labels
like "4A", "V+" or "2Ω". This reader handles exactly those: it renders every character
diagrams use (digits, V, A, Ω, k, m, µ, F, +, - ...) in the fonts installed on this PC,
then compares each ink blob in a label with those pictures and picks the closest one.

Plain image comparison: no AI model, no network, no tokens.
Needs Pillow (pip install pillow) to draw the reference letters; without it, it reads nothing.
"""
import os

import cv2
import numpy as np

CHARS = "0123456789VAΩkKMmuµFRCLDSIW+-nopt"
FONT_DIR = os.path.join(os.environ.get("WINDIR", r"C:\Windows"), "Fonts")
FONTS = ["times.ttf", "timesbd.ttf", "timesi.ttf", "timesbi.ttf", "arial.ttf", "arialbd.ttf", "ariali.ttf",
         "calibri.ttf", "calibrib.ttf", "cambria.ttc", "cambriai.ttf", "cambriab.ttf", "segoeui.ttf",
         "cour.ttf", "courbd.ttf", "verdana.ttf", "georgia.ttf", "tahoma.ttf"]
# On Linux (e.g. a Google Cloud server) there are no Windows fonts: Liberation has the same letter shapes
# as Times, Arial and Courier, and DejaVu is a common fallback (apt: fonts-liberation fonts-dejavu-core).
LINUX_FONTS = [
    "/usr/share/fonts/truetype/liberation/" + f for f in (
        "LiberationSerif-Regular.ttf", "LiberationSerif-Bold.ttf", "LiberationSerif-Italic.ttf", "LiberationSerif-BoldItalic.ttf",
        "LiberationSans-Regular.ttf", "LiberationSans-Bold.ttf", "LiberationSans-Italic.ttf",
        "LiberationMono-Regular.ttf", "LiberationMono-Bold.ttf")
] + ["/usr/share/fonts/truetype/dejavu/" + f for f in ("DejaVuSans.ttf", "DejaVuSans-Bold.ttf", "DejaVuSerif.ttf")]


def _font_paths():
    return [os.path.join(FONT_DIR, name) for name in FONTS] + LINUX_FONTS
N = 24                       # templates are compared at N x N pixels
_TEMPLATES = None


def _norm(mask):
    """Tight crop, fit into an N x N square keeping the shape, blur a little for tolerance."""
    ys, xs = np.nonzero(mask)
    if len(xs) == 0:
        return None
    m = mask[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    h, w = m.shape
    s = (N - 2) / max(h, w)
    m = cv2.resize(m, (max(1, round(w * s)), max(1, round(h * s))), interpolation=cv2.INTER_AREA)
    out = np.zeros((N, N), np.float32)
    y0, x0 = (N - m.shape[0]) // 2, (N - m.shape[1]) // 2
    out[y0:y0 + m.shape[0], x0:x0 + m.shape[1]] = m / 255.0
    return cv2.GaussianBlur(out, (3, 3), 0)


def _holes(mask):
    cnts, hier = cv2.findContours(mask, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_SIMPLE)
    if hier is None:
        return 0
    return sum(1 for i, c in enumerate(cnts) if hier[0][i][3] != -1 and cv2.contourArea(c) >= max(3, 0.01 * mask.size))


def _templates():
    global _TEMPLATES
    if _TEMPLATES is not None:
        return _TEMPLATES
    _TEMPLATES = []
    try:
        from PIL import Image, ImageDraw, ImageFont
    except ImportError:
        return _TEMPLATES
    for path in _font_paths():
        if not os.path.isfile(path):
            continue
        try:
            font = ImageFont.truetype(path, 64)
        except OSError:
            continue
        for ch in CHARS:
            img = Image.new("L", (110, 110), 0)
            ImageDraw.Draw(img).text((20, 10), ch, fill=255, font=font)
            a = np.array(img)
            a = (a > 110).astype(np.uint8) * 255
            n, lab, st, _ = cv2.connectedComponentsWithStats(a, connectivity=8)
            if n < 2:
                continue
            ys, xs = np.nonzero(a)
            h, w = ys.max() - ys.min() + 1, xs.max() - xs.min() + 1
            crop = a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
            _TEMPLATES.append({"ch": ch, "img": _norm(a), "aspect": w / h, "holes": _holes(crop),
                               "parts": n - 1})
    return _TEMPLATES


def _segments(bw_crop):
    """Letters in a label, left to right: ink blobs, merging pieces stacked above each other (i, =, %)."""
    n, lab, st, _ = cv2.connectedComponentsWithStats(bw_crop, connectivity=8)
    items = [[int(v) for v in st[i]] + [i] for i in range(1, n) if st[i][4] >= 4]
    items.sort(key=lambda r: r[0])
    groups = []
    for it in items:
        x, y, w, h, area, i = it
        g = groups[-1] if groups else None
        if g:
            gx0, gx1 = g["x0"], g["x1"]
            overlap = min(gx1, x + w) - max(gx0, x)
            if overlap > 0.5 * min(w, gx1 - gx0):
                g["x0"], g["x1"] = min(gx0, x), max(gx1, x + w)
                g["y0"], g["y1"] = min(g["y0"], y), max(g["y1"], y + h)
                g["ids"].append(i)
                continue
        groups.append({"x0": x, "x1": x + w, "y0": y, "y1": y + h, "ids": [i]})
    out = []
    for g in groups:
        m = np.isin(lab[g["y0"]:g["y1"], g["x0"]:g["x1"]], g["ids"]).astype(np.uint8) * 255
        out.append((g["x0"], g["y0"], g["x1"] - g["x0"], g["y1"] - g["y0"], m, len(g["ids"])))
    return out


def classify(mask, parts=1, line_h=None):
    """Best matching character for one letter's ink, or '' if nothing is close."""
    h, w = mask.shape
    if line_h and h < 0.32 * line_h:
        if w >= 1.8 * h:
            return "-"
        return "."
    temps = _templates()
    if not temps:
        return ""
    g = _norm(mask)
    if g is None:
        return ""
    aspect, holes = w / h, _holes(mask)
    best, best_d = "", 1e9
    for t in temps:
        d = float(np.mean(np.abs(g - t["img"])))
        d += 0.08 * abs(np.log(aspect / t["aspect"]))
        d += 0.06 * abs(holes - t["holes"])
        if d < best_d:
            best, best_d = t["ch"], d
    return best if best_d < 0.32 else ""


def read_label(bw, box, gray=None):
    """Read the short label inside box (x, y, w, h) of the ink image bw.

    With the grey picture, the label gets its own threshold: thin serifs that the
    page-wide threshold broke apart stay joined.
    """
    x, y, w, h = (int(round(v)) for v in box)
    crop = bw[max(0, y - 2):y + h + 3, max(0, x - 2):x + w + 3]
    if crop.size == 0:
        return ""
    if gray is not None:
        g = gray[max(0, y - 2):y + h + 3, max(0, x - 2):x + w + 3]
        if g.size and int(g.max()) - int(g.min()) > 60:
            crop = cv2.threshold(g, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU)[1]
    segs = _segments(crop)
    if not segs:
        return ""
    line_h = max(s[3] for s in segs)
    return "".join(classify(m, parts, line_h) for (_, _, _, _, m, parts) in segs)
