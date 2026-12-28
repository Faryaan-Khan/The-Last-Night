"""The vault behind the painting. Page coordinates (metres: x into the wall, y up, z to the right as the camera faces it).

Shapes go into one GLB with a node per moving part; light is baked per lamp, one grey picture each, packed three to a file, so the page can
switch the nine lamps one by one. Run: python vault.py <resolution> <samples> <out folder> [shapes]
"""
import json, math, os, sys
import bpy, bmesh, numpy as np
from mathutils import Matrix, Vector
RES, SPP, OUT = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]; ONLY = len(sys.argv) > 4
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; D = bpy.data; P = lambda p: Vector((p[0], -p[2], p[1])); X0, X1, Y0, Y1, Z0, Z1 = 7.965, 8.56, 1.10, 3.00, 3.30, 6.20; ZC = 4.75
ALB = {'walnut': (.16, .085, .045), 'velvet': (.012, .035, .027), 'brass': (.55, .38, .17), 'steel': (.40, .41, .43), 'dark': (.02, .02, .022), 'gold': (.75, .50, .22), 'marble': (.03, .03, .032), 'silk': (.10, .012, .016), 'cover': (.018, .017, .018), 'paper': (.70, .66, .56), 'glow': (1, .8, .55), 'silver': (.7, .71, .73)}
M = {}
for k, c in ALB.items(): m = M[k] = D.materials.new(k); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = .8
nodes = {}
def add(node, v, f, m, smooth=None, cage=None):
    me = D.meshes.new(node); me.from_pydata([P(cage @ Vector(p) if cage else p) for p in v], [], f); me.materials.append(M[m]); o = D.objects.new(node, me); S.collection.objects.link(o); b = bmesh.new(); b.from_mesh(me); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(me); b.free()
    if smooth is not None: me.polygons.foreach_set('use_smooth', [True] * len(f)); me.set_sharp_from_angle(angle=math.radians(smooth))
    nodes.setdefault(node, []).append(o); return o
def box(node, c, s, m, bev=0, cage=None, seg=3):
    b = bmesh.new(); bmesh.ops.create_cube(b, size=1); bmesh.ops.scale(b, vec=s, verts=b.verts)
    if bev: bmesh.ops.bevel(b, geom=b.edges[:], offset=bev, segments=seg, affect='EDGES', profile=.6)
    v = [(q.co.x + c[0], q.co.y + c[1], q.co.z + c[2]) for q in b.verts]; b.verts.index_update(); f = [[q.index for q in g.verts] for g in b.faces]; b.free(); return add(node, v, f, m, 30 if bev else None, cage)
AX = {'y': lambda r, h, a: (r * math.cos(a), h, r * math.sin(a)), 'x': lambda r, h, a: (h, r * math.cos(a), r * math.sin(a)), 'z': lambda r, h, a: (r * math.cos(a), r * math.sin(a), h)}
def lathe(node, c, prof, m, axis='y', seg=48, cut=None, cage=None, hard=32):
    v, f, n = [], [], len(prof)
    for r, h in prof: v += [tuple(c[i] + q for i, q in enumerate(AX[axis](r - (cut(math.tau * k / seg, r, h) if cut else 0), h, math.tau * k / seg))) for k in range(seg)]
    f = [(i * seg + k, i * seg + (k + 1) % seg, (i + 1) * seg + (k + 1) % seg, (i + 1) * seg + k) for i in range(n - 1) for k in range(seg)]
    if prof[0][0] > 1e-5: f.append(tuple(range(seg)))
    if prof[-1][0] > 1e-5: f.append(tuple((n - 1) * seg + k for k in range(seg)))
    o = add(node, v, f, m, hard, cage); b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-6); b.to_mesh(o.data); b.free(); return o
