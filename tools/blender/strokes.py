"""Paint a picture with layered brush strokes, large to small, and light the ridges of the paint."""
import sys, numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter as G, sobel
src, out = sys.argv[1], sys.argv[2]; W, H = (int(k) for k in sys.argv[3].split('x')) if len(sys.argv) > 3 else (1536, 1006); AREA = W*H/(1536*1006); rng = np.random.default_rng(8)
im = Image.open(src).convert('RGB'); a = im.width/im.height
im = im.resize((round(H*a), H), Image.LANCZOS) if a > W/H else im.resize((W, round(W/a)), Image.LANCZOS); x = (im.width-W)//2; y = (im.height-H)//2; T = np.asarray(im.crop((x, y, x+W, y+H))).astype('f4')
C = Image.fromarray(G(T, (30, 30, 0)).astype('uint8')); Z = Image.new('L', (W, H), 90)
for R, n in ((26, 2600), (13, 9000), (6.5, 26000), (3.4, 38000)):
    n = round(n*AREA); ref = G(T, (R*.45, R*.45, 0)); L = G(ref.mean(-1), R*.5); gx, gy = sobel(L, 1), sobel(L, 0); mag = np.hypot(gx, gy); err = np.abs(np.asarray(C).astype('f4')-ref).sum(-1); err = G(err, R*.7); p = (err+(4 if R > 10 else .5)).ravel(); p = (p/p.sum()).cumsum(); idx = np.searchsorted(p, rng.random(n)); d, dz = ImageDraw.Draw(C), ImageDraw.Draw(Z)
    for i in idx:
        py, px = divmod(int(min(i, W*H-1)), W); c = ref[py, px]*(1+rng.normal(0, .035))+rng.normal(0, 3.2, 3); pts = [(px, py)]; q = np.array((px, py), float); dv = None
        for _ in range(int(rng.integers(3, 8))):
            u, v = int(np.clip(q[0], 0, W-1)), int(np.clip(q[1], 0, H-1)); t = np.array((-gy[v, u], gx[v, u])); m = np.hypot(*t); t = t/m if m > 3 else np.array((1, rng.normal(0, .16))); t = t if dv is None or t@dv >= 0 else -t; dv = t if dv is None else dv*.5+t*.5; q = q+dv*R*1.15
            if np.abs(ref[int(np.clip(q[1], 0, H-1)), int(np.clip(q[0], 0, W-1))]-ref[py, px]).sum() > 70: break
            pts.append(tuple(q))
        if len(pts) < 2: pts.append((px+R*.6, py))
        w = max(2, int(R*rng.uniform(.65, 1.2))); col = tuple(int(k) for k in np.clip(c, 0, 255)); d.line(pts, col, w, joint='curve'); h = int(np.clip(110+rng.normal(0, 38), 20, 235)); dz.line(pts, h, w, joint='curve')
        for o in (-.32, .05, .36):  # bristles
            nx, ny = pts[-1][0]-pts[0][0], pts[-1][1]-pts[0][1]; l = np.hypot(nx, ny)+1e-6; e = [(a_-ny/l*o*w, b_+nx/l*o*w) for a_, b_ in pts]; dz.line(e, int(np.clip(h+rng.normal(0, 42), 0, 255)), max(1, w//7))
A = np.asarray(C).astype('f4'); z = G(np.asarray(Z).astype('f4'), .8); weave = 5*(np.sin(np.arange(W)*2.1)[None]+np.sin(np.arange(H)*2.1)[:, None]); s = sobel(z+weave*.5, 0)*.7+sobel(z, 1)*.35
A = A*(1-np.clip(s, -260, 260)[..., None]/1500)+np.clip(-s-90, 0, 200)[..., None]*.07; Image.fromarray(A.clip(0, 255).astype('uint8')).save(out, quality=90, method=5)
