"""Give the photographed figure a body: how far every point of him stands out, which way it faces and how much light the folds let in.

Run after figure.py: python body.py <folder with man.webp> [check.jpg]. Writes man-shape.webp (facing right, facing up, openness to the room)
and man-rim.webp (openness to the left, openness to the right, how far it stands out).
Lengths are picture dots of man.webp. The folds were traced by eye from the photograph: outer edge, valley, crest and inner edge of each half of the cape.
"""
import sys, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G, distance_transform_edt as DT, map_coordinates
out = sys.argv[1]; m = np.asarray(Image.open(out + 'man.webp').convert('RGBA')).astype('f4') / 255; al = m[..., 3]; h, w = al.shape; lum = m[..., :3].mean(-1) / np.maximum(al, .05)
Y, X = np.mgrid[0:h, 0:w].astype('f4'); y1 = np.arange(h); at = lambda *p: np.interp(y1, [a for _, a in p], [b for b, _ in p])[:, None]; ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
solid = al > .5; L = np.where(solid.any(1), solid.argmax(1), 0)[:, None].astype('f4'); R = np.where(solid.any(1), w - 1 - solid[:, ::-1].argmax(1), 0)[:, None].astype('f4'); L, R = G(L, (6, 0)), G(R, (6, 0))
# valleys and inner edges of the cape, left and right: (x, y)
BL = at((330, 260), (336, 330), (325, 500), (310, 650), (297, 800), (285, 950), (262, 1100), (225, 1200), (185, 1290), (150, 1400)); DL = at((420, 215), (400, 270), (386, 330), (383, 500), (378, 700), (368, 850), (358, 950), (338, 1100), (318, 1200), (295, 1300), (270, 1400))
BR = at((640, 260), (636, 330), (640, 450), (655, 600), (675, 750), (695, 880), (725, 1000), (765, 1130), (810, 1230), (880, 1320), (930, 1400)); DR = at((552, 215), (565, 250), (580, 320), (583, 450), (592, 650), (597, 800), (603, 950), (625, 1100), (655, 1200), (720, 1300), (780, 1400))
deep = at((0, 170), (52, 200), (88, 260), (112, 400), (118, 700), (135, 1000), (165, 1300), (150, 1400)); xc = (L + R) / 2; W = np.maximum((R - L) / 2, 20); u = np.clip(np.abs(X - xc) / W, 0, 1)
z = deep * np.sqrt(np.clip(1 - u ** 2.3, 0, 1)); grow = at((0, 230), (.45, 330), (.8, 600), (1.2, 900), (1.6, 1200), (1.0, 1380))
bump = lambda c, s: np.exp(-((X - c) / s) ** 2)
for B, D, E in ((BL, DL, L), (BR, DR, R)):
    wide = np.abs(D - B); z += grow * (-24 * bump(B, wide * .30 + 6) + 15 * bump((B + D) / 2, wide * .34 + 6) + 9 * bump((B + E) / 2, np.abs(B - E) * .32 + 5))
inside = ss(DL - 5, DL + 9, X) * (1 - ss(DR - 9, DR + 5, X)); hem = ss(724, 733, Y); rec = at((0, 200), (10, 260), (22, 330), (30, 500), (38, 720), (60, 760), (72, 1000), (92, 1200), (110, 1400))
z -= inside * rec * (1 - .15 * hem)
# two trouser legs, each a tube of its own
gap = at((488, 730), (489, 1000), (487, 1200), (487, 1400)); legs = inside * hem
for a, b in ((DL, gap), (gap, DR)):
    c = (a + b) / 2; r = np.abs(b - a) / 2 + 2; z += legs * np.where((X >= a) & (X < b), 46 * np.sqrt(np.clip(1 - ((X - c) / r) ** 2, 0, 1)) - 26, 0)
