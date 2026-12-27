"""The towers people know, read off photographs: their real outline, crown, cladding and sign.
Each entry replaces the plain block that city.py would raise on that plot. Faces keep the number of the wall
they belong to, so the light shows still wrap round the building."""
import math, json, numpy as np, shapely
from shapely.geometry import Polygon

# claddings in facade.osl
GLASS, RIBBON, STONE, PANEL, DARK, LINE, SIGN = 20, 21, 22, 23, 24, 25, 13


class Kit:
    def __init__(k, city, i, ring, own):
        k.c, k.i, k.own = city, i, own
        r = np.asarray(ring, float); r = r[:-1] if np.allclose(r[0], r[-1]) else r
        k.ring = r if Polygon(r).exterior.is_ccw else r[::-1]
        k.n = len(k.ring); k.run = np.r_[0, np.cumsum(np.hypot(*(np.roll(k.ring, -1, 0) - k.ring).T))]

    def wall(k, j): a, b = k.ring[j % k.n], k.ring[(j + 1) % k.n]; return a, b
    def out(k, j): a, b = k.wall(j); e = (b - a) / np.hypot(*(b - a)); return np.array((e[1], -e[0]))

    def face(k, pts, uv, at, j=None):
        """One flat piece. pts run counterclockwise seen from outside; j is the wall it belongs to."""
        n = len(k.c['V'])
        if k.own and j is not None: k.c['OWN'][len(k.c['F'])] = (k.own, j % k.n % 255 + 1)
        k.c['V'].extend(tuple(map(float, p)) for p in pts); k.c['F'].append(tuple(range(n, n + len(pts)))); k.c['UV'].extend(uv); k.c['AT'].append(at)

    def strip(k, a, b, z0, z1, kind, tint=0., h=0., j=None, u=0.):
        L = float(np.hypot(*(np.asarray(b) - a))); k.face([(*a, z0), (*b, z0), (*b, z1), (*a, z1)], [(u, z0), (u + L, z0), (u + L, z1), (u, z1)], (k.i, kind, h, tint), j)

    def near(k, a, b):
        """The wall of the map outline this edge lies on, or None for an inner edge."""
        m = (np.asarray(a) + b) / 2; best = None
        for j in range(k.n):
            p, q = k.wall(j); e = (q - p); L = np.hypot(*e); e /= L; t = np.clip((m - p) @ e, 0, L); d = np.hypot(*(p + e * t - m)); par = abs(e @ ((np.asarray(b) - a) / max(1e-6, np.hypot(*(np.asarray(b) - a)))))
            if d < 1.6 and par > .8 and (best is None or d < best[0]): best = (d, j)
        return best and best[1]

    def shell(k, z0, z1, kind, tint=0., h=0., ring=None, walls=None):
        r = k.ring if ring is None else ring
        for j in range(len(r)):
            if walls is None or j in walls: k.strip(r[j], r[(j + 1) % len(r)], z0, z1, kind, tint, h, j if len(r) == k.n else None, k.run[j] if len(r) == k.n else 0)

    def roof(k, ring, z, gear=True):
        r = np.asarray(ring); k.face([(*p, z) for p in r], [(0, 0)] * len(r), (k.i, -1, z, 0))
        if gear: k.c['parapet'](r, z, 1.1, .3, k.i); k.c['furnish'](Polygon(r), z, k.i, 600)

    def grow(k, o, ring=None):
        r = k.ring if ring is None else np.asarray(ring); e = np.roll(r, -1, 0) - r; e /= np.hypot(*e.T)[:, None]; n = np.c_[e[:, 1], -e[:, 0]]; p = np.roll(n, 1, 0)
        return r + (n + p) / np.maximum(.35, 1 + (n * p).sum(1))[:, None] * o

    def shelf(k, z, o, t, kind=PANEL, tint=.2, h=0., walls=None, ring=None):
        """A ledge that stands out o metres from the wall and is t thick: underside, nose, top."""
        r = k.ring if ring is None else np.asarray(ring); q = k.grow(o, r); m = len(r)
        for j in range(m):
            if walls is not None and j not in walls: continue
            a, b, c, d = r[j], r[(j + 1) % m], q[(j + 1) % m], q[j]; L = float(np.hypot(*(b - a))); w = j if m == k.n else None
            if (np.array((b[1] - a[1], a[0] - b[0])) @ ((a + b) / 2 - k.c['c2'])) > .2 * L * np.hypot(*((a + b) / 2 - k.c['c2'])): continue
            for pts, tt in (([(*a, z), (*b, z), (*c, z), (*d, z)], tint * .55), ([(*d, z), (*c, z), (*c, z + t), (*d, z + t)], tint), ([(*d, z + t), (*c, z + t), (*b, z + t), (*a, z + t)], tint * .8)):
                k.face(pts, [(0, 0), (L, 0), (L, t), (0, t)], (k.i, kind, h, tt), w)

    def box(k, c, u, w, d, z0, z1, kind=PANEL, tint=.2, h=0., j=None):
        u = np.asarray(u, float); v = np.array((-u[1], u[0])); c = np.asarray(c, float); r = [c - u * w / 2 - v * d / 2, c + u * w / 2 - v * d / 2, c + u * w / 2 + v * d / 2, c - u * w / 2 + v * d / 2]
        for a, b in zip(r, r[1:] + r[:1]): k.strip(a, b, z0, z1, kind, tint, h, j)
        k.face([(*p, z1) for p in r], [(0, 0)] * 4, (k.i, kind, h, tint), j)

    def band(k, j, f0, f1, z0, z1, off, kind, tint=0., h=0.):
        """A stretch of wall j, from f0 to f1 metres along it, standing off metres in front."""
        a, b = k.wall(j); e = (b - a) / np.hypot(*(b - a)); n = k.out(j) * off; k.strip(a + e * f0 + n, a + e * f1 + n, z0, z1, kind, tint, h, j, f0)

    def sign(k, word, a, b, z0, hh, lamp, at=.5, n=None):
        """Letters hh metres tall on the line from a to b, at the given place along it. Lamps: 0 white, 1 red, 2 blue, 3 gold, 4 green, 5 orange."""
        row, w = k.c['ROWS'][word]; a, b = np.asarray(a, float), np.asarray(b, float); L = np.hypot(*(b - a)); e = (b - a) / L; n = np.array((e[1], -e[0])); W = w * hh
        s = (L - W) * at; p = a + e * s + n * .8; q = p + e * W
        k.face([(*p, z0), (*q, z0), (*q, z0 + hh), (*p, z0 + hh)], [(0, 0), (w, 0), (w, 1), (0, 1)], (row, SIGN, k.c['NROWS'], lamp)); return p, q


