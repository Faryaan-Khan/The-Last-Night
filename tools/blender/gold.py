"""The gold thread on the figure: a phoenix on the back of the jacket, whose wings go under the split cape, and flames along the cape's lower edge.
python gold.py ../../public/a/   reads man.webp there and the two drawings in gold/, writes gold.webp: how high the thread stands, 0 is bare cloth.
The three parts lie side by side in the picture; PARTS must match src/hero.ts."""
import sys, os, cv2, numpy as np
out, here = sys.argv[1], os.path.dirname(os.path.abspath(__file__))
S, W, H = 3, 995, 1402  # work at three times the figure's own size
PARTS = [(380, 232, 220, 496, 3., 0), (8, 980, 332, 422, 2.5, 668), (600, 980, 385, 422, 2.5, 1506)]  # x, y, width, height on the figure, scale, left edge in the picture
alpha = cv2.resize(cv2.imread(out + 'man.webp', -1)[..., 3], (W * S, H * S)).astype(np.float32) / 255
Y, X = np.mgrid[0:H * S, 0:W * S].astype(np.float32) / S; y = Y[:, 0]
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

def drawing(name):
    a = cv2.imread(f'{here}/gold/{name}.webp')[..., :3].max(2).astype(np.float32) / 255; lo = np.percentile(a, 20); a = np.clip((a - lo) / (np.percentile(a, 99.5) - lo), 0, 1)
    r, c = np.where(cv2.GaussianBlur(a, (0, 0), 2) > .2); return a[r.min():r.max() + 1, c.min():c.max() + 1]
def lay(a, fx, fy):
    h, w = a.shape; ok = (fx > 0) & (fx < 1) & (fy > 0) & (fy < 1); return cv2.remap(a, (fx * (w - 1)).astype(np.float32), (fy * (h - 1)).astype(np.float32), cv2.INTER_CUBIC).clip(0, 1) * ok

# the inner edges of the cape, left and right, from the collar to the floor
EY = [200, 215, 250, 275, 300, 325, 350, 450, 550, 600, 650, 700, 730, 800, 900, 950, 1100, 1200, 1280, 1330, 1402]
EL = np.interp(y, EY, [420, 418, 407, 396, 388, 386, 385, 385, 384, 380, 378, 376, 375, 369, 361, 355, 338, 326, 302, 276, 262])
ER = np.interp(y, EY, [545, 550, 560, 569, 577, 581, 582, 583, 588, 590, 592, 593, 594, 599, 606, 610, 620, 637, 664, 720, 800])

def phoenix():
    x0, x1, top, tall = 340, 636, 240, 476; c = (X - (x0 + x1) / 2) / ((x1 - x0) / 2); t = lay(drawing('phoenix'), (X - x0) / (x1 - x0), (Y - top - 10 * (1 - c * c)) / tall)
    d = np.minimum(np.minimum((X.T - EL).T, (ER - X.T).T), 718 - Y); return t * (d > 0) * np.where(Y > 690, 1, .12 + .88 * ss(0, 22, d))  # under the cape's edge, and in its small shadow
def flames():
    a = drawing('flames'); cloth = cv2.GaussianBlur(alpha, (0, 0), 4.5) > .85; foot = np.where(cloth.any(0), (H * S - 1 - np.argmax(cloth[::-1], 0)) / S, 0).astype(np.float32); o = np.zeros_like(X); ys = [900, 1000, 1100, 1200, 1250, 1300, 1330, 1402]
    for left, edge, side in ((True, np.interp(y, ys, [213, 196, 176, 148, 132, 106, 84, 24]), X[0] < 340), (False, np.interp(y, ys, [760, 783, 810, 850, 874, 900, 930, 975]), X[0] > 600)):
        ok = side & (foot > 1200); f = np.interp(X[0], X[0][ok], cv2.GaussianBlur(foot[ok][None], (0, 0), 18)[0]); inner = EL if left else ER
        u = ((X.T - np.minimum(edge, inner)) / np.abs(inner - edge)).T; v = (f[None] - 6 - Y) / 300; inside = (u > 0) & (u < 1) & (v > 0) & (v < 1)
        o = np.maximum(o, lay(a, np.clip(u * .37 if left else 1 - u * .37, .001, .999), 1 - v) * inside * np.clip(np.minimum(u, 1 - u) / .03, 0, 1) * (.80 - .36 * np.clip(v, 0, 1)))
    return o

t = np.maximum(phoenix(), flames()); m = ss(.10, .34, t) * (alpha > .6); e = np.clip((t - cv2.GaussianBlur(t, (0, 0), 14) * .55) * 1.5, 0, 1); g = cv2.GaussianBlur(m * (.2 + .8 * e), (0, 0), .7)
sheet = np.zeros((1488, 2472), np.float32)
for x, yy, w, h, k, at in PARTS: p = cv2.resize(g[yy * S:(yy + h) * S, x * S:(x + w) * S], (int(w * k), int(h * k)), interpolation=cv2.INTER_AREA); sheet[:p.shape[0], at:at + p.shape[1]] = p
cv2.imwrite(out + 'gold.webp', (sheet * 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 90]); print(sheet.shape, os.path.getsize(out + 'gold.webp'))
b = [max(sheet[:, at].max(), sheet[:, at + int(w * k) - 1].max(), sheet[0, at:at + int(w * k)].max(), sheet[int(h * k) - 1, at:at + int(w * k)].max()) for x, yy, w, h, k, at in PARTS]; print('thread touching an edge:', b)