# collar stands off the neck; head, hair and neck
z += 9 * ss(178, 186, Y) * (1 - ss(204, 212, Y)) * (np.abs(X - 487) < 75)
head = 78 * np.sqrt(np.clip(1 - ((X - 487) / 84) ** 2 - ((Y - 92) / 96) ** 2, 0, 1)) + 8; neck = 44 * np.sqrt(np.clip(1 - ((X - 487) / 50) ** 2, 0, 1)) + 2
top = 1 - ss(182, 198, Y); hair = ((m[..., 0] - m[..., 2]) / np.maximum(al, .05) < .12) & (Y < 215); hairy = G(hair.astype('f4'), 2); z = z * (1 - top) + top * np.maximum(head * hairy, neck)
z = G(z, 2.2)
# the photograph's own light, soft from both sides, tells the small folds: what is dark lies deep
f = np.where(solid, lum, 0); k = G(solid.astype('f4'), 5) + 1e-3; lo = lambda s: G(f, s) / np.maximum(G(solid.astype('f4'), s), 1e-3)
isl = solid & ~hair & (Y > 180); c0 = np.log(lo(1.6) + .02) - np.log(lo(16) + .02); c1 = np.log(lo(6) + .02) - np.log(lo(40) + .02); fine = np.clip(c0, -.8, .8) * 5 + np.clip(c1, -.8, .8) * 9; fine *= G(isl.astype('f4'), 3)
strands = np.clip(np.log(lo(1.1) + .02) - np.log(lo(9) + .02), -1.2, 1.2) * 6 * hairy * (Y < 230); z2 = z + G(fine, 1.) + strands
sd = DT(solid); s = z2; gx = np.gradient(G(s, 1.1), axis=1); gy = np.gradient(G(s, 1.1), axis=0); n = np.dstack([-gx, gy, np.ones_like(gx)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
# openness: how much of the half circle above each point is free in sixteen directions, looking up to 26 cm away
q = 4; zs = G(np.where(solid, z2, 0), 1.5)[::q, ::q]; ok = solid[::q, ::q]; yy, xx = np.mgrid[0:zs.shape[0], 0:zs.shape[1]].astype('f4'); hor = []
for a in np.arange(16) / 16 * 2 * np.pi:
    t = np.zeros_like(zs)
    for r in (1, 2, 3, 5, 8, 12, 17, 24, 33, 46): v = map_coordinates(zs, [yy - np.sin(a) * r, xx + np.cos(a) * r], order=1, mode='constant', cval=-400); t = np.maximum(t, (v - zs) / (r * q))
    hor.append(1 - np.sin(np.arctan(t)))
hor = np.array(hor); cos = np.cos(np.arange(16) / 16 * 2 * np.pi); side = lambda s: (hor * np.clip(s * cos, 0, 1)[:, None, None]).sum(0) / np.clip(s * cos, 0, 1).sum()
big = lambda a: np.asarray(Image.fromarray(G(a, .6).astype('f4')).resize((w, h), Image.BICUBIC)).clip(0, 1)
ao, left, right = big(hor.mean(0)), big(side(-1)), big(side(1)); near = DT(~solid, return_distances=False, return_indices=True); fill = lambda a: a[near[0], near[1]] # nothing may bleed in from outside the outline
save = lambda c, f, size=None: (lambda im: (im.resize(size, Image.LANCZOS) if size else im).save(out + f, quality=93, method=6))(Image.fromarray((np.dstack(c).clip(0, 1) * 255).round().astype('u1')))
save([fill(n[..., 0]) * .5 + .5, fill(n[..., 1]) * .5 + .5, fill(ao)], 'man-shape.webp'); Z = (fill(z) + 70) / 256; save([fill(left), fill(right), Z], 'man-rim.webp', (w // 2, h // 2)); print('stands out', z[solid].min(), z[solid].max())
if len(sys.argv) > 2:
    l1 = np.clip(n @ np.array([-.8, .3, .5]), 0, 1) * left; l2 = np.clip(n @ np.array([.8, .3, .5]), 0, 1) * right; v = np.hstack([z / z.max(), ao, l1, l2]) * np.tile(al, 4); Image.fromarray((v.clip(0, 1) * 255).astype('u1')).resize((2000, int(2000 * h / w / 4))).save(sys.argv[2])