def floors(k, z0, z1, fh, o, t, tint, walls=None, h=0.):
    z = z0
    while z < z1 - 1: k.shelf(z, o, t, PANEL, tint, h, walls); z += fh


def maxis(k):   # curved and banded, stepping up from the corner that faces us to an open crown on columns
    parts = [np.asarray(p, float) for p in ([(145, 16), (151, 15), (155, 21), (161, 23), (161, 30), (156, 29), (151, 26), (146, 20)], [(138, 18), (145, 16), (146, 20), (151, 26), (156, 29), (161, 30), (161, 36), (152, 34), (146, 31), (142, 26)], [(137, 30), (133, 20), (138, 18), (142, 26)], [(160, 42), (152, 41), (149, 39), (152, 34), (161, 36)])]
    glass = [j for j in range(k.n) if j not in (0, 1, 15, 16)]
    k.shell(0, 98, RIBBON, 3); k.shell(98, 110, STONE, 2); k.shell(110, 160, RIBBON, 3); floors(k, 8, 97, 4, .9, .45, .13); floors(k, 114, 160, 4, .9, .45, .13)
    for z in (98, 110): k.shelf(z, 1.1, .7, PANEL, .2)
    for j in (16,): k.band(j, 8.6, 12.4, 0, 172, .5, STONE, 2); k.band(j, 5.2, 8.4, 0, 165, .3, DARK)
    k.band(2, 0, 3.6, 0, 172, .5, STONE, 2)
    k.roof(k.ring, 160, False)
    high = Polygon([(154, 52), (148, 58), (140, 64), (130, 66), (114, 68), (113, 52), (114, 42), (119, 33), (124, 26), (128, 22), (132, 30), (137, 36), (142, 41), (147, 44), (157, 48)]); mid = Polygon([(128, 22), (133, 20), (137, 30), (142, 26), (152, 34), (149, 39), (160, 42), (157, 48), (147, 44), (142, 41), (137, 36), (132, 30)])
    def block(p, z0, z1, lit):
        r = np.array(p.exterior.coords)[:-1] if hasattr(p, 'exterior') else p; r = r if Polygon(r).exterior.is_ccw else r[::-1]
        for a, b in zip(r, np.roll(r, -1, 0)):
            j = k.near(a, b)
            if j is not None:
                k.strip(a, b, z0, z1, RIBBON, 3, 0, j, k.run[j]); z = z0
                while z < z1 - 2:
                    n = np.array((b[1] - a[1], a[0] - b[0])) / np.hypot(*(b - a)) * .9; k.strip(a + n, b + n, z, z + .45, PANEL, .13, 0, j); z += 4
            else: [k.strip(a, b, z0 + (z1 - z0) * q / 5, z0 + (z1 - z0) * (q + 1) / 5, PANEL, lit * (1.25 - .2 * q) ** 1.6, 0, None) for q in range(5)]
        k.roof(r, z1, False); k.c['parapet'](r, z1, 1.2, .5, k.i); return r
    block(parts[1], 160, 173, .42)
    for p in parts[2:]: block(p, 160, 187, .40)
    m = block(mid, 160, 198, .38); g = block(high, 160, 198, .34)
    # white frames along the terraces
    for ring, z in ((parts[1], 173), (parts[0], 160)):
        for a, b in zip(ring, np.roll(ring, -1, 0)):
            if k.near(a, b) is None: continue
            L = np.hypot(*(b - a)); e = (b - a) / L; k.box((a + b) / 2, e, L + .6, .9, z + 4.6, z + 5.8, PANEL, .30); k.box(a, e, 1, 1, z, z + 4.6, PANEL, .28)
    # the crown: a lit core behind columns, under a pale ring
    core = np.array(shapely.simplify(high.buffer(-3.2), .4).exterior.coords)[:-1]; core = core if Polygon(core).exterior.is_ccw else core[::-1]; k.shell(198, 208.6, PANEL, .85, 0, core)
    for a, b in zip(g, np.roll(g, -1, 0)):
        L = np.hypot(*(b - a)); e = (b - a) / L
        for t in np.arange(1, L, 4.4): k.box(a + e * t, e, .9, .9, 198, 208.6, PANEL, .16)
    k.shell(208.6, 212, PANEL, .34, 0, k.grow(1.0, g)); k.roof(k.grow(1.0, g), 212, False); k.c['furnish'](high.buffer(-2), 212, k.i, 600)
    a, b = np.array((141.2, 25.4)), np.array((152.6, 34.5)); e = (b - a) / np.hypot(*(b - a)); n = np.array((e[1], -e[0])); k.strip(a + n * .3, b + n * .3, 181.5, 197.5, DARK, 0, 0)
    a, b = a + n * .3, b + n * .3; k.sign('maxis', a, b, 190.6, 3.5, 0); k.sign('11:59', a, b, 184, 4.7, 5)


