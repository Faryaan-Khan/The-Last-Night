"""Turn the baked room light into web images. Run where interior.py wrote bakeA.npy, bakeB.npy and room.glb."""
import json, shutil
import numpy as np
from PIL import Image
from scipy.ndimage import median_filter
OUT = '../../public/a/'; peaks = []
for n, o in (('bakeA', 'light-a'), ('bakeB', 'light-b')):
    a = np.load(n + '.npy'); a = np.dstack([median_filter(a[..., k], 3) for k in range(3)])
    m = float(np.percentile(a[a.max(2) < 2], 99.7)) * 1.6 if n == 'bakeA' else float(np.percentile(a.max(2), 99.95)); peaks.append(round(m, 5))
    t = np.sqrt(np.clip(a / m, 0, 1)); grain = np.random.default_rng(2).random(t.shape[:2])[..., None] * .99
    Image.fromarray((t * 255 + grain).clip(0, 255).astype('uint8')).save(OUT + o + '.webp', quality=93, method=5)
json.dump({'bake': peaks}, open(OUT + 'meta.json', 'w')); shutil.copy('room.glb', OUT); print(peaks)