def arc(r0, h0, r1, h1, bulge=0, n=10): L = math.hypot(r1 - r0, h1 - h0); return [(r0 + (r1 - r0) * i / n + bulge * math.sin(math.pi * i / n) * (h1 - h0) / L, h0 + (h1 - h0) * i / n - bulge * math.sin(math.pi * i / n) * (r1 - r0) / L) for i in range(n + 1)]
def tube(node, pts, r, m, closed=False, seg=14, cage=None):
    n = len(pts); v, f, prev = [], [], None
    for i in range(n):
        p = Vector(pts[i]); a = (Vector(pts[(i + 1) % n if closed else min(i + 1, n - 1)]) - Vector(pts[(i - 1) % n if closed else max(i - 1, 0)])).normalized(); s = (prev or Vector((0, 0, 1)) if abs(a.z) < .9 else prev or Vector((1, 0, 0))); s = (s - a * s.dot(a)).normalized(); prev = s; w = a.cross(s); q = r(i / (n - 1)) if callable(r) else r; v += [tuple(p + (s * math.cos(math.tau * k / seg) + w * math.sin(math.tau * k / seg)) * q) for k in range(seg)]
    f = [(i * seg + k, i * seg + (k + 1) % seg, ((i + 1) % n) * seg + (k + 1) % seg, ((i + 1) % n) * seg + k) for i in range(n if closed else n - 1) for k in range(seg)]
    if not closed: f += [tuple(range(seg)), tuple((n - 1) * seg + k for k in range(seg))]
    return add(node, v, f, m, 50, cage)

# ---- inside: a walnut cabinet, velvet at the back, a shelf over one wide drawer
W = Z1 - Z0; box('in', (X1 + .02, (Y0 + Y1) / 2, ZC), (.02, Y1 - Y0, W), 'velvet')
for z, s in ((Z0 - .02, 1), (Z1 + .02, -1)): box('in', ((X0 + X1) / 2 + .02, (Y0 + Y1) / 2, z), (X1 - X0, Y1 - Y0 + .08, .04), 'walnut')
box('in', ((X0 + X1) / 2 + .02, Y1 + .02, ZC), (X1 - X0, .04, W), 'walnut'); box('in', ((X0 + X1) / 2 + .02, Y0 - .02, ZC), (X1 - X0, .04, W), 'walnut')
SH = 1.36; box('in', (8.30, SH - .014, ZC), (.52, .028, W), 'walnut', .003); box('in', (8.038, SH - .014, ZC), (.006, .020, W), 'brass', .002)
# velvet on the shelf, set in from the edge; mouldings round the back panel
box('in', (8.31, SH + .002, ZC), (.46, .006, W - .06), 'velvet', .002)
for y in (1.80, 2.965): box('in', (X1 + .004, y, ZC), (.016, .026, W), 'walnut', .006)
for z in (Z0 + .015, Z1 - .015): box('in', (X1 + .004, (1.80 + 2.965) / 2, z), (.016, 1.165, .030), 'walnut', .006)
# small corner screws, a brass kick strip
box('in', (8.032, 1.112, ZC), (.006, .018, W - .02), 'brass', .002)
ROWS, COLS, FW, FH = (2.575, 2.075), (-1.13, -.60, .60, 1.13), .47, .365; LAMPS = [(y + FH / 2 + .075, ZC + z, .15) for y in ROWS for z in COLS] + [(2.30 + .335, ZC, .15)]; X = X1 + .008
for y, z, w in LAMPS:  # reading lamps: a backplate, a bent arm, a half-round brass shade, a warm strip inside
    lathe('in', (X, y + .012, z), [(.020, 0), (.020, -.004), (.013, -.008), (0, -.009)], 'brass', 'x', 28); tube('in', [(X - .004, y + .012, z), (X - .05, y + .024, z), (X - .095, y + .034, z), (X - .125, y + .030, z), (X - .138, y + .012, z)], .0042, 'brass', seg=10)
    v, f, n = [], [], 18; cx, cy, r = X - .140, y, .019
    for t in (0, 1):
        for i in range(n + 1): a = math.radians(-28 + 236 * i / n); q = r - .0014 * t; v += [(cx - q * math.cos(a) * -1, cy + q * math.sin(a), z - w / 2), (cx - q * math.cos(a) * -1, cy + q * math.sin(a), z + w / 2)]
    k = 2 * (n + 1); f = [(i * 2 + s * k, i * 2 + 1 + s * k, i * 2 + 3 + s * k, i * 2 + 2 + s * k) for s in (0, 1) for i in range(n)]; add('in', v, f, 'brass', 40)
    for s in (-1, 1): lathe('in', (cx, cy, z + s * w / 2), [(0, 0), (r, 0), (r, s * .003), (0, s * .004)], 'brass', 'z', 28)
    lathe('glow', (cx, cy - .001, z), [(0, -w / 2 + .008), (.0055, -w / 2 + .010), (.0055, w / 2 - .010), (0, w / 2 - .008)], 'glow', 'z', 12)
