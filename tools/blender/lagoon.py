"""Bring the lagoon colours back into the photograph of Le Morne before it is painted: pale over the sand, turquoise, then deep blue."""
import sys, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G, label, distance_transform_edt as DT, binary_opening, binary_closing
a = np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype('f4')/255; h, w = a.shape[:2]; y = np.arange(h)[:, None]/h; x = np.arange(w)[None]/w
l = a.mean(-1); lo = G(l, 2.5); sat = a.max(-1)-a.min(-1)
# the sea is the bright, smooth area below the horizon that touches the bottom edge
pad = 24; sea = np.pad((y > .652) & (lo > .47) & (G(sat, 3) < .42), pad, mode='edge'); sea = binary_closing(binary_opening(sea, iterations=3), iterations=4)[pad:-pad, pad:-pad]; lab, n = label(sea); keep = np.unique(np.r_[lab[-3], lab[int(h*.75):, 2], lab[int(h*.70), int(w*.88):]]); sea = np.isin(lab, keep[keep > 0]); m = G(sea.astype('f4'), 1.3)
d = DT(np.pad(sea, 60, mode='edge'))[60:-60, 60:-60]/h; r = np.random.default_rng(4); nz = sum(G(r.normal(size=(h, w)), (s*.45, s))*s*k for s, k in ((70, 1), (28, .6), (11, .3))); nz /= nz.std()
t = d*(1+.8*y)+nz*.022+np.clip(.70-y, 0, 1)*1.2; stops = [0, .018, .06, .15, .28, .45]; cols = np.array([(.86, .93, .84), (.55, .90, .85), (.20, .80, .80), (.06, .66, .74), (.03, .46, .66), (.03, .30, .54)])
c = np.dstack([np.interp(t, stops, cols[:, k]) for k in range(3)]); reef = np.clip(nz*.9-.7, 0, 1)*np.clip((t-.05)*12, 0, 1)*np.clip((.33-t)*9, 0, 1); c *= 1-.30*reef[..., None]
edge = np.exp(-((t-.285)/.010)**2)*np.clip(.65+nz*.5, 0, 1)*(y > .70); c = c*(1-.8*edge[..., None])+.8*edge[..., None]*np.array((.93, .98, .98))   # surf where the reef ends
fall = np.clip((t-.17)*9, 0, 1)*np.clip((.29-t)*12, 0, 1); c = c*(1-.22*fall[..., None])+.22*fall[..., None]*np.array((.72, .95, .90))*(.75+.25*np.sin(x*140+nz*3))[..., None]   # sand running off the edge
tex = np.clip(l/np.maximum(G(l, 22), .05), .75, 1.35); c = c*tex[..., None]
# land and sky: a little more sun and colour
g = a.mean(-1, keepdims=True); b = g+(a-g)*np.array((1.22, 1.24, 1.0)); warm = np.clip((a[..., 0]-a[..., 2])*3, 0, 1)*(y > .4); b = b*(1+.28*warm[..., None]*np.array((1.1, 1.05, .8)))
b *= 1-.22*np.clip(1-y/.42, 0, 1)[..., None]*(l < .75)[..., None]; o = b*(1-m[..., None])+c*m[..., None]; Image.fromarray((o.clip(0, 1)*255).astype('uint8')).save(sys.argv[2])
