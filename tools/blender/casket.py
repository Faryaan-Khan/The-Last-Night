"""Turn the renders of watch.py into web pictures and the surface they are laid on. Run: python casket.py <folder with the .exr files>"""
import json, sys
import numpy as np, OpenEXR
from PIL import Image
from scipy.ndimage import map_coordinates, median_filter, gaussian_filter
D, OUT = sys.argv[1], '../../public/b/'; meta = {}
def load(n):
    p = {q.name().split('.')[-1]: q for q in OpenEXR.File(f'{D}/{n}.exr').parts}; c = p['Combined'].channels; z = p['Depth'].channels; return list(c.values())[0].pixels[..., :3].astype('f4'), list(z.values())[0].pixels.astype('f4')
for n, web, q, w in (('closed', 'box', 90, 1800), ('lining', 'lining', 94, 1800), ('watch', 'watch', 95, 3072), ('glint', 'glint', 86, 1200)):
    c, z = load(n); s = float(np.quantile(c.max(-1), .9995)); im = Image.fromarray((np.sqrt(np.clip(c / s, 0, 1)) * 255 + .5).astype('u1'))
    if im.width > w: im = im.resize((w, round(w * im.height / im.width)), Image.LANCZOS)
    im.save(OUT + web + '.webp', quality=q, method=6); meta[web] = s; print(web, im.size, s)
    if n == 'watch': im.resize((im.width // 2, im.height // 2), Image.LANCZOS).save(OUT + 'watch-phone.webp', quality=88, method=6); h, w_ = z.shape; W, H = 300, 204; y, x = np.meshgrid((np.arange(H) + .0) / (H - 1) * (h - 1), (np.arange(W) + .0) / (W - 1) * (w_ - 1), indexing='ij'); g = map_coordinates(np.minimum(z, 2), [y, x], order=1); a, b = .30, .80; np.round((np.clip(g, a, b) - a) / (b - a) * 65535).astype('<u2').tofile(OUT + 'watch.bin'); meta['grid'] = [W, H, a, b]
json.dump(meta, open(OUT + 'casket.json', 'w'))