def ambank(k):   # a stepped stone tower on a wide base, ribbed glass up the middle, a red box and a spire on top
    a, b = k.wall(2); e = (b - a) / np.hypot(*(b - a)); n = k.out(2); c = np.mean(k.ring, 0) + e * 15; k.shell(0, 34, STONE, 0); k.roof(k.ring, 34)
    base = 0
    for w, d, z0, z1 in ((47, 42, 34, 132), (43, 38, 132, 150), (39, 35, 150, 196), (33, 30, 196, 206), (24, 22, 206, 211)):
        r = [c + e * x * w / 2 + n * y * d / 2 for x, y in ((-1, 1), (1, 1), (1, -1), (-1, -1))]; r = np.array(r); r = r if Polygon(r).exterior.is_ccw else r[::-1]
        for p, q in zip(r, np.roll(r, -1, 0)):
            f = np.array((q[1] - p[1], p[0] - q[0])); f /= np.hypot(*f); j = max(range(k.n), key=lambda t: k.out(t) @ f); L = np.hypot(*(q - p)); g = (q - p) / L; k.strip(p, q, z0, z1, STONE, 0, 0, j)
            if z1 < 200:
                k.strip(p + g * (L * .33) + f * .4, p + g * (L * .67) + f * .4, z0, z1 + 2, GLASS, 0, 0, j)
                for t in np.linspace(L * .33, L * .67, 7): k.box(p + g * t + f * .9, g, .8, 1.4, z0, z1 + 3.4, PANEL, .16, 0, j)
            for t in (0, L): k.strip(p + g * t - g * .35 + f * .5, p + g * t + g * .35 + f * .5, z0 if z0 > 34 else 60, z1, LINE, .30, 0, j)
            k.strip(p + f * .5, q + f * .5, z1 - .8, z1 + .5, LINE, .45, 0, j)
        k.roof(r, z1, False); k.c['parapet'](r, z1, 1, .3, k.i)
    p, q = c + n * 15.6 - e * 4, c + n * 15.6 + e * 15
    k.strip(p, q, 201, 210.5, LINE, 1.0, 1); k.sign('AmBank', p, q, 204.2, 3.0, 3); k.box((p + q) / 2 - n * .6, e, 19, .8, 201, 210.4, DARK)
    for z in (219, 221.4, 223.8): t = np.linspace(0, 2 * math.pi, 18, endpoint=False); r = np.c_[np.cos(t), np.sin(t)] * 4 + c; k.shell(z, z + 1.1, PANEL, .8, 0, r); k.face([(*x, z + 1.1) for x in r], [(0, 0)] * 18, (k.i, PANEL, 0, .4))
    for t in np.linspace(0, 2 * math.pi, 6, endpoint=False): k.box(c + 3 * np.array((math.cos(t), math.sin(t))), e, .5, .5, 211, 224, PANEL, .5)
    k.c['can'](c, .55, 224, 236, -3, k.i, 8); k.c['can'](c, .25, 236, 246, -3, k.i, 6); k.c['RED'].append((*c, 246.6))


