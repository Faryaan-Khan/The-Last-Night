"""Two photographs of Le Morne laid on the real ground: the view the painting was made from and the view from above.
Each picture is cut in two, the mountain and everything behind and around it, and both halves get the distance the height data gives them, so a camera can fly between them.
usage: morne.py <work folder> <public/b>    needs in the work folder: land.npz, vcam_p.npy, f2cam.npy, S.png, Vm.png, G.png, Ga_z.npy, Ga_m.png, gcam.json"""
import sys, json, numpy as np, cv2
sys.path.insert(0, sys.argv[1]); from rel import cam, rays, march, DT, G as blur
W, O = sys.argv[1] + '/', sys.argv[2] + '/'; NX, NY = 128, 84; out = {}; blob = []; masks = []
def film(img):
    """the site's film darkens the shadows: open them beforehand, so the photograph arrives as it was"""
    c = img.astype('f4') / 255; l = c.mean(-1, keepdims=True); return ((c + (c ** .72 - c) * .75 * (1 - np.clip(l, 0, 1)) ** .6) * 255).clip(0, 255).astype('u1')
def sheet(name, c, x0, y0, w, h, img, m, front, far, foot=70):
    """far: distance of the ground without the mountain, front: distance of the mountain, both as big as the picture"""
    img = film(img); H, L = img.shape[:2]; box = np.argwhere(cv2.dilate(m, np.ones((9, 9))) > 0); (r0, c0), (r1, c1) = box.min(0), box.max(0); b = [c0 / L, r0 / H, c1 / L, r1 / H]
    def grid(d, u0, v0, u1, v1):
        u = np.linspace(u0, u1, NX) * (L - 1); v = np.linspace(v0, v1, NY) * (H - 1); i = 1000 / d; return cv2.remap(i.astype('f4'), np.tile(u, (NY, 1)).astype('f4'), np.tile(v[:, None], (1, NX)).astype('f4'), cv2.INTER_LINEAR)
    pad = lambda q: cv2.copyMakeBorder(cv2.resize(q, (NX - 2, NY - 2), interpolation=cv2.INTER_LINEAR), 1, 1, 1, 1, cv2.BORDER_REPLICATE); a, f = pad(grid(far, 0, 0, 1, 1)), grid(front, *b); top = max(a.max(), f.max()); blob.extend([(q / top * 65535).round().astype('<u2') for q in (a, f)])
    s = 4; sm = cv2.resize(img, (L // s, H // s), interpolation=cv2.INTER_AREA); hole = cv2.dilate(cv2.resize(m, (L // s, H // s), interpolation=cv2.INTER_AREA), np.ones((7, 7))); hole = (hole > 0).astype('u1')
    for x in range(hole.shape[1]):  # at its foot the mountain grows out of the ground: nothing to fill there
        q = np.where(m[:, min(x * s + 2, L - 1)])[0]; hole[(q[-1] - foot) // s if len(q) else 0:, x] = 0
    fill = sm.astype('f4')
    for y in np.where(hole.any(1))[0]:  # straight across from one side of the mountain to the other: sky to sky, sea to sea
        x = np.where(hole[y])[0]; a0, b0 = max(x[0] - 1, 0), min(x[-1] + 1, L // s - 1); p, q = fill[y, max(a0 - 10, 0):a0 + 1].mean(0), fill[y, b0:b0 + 11].mean(0); w_ = np.linspace(0, 1, b0 - a0 + 1)[:, None]; w_ = w_ * w_ * (3 - 2 * w_); fill[y, a0:b0 + 1] = p * (1 - w_) + q * w_
    fill = np.where(hole[..., None] > 0, cv2.GaussianBlur(fill, (0, 0), 3), sm); fill = np.where(hole[..., None] > 0, cv2.GaussianBlur(fill, (0, 0), 2), fill); soft = cv2.GaussianBlur(hole.astype('f4') * 255, (0, 0), 1.2)
    cv2.imwrite(O + name + 'b.webp', np.dstack([fill, soft.clip(0, 255).astype('u1')]), [cv2.IMWRITE_WEBP_QUALITY, 82]); masks.append(cv2.resize(cv2.GaussianBlur(m, (0, 0), .8), (960, 632), interpolation=cv2.INTER_AREA))
    cv2.imwrite(O + name + '.webp', img, [cv2.IMWRITE_WEBP_QUALITY, 88]); k = 1280 / L; cv2.imwrite(O + name + '-phone.webp', cv2.resize(img, None, fx=k, fy=k, interpolation=cv2.INTER_AREA) if k < 1 else img, [cv2.IMWRITE_WEBP_QUALITY, 84])
    out[name] = dict(o=[float(v) / 1000 for v in c['o']], fw=c['fw'].tolist(), r=c['r'].tolist(), u=c['u'].tolist(), l=(x0 - c['px']) / c['f'], rr=(x0 + w - c['px']) / c['f'], t=(c['py'] - y0) / c['f'], b=(c['py'] - y0 - h) / c['f'], box=[float(v) for v in b], top=float(top))
def ground(c, D, t, m, k, lift):
    """what lies behind the mountain: the sea in front of the horizon, the far hills above it"""
    plane = -c['o'][2] / np.minimum(D[..., 2], -1e-4); plane = np.where(D[..., 2] < 0, plane, 1e9); t = np.nan_to_num(t, nan=1e9); near = cv2.dilate(m, np.ones((k, k))) > 0; cut = near & (t < .8 * plane); t = np.where(cut, np.minimum(plane, 1e9), t); t = np.minimum(t, np.maximum(plane, 0)); land = lift & (D[..., 2] < 0)
    if land.any(): low = cv2.erode(t.astype('f4'), np.ones((41, 5)), anchor=(2, 0), borderType=cv2.BORDER_REPLICATE); t = np.where(land, np.minimum(t, low), t)  # trees stand up: a crown is as near as its foot
    sky = t > 11000; i = DT(sky, return_distances=False, return_indices=True); t = np.clip(t[i[0], i[1]], 100, 11000); up = np.clip((D[..., 2] + .004) / .02, 0, 1); return t * (1 - up) + blur(t, 30) * up  # the sky hangs on the hills in front of it, so no ridge is drawn out into it
def only(t, m, lo, hi): ok = (m > 0) & (t > lo) & (t < hi); i = DT(~ok, return_distances=False, return_indices=True); return blur(t[i[0], i[1]], 3)
c = cam(np.load(W + 'vcam_p.npy')); img = cv2.imread(W + 'S.png'); h, w = img.shape[:2]; m = (cv2.imread(W + 'Vm.png', 0) > 0).astype('u1') * 255; D = rays(c, 0, 11, w, h, 1); t = cv2.resize(np.nan_to_num(np.load(W + 'Vd.npy'), nan=1e9), (w, h), interpolation=cv2.INTER_NEAREST)
sheet('sea', c, 0, 11, w, h, img, m, only(t, m, 300, 4200), ground(c, D, t, m, 61, np.load(W + 'Sm.npy') < .4))
q = json.load(open(W + 'gcam.json')); g = cam(q['p']); g['px'], g['py'] = q['w'] / 2, q['h'] / 2; img = cv2.imread(W + 'G.png'); k = img.shape[1] / q['w']; h, w = img.shape[:2]; m = cv2.resize(cv2.imread(W + 'Ga_m.png', 0), (w, h), interpolation=cv2.INTER_LINEAR); m = (m > 127).astype('u1') * 255; D = rays(g, 0, 0, q['w'], q['h'], 1); t = march(g, D)
D, t = [cv2.resize(np.nan_to_num(v.astype('f4'), nan=1e9), (w, h), interpolation=cv2.INTER_NEAREST) for v in (D, t)]; sheet('air', g, 0, 0, q['w'], q['h'], img, m, only(t, m, 300, 5600), ground(g, D, t, m, 61, np.zeros(m.shape, bool)))
cv2.imwrite(O + 'cut.webp', np.dstack([masks[0] * 0, masks[1], masks[0]]), [cv2.IMWRITE_WEBP_QUALITY, 92]); np.concatenate([b.ravel() for b in blob]).tofile(O + 'morne.bin'); json.dump(dict(nx=NX, ny=NY, **out), open(O + 'morne.json', 'w')); print(json.dumps(out)[:900])
