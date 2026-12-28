"""Turn the renders of watch.py into web pictures and the surface they are laid on. First python look.py on the renders, then: python casket.py <folder with the .exr files>"""
import json, sys
import cv2
import numpy as np
from PIL import Image
from look import load as raw, look
from scipy.ndimage import map_coordinates
D, OUT = sys.argv[1], '../../public/b/'; meta = {}
def load(n):
    if n == 'glint': return (lambda c, z: (c[..., :3], z))(*raw(f'{D}/{n}.exr')) # light to be added, so it keeps its own measure
    c, _, z = look(f'{D}/{n}.exr'); return c, z
def mend(im, n):
    """The rails of the model stop short of each other in the corners: close those dark gaps. And the bar of the chain, which the front rail would cut in two, gives way to the velvet beside it."""
    a = np.asarray(im).copy()
    if n in ('watch', 'glint'):
        k = a.shape[1] / 3060; x0, x1, y0, y1 = [round(v * k) for v in (1096, 1192, 1800, 2070)]; w = x1 - x0; t = np.linspace(0, 1, w)[None, :, None]; m = a[y0:y1, x0:x1].astype('f4')
        f = a[y0:y1, x0 - w:x0][:, ::-1] * (1 - t) + a[y0:y1, x1:x1 + w][:, ::-1] * t if n == 'glint' else a[y0:y1, x0 - w:x0][:, ::-1].astype('f4')
        e = np.clip(np.minimum(np.arange(w), np.arange(w)[::-1])[None, :, None] / (14 * k), 0, 1) * np.clip(np.arange(y1 - y0)[:, None, None] / (14 * k), 0, 1); a[y0:y1, x0:x1] = m * (1 - e) + f * e
    if n in ('watch', 'lining'):
        d = (a.max(-1) < 14).astype('u1'); keep = np.zeros_like(d)
        for x0, x1, y0, y1 in (((110, 215, 360, 430), (2850, 2950, 360, 430)) if n == 'watch' else ((395, 425, 380, 410), (1275, 1320, 300, 330), (1436, 1482, 725, 765), (398, 440, 835, 880))): keep[y0:y1, x0:x1] = 1
        a = cv2.inpaint(a, cv2.dilate(d * keep, np.ones((3, 3), 'u1'), iterations=3), 5, cv2.INPAINT_TELEA)
    return Image.fromarray(a)
for n, web, q, w in (('closed', 'box', 90, 1800), ('lining', 'lining', 94, 1800), ('watch', 'watch', 95, 3072), ('glint', 'glint', 86, 1200), ('tableshut', 'table-shut', 88, 1920), ('tableopen', 'table-open', 88, 1920)):
    c, z = load(n); s = float(np.quantile(c.max(-1), .9995 if n == 'glint' else .9998)); im = Image.fromarray((np.sqrt(np.clip(c / s, 0, 1)) * 255 + .5).astype('u1'))
    if im.width > w: im = im.resize((w, round(w * im.height / im.width)), Image.LANCZOS)
    im = mend(im, n); im.save(OUT + web + '.webp', quality=q, method=6); meta[web] = s; print(web, im.size, s)
    if n == 'watch': im.resize((im.width // 2, im.height // 2), Image.LANCZOS).save(OUT + 'watch-phone.webp', quality=88, method=6); h, w_ = z.shape; W, H = 300, 204; y, x = np.meshgrid((np.arange(H) + .0) / (H - 1) * (h - 1), (np.arange(W) + .0) / (W - 1) * (w_ - 1), indexing='ij'); g = map_coordinates(np.minimum(z, 2), [y, x], order=1); a, b = .30, .80; np.round((np.clip(g, a, b) - a) / (b - a) * 65535).astype('<u2').tofile(OUT + 'watch.bin'); meta['grid'] = [W, H, a, b]
json.dump(meta, open(OUT + 'casket.json', 'w'))