box('in', (X - .035, 2.062, ZC), (.075, .012, .36), 'brass', .003); box('in', (X - .070, 2.074, ZC), (.006, .022, .36), 'brass', .002)   # the ledge the file stands on
# ---- the drawer
DY, DH = 1.228, .205; box('drawer', (8.045, DY, ZC), (.026, DH, W - .10), 'walnut', .005); box('drawer', (8.30, DY - DH / 2 + .02, ZC), (.48, .010, W - .16), 'velvet')
for z in (-1, 1): box('drawer', (8.30, DY - .02, ZC + z * (W / 2 - .078)), (.48, DH - .06, .012), 'walnut')
box('drawer', (8.53, DY - .02, ZC), (.012, DH - .06, W - .16), 'walnut')
for y in (-1, 1): box('drawer', (8.031, DY + y * (DH / 2 - .022), ZC), (.004, .003, W - .15), 'brass')
for z in (-1, 1): box('drawer', (8.031, DY, ZC + z * (W / 2 - .073)), (.004, DH - .045, .003), 'brass')
for zc in (-.75, .75):
    for s in (-.09, .09): lathe('drawer', (8.032, DY, ZC + zc + s), [(.014, 0), (.014, -.004), (.007, -.008), (.007, -.030), (.009, -.034), (0, -.036)], 'brass', 'x', 24)
    tube('drawer', [(8.0, DY, ZC + zc - .10), (7.997, DY, ZC + zc - .05), (7.995, DY, ZC + zc), (7.997, DY, ZC + zc + .05), (8.0, DY, ZC + zc + .10)], .0062, 'brass')
# ---- the door: two leaves of brushed steel that part in the middle
def ring(node, x, c, w, h, t, m, bev=.004):
    for y in (-1, 1): box(node, (x, c[0] + y * (h / 2), c[1]), (t, .035, w + .035), m, bev)
    for z in (-1, 1): box(node, (x, c[0], c[1] + z * (w / 2)), (t, h - .035, .035), m, bev)
