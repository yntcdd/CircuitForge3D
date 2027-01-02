"""Makes the picture of tree bark in web/assets/backdrops, out of noise that repeats without a seam:  python tools/backdrops/bark.py"""
from pathlib import Path
import numpy as np
from PIL import Image

OUT, N = Path(__file__).resolve().parents[2] / 'web/assets/backdrops', 1024
r = np.random.default_rng(4)
fx, fy = np.meshgrid(np.fft.fftfreq(N) * N, np.fft.fftfreq(N) * N)


def noise(wx, wy, p=1.0):
    """smooth noise; wx, wy: how many waves fit in the picture across and up"""
    s = np.fft.fft2(r.normal(size=(N, N))) * np.exp(-((fx / wx) ** 2 + (fy / wy) ** 2) ** p)
    a = np.fft.ifft2(s).real
    return a / a.std()


def shift(a, dx, dy):
    y, x = np.mgrid[:N, :N]
    return a[(y + dy).astype(int) % N, (x + dx).astype(int) % N]


ridge = np.zeros((N, N))
for k, (wx, wy, w) in enumerate(((9, 2.2, 1.0), (18, 4, .6), (40, 10, .3))):
    n = shift(noise(wx, wy), noise(5, 5) * 14, noise(6, 6) * 26)
    ridge += w * (1 - np.abs(n) * 1.1).clip(-1, 1)
cracks = np.abs(shift(noise(5, 14), noise(9, 9) * 10, 0))
h = -ridge - .5 * np.exp(-(cracks / .09) ** 2) + .12 * noise(110, 70) + .08 * noise(220, 180)
h = (h - h.mean()) / h.std()
gx, gy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 1.5, (np.roll(h, 1, 0) - np.roll(h, -1, 0)) * 1.5
l = np.sqrt(gx ** 2 + gy ** 2 + 1)
nor = np.stack([-gx / l, -gy / l, 1 / l], 2) * .5 + .5
t = (.5 + h * .19).clip(.06, 1)[..., None]
col = np.array([.40, .32, .25]) * t * 1.5 + noise(4, 3)[..., None] * np.array([.016, .02, .01]) + noise(60, 50)[..., None] * .014
save = lambda a, n, q: Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).save(OUT / f'bark-{n}.webp', quality=q, method=6)
save(col, 'diff', 80); save(nor, 'nor', 80); save(np.repeat(.92 - t * .12, 3, 2), 'rough', 60)
lin = np.where(col < .04045, col / 12.92, ((col.clip(0, 1) + .055) / 1.055) ** 2.4)
print('mean colour', lin.mean((0, 1)).round(3))
