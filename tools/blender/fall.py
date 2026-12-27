"""The underwater waterfall off Le Morne, seen from above: sand and silt that the current drags over the edge of the shelf, so the sea
seems to pour into a hole. Drawn from how the real one is built up: a pale shelf, a lip, and plumes that thin out into deep blue.
Run: python fall.py <out folder> [size]. Writes fall-day.png (paint it with strokes.py) and flow.webp (red, green: which way; blue: how fast; alpha: depth)."""
import sys, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G, map_coordinates as MC, zoom
OUT, N = sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 2048; rng = np.random.default_rng(12); f4 = 'f4'
def noise(cells, oct=5, rough=.5, sx=1, sy=1):
    o = np.zeros((N, N), f4); a = 1
    for k in range(oct):
        n, m = int(cells * sy * 2**k) + 4, int(cells * sx * 2**k) + 4
        if max(n, m) > N: break
        g = rng.normal(size=(n, m)).astype(f4); y, x = np.mgrid[0:N, 0:N].astype(f4); o += a * MC(g, [y / N * (n - 4) + 1.5, x / N * (m - 4) + 1.5], order=3, mode='nearest'); a *= rough
    return o / o.std()
y, x = np.mgrid[0:N, 0:N].astype(f4) / N; x = (x - .5) * 2; y = (y - .5) * 2     # -1 .. 1, y down is towards us
w1, w2 = noise(3, 4), noise(3, 4); X, Yy = x + .10 * w1, y + .10 * w2
# the gorge: narrow at our feet, wide open towards the reef, bending a little
mid = .06 + .16 * np.sin((Yy + .2) * 2.1); half = .055 + .62 * np.clip(.42 - Yy, 0, 2) ** 1.45; out = (np.abs(X - mid) - half) / (1 + .55 * np.clip(.42 - Yy, 0, 2)); tip = np.hypot((X - mid) * 1.3, np.clip(Yy - .30, 0, 2)) - .075; d = np.where(Yy > .30, tip, out)
lip = d + .030 * noise(7, 5) ; D = 1 / (1 + np.exp(lip * 9.5)); D = G(D, N / 400)   # 0 on the shelf, 1 in the deep
gy, gx = np.gradient(G(D, N / 90)); m = np.hypot(gx, gy); side = noise(5, 3) * .35; vx, vy = gx / (m + 1e-7), gy / (m + 1e-7); vx, vy = vx - vy * side, vy + vx * side; vy -= .55 * D; l = np.hypot(vx, vy) + 1e-6; vx /= l; vy /= l
def lic(src, L, step=1.5):
    o = src.copy(); n = 1
    for s in (-1, 1):
        px, py = np.meshgrid(np.arange(N, dtype=f4), np.arange(N, dtype=f4))
        for _ in range(L): u = MC(vx, [py[::1], px], order=0, mode='nearest'); v = MC(vy, [py, px], order=0, mode='nearest'); px = px + s * step * u; py = py + s * step * v; o += MC(src, [py, px], order=1, mode='nearest'); n += 1
    return o / n
k = N / 2048; fine = lic(G(rng.normal(size=(N, N)).astype(f4), 1.6 * k), int(46 * k)); fine /= fine.std(); broad = lic(G(rng.normal(size=(N, N)).astype(f4), 9 * k), int(110 * k), 2.4); broad /= broad.std(); plume = lic(G(rng.normal(size=(N, N)).astype(f4), 30 * k), int(120 * k), 3.5); plume /= plume.std()
edge = np.exp(-((D - .34) / .24) ** 2); edge *= np.clip((D - .05) * 7, 0, 1); t = D + .10 * edge * plume + .055 * edge * broad + .025 * edge * fine + (.045 * noise(4, 6) + .02 * noise(14, 4, .5, 1, 2)) * (1 - D) ** 2
stops = [-.1, .04, .13, .24, .38, .54, .72, .88, 1.02]; cols = np.array([(.80, .93, .80), (.50, .88, .82), (.24, .79, .78), (.09, .67, .73), (.045, .52, .64), (.022, .35, .53), (.012, .20, .39), (.006, .095, .23), (.003, .040, .115)])
c = np.dstack([np.interp(t, stops, cols[:, j]) for j in range(3)]).astype(f4)
veil = np.clip(plume * .5 + broad * .5 + fine * .22 - .25, 0, 2) * np.clip((D - .10) * 5, 0, 1) * np.clip((.90 - D) * 2.2, 0, 1); c += (np.array((.62, .88, .80)) - c) * np.clip(veil * .52, 0, .8)[..., None]      # sand on its way down
grit = noise(26, 5, .65); reef = np.clip((noise(6, 6, .66) + .35 * grit - 1.0) * 1.5, 0, 1.2) * np.clip((.22 - D) * 9, 0, 1); c = c * (1 - .62 * np.clip(reef, 0, 1)[..., None]) + (np.array((.07, .22, .19)) + .035 * grit[..., None]) * .62 * np.clip(reef, 0, 1)[..., None]
rip = noise(60, 2, .5, 1, 2.2); c *= 1 + .035 * rip[..., None]; e = np.minimum(np.minimum(x + 1, 1 - x), np.minimum(y + 1, 1 - y)); Image.fromarray((c.clip(0, 1) * 255).astype('u1')).save(OUT + '/fall-day.png')
q = 512; sm = lambda a: np.asarray(Image.fromarray(G(a, N / 200)).resize((q, q), Image.BILINEAR)); speed = np.clip(edge * 1.1 + .10, 0, 1); fl = np.dstack([sm(vx.astype(f4)) * .5 + .5, sm(-vy.astype(f4)) * .5 + .5, sm(speed.astype(f4)), sm(D.astype(f4))]); Image.fromarray((fl.clip(0, 1) * 255).astype('u1'), 'RGBA').save(OUT + '/flow.png')