YC = (Y0 + Y1) / 2; HW = W / 2
for s, nm in ((-1, 'leafL'), (1, 'leafR')):
    zc = ZC + s * HW / 2; H_, lo, hi, gap = Y1 - Y0 - .004, s * .001, s * (HW - .001), .125
    slab = lambda y0, y1, a, b_, x=8.010, t=.07: box(nm, (x, (y0 + y1) / 2, ZC + (a + b_) / 2), (t, y1 - y0, abs(b_ - a)), 'steel')
    slab(YC - H_ / 2, YC - gap, lo, hi); slab(YC + gap, YC + H_ / 2, lo, hi); slab(YC - gap, YC + gap, s * .40, hi); slab(YC - gap, YC + gap, lo, s * .028)   # open behind the brass plate, for the wheels
    w_, h_, c_ = HW - .20, Y1 - Y0 - .16, zc + s * .02
    for y in (-1, 1): box(nm, (7.970, YC + y * h_ / 2, c_), (.016, .035, w_ + .035), 'steel', .004)
    box(nm, (7.970, YC, c_ + s * w_ / 2), (.016, h_ - .035, .035), 'steel', .004)
    for y in (-1, 1): box(nm, (7.970, YC + y * (h_ / 2 + .19) / 2, c_ - s * w_ / 2), (.016, h_ / 2 - .19 - .017, .035), 'steel', .004)
    for i in range(6):
        for y in (-1, 1): lathe(nm, (7.962, YC + y * ((Y1 - Y0 - .16) / 2), zc + s * .02 - (HW - .20) / 2 + (HW - .20) * i / 5), [(.011, 0), (.011, -.003), (.007, -.0065), (0, -.0075)], 'steel', 'x', 20)
    for i in range(1, 4): lathe(nm, (7.962, YC - (Y1 - Y0 - .16) / 2 + (Y1 - Y0 - .16) * i / 4, zc + s * .02 + s * (HW - .20) / 2), [(.011, 0), (.011, -.003), (.007, -.0065), (0, -.0075)], 'steel', 'x', 20)
    # half of the brass plate, two windows cut in it, a lip round each
    pz, ph = .43, .36; zs = [ZC + s * q for q in (.115, .30)]; half = .072; wy = .060
    for (y0, y1) in ((-ph / 2, -wy), (wy, ph / 2)): box(nm, (7.967, YC + (y0 + y1) / 2, ZC + s * pz / 2), (.018, y1 - y0, pz - .002), 'brass', .0015)
    cuts = sorted([0] + [q for a in (.115, .30) for q in (a - half, a + half)] + [pz]); 
    for a, b_ in zip(cuts[::2], cuts[1::2]): box(nm, (7.967, YC, ZC + s * (a + b_) / 2), (.018, wy * 2 + .001, b_ - a), 'brass', .0015)
    for z in zs:
        for y in (-1, 1): box(nm, (7.956, YC + y * (wy + .004), z), (.008, .008, half * 2 + .016), 'brass', .002)
        for q in (-1, 1): box(nm, (7.956, YC, z + q * (half + .004)), (.008, wy * 2 + .010, .008), 'brass', .002)
    for y in (-1, 1):
        for z in (.025, pz - .025): lathe(nm, (7.958, YC + y * (ph / 2 - .022), ZC + s * z), [(.009, 0), (.009, -.002), (.0055, -.0045), (0, -.005)], 'brass', 'x', 20)
    box(nm, (8.110, YC, ZC + s * .215), (.006, gap * 2 + .02, .40), 'dark')
    # guides the bolts slide in
    for y in (-.70, -.44, .44, .70):
        for z in (.10, .40): box(nm, (7.950, YC + y, ZC + s * z), (.050, .092, .050), 'steel', .006)
# the lining of the opening in the wall: walnut with a brass bead
for a, b_, m, x, t in ((0, .045, 'walnut', 7.945, .048), (.012, .016, 'brass', 7.920, .004)):
    for s in (-1, 1): box('jamb', (x, YC, ZC + s * (1.45 + (a + b_) / 2)), (t, 1.9 + b_ * 2, b_ - a), m, .001); box('jamb', (x, YC + s * (.95 + (a + b_) / 2), ZC), (t, b_ - a, 2.9 + a * 2), m, .001)
bolt = lathe('bolt', (0, 0, 0), [(0, -.262), (.017, -.262), (.024, -.254), (.024, .254), (.017, .262), (0, .262)], 'silver', 'z', 40); lathe('bolt', (0, 0, .20), [(.030, -.012), (.032, -.008), (.032, .008), (.030, .012)], 'brass', 'z', 40)
# a number wheel lying on its side: milled rims, ten flats for the numerals
lathe('wheel', (0, 0, 0), [(.020, -.064), (.098, -.064), (.101, -.061), (.101, -.050), (.098, -.047), (.0955, -.045), (.0955, .045), (.098, .047), (.101, .050), (.101, .061), (.098, .064), (.020, .064)], 'brass', 'z', 240, lambda a, r, h: .0032 * (.5 + .5 * math.cos(a * 60)) if r > .0975 else 0, hard=50)
def curve(p, n=9):  # a smooth line through the points
    q = [Vector(a) for a in p]; q = [q[0] * 2 - q[1]] + q + [q[-1] * 2 - q[-2]]; o = []
    for i in range(1, len(q) - 2):
        for k in range(n): t = k / n; a, b, c, d = q[i - 1:i + 3]; o.append(tuple(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)))
    return o + [tuple(q[-2])]
