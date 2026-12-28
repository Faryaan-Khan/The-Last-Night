"""Turn the renders of frame.py and file.py into web pictures. First python look.py on the renders, then: python pack-keep.py <folder with the .exr files> <public/b>"""
import json, os, sys
import numpy as np
from PIL import Image
from look import look
from scipy.ndimage import binary_dilation, label, map_coordinates, median_filter
D, OUT = sys.argv[1], sys.argv[2] + '/'; meta = {}
load = lambda n: look(f'{D}/{n}.exr')
def code(c, s): return Image.fromarray((np.sqrt(np.clip(c / s, 0, 1)) * 255 + .5).astype('u1'))
def fit(im, w): return im if im.width <= w else im.resize((w, round(w * im.height / im.width)), Image.LANCZOS)
def save(im, n, small=0, q=88):
    im.save(OUT + n + '.webp', quality=q, method=6); print(n, im.size)
    if small: fit(im, small).save(OUT + n + '-phone.webp', quality=86, method=6)
top = lambda c: float(np.quantile(c.max(-1), .9990))
f = load('frame')[0]; s = top(f); save(code(f, s), 'frame', 1400); meta['frame'] = s; H, W = f.shape[:2]
# the seal, as ink on paper: what the light of the frame's own picture turns back into the seal
g = load('seal')[0]; h, w = g.shape[:2]; cy = H / 2 + .0815 / .6 * W; y, x = np.mgrid[0:h, 0:w]; under = np.stack([map_coordinates(f[..., i], [y + cy - h / 2, x + W / 2 - w / 2], order=1) for i in range(3)], -1)
v = np.clip(g / np.maximum(under * 1.16, 1e-4), 0, 1) ** (1 / 2.2); r = np.hypot(x - w / 2 + .5, y - h / 2 + .5) / w * .070; a = np.clip((.0258 - r) / (.07 / w) + .5, 0, 1); Image.fromarray((np.concatenate([v, a[..., None]], -1) * 255 + .5).astype('u1'), 'RGBA').resize((330, round(330 * h / w)), Image.LANCZOS).save(OUT + 'seal.webp', quality=92, method=6)
# the file, its relief, and the piece of card without the writing
c, al, z = load('file'); s = top(c[al > .9][None]); meta['file'] = s; c = c * (al > .9)[..., None]; save(code(c, s), 'file', 900); b = load('blank')[0]; H, W = z.shape; hgt = median_filter(np.where(z > 5, .57, z), 3); nx, ny = 150, 203; X, Y = np.meshgrid(np.linspace(-.1172, .1172, nx), np.linspace(-.1582, .1582, ny)); sc = H / .346
q = map_coordinates(.6 - hgt, [H / 2 - Y * sc, W / 2 + X * sc], order=1); np.round(np.clip((q - (.0279 - .0010)) / .009, 0, 1) * 255).astype('u1').tofile(OUT + 'file.bin'); meta['grid'] = [nx, ny]
d = np.abs(np.sqrt(np.clip(c / s, 0, 1)) - np.sqrt(np.clip(b / s, 0, 1))).max(-1); d = median_filter(d, 3) > .10; d[:H // 2] = 0; l, k = label(binary_dilation(d, iterations=12)); n = np.bincount((l * d).ravel()); n[0] = 0; yy, xx = np.nonzero(d & (l == n.argmax())); m = round(.004 * sc); x0, x1, y0, y1 = xx.min() - m, xx.max() + m, yy.min() - m, yy.max() + m; code(b[y0:y1, x0:x1], s).save(OUT + 'file-ink.webp', quality=92, method=6); meta['ink'] = [x0 / W, 1 - y1 / H, (x1 - x0) / W, (y1 - y0) / H]; print(meta['ink'])
for n, small in (('desk', 1920), ('tall', 0)):
    if os.path.exists(f'{D}/{n}.exr'): c = load(n)[0]; s = top(c); meta[n] = s; save(code(c, s), n, small, 90)
json.dump(meta, open(OUT + 'keep.json', 'w'))
