"""The grand piano by the side window, built from the measures of a 2.1 m concert-room grand, with its light and its shadow.

Local measures in metres: u to the pianist's right, h up, v from the keys towards the tail. `page` puts it in the room (x right, y up, z into the room).
Run: python piano.py <out folder> [samples]. Writes piano.glb (shape and soft light), piano-top.webp (the strings and the iron
plate from above, path traced) and piano-floor.webp (what it takes away from the light on the floor).
"""
import json, math, os, struct, sys
import bpy, bmesh, numpy as np
from mathutils import Vector
from PIL import Image, ImageDraw
from post import exr
OUT = '../../public/a/'; TMP = sys.argv[1]; SPP = int(sys.argv[2]) if len(sys.argv) > 2 else 96; os.makedirs(TMP, exist_ok=True)
O, TURN, SHORT = (-5.95, 4.05), math.radians(12), math.radians(19)          # front left corner, turn of the tail, lid on the short stick
U, V = (math.cos(TURN), math.sin(TURN)), (math.sin(TURN), -math.cos(TURN))
page = lambda u, h, v: (O[0] + u * U[0] + v * V[0], h, O[1] + u * U[1] + v * V[1])
P = lambda p: Vector((p[0], -p[2], p[1]))
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; D = bpy.data
NAMES = ['lacquer', 'inside', 'brass', 'ivory', 'ebony', 'leather', 'felt', 'paper', 'glow']
LOOK = {'lacquer': ((.006, .006, .007), .05, 0), 'inside': ((.50, .30, .11), .34, 1), 'brass': ((.72, .46, .19), .2, 1), 'ivory': ((.72, .68, .60), .25, 0), 'ebony': ((.012, .011, .011), .3, 0), 'leather': ((.018, .016, .016), .42, 0), 'felt': ((.16, .012, .016), .9, 0), 'paper': ((.62, .57, .47), .8, 0), 'glow': ((0, 0, 0), .5, 0),
        'spruce': ((.42, .22, .085), .32, 0), 'steel': ((.75, .74, .72), .22, 1), 'copper': ((.70, .32, .16), .28, 1), 'floor': ((.045, .045, .05), .5, 0), 'maple': ((.20, .085, .035), .3, 0)}
M = {}
for n, (c, r, m) in LOOK.items():
    a = D.materials.new(n); a.use_nodes = True; b = a.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = m; M[n] = a
M['glow'].node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value = (1, .62, .30, 1); M['glow'].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 26
web, trace = [], []   # what the page draws, and what only the path tracer needs

def put(name, v, f, m, bev=0, seg=3, smooth=True, only=False, place=None):
    me = D.meshes.new(name); me.from_pydata([P(page(*(place(*p) if place else p))) for p in v], [], f); me.materials.append(M[m]); b = bmesh.new(); b.from_mesh(me)
    bmesh.ops.recalc_face_normals(b, faces=b.faces)
    if bev: bmesh.ops.bevel(b, geom=[e for e in b.edges if len(e.link_faces) == 2 and e.calc_face_angle() > .6], offset=bev, segments=seg, affect='EDGES', profile=.5, clamp_overlap=True)
    b.to_mesh(me); b.free(); me.polygons.foreach_set('use_smooth', [smooth] * len(me.polygons)); o = D.objects.new(name, me); S.collection.objects.link(o); (trace if only else web).append(o)
    if smooth: w = o.modifiers.new('n', 'WEIGHTED_NORMAL'); w.keep_sharp = True; me.set_sharp_from_angle(angle=math.radians(42 if bev else 50))
    return o
def box(c, s, m, bev=0, **k):
    x, y, z = (q / 2 for q in s); v = [(c[0] + i * x, c[1] + j * y, c[2] + l * z) for i in (-1, 1) for j in (-1, 1) for l in (-1, 1)]
    return put('box', v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], m, bev, **k)