def petronas3(k):   # white bands and dark ribbon windows, an open steel deck, a set-back glass block
    k.shell(0, 246, RIBBON, 0); floors(k, 8, 246, 4.1, .55, 1.15, .035); k.roof(k.ring, 246, False)
    for z in (247.5, 250.2): k.shelf(z, .35, .3, PANEL, .3)
    for a, b in zip(k.ring, np.roll(k.ring, -1, 0)):
        L = np.hypot(*(b - a)); e = (b - a) / L
        for t in np.arange(0, L, 4.4): k.box(a + e * t, e, .35, .35, 246, 250.4, PANEL, .24)
    r = np.mean(k.ring, 0) + (k.ring - np.mean(k.ring, 0)) * .62; k.shell(246, 267, GLASS, 3, 0, r); k.roof(r, 267, False)
    for z in (253, 260, 266.4): k.shelf(z, .2, .5, PANEL, .5, 0, None, r)


def petronas3_wing(k): k.shell(0, 138, RIBBON, 0); floors(k, 8, 138, 4.1, .55, 1.15, .035); k.roof(k.ring, 138)


def four_seasons(k):   # two dark glass slabs with a black slot between them, louvred plant floors, an open steel crown
    k.shell(0, 321, GLASS, 1); k.roof(k.ring, 321, False)
    for j in (8, 9): L = np.hypot(*(k.wall(j)[1] - k.wall(j)[0])); k.band(j, 0, L, 150, 321, .15, DARK)
    for z in (112, 226): k.shell(z, z + 5, DARK, 1, 0, k.grow(.12))
    for z in np.arange(8, 320, 3.9): k.shelf(z, .28, .22, PANEL, .045, 2)
    for z in (321, 328, 335, 342): k.shelf(z, .3, .45, PANEL, .20)
    for j, (a, b) in enumerate(zip(k.ring, np.roll(k.ring, -1, 0))):
        L = np.hypot(*(b - a)); e = (b - a) / L; m = max(1, round(L / 4.6))
        for t in range(m): k.box(a + e * L * t / m, e, .45, .45, 321, 342.5, PANEL, .20, 0, j)
    c = np.mean(k.ring, 0); r = c + (k.ring - c) * .55; k.shell(321, 332, PANEL, .24, 0, r)
    a, b = k.wall(7); k.sign('FOUR SEASONS', a, b, 329.2, 3.7, 0)


