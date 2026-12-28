"""Turn the renders of door.py into web pictures. First python look.py on the renders, then: python pack-door.py <folder with the .exr files> <public/b>"""
import json, sys
import numpy as np
from PIL import Image
from look import look
from scipy.ndimage import gaussian_filter
D, OUT = sys.argv[1], sys.argv[2] + '/'; meta = {}
load = lambda n: look(f'{D}/{n}.exr')
def code(c, s): return Image.fromarray((np.sqrt(np.clip(c / s, 0, 1)) * 255 + .5).astype('u1'))
def fit(im, w): return im.resize((w, round(w * im.height / im.width)), Image.LANCZOS)
top = lambda c: float(np.quantile(c.max(-1), .9992))
# the four wheels, turned a sixth of a tooth from one picture to the next, one above the other
wh = [load(f'wheel{i}')[0] for i in range(6)]; H, W = wh[0].shape[:2]; k = (.375 - .0235) * .272 / .375; hx, hz = .186 / k, .0455 / (k * H / W); x0, x1, y0, y1 = [round(v) for v in ((.5 - hx / 2) * W, (.5 + hx / 2) * W, (.5 - hz / 2) * H, (.5 + hz / 2) * H)]
for n, web, small in (('door', 'door', 1536), ('near', 'lock', 1600)):
    c = load(n)[0]
    if n == 'near': c[y0:y1, x0:x1] = wh[0][y0:y1, x0:x1]
    if n == 'near':
        # towards its rim the close picture takes the brightness of the wide one, so no band shows where they meet
        d = load('door')[0]; dh, dw = d.shape[:2]; q = .272 / .72 / 2; ew, eh = round(W / 4), round(H / 4)
        p = d[round((.5 - q * (H / W) * (dw / dh)) * dh):round((.5 + q * (H / W) * (dw / dh)) * dh), round((.5 - q) * dw):round((.5 + q) * dw)]
        tiny = lambda v: np.stack([gaussian_filter(np.asarray(Image.fromarray(v[..., i].astype('f4')).resize((ew, eh), Image.BOX)), 14, mode='nearest') for i in range(3)], -1)
        g = np.clip(tiny(p) / np.maximum(tiny(c), 1e-3), .4, 2.5); ex = np.minimum(np.arange(ew), np.arange(ew)[::-1])[None] / ew / .11; ey = np.minimum(np.arange(eh), np.arange(eh)[::-1])[:, None] / eh / .22
        w = 1 - np.clip(np.minimum(ex, ey), 0, 1); w = (w * w * (3 - 2 * w))[..., None]; g = np.exp(np.log(g) * w); print('rim', g.min(), g.max())
        c = c * np.stack([np.asarray(Image.fromarray(g[..., i].astype('f4')).resize((W, H), Image.BICUBIC)) for i in range(3)], -1)
    s = top(c); im = code(c, s); im.save(OUT + web + '.webp', quality=88, method=6); fit(im, small).save(OUT + web + '-phone.webp', quality=86, method=6); meta[web] = s; print(web, im.size, s)
b, a, _ = load('bolts')
# where a lug hides the rod, its colour runs through from both sides, since the rods slide in the site
u = lambda v: round(v * a.shape[1] / 3072)
l, r = b[:, u(1558):u(1572)].mean(1), b[:, u(1674):u(1688)].mean(1); al, ar, ae = a[:, u(1565)].copy(), a[:, u(1680)].copy(), a[:, u(2030)].copy(); e = b[:, u(2022):u(2038)].mean(1); n = u(1676) - u(1570); t = np.linspace(0, 1, n)[None, :, None]
b[:, u(1570):u(1676)] = l[:, None] * (1 - t) + r[:, None] * t; a[:, u(1570):u(1676)] = al[:, None] * (1 - t[..., 0]) + ar[:, None] * t[..., 0]; b[:, u(2036):u(2200)] = e[:, None]; a[:, u(2036):u(2200)] = ae[:, None]; b[:, u(2200):] = 0; a[:, u(2200):] = 0
s = top(b[a > .9][None]); a = np.clip(a, 0, 1)[..., None]; im = code(np.concatenate([np.clip(b, 0, s), a * a * s], -1), s)
# colour runs on past the edge, so nothing dark or coloured shows along it
q = np.asarray(im).astype('f4'); w = (q[..., 3:] > 250).astype('f4'); f = np.stack([gaussian_filter(q[..., i] * w[..., 0], 3) for i in range(3)], -1) / np.maximum(gaussian_filter(w[..., 0], 3), 1e-3)[..., None]; q[..., :3] = np.where(w > 0, q[..., :3], np.where(f > 0, f, q[..., :3])).clip(0, 255); q[..., :3] *= q[..., 3:] / 255
im = Image.fromarray(q.astype('u1'), 'RGBA'); fit(im, 2304).save(OUT + 'bolts.webp', quality=90, method=6, exact=True); meta['bolts'] = s
# the shadow of a rod on the door, measured between the lugs and drawn through behind them, so it can slide with the rod
r = look(f'{D}/shade1.exr')[0].mean(-1) / np.maximum(look(f'{D}/shade0.exr')[0].mean(-1), 1e-3); sh, sw = r.shape; r /= np.median(r[:, :sw // 4]); u = lambda v: round(v * sw / 1044)
m = lambda p, q: np.median(r[:, u(p):u(q)], 1)[:, None]; x = np.arange(sw)[None] * 1044 / sw; st = lambda p, q: (lambda t: t * t * (3 - 2 * t))(np.clip((x - p) / (q - p), 0, 1)); t = st(520, 590); c = m(465, 518) * (1 - t) + m(592, 668) * t
z = (np.arange(sh)[:, None] + .5) * 683 / sh; w = np.max([(lambda k: k * k * (3 - 2 * k))(np.clip((42 - abs(z - v)) / 14, 0, 1)) for v in (130, 215, 467, 550)], 0)
r = gaussian_filter(1 + (np.clip(c, 0, 1.6) - 1) * w * st(438, 462) * (1 - st(716, 734)), 1.2); Image.fromarray((np.sqrt(np.clip(r / 2, 0, 1)) * 255 + .5).astype('u1')).save(OUT + 'door-shade.webp', quality=90, method=6)
c = [q[y0:y1, x0:x1] for q in wh]; s = top(np.concatenate(c)); im = code(np.concatenate(c), s); im = fit(im, 1720); im.save(OUT + 'wheels.webp', quality=88, method=6); fit(im, 1100).save(OUT + 'wheels-phone.webp', quality=86, method=6); meta['wheels'] = s; meta['wheel'] = [(x1 - x0) / W / 2, (y1 - y0) / H / 2]; print(im.size)
json.dump(meta, open(OUT + 'door.json', 'w'))