# ---- trophies, a medal on its stand, the file
def plinth(n, w, h): box(n, (0, h / 2, 0), (w, h, w), 'marble', .004); box(n, (0, h + .004, 0), (w * .82, .010, w * .82), 'marble', .003); box(n, (-w / 2 - .0008, h / 2, 0), (.002, h * .55, w * .66), 'gold', .0008)
plinth('cup', .115, .055); prof = [(0, .062), (.040, .062), (.042, .066), (.038, .071)] + arc(.034, .073, .010, .100, -.006) + [(.010, .112), (.015, .116), (.0165, .121), (.015, .126), (.010, .130), (.011, .137)] + arc(.016, .141, .060, .205, .013, 14) + arc(.060, .205, .062, .268, -.004, 10) + [(.066, .276), (.0675, .279), (.066, .282), (.0635, .281)] + arc(.0600, .270, .0575, .206, .003, 8) + arc(.0560, .200, 0, .150, .014, 10)
lathe('cup', (0, 0, 0), prof, 'gold', 'y', 120, lambda a, r, h: .0011 * (.5 + .5 * math.cos(a * 24)) * min(1, max(0, (h - .142) / .01), max(0, (.196 - h) / .01)) if .142 < h < .196 and r > .02 else 0, hard=40)
for y in (.212, .262): lathe('cup', (0, 0, 0), [(.0612, y - .0016), (.0632, y - .0008), (.0632, y + .0008), (.0612, y + .0016)], 'gold', 'y', 96)
for s in (-1, 1): tube('cup', curve([(0, .262, s * .062), (0, .275, s * .078), (0, .272, s * .097), (0, .250, s * .108), (0, .224, s * .103), (0, .200, s * .086), (0, .184, s * .066), (0, .178, s * .050)]), lambda t: .0042 + .0014 * math.sin(t * math.pi), 'gold', seg=16)
plinth('urn', .095, .045); lathe('urn', (0, 0, 0), [(0, .052), (.031, .052), (.033, .056), (.029, .060)] + arc(.026, .062, .007, .090, -.005) + [(.007, .118), (.011, .122), (.012, .126), (.008, .130)] + arc(.012, .134, .041, .186, .010, 12) + [(.0425, .192), (.045, .195), (.045, .199), (.0425, .202)] + arc(.041, .203, .010, .226, .008, 10) + [(.006, .232), (.0095, .240), (.008, .249), (0, .253)], 'silver', 'y', 110, lambda a, r, h: .0009 * (.5 + .5 * math.cos(a * 18)) if .138 < h < .184 and r > .014 else 0, hard=40)
LEAN = Matrix.Rotation(math.radians(-16), 4, 'Z'); box('stand', (0, .012, 0), (.10, .024, .13), 'marble', .003); box('stand', (.012, .108, 0), (.012, .186, .118), 'velvet', .003, LEAN)
at = LEAN @ Matrix.Translation((.004, 0, 0))
lathe('medal', (0, .074, 0), [(0, -.0032), (.0365, -.0032), (.0385, -.0048), (.0410, -.0052), (.0425, -.0040), (.0425, .0010), (0, .0010)], 'gold', 'x', 120, cage=at, hard=30); tube('medal', [(-.0015, .121 + .0055 * math.sin(a), .0055 * math.cos(a)) for a in [math.tau * k / 24 for k in range(24)]], .0012, 'gold', True, 10, at)
tube('medal', [(-.0033, .074 + .0205 * math.sin(a), .0205 * math.cos(a)) for a in [math.tau * k / 72 for k in range(72)]], .0006, 'gold', True, 8, at)
for s in (-1, 1):  # a laurel wreath round an empty middle, where a name can go
    tube('medal', [(-.0033, .074 + .0285 * math.sin(a), s * .0285 * math.cos(a)) for a in [math.radians(-84 + 146 * k / 40) for k in range(41)]], .0005, 'gold', False, 8, at)
    for i in range(11):
        for e in (-1, 1):
            a = math.radians(-76 + 13 * i); c = Vector((0, .074 + (.0285 + e * .0030) * math.sin(a), s * (.0285 + e * .0030) * math.cos(a))); d = Vector((0, math.cos(a + e * -.55), -s * math.sin(a + e * -.55))); w = Vector((0, -d.z, d.y)); v, f = [], []
            for j in range(9):
                t = j / 8 * 2 - 1; hw = .00165 * (1 - t * t) ** .8 * (1 - .25 * t); v += [tuple(c + d * t * .0045 + w * hw * q + Vector((-.0032 - h, 0, 0))) for q, h in ((-1, 0), (-.45, .0007), (0, .0004), (.45, .0007), (1, 0))]
            f = [(j * 5 + k, j * 5 + k + 1, j * 5 + 6 + k, j * 5 + 5 + k) for j in range(8) for k in range(4)]; add('medal', v, f, 'gold', 60, at)
