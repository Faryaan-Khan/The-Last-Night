"""Pack the light baked by vault.py for the page. Run: python vault_web.py <folder with vault.glb, vault.json and vault.npz>"""
import json, shutil, sys
import numpy as np
from scipy.ndimage import gaussian_filter, median_filter
from PIL import Image
D, OUT = sys.argv[1], '../../public/b/'; a = np.load(D + '/vault.npz')['a'].astype('f4'); scale = []
for i in range(12):
    m = (a[i] > 1e-6).astype('f4'); q = median_filter(a[i], 3); a[i] = np.where(m > 0, gaussian_filter(q * m, 1.1) / np.maximum(gaussian_filter(m, 1.1), 1e-3), 0)   # the last of the grain, without mixing neighbouring pieces
    s = float(np.quantile(a[i][a[i] > 1e-6], .998)); scale.append(s); a[i] = np.sqrt(np.clip(a[i] / s, 0, 1))
for k in range(4): Image.fromarray((a[k * 3:k * 3 + 3].transpose(1, 2, 0) * 255 + .5).astype('u1')).save(f'{OUT}lamps-{k + 1}.webp', quality=90, method=6)
json.dump({'scale': scale}, open(OUT + 'lamps.json', 'w')); shutil.copy(D + '/vault.glb', OUT); shutil.copy(D + '/vault.json', '../../src/two/'); print(scale)
