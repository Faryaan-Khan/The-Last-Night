"""A small, smooth copy of the sky and the far haze. Eight bits and WebP leave blocks in very dark gradients, so the page takes those parts from here.

Run after finish.py: python sky.py ../../public/a/
"""
import sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G
A = sys.argv[1]
W, H = 768, 379; LOW, SPAN = 20, 64
c = np.asarray(Image.open(A + 'city.webp').convert('RGB')).astype('f4'); d = np.asarray(Image.open(A + 'depth.webp').convert('L').resize((c.shape[1], c.shape[0]), 0)).astype('f4') / 255
m = (d > .80) & (c.max(2) < LOW + SPAN - 4)
# average whole cells first: thousands of slightly wrong pixels make one precise one
ys = np.linspace(0, c.shape[0], H + 1).astype(int); xs = np.linspace(0, c.shape[1], W + 1).astype(int)
def cells(a): return np.add.reduceat(np.add.reduceat(a, ys[:-1], 0), xs[:-1], 1)
n = cells(m.astype('f4')); s = np.dstack([cells(c[..., k] * m) for k in range(3)]); out = np.zeros_like(s); got = np.zeros((H, W), 'f4')
for q in (3, 9, 30, 90, 260):  # close to a building the near sky is missing, so look further away
    w = G(n, (q, q)); v = np.dstack([G(s[..., k], (q, q)) for k in range(3)]) / np.maximum(w, 1e-4)[..., None]; k = np.clip(w / 3, 0, 1) * (1 - got); out += v * k[..., None]; got += k
out /= np.maximum(got, 1e-4)[..., None]
r = np.random.default_rng(1).random((H, W, 1)); Image.fromarray(((out - LOW) / SPAN * 255 + r).clip(0, 255).astype('u1')).save(A + 'sky.webp', lossless=True, method=6)