for s in (-1, 1):  # ribbon: two bands that cross behind the ring, with a little sag
    v, f = [], []; n = 16
    for i in range(n + 1): t = i / n; y = .118 + t * .082; z = s * (.002 + t * .030); x = -.0012 - .0016 * math.sin(t * 3) - (.0012 if s > 0 else 0); v += [(x, y - .004 * s * 0, z - .0125), (x - .0006, y, z), (x, y, z + .0125)]
    f = [(i * 3 + k, i * 3 + k + 1, i * 3 + 4 + k, i * 3 + 3 + k) for i in range(n) for k in range(2)]; add('medal', v, f, 'silk', 60, at)
# the file: two boards over a block of paper, cloth spine, ribbon
FWD, FHT, FT = .320, .440, .034
for x in (-FT / 2, FT / 2): box('file', (x, FHT / 2, 0), (.0032, FHT, FWD), 'cover', .0012)
box('file', (0, FHT / 2, -FWD / 2 + .002), (FT + .003, FHT, .004), 'cover', .0018); box('file', (0, FHT / 2, .004), (FT - .006, FHT - .012, FWD - .020), 'paper', .001)
for y in (.10, .34): box('file', (-FT / 2 - .0018, y, FWD / 2 - .010), (.0012, .012, .020), 'silk')

XF = lambda t, rot=0: Matrix.Translation(t) @ Matrix.Rotation(rot, 4, 'Y')
PLACE = {'cups': [[8.27, SH + .005, ZC, 1.12]], 'urns': [[8.27, SH + .005, ZC - 1.16, 1.12], [8.27, SH + .005, ZC + 1.16, 1.12]], 'medals': [[8.24, SH + .005, ZC + z, 1.15] for z in (-.80, -.44, .44, .80)]}
json.dump({'lamps': [[round(X - .140, 4), round(y, 4), round(z, 4)] for y, z, w in LAMPS], 'frames': [[round(X - .012, 4), y, round(ZC + z, 4)] for y in ROWS for z in COLS], 'size': [FW, FH], 'file': [round(X - .052, 4), 2.069, ZC], 'wheels': [round(ZC + q, 4) for q in (-.30, -.115, .115, .30)], 'wheelAt': [8.058, YC], 'bolts': [round(YC + y, 4) for y in (.70, .44, -.44, -.70)], 'boltX': 7.944, **PLACE}, open(OUT + '/vault.json', 'w'))
# join each node, unwrap what is baked
def join(n):
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in nodes[n]]; bpy.context.view_layer.objects.active = nodes[n][0]; bpy.ops.object.join(); o = bpy.context.object; o.name = n; nodes[n] = o; return o
for n in list(nodes): join(n)
def unwrap(names, margin):
    bpy.ops.object.select_all(action='DESELECT')
    for n in names: nodes[n].data.uv_layers.new(name='UVMap'); nodes[n].select_set(True)
    bpy.context.view_layer.objects.active = nodes[names[0]]; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=margin, area_weight=0, correct_aspect=True, scale_to_bounds=False); bpy.ops.uv.pack_islands(margin=margin, rotate=True); bpy.ops.object.mode_set(mode='OBJECT')