def slab(line, h0, h1, m, bev=0, **k):
    n = len(line); v = [(u, h0, w) for u, w in line] + [(u, h1, w) for u, w in line]
    return put('slab', v, [tuple(range(n)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], m, bev, **k)
def tube(pts, r, m, seg=10, **k):   # round bar through points; r may change along it
    v, f = [], []; r = r if isinstance(r, (list, tuple)) else [r] * len(pts)
    for i, p in enumerate(pts):
        d = Vector(pts[min(i + 1, len(pts) - 1)]) - Vector(pts[max(i - 1, 0)]); d.normalize(); a = d.orthogonal().normalized(); b = d.cross(a); v += [tuple(Vector(p) + (a * math.cos(2 * math.pi * j / seg) + b * math.sin(2 * math.pi * j / seg)) * r[i]) for j in range(seg)]
    for i in range(len(pts) - 1): f += [(i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j) for j in range(seg)]
    return put('tube', v, f + [tuple(range(seg)), tuple(range((len(pts) - 1) * seg, len(pts) * seg))], m, **k)
def turned(u, v, prof, m, seg=24, **k):
    q, f = [], []
    for r, h in prof: q += [(u + r * math.cos(2 * math.pi * i / seg), h, v + r * math.sin(2 * math.pi * i / seg)) for i in range(seg)]
    for j in range(len(prof) - 1): f += [(j * seg + i, j * seg + (i + 1) % seg, (j + 1) * seg + (i + 1) % seg, (j + 1) * seg + i) for i in range(seg)]
    return put('turned', q, f, m, **k)

# ---- the case: straight on the bass side, the long S curve on the treble side ----
WIDE, LONG, BACK = 1.48, 2.11, .30   # the keys end and the strings begin at BACK
def bez(a, b, c, d, n): return [tuple((1 - t) ** 3 * a[i] + 3 * (1 - t) ** 2 * t * b[i] + 3 * (1 - t) * t * t * c[i] + t ** 3 * d[i] for i in (0, 1)) for t in np.linspace(0, 1, n, endpoint=False)]
def outline(v0):
    return [(0, v0), (WIDE, v0)] + bez((WIDE, .62), (WIDE, 1.06), (1.02, 1.06), (.93, 1.50), 30) + bez((.93, 1.50), (.86, 1.86), (.74, LONG), (.46, LONG), 26) + bez((.46, LONG), (.20, LONG), (.0, 2.06), (.0, 1.86), 18) + [(0, 1.86)]
def inset(line, d):
    n = len(line); out = []
    for i in range(n):
        a, b, c = (Vector(line[j % n]) for j in (i - 1, i, i + 1)); p, q = (b - a).normalized(), (c - b).normalized(); x = Vector((-p.y, p.x)); y = Vector((-q.y, q.x)); m = (x + y).normalized(); out.append(tuple(b + m * d / max(.35, m.dot(x))))
    return out
case, inner = outline(BACK), inset(outline(BACK), .052)
n = len(case); H0, H1 = .705, 1.012
v = [(u, h, w) for line, h in ((case, H0), (case, H1), (inner, H1), (inner, H0)) for u, w in line]
put('rim', v, [(k * n + i, k * n + (i + 1) % n, ((k + 1) % 4) * n + (i + 1) % n, ((k + 1) % 4) * n + i) for k in range(4) for i in range(n)], 'lacquer', .005, 3)
slab(inset(case, .03), .716, .74, 'lacquer')                                     # the closed bottom, seen in the floor
# the iron plate and what stands on it: the page wears the path traced picture on this shape
plate = inset(case, .054); slab(plate, .885, .905, 'inside')
edge = [q for q in inset(case, .054) if q[1] > .5]
def far(u):                                                                       # where a string from u ends: a hand's width short of the curve
    a = sorted((q for q in edge if q[0] > .3), key=lambda q: q[0]); return max(BACK + .34, float(np.interp(u, [q[0] for q in a], [q[1] for q in a])) - .20 - .10 * max(0, .5 - u))
for k in range(5): u = .16 + .285 * k; tube([(u, .935, BACK + .12), (u - .03, .945, BACK + .12 + (far(u) - BACK) * .5), (u - .05, .925, far(u) + .02)], [.013, .016, .012], 'inside', 8)
for k in range(66): u = .15 + 1.10 * k / 65; box((u, .945, BACK + .19 + .03 * (1 - k / 65)), (.0105, .030, .055), 'ebony', .002, seg=1)
# keyboard: cheeks, key slip, fallboard, fifty-two white and thirty-six black keys
for u in (.045, WIDE - .045): slab([(u - .045, -.02), (u + .045, -.02), (u + .045, BACK), (u - .045, BACK)], H0, .93, 'lacquer', .012)
box((WIDE / 2, .745, .14), (WIDE - .02, .07, .32), 'lacquer', .004); box((WIDE / 2, .775, -.008), (WIDE - .18, .045, .02), 'lacquer', .004)
W = 1.2272 / 52; x0 = (WIDE - 1.2272) / 2
for u in ((.09 + x0) / 2, WIDE - (.09 + x0) / 2): box((u, .80, .075), (x0 - .092, .05, .15), 'lacquer', .004)
for i in range(52): box((x0 + W * (i + .5), .796, .080), (W - .0011, .022, .148), 'ivory', .0012, seg=1)
for i in range(51):
    if (i % 7) not in (1, 4): box((x0 + W * (i + 1), .812, .106), (.0105, .016, .096), 'ebony', .002, seg=1)
box((WIDE / 2, .808, .1565), (1.23, .006, .005), 'felt'); put('fall', [(.09, .80, .160), (WIDE - .09, .80, .160), (WIDE - .09, .93, .205), (.09, .93, .205), (.09, .80, .20), (WIDE - .09, .80, .20), (WIDE - .09, .945, .24), (.09, .945, .24)], [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (3, 2, 6, 7), (0, 3, 7, 4), (1, 2, 6, 5)], 'lacquer', .006)
# music desk with a score left open on it
tilt = lambda u, h, w: (u, 1.018 + h * math.cos(.30) - w * math.sin(.30), .36 + h * math.sin(.30) + w * math.cos(.30))
box((WIDE / 2, .125, 0), (.74, .25, .016), 'lacquer', .006, place=tilt); box((WIDE / 2, .006, -.022), (.74, .012, .045), 'lacquer', .004, place=tilt)
for s in (-1, 1): put('page', [(WIDE / 2 + s * .235 * t, .012 + h * .30, -.012 - .016 * math.sin(math.pi * min(1, t * 1.15))) for h in (0, 1) for t in np.linspace(0, 1, 9)], [(i, i + 1, i + 10, i + 9) for i in range(8)], 'paper', place=tilt)
# the lid, hinged on the bass side and resting on the short stick, with its front leaf folded back over it
def raised(u, h, w): c, s = math.cos(SHORT), math.sin(SHORT); return (-.006 + u * c - h * s, H1 + .006 + u * s + h * c, w)
grow = lambda line: inset(line, -.014)
slab(grow(outline(.40)), 0, .021, 'lacquer', .0062, seg=4, place=raised); slab([(-.014, .41), (WIDE + .014, .41), (WIDE + .014, .73), (-.014, .73)], .0225, .0405, 'lacquer', .0055, place=raised)
for w in (.56, 1.62): tube([(-.012, H1 + .004, w - .05), (-.012, H1 + .004, w + .05)], .0065, 'brass', 10)
tube([(1.36, .985, .86), raised(1.22, -.002, .885)], .0085, 'lacquer', 10); turned(1.36, .86, [(0, 1.0), (.017, 1.0), (.017, 1.018), (.010, 1.022), (0, 1.022)], 'brass', 16)
# legs: a square block, a long taper, a brass ferrule and a caster
def leg(u, w):
    def ring(s, h): return [(u + a * s, h, w + b * s) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    for lo, hi, a, b, bev in ((.60, H0 + .004, .066, .066, .006), (.578, .60, .054, .054, .004), (.125, .578, .034, .058, .005)):
        put('leg', ring(a, lo) + ring(b, hi), [(0, 1, 2, 3), (4, 5, 6, 7)] + [(i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i) for i in range(4)], 'lacquer', bev)
    put('shoe', ring(.036, .098) + ring(.037, .126), [(0, 1, 2, 3), (4, 5, 6, 7)] + [(i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i) for i in range(4)], 'brass', .003)
    turned(u, w, [(0, .060), (.020, .060), (.024, .072), (.016, .080), (.016, .10)], 'brass', 16)
    for s in (-1, 1): tube([(u + s * .010, .031, w), (u + s * .026, .031, w)], .031, 'brass', 20, bev=.003)
    turned(u, w, [(.0, .0), (.052, .0), (.055, .004), (.050, .010), (.034, .008), (0, .008)], 'brass', 28)
leg(.13, .26); leg(WIDE - .13, .26); leg(.44, 1.72)
# pedal lyre
for u in (-.085, .085): tube([(WIDE / 2 + u * 1.25, H0, .36), (WIDE / 2 + u, .40, .37), (WIDE / 2 + u * 1.15, .135, .375)], .017, 'lacquer', 12)
box((WIDE / 2, .110, .375), (.32, .062, .11), 'lacquer', .012)
for k in (-1, 0, 1): tube([(WIDE / 2 + k * .072, .098, .34), (WIDE / 2 + k * .072, .088, .24), (WIDE / 2 + k * .072, .074, .19)], [.007, .011, .017], 'brass', 12); tube([(WIDE / 2 + k * .030, .14, .372), (WIDE / 2 + k * .030, H0, .37)], .0035, 'brass', 8)
tube([(WIDE / 2 - .10, .12, .42), (WIDE / 2 - .10, H0, .86)], .006, 'brass', 8); tube([(WIDE / 2 + .10, .12, .42), (WIDE / 2 + .10, H0, .86)], .006, 'brass', 8)
# the bench: a deep buttoned cushion on a polished frame
def cushion(u, w):
    a = min(1 - abs(u / .375), 1 - abs(w / .175)); d = sum(math.exp(-((u - x) ** 2 + (w - z) ** 2) / .0011) for x in (-.27, -.09, .09, .27) for z in (-.085, .085)); return .485 + .052 * (1 - (1 - min(1, a * 3.2)) ** 3) - .022 * d
N1, N2 = 45, 25; g = [(-.375 + .75 * i / (N1 - 1), -.175 + .35 * j / (N2 - 1)) for j in range(N2) for i in range(N1)]
put('cushion', [(WIDE / 2 + a, cushion(a, b), -.52 + b) for a, b in g], [(j * N1 + i, j * N1 + i + 1, (j + 1) * N1 + i + 1, (j + 1) * N1 + i) for j in range(N2 - 1) for i in range(N1 - 1)], 'leather')
box((WIDE / 2, .478, -.52), (.752, .020, .352), 'leather', .008); box((WIDE / 2, .435, -.52), (.72, .070, .32), 'lacquer', .008)
for a in (-1, 1):
    for b in (-1, 1): put('leg', [(WIDE / 2 + a * .325 + i * s, h, -.52 + b * .125 + j * s) for s, h in ((.016, 0), (.026, .41)) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(0, 1, 2, 3), (4, 5, 6, 7)] + [(i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i) for i in range(4)], 'lacquer', .003)
# a slim brass lamp over the score: the one warm light on this side of the room
tube([(WIDE / 2, 1.012, .47), (WIDE / 2, 1.15, .475), (WIDE / 2, 1.30, .45), (WIDE / 2, 1.335, .40)], .0055, 'brass', 10); turned(WIDE / 2, .47, [(0, 1.012), (.052, 1.012), (.055, 1.018), (.048, 1.026), (.010, 1.030), (0, 1.030)], 'brass', 28)
tube([(WIDE / 2 - .17, 1.335, .395), (WIDE / 2 + .17, 1.335, .395)], .0155, 'brass', 16); tube([(WIDE / 2 - .15, 1.3225, .391), (WIDE / 2 + .15, 1.3225, .391)], .0075, 'glow', 8)

# ---- only for the path tracer: soundboard, strings, tuning pins, holes in the plate ----
top = .9065
for k in range(4):
    a, b = .16 + .285 * k + .035, .16 + .285 * (k + 1) - .035; va = BACK + .44; e = lambda u: far(u) - .06
    if e(b) - va > .06: slab([(a, va), (b, va), (b - .03, e(b)), (a - .03, e(a))], top - .0005, top + .0012, 'spruce', only=True)
for i in range(84):
    t = i / 83; u = .135 + 1.19 * t; bass = u < .43; tube([(u, .928, BACK + .10), (u - .012, .930, BACK + .40), (u - .05, .922, far(u) - .01)], .0021 if bass else .0011, 'copper' if bass else 'steel', 6, only=True)
    for q in (0, 1): turned(u + .004 * q, BACK + .065 + .018 * q + .012 * (i % 2), [(.0032, .905), (.0032, .938), (0, .938)], 'steel', 8, only=True)
for u in np.linspace(.20, 1.16, 9): turned(u + .02, far(u + .02) + .105 + .02 * math.sin(u * 3), [(0, top + .0014), (.030, top + .0014)], 'spruce', 28, only=True); turned(u + .02, far(u + .02) + .105 + .02 * math.sin(u * 3), [(.030, top), (.031, top + .005), (.037, top + .005), (.039, top)], 'inside', 28, only=True)
tube([(.12, .915, BACK + .118), (1.34, .915, BACK + .118)], .007, 'brass', 8, only=True); box((WIDE / 2, .915, BACK + .255), (1.22, .010, .030), 'felt', only=True)

# ---- the room round it, for light ----
bpy.ops.import_scene.gltf(filepath=os.path.abspath(OUT + 'room.glb')); room = [o for o in S.objects if o.type == 'MESH' and o not in web and o not in trace]
for o in room:   # without the old piano
    b = bmesh.new(); b.from_mesh(o.data); mw = o.matrix_world; dead = [f for f in b.faces if (lambda c: -6.9 < c.x < -4.2 and c.z < 2.4 and -5.2 < c.y < -.8)(mw @ f.calc_center_median())]; bmesh.ops.delete(b, geom=dead, context='FACES'); b.to_mesh(o.data); b.free()
    for i in range(len(o.material_slots)): o.material_slots[i].material = M['maple'] if 'walnut' in o.material_slots[i].material.name else M['floor']
fm = D.meshes.new('floor'); fm.from_pydata([P(p) for p in ((-8, 0, 0), (8, 0, 0), (8, 0, 10.5), (-8, 0, 10.5))], [], [(0, 1, 2, 3)]); fm.materials.append(M['floor']); floor = D.objects.new('floor', fm); S.collection.objects.link(floor)
def lamp(p, to, e, col, size, sy=None, kind='AREA'):
    l = D.lights.new('l', kind); l.energy = e; l.color = col; o = D.objects.new('l', l); o.location = P(p); o.rotation_euler = (P(to) - P(p)).to_track_quat('-Z', 'Y').to_euler(); S.collection.objects.link(o)
    if kind == 'AREA': l.shape = 'RECTANGLE'; l.size = size; l.size_y = sy or size
    else: l.shadow_soft_size = size
    return o
# the same lights the room was baked with
lamp((0, 2.4, -.25), (0, 2.4, 5), 95, (.62, .74, 1), 15.8, 4.6); s = lamp((-8.25, 2.4, 5.25), (0, 2.4, 5.25), 48, (.66, .76, 1), 10.1, 4.6); lamp((0, .5, -.3), (0, 1.2, 1), 26, (1, .62, .36), 15.8, 1.0); lamp((6.6, 1.7, 1.7), (0, 0, 0), 15, (1, .62, .32), .035, kind='POINT')
for x, e in ((7.45, 60), (-7.45, 26)): lamp((x, 4.95, 5.25), (x, 9, 5.25), e, (1, .60, .30), .5, 10.1)
S.render.engine = 'CYCLES'; C = S.cycles; C.samples = SPP; C.max_bounces = 6; C.sample_clamp_indirect = 4; C.use_denoising = True; S.view_settings.view_transform = 'Raw'; S.render.image_settings.file_format = 'OPEN_EXR'; S.render.image_settings.color_depth = '16'
cam = D.cameras.new('c'); cam.type = 'ORTHO'; co = D.objects.new('c', cam); S.collection.objects.link(co); S.camera = co
def above(name, centre, w, h, turn, W, H, clip=9):
    cam.ortho_scale = max(w, h); cam.sensor_fit = 'AUTO'; cam.clip_end = clip; co.location = P(centre); co.rotation_euler = (0, 0, turn); S.render.resolution_x, S.render.resolution_y = W, H; S.render.filepath = f'{TMP}/{name}.exr'; bpy.ops.render.render(write_still=True); return exr(f'{TMP}/{name}.exr')[..., :3]
code = lambda a, k: (np.sqrt(np.clip(a / k, 0, 1)) * 255)

# 1. light on the floor with and without the piano
F0, F1 = (-8, .9), (-2.9, 6.4); mid = ((F0[0] + F1[0]) / 2, 4.6, (F0[1] + F1[1]) / 2); size = (F1[0] - F0[0], F1[1] - F0[1])
for o in web + trace + room: o.visible_camera = False
def on(yes): [setattr(o, 'hide_render', not yes) for o in web + trace]
w, h = 238, 256; on(True); a = above('floor-a', mid, *size, 0, w, h); on(False); b = above('floor-b', mid, *size, 0, w, h); on(True); r = np.where(b.mean(2) < b.mean() * .15, 1, np.clip(a.mean(2) / np.maximum(b.mean(2), 1e-6), 0, 1)); r = np.maximum(r, np.exp(-((np.arange(w) - 12).clip(0)) / 1.5)[None]); print('floor light left', r.min().round(3), r.mean().round(3))
Image.fromarray((r * 255).astype('u1')).save(OUT + 'piano-floor.webp', quality=92, method=6)
# 2. the strings from above, lit through the opening under the lid
for o in web + trace: o.visible_camera = o in trace or o.data.materials[0].name in ('inside', 'ebony') and o.name != 'lid'
BOX = (0, BACK, WIDE, LONG); c = page((BOX[0] + BOX[2]) / 2, 2.5, (BOX[1] + BOX[3]) / 2); w, h = BOX[2] - BOX[0], BOX[3] - BOX[1]
glint = lamp(page(1.9, 2.3, 1.1), page(.6, .9, 1.1), 26, (1, .72, .44), .5, 1.4); warm = lamp(page(.74, 1.30, .42), page(.74, .9, 1.3), 1.2, (1, .62, .30), .3, .03)
C.samples = SPP * 2; t = above('top', c, w, h, -TURN, 592, round(592 * h / w)); k = float(np.percentile(t, 99.6)); rgba = Image.fromarray(code(t, k).astype('u1')).convert('RGBA'); hole = Image.new('L', (t.shape[1], t.shape[0])); ImageDraw.Draw(hole).polygon([(q[0] / WIDE * t.shape[1], (1 - (q[1] - BACK) / (LONG - BACK)) * t.shape[0]) for q in plate], fill=255); rgba.putalpha(hole); rgba.save(OUT + 'piano-top.webp', quality=90, method=6); print('top', t.shape, 'peak', k)
# 3. soft light on everything else, kept at the corners of the mesh
for o in list(web): 
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
    o.select_set(False)
D.objects.remove(glint); C.samples = SPP * 2; S.render.bake.target = 'VERTEX_COLORS'; pos, nor, col, mat, idx = [], [], [], [], []; base = 0
for o in S.objects: o.select_set(False)
for o in web:
    o.data.color_attributes.new('L', 'FLOAT_COLOR', 'CORNER'); o.data.color_attributes.active_color = o.data.color_attributes['L']; o.select_set(True)
bpy.context.view_layer.objects.active = web[0]
for o in web: o.data.materials[0].node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value = 0
bpy.ops.object.bake(type='COMBINED', pass_filter={'DIRECT', 'INDIRECT', 'DIFFUSE'}, target='VERTEX_COLORS')
for o in web:
    me = o.data; me.calc_loop_triangles(); L = np.empty(len(me.loops) * 4, 'f'); me.color_attributes['L'].data.foreach_get('color', L); L = L.reshape(-1, 4)[:, :3]; nm = np.array([tuple(q.vector) for q in me.corner_normals]); vi = np.array([l.vertex_index for l in me.loops]); xyz = np.array([tuple(q.co) for q in me.vertices])
    lit = np.zeros((len(me.vertices), 3)); cnt = np.zeros(len(me.vertices)); np.add.at(lit, vi, L); np.add.at(cnt, vi, 1); lit = (lit / np.maximum(cnt, 1)[:, None])[vi]   # smooth the noise over each vertex
    key = np.concatenate([vi[:, None], np.round(nm * 100).astype(int)], 1); u, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); w = xyz[vi[first]]; q = nm[first]
    pos.append(np.stack([w[:, 0], w[:, 2], -w[:, 1]], 1)); nor.append(np.stack([q[:, 0], q[:, 2], -q[:, 1]], 1)); col.append(lit[first]); mat.append(np.full(len(first), NAMES.index(me.materials[0].name))); idx.append(inv[np.array([t.loops[:] for t in me.loop_triangles])].ravel() + base); base += len(first)
pos, nor, col, mat, idx = map(np.concatenate, (pos, nor, col, mat, idx)); peak = float(np.percentile(col, 99.8)); assert base < 65536, base
mid = (pos.min(0) + pos.max(0)) / 2; q = np.round((pos - mid) * 20000).astype('<i2')
head = struct.pack('<2I6f', base, len(idx), *mid, 1 / 20000, peak, k)
body = head + np.concatenate([q, mat[:, None].astype('<i2')], 1).astype('<i2').tobytes() + np.concatenate([np.round(nor * 127).astype('i1'), np.zeros((base, 1), 'i1')], 1).tobytes() + np.concatenate([code(col, peak).astype('u1'), np.zeros((base, 1), 'u1')], 1).tobytes() + idx.astype('<u2').tobytes(); body += bytes(-len(body) % 4)
# a glTF container with one plain buffer, because hosts know the .glb type
note = json.dumps({'asset': {'version': '2.0'}, 'buffers': [{'byteLength': len(body)}]}).encode(); note += b' ' * (-len(note) % 4)
open(OUT + 'piano.glb', 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(note) + len(body)) + struct.pack('<I4s', len(note), b'JSON') + note + struct.pack('<I4s', len(body), b'BIN\0') + body)
print('vertices', base, 'triangles', len(idx) // 3, 'kB', os.path.getsize(OUT + 'piano.glb') // 1000, 'light peak', peak)
