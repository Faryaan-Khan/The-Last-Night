"""Turn the still life renders into web images. Run: python stillweb.py <folder with the .exr files>"""
import math, sys
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, map_coordinates
from post import exr
D, OUT = sys.argv[1], '../../public/a/'; EYE = np.array((3.87, 1.86, 5.50)); T = .6465; SCALE = float(sys.argv[2]) if len(sys.argv) > 2 else .30
VIEW = {'glass': ((7.56, .765, 3.565), 9.2), 'box': ((7.58, .70, 5.55), 6.4), 'table': ((7.58, .66, 4.55), 46)}
code = lambda a: np.sqrt(np.clip(a / SCALE, 0, 1)) * 255
def screen(view, p, W, H):
    to, fov = VIEW[view]; f = np.array(to) - EYE; f /= np.linalg.norm(f); r = np.cross(f, (0, 1, 0)); r /= np.linalg.norm(r); u = np.cross(r, f); d = p - EYE; z = d @ f; k = W / 2 / math.tan(math.radians(fov) / 2); return W / 2 + d @ r / z * k - .5, H / 2 - d @ u / z * k - .5
# each glass becomes an upright picture through its own axis, turned to the eye; the page turns it with the camera
cards = {'decanter': ((7.58, T, 3.72), .19, .32), 'tumbler0': ((7.54, T, 3.48), .115, .118), 'tumbler1': ((7.54, T, 3.32), .115, .118)}
g = exr(D + '/glass.exr')[..., :3]; H, W = g.shape[:2]; PX = 2600; sheet = np.zeros((832, 1100, 4), 'f4'); x0 = 0
for n, (c, w, h) in cards.items():
    a = exr(f'{D}/glass-a-{n}.exr')[..., 0]; to = EYE - np.array(c); to[1] = 0; to /= np.linalg.norm(to); side = np.cross((0, 1, 0), to); cw, ch = round(w * PX), round(h * PX); X, Y = np.meshgrid((np.arange(cw) + .5) / cw - .5, 1 - (np.arange(ch) + .5) / ch)
    low = .03 if n == 'decanter' else .018; p = np.array(c) + side * (X * w)[..., None] + np.array((0, 1, 0)) * (Y * h - low)[..., None]; sx, sy = screen('glass', p, W, H); take = lambda m: map_coordinates(m, [sy, sx], order=1, mode='nearest')
    sheet[:ch, x0:x0 + cw, :3] = np.dstack([code(take(g[..., k])) for k in range(3)]); sheet[:ch, x0:x0 + cw, 3] = np.clip(take(a), 0, 1) * 255; print(n, 'uv', [round(v, 5) for v in (x0 / 1100, 1 - ch / 832, (x0 + cw) / 1100, 1)], 'size', w, h, 'low', low); x0 += cw + 3
Image.fromarray(sheet.clip(0, 255).astype('u1')).save(OUT + 'still.webp', quality=92, method=6, exact=True)
b = exr(D + '/box.exr')[..., :3]; a = exr(D + '/box-a-box.exr')[..., 0]; _, i = distance_transform_edt(a < .98, return_indices=True); Image.fromarray(code(b[i[0], i[1]]).astype('u1')).save(OUT + 'still-box.webp', quality=92, method=6)
Image.fromarray(code(exr(D + '/table.exr')[..., :3]).astype('u1')).save(OUT + 'still-table.webp', quality=93, method=6)