unwrap(['in', 'drawer'], .0012); unwrap(['leafL', 'leafR'], .0012)
bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in nodes.values()]
bpy.ops.export_scene.gltf(filepath=OUT + '/vault.glb', use_selection=True, export_format='GLB', export_materials='EXPORT', export_yup=True, export_apply=True); print('glb', os.path.getsize(OUT + '/vault.glb'))
if ONLY: sys.exit()
# ---- light. Stand-ins for what the page places itself, so they throw their shadows
def put(n, t, k=1, rot=0): o = nodes[n].copy(); S.collection.objects.link(o); q = P(t); o.matrix_world = Matrix.Translation(q) @ Matrix.Scale(k, 4) @ o.matrix_world; return o
for k, n in (('cups', 'cup'), ('urns', 'urn'), ('medals', 'medal'), ('medals', 'stand')): [put(n, p[:3], p[3]) for p in PLACE[k]]
put('file', (X - .052, 2.069, ZC)); [box('frame%d' % i, (X - .013, y, ZC + z), (.024, FH, FW), 'dark') for i, (y, z) in enumerate([(y, z) for y in ROWS for z in COLS])]
for n in ('cup', 'urn', 'medal', 'stand', 'file', 'bolt', 'wheel', 'glow'): nodes[n].hide_render = True
S.render.engine = 'CYCLES'; C = S.cycles; C.samples = SPP; C.max_bounces = 5; C.sample_clamp_indirect = 3; C.use_denoising = False
def light(kind, loc, to, e, size, sy=None):
    l = D.lights.new('l', kind); l.energy = e; o = D.objects.new('l', l); o.location = P(loc); o.rotation_euler = (P(to) - P(loc)).to_track_quat('-Z', 'Y').to_euler(); S.collection.objects.link(o)
    if kind == 'AREA': l.shape = 'RECTANGLE'; l.size = size; l.size_y = sy or size
    return o
def bake(names, l):
    im = D.images.new('b', RES, RES, float_buffer=True, alpha=False)
    for m in M.values(): t = m.node_tree; n = t.nodes.get('bk') or t.nodes.new('ShaderNodeTexImage'); n.name = 'bk'; n.image = im; t.nodes.active = n
    bpy.ops.object.select_all(action='DESELECT'); [nodes[n].select_set(True) for n in names]; bpy.context.view_layer.objects.active = nodes[names[0]]; S.render.bake.margin = 4; S.render.bake.use_clear = True
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}); a = np.empty(RES * RES * 4, 'f'); im.pixels.foreach_get(a); D.images.remove(im); S.collection.objects.unlink(l); return a.reshape(RES, RES, 4)[::-1, :, :3].mean(-1).copy()
for n in ('leafL', 'leafR'): nodes[n].hide_render = True
A = []
for y, z, w in LAMPS: A.append(bake(['in', 'drawer'], light('AREA', (X - .140, y - .004, z), (X - .125, y - 1, z), 1, .012, w * .9))); print('lamp', len(A), A[-1].max(), flush=True)
A.append(bake(['in', 'drawer'], light('AREA', (5.2, 2.3, 4.2), (8.3, 2.0, 4.75), 40, 3.0, 2.6)))
for n in ('leafL', 'leafR'): nodes[n].hide_render = False
A.append(bake(['leafL', 'leafR'], light('AREA', (7.66, 3.30, 4.75), (7.97, 2.0, 4.75), 1, 1.5, .03))); A.append(bake(['leafL', 'leafR'], light('AREA', (4.6, 2.2, 2.2), (7.9, 2.0, 4.75), 40, 3.0, 2.4)))
np.savez_compressed(OUT + '/vault.npz', a=np.array(A, 'f2')); print('done')