def permata(k):   # folded planes of blue glass: every side is creased along a slope and leans in towards the top
    c = np.mean(k.ring, 0); lean = lambda p: c + (p - c) * .955
    creases = {1: None, 2: (.30, .62, 3.6), 3: (.70, .30, 4.2), 4: (.25, .70, 5.0)}; H = 249; top = lean(k.ring); step = 25
    for j in range(k.n):
        a, b = k.wall(j); e = (b - a) / np.hypot(*(b - a)); n = k.out(j); A, B = lean(a), lean(b); cr = creases.get(j); u = lambda p: float((np.asarray(p[:2]) - a) @ e + k.run[j]); P = lambda x, y, t: tuple(x + (y - x) * t)
        def piece(p, q, q2, p2): k.face([(*p, 0), (*q, 0), (*q2, H), (*p2, H)], [(u(p), 0), (u(q), 0), (u(q2), H), (u(p2), H)], (k.i, GLASS, 1, 0), j)
        if not cr: piece(a, b, B, A)
        else:
            m, m2 = a + (b - a) * cr[0] + n * cr[2], A + (B - A) * cr[1] - n * .4; piece(a, m, m2, A); piece(m, b, B, m2)
    k.roof(top, H, False); r = c + (k.ring - c) * .62; k.shell(H, 256, GLASS, 0, 0, r); k.roof(r, 256); k.shelf(H - .3, .25, .5, PANEL, .30, 0, None, top)


def hyatt(k):   # pale gold glass between tall dark fins, a black band low down, two fins that lean together at the corner
    k.shell(0, 166, GLASS, 2); k.roof(k.ring, 166, False); k.shell(44, 50, DARK, 1, 0, k.grow(.15))
    for j in range(k.n):
        a, b = k.wall(j); L = np.hypot(*(b - a)); e = (b - a) / L; n = k.out(j); m = round(L / 3.9)
        if n @ (k.c['c2'] - a) < 0: continue
        for t in range(1, m): k.box(a + e * L * t / m + n * .55, e, .5, 1.1, 6, 166 + (3.2 if 1 < t < m - 1 else -26 * (t in (1, m - 1))), PANEL, .11, 4, j)
        for t in (0, 1): k.box(a + (b - a) * t, e, .5, .5, 6, 166, PANEL, .16, 4, j)
        s = np.linspace(0, 1, 26); f = 1 if j == 3 else 0
        for q in range(25): z0 = 96 + 70 * s[q]; o = 1.6 + 7.5 * s[q] ** 1.4; x = o if f else L - o; k.box(a + e * x + n * .75, e, .9, 1.5, z0, z0 + 2.9, PANEL, .06, 4, j)
    c = np.mean(k.ring, 0); r = c + (k.ring - c) * .66; k.shell(166, 174, PANEL, .12, 2, r); k.roof(r, 174); a, b = r[2], r[3]; k.sign('GRAND | HYATT', a, b, 168.2, 3.6, 0)


def citi(k):   # eight sides of white bands, a pale crown with the name on it
    k.shell(0, 176, RIBBON, 0); floors(k, 8, 176, 4, .3, 1.3, .04); k.shell(176, 190, PANEL, .26); k.roof(k.ring, 190)
    for j in (0, 2, 4, 6): a, b = k.wall(j); k.sign('citi', a, b, 178.6, 8.4, 12)


def banyan(k):   # a curved leaf behind a lower one, thin white floors, a white crown cut by dark slots
    k.shell(0, 204, RIBBON, 2); floors(k, 8, 204, 3.9, .4, .5, .07); k.roof(k.ring, 204, False)
    leaf = Polygon([(241, -769), (225, -769), (219, -771), (207, -778), (204, -783), (201, -789), (200, -795), (200, -822), (195, -825), (193, -834), (200, -835), (213, -833), (219, -831), (228, -823), (234, -810), (238, -779)])
    low = k.ring; k.shell(204, 218, PANEL, .15); k.roof(low, 218, False); r = np.array(leaf.exterior.coords)[:-1]; r = r if leaf.exterior.is_ccw else r[::-1]; k.shell(218, 240, PANEL, .19, 0, r); k.roof(r, 240, False)
    for ring, z0, z1 in ((low, 205, 216), (r, 221, 237)):
        for a, b in zip(ring, np.roll(ring, -1, 0)):
            L = np.hypot(*(b - a)); e = (b - a) / L; n = np.array((e[1], -e[0])) * .12
            for t in np.arange(2.2, L - 1, 4.6): k.strip(a + e * t + n, a + e * (t + 1.1) + n, z0, z1, DARK, 0, 0, None)


