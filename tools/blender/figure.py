"""Cut the figure out of its studio backdrop and work out where rim light lands on it."""
import sys, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G, label, binary_fill_holes, distance_transform_edt as DT, sobel
src, out = sys.argv[1], sys.argv[2]
im = Image.open(src).convert('RGB'); k = 1536/im.height; im = im.resize((round(im.width*k), 1536), Image.LANCZOS)
a = np.asarray(im).astype('f4')/255; h, w = a.shape[:2]
# key out the green studio wall, then take its tint off the edges
lum = a.mean(-1); green = a[..., 1]-np.maximum(a[..., 0], a[..., 2]); wall = np.median(green[(np.arange(h) < h*.04)]); core = green < wall*.38
lab, n = label(core); sz = np.bincount(lab.ravel()); sz[0] = 0; core = lab == sz.argmax()
sd = np.where(core, DT(core), -DT(~core)); al = np.clip(1-(G(green, .7)/wall-.12)/.62, 0, 1)*np.clip((sd+7)/4, 0, 1); al = np.maximum(al, np.clip((sd-1)/3, 0, 1)).astype('f4')
# floor shadow between the shoes counts as backdrop
rgb = a*1.; rgb[..., 1] = np.minimum(rgb[..., 1], np.maximum(rgb[..., 0], rgb[..., 2])*1.02); inner = sd > 3; idx = DT(~inner, return_distances=False, return_indices=True); edge = rgb[idx[0], idx[1]]; t = np.clip((sd-1)/3, 0, 1)[..., None]; rgb = edge*(1-t)+rgb*t   # no grey fringe
ys, xs = np.where(al > .5); y0, y1, x0, x1 = ys.min()-6, ys.max()+3, xs.min()-24, xs.max()+24;
if len(sys.argv) > 3: y0, y1, x0, x1 = map(int, sys.argv[3].split(',')) # keep an earlier crop, so body.py's traced folds still fit
print('crop', y0, y1, x0, x1); sl = (slice(max(0, y0), y1), slice(max(0, x0), x1))
# rim light: outward facing silhouette bands plus the folds of the cloth
s = G(np.maximum(sd, 0), 2); nx = sobel(G(np.minimum(s, 60), 5), 1); nx /= np.abs(nx).max(); fold = G(sobel(G(lum, 1.6), 1), 1); fold /= np.percentile(np.abs(fold[inner]), 99.5)
band = np.exp(-np.maximum(sd, 0)/13); wide = np.exp(-np.maximum(sd, 0)/60)
L = np.clip(nx, 0, 1)*band*1.1+np.clip(nx, 0, 1)*wide*.25+np.clip(fold, 0, 1)*.16*wide; Rr = np.clip(-nx, 0, 1)*band*1.1+np.clip(-nx, 0, 1)*wide*.25+np.clip(-fold, 0, 1)*.16*wide
grain = .75+.5*np.clip(lum/np.maximum(G(lum, 6), .02)-.5, 0, 1); top = np.linspace(1.1, .55, h)[:, None]
A = al[sl]; rgbm = (rgb[sl]*A[..., None]); Image.fromarray((np.dstack([rgbm, A])*255).round().clip(0, 255).astype('uint8')).save(out+'man.webp', quality=92, method=6, exact=True)
rim = np.dstack([L*grain*top, Rr*grain*top, 0*L])[sl]; Image.fromarray((rim.clip(0, 1)*255).astype('uint8')).resize((A.shape[1]//2, A.shape[0]//2), Image.LANCZOS).save(out+'man-rim.webp', quality=88)
print('aspect', round(A.shape[1]/A.shape[0], 4), A.shape); g = np.dstack([rgbm+np.array((.6, .1, .5))*(1-A[..., None])]); v = rim*2+0; Image.fromarray((np.hstack([g, v]).clip(0, 1)*255).astype('uint8')).save('figure-check.jpg')