def pavilion(k):   # a slab of blue glass with hairline floors under a quilted metal crown
    k.shell(0, 214, GLASS, 3); floors(k, 8, 214, 3.6, .2, .3, .10); k.shell(214, 230, PANEL, .30, 5, k.grow(.4)); k.roof(k.ring, 230, False)


def mandarin(k):   # brown stone with rows of square windows, a taller block behind
    k.shell(0, 104, STONE, 1); k.shelf(103, .8, 1.1, PANEL, .18, 1); k.shelf(20, .7, .9, PANEL, .15, 1); k.shelf(96, .4, .5, PANEL, .2, 1); k.roof(k.ring, 104)
    r = np.array([(-23, -217), (-20, -224), (-12, -225), (-5, -217), (-4, -194), (36, -195), (44, -192), (44, -184), (32, -178), (-13, -176), (-22, -185)], float)[::1]; r = r if Polygon(r).exterior.is_ccw else r[::-1]; k.shell(104, 122, STONE, 1, 0, r); k.shelf(121, .6, 1, PANEL, .20, 1, None, r); k.roof(r, 122)


def exxon(k):   # beige bands and blue glass, saw-toothed along the long side
    k.shell(0, 122, RIBBON, 1)
    for j in range(k.n):
        a, b = k.wall(j); L = np.hypot(*(b - a)); e = (b - a) / L; n = k.out(j)
        if n @ (k.c['c2'] - a) < 0: continue
        m = max(2, round(L / 6))
        for z in np.arange(3.9, 122, 3.9):
            for t in range(m): p, q = a + e * L * t / m, a + e * L * (t + 1) / m; w = p + (q - p) * .8 + n * .55; k.face([(*p, z), (*w, z), (*w, z + 1.95), (*p, z + 1.95)], [(0, 0), (6, 0), (6, 1.95), (0, 1.95)], (k.i, PANEL, 1, .12), j); k.face([(*w, z), (*q, z), (*q, z + 1.95), (*w, z + 1.95)], [(0, 0), (3, 0), (3, 1.7), (0, 1.7)], (k.i, PANEL, 1, .09), j); k.face([(*p, z + 1.95), (*w, z + 1.95), (*q, z + 1.95)], [(0, 0)] * 3, (k.i, PANEL, 1, .08), j); k.face([(*q, z), (*w, z), (*p, z)], [(0, 0)] * 3, (k.i, PANEL, 1, .05), j)
    k.roof(k.ring, 122); c = np.mean(k.ring, 0); r = c + (k.ring - c) * .5; k.shell(122, 126, PANEL, .10, 1, r); k.roof(r, 126)


def traders(k):   # a long white slab; the narrow end wall that faces the window carries the name
    k.shell(0, 134, STONE, 0)
    for j in (0, 1, 2, 3):
        if abs(np.hypot(*(k.wall(j)[1] - k.wall(j)[0])) - 20) < 3: L = np.hypot(*(k.wall(j)[1] - k.wall(j)[0])); k.band(j, 0, L, 0, 134, .1, PANEL, .115)
    k.roof(k.ring, 134); j = max(range(k.n), key=lambda t: k.out(t) @ (k.c['c2'] - k.wall(t)[0]) / np.hypot(*(k.c['c2'] - k.wall(t)[0]))); a, b = k.wall(j); k.sign('TRADERS', a, b, 129.4, 3.0, 10, .86); k.sign('HOTEL', a, b, 125.4, 3.0, 10, .80)


TOWERS = {19054: maxis, 14876: ambank, 18923: petronas3, 18924: petronas3_wing, 19029: four_seasons, 18979: permata, 18951: hyatt, 21198: citi, 18437: banyan, 18382: pavilion, 18921: mandarin, 21144: exxon, 21149: traders}
