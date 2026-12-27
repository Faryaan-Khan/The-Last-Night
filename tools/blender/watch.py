"""The leather box, opened, and the gold pocket watch in it. Built into the room of still.py, so its light and what the gold mirrors are the same.

The watch follows old chronograph pocket watches with a single button: enamel dial with two sunk registers, blued steel hands, a milled
edge, a ribbed onion crown with the button on top, a bow and a curb chain. Run: python watch.py <pass> <samples> <out folder> <dial.png> [scale]
Passes: closed and lining (the box shut and open, seen from EYE), watch (the inside, close), glint (only what the watch glass mirrors).
Each also writes the distance to every point, from which casket.py makes the surface the picture is laid on.
"""
import math, sys
PASS, SPP, OUT, DIAL = sys.argv[1], int(sys.argv[2]), sys.argv[3], sys.argv[4]; ZOOM = float(sys.argv[5]) if len(sys.argv) > 5 else 1
keep = sys.argv; sys.argv = ['still.py', 'box', '1', OUT]; exec(open('still.py').read().split("name = PASS.split")[0].replace("PASS, SPP, OUT = ", "_ = ")); sys.argv = keep
from mathutils import Matrix
EYES = {'closed': ((7.02, 1.24, 5.47), (7.575, .690, 5.55), 34, 1800, 1300), 'watch': ((7.315, 1.045, 5.55), (7.592, .716, 5.55), 33, 3400, 2300)}
EYES['lining'] = EYES['closed']; EYES['glint'] = EYES['watch']; b = (7.58, T, 5.55)

# ---- the box: take the solid one away, keep its brass and stitching, put a hollow one in its place
for o in list(D.objects):
    if o.get('thing') in ('decanter', 'tumbler0', 'tumbler1') and PASS != 'closed': o.hide_render = False
    if o.get('thing') == 'box' and PASS != 'closed':
        z = [P((0, 0, 0))] and [(o.matrix_world @ v.co) for v in o.data.vertices]; top = max(v.z for v in z)
        if top > T + .069: D.objects.remove(o)   # lid, gap, clasp and the lid's stitches
        elif o.data.materials[0].name == 'leather': D.objects.remove(o)
def hair(name, dark, light, sheen):
    """Velvet: a short pile that is dark where it faces you and light where it turns away, brushed unevenly."""
    def f(t, o):
        n = principled(t, o, dark, .95); n.inputs['Sheen Weight'].default_value = 1; n.inputs['Sheen Roughness'].default_value = .32; n.inputs['Sheen Tint'].default_value = (*sheen, 1); n.inputs['Specular IOR Level'].default_value = .05
        c = t.nodes.new('ShaderNodeTexCoord'); w = node(t, 'TexNoise', Scale=46, Detail=6, Roughness=.62); v = node(t, 'TexNoise', Scale=1500, Detail=4, Roughness=.8); r = t.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color = (*dark, 1); r.color_ramp.elements[1].color = (*light, 1); r.color_ramp.elements[0].position = .36; r.color_ramp.elements[1].position = .70
        for x in (w, v): t.links.new(c.outputs['Object'], x.inputs['Vector'])
        t.links.new(w.outputs[0], r.inputs[0]); t.links.new(r.outputs[0], n.inputs['Base Color']); h = node(t, 'Bump', Strength=1, Distance=.0008); t.links.new(v.outputs[0], h.inputs['Height']); t.links.new(h.outputs[0], n.inputs['Normal'])
    return shader(name, f)
M['velvet'] = hair('velvet', (.0035, .012, .009), (.009, .030, .022), (.16, .42, .32))
def goldy(t, o):
    n = principled(t, o, (.86, .56, .25), .16, 1); c = t.nodes.new('ShaderNodeTexCoord'); w = node(t, 'TexNoise', Scale=210, Detail=7, Roughness=.7); m = node(t, 'MapRange', From_Min=.3, From_Max=.75, To_Min=.10, To_Max=.30); s = node(t, 'TexNoise', Scale=900, Detail=2); s.inputs['Distortion'].default_value = 3
    for x in (w, s): t.links.new(c.outputs['Object'], x.inputs['Vector'])
    t.links.new(w.outputs[0], m.inputs[0]); t.links.new(m.outputs[0], n.inputs['Roughness']); h = node(t, 'Bump', Strength=.10, Distance=.00004); t.links.new(s.outputs[0], h.inputs['Height']); t.links.new(h.outputs[0], n.inputs['Normal'])
M['aurum'] = shader('aurum', goldy)
M['blued'] = shader('blued', lambda t, o: principled(t, o, (.010, .022, .085), .14, 1, .5)); M['steel'] = shader('steel', lambda t, o: principled(t, o, (.55, .55, .56), .22, 1))
def enamel(t, o):
    n = principled(t, o, (.8, .8, .8), .20, 0, 1); i = t.nodes.new('ShaderNodeTexImage'); i.image = D.images.load(DIAL); i.interpolation = 'Cubic'; t.links.new(i.outputs[0], n.inputs['Base Color']); j = t.nodes.new('ShaderNodeTexImage'); j.image = D.images.load(DIAL.replace('.png', '-h.png')); j.image.colorspace_settings.name = 'Non-Color'; h = node(t, 'Bump', Strength=1, Distance=.0006); t.links.new(j.outputs[0], h.inputs['Height']); t.links.new(h.outputs[0], n.inputs['Normal']); t.links.new(h.outputs[0], n.inputs['Coat Normal'])
M['enamel'] = shader('enamel', enamel)

hinge = (b[0] + .100, T + .074)
def swing(p, a): x, y = p[0] - hinge[0], p[1] - hinge[1]; return (hinge[0] + x * math.cos(a) + y * math.sin(a), hinge[1] - x * math.sin(a) + y * math.cos(a), p[2])
OPEN = math.radians(104)
if PASS != 'closed':
    def shell(c, s, wall, floor, bev, turn=0, stitched=False):  # a hollow tray, rim upwards (or, turned over, the lid)
        x, y, z = (k / 2 for k in s); pts = [(-x, -z), (x, -z), (x, z), (-x, z)]; inn = [(-x + wall, -z + wall), (x - wall, -z + wall), (x - wall, z - wall), (-x + wall, z - wall)]; up = -1 if turn else 1
        v = [(c[0] + p[0], c[1] - y * up, c[2] + p[1]) for p in pts] + [(c[0] + p[0], c[1] + y * up, c[2] + p[1]) for p in pts] + [(c[0] + p[0], c[1] + y * up, c[2] + p[1]) for p in inn] + [(c[0] + p[0], c[1] - (y - floor) * up, c[2] + p[1]) for p in inn]
        if turn: v = [swing(p, turn) for p in v]
        f = [(0, 1, 2, 3)] + [(i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i) for i in range(4)] + [(4 + i, 4 + (i + 1) % 4, 8 + (i + 1) % 4, 8 + i) for i in range(4)] + [(8 + i, 8 + (i + 1) % 4, 12 + (i + 1) % 4, 12 + i) for i in range(4)] + [(12, 13, 14, 15)]
        o = mesh('shell', v, f, 'leather', thing='lid' if turn else 'tray'); m = o.modifiers.new('b', 'BEVEL'); m.width = bev; m.segments = 4; m.limit_method = 'ANGLE'; o.data.polygons.foreach_set('use_smooth', [True] * len(f)); return o
    shell((b[0], T + .038, b[2]), (.20, .068, .28), .010, .006, .0032); shell((b[0], T + .092, b[2]), (.204, .036, .284), .011, .006, .0035, OPEN)
    # the lid's lining: padded velvet with a gold cord round it
    n, m = 60, 84; V, F = [], []
    for i in range(n + 1):
        for j in range(m + 1):
            u, w = i / n * 2 - 1, j / m * 2 - 1; e = min(1 - abs(u), (1 - abs(w)) * 1.4); puff = .012 * (1 - math.exp(-e * 7)) + .0006 * math.sin(u * 5 + w * 3); V.append(swing((b[0] + u * .0915, T + .1045 - puff, b[2] + w * .1315), OPEN))
    F = [(i * (m + 1) + j, i * (m + 1) + j + 1, (i + 1) * (m + 1) + j + 1, (i + 1) * (m + 1) + j) for i in range(n) for j in range(m)]; mesh('lining', V, F, 'velvet', True, 'lid')
    for z in (-.09, .09): turned_ = block((hinge[0] + .001, hinge[1], b[2] + z), (.010, .010, .034), 'brass', .003, 'tray')

# ---- the watch, in millimetres on its back: x to the three, y to the twelve, z up out of the dial
LEAN = math.radians(24); G = Matrix.Translation(P((b[0] + .004, T + .056, b[2]))) @ Matrix(((0, 1, 0, 0), (-1, 0, 0, 0), (0, 0, 1, 0), (0, 0, 0, 1))) @ Matrix.Rotation(LEAN, 4, 'X') @ Matrix.Diagonal((.00126, .00126, .00126, 1)) @ Matrix.Translation((-4, -8, 0))
def part(name, v, f, m, smooth=True, uv=None, cage=None, hard=None):
    me = D.meshes.new(name); me.from_pydata(v, [], f); me.materials.append(M[m]); o = D.objects.new(name, me); S.collection.objects.link(o); o.matrix_world = G @ (cage or Matrix()); o['thing'] = 'watch'
    if uv: l = me.uv_layers.new(); [setattr(l.data[i], 'uv', q) for i, q in enumerate(uv)]
    import bmesh; k = bmesh.new(); k.from_mesh(me); bmesh.ops.recalc_face_normals(k, faces=k.faces) if not uv else None; k.to_mesh(me); k.free()
    if smooth: me.polygons.foreach_set('use_smooth', [True] * len(f))
    if hard: me.set_sharp_from_angle(angle=math.radians(hard))
    return o
def lathe(name, prof, m, seg=360, cut=None, cage=None, hard=38):
    v, f, n = [], [], len(prof)
    for r, z in prof: v += [((r - (cut(2 * math.pi * k / seg, r, z) if cut else 0)) * math.sin(2 * math.pi * k / seg), (r - (cut(2 * math.pi * k / seg, r, z) if cut else 0)) * math.cos(2 * math.pi * k / seg), z) for k in range(seg)]
    for i in range(n - 1): f += [(i * seg + k, i * seg + (k + 1) % seg, (i + 1) * seg + (k + 1) % seg, (i + 1) * seg + k) for k in range(seg)]
    return part(name, v, f, m, cage=cage, hard=hard)
def turn(r0, z0, r1, z1, bulge=0, n=8): return [(r0 + (r1 - r0) * i / n + bulge * math.sin(math.pi * i / n) * (z1 - z0) / max(1e-6, math.hypot(r1 - r0, z1 - z0)), z0 + (z1 - z0) * i / n - bulge * math.sin(math.pi * i / n) * (r1 - r0) / max(1e-6, math.hypot(r1 - r0, z1 - z0))) for i in range(n + 1)]
# middle of the case with its milled edge, then the stepped bezel
lathe('back', [(0, -7.2), (18, -7.0)] + turn(18, -7.0, 31, -3.4, 1.2), 'aurum')
lathe('band', [(31, -3.4), (31.6, -3.0), (31.6, -2.5), (32.1, -2.3), (32.1, 1.3), (31.6, 1.5), (31.6, 1.9)], 'aurum', 1440, lambda a, r, z: .34 * (.5 + .5 * math.cos(a * 180)) if r > 32 else 0, hard=60)
lathe('bezel', [(31.6, 1.9)] + turn(31.6, 1.9, 29.6, 3.7, .5) + [(29.3, 3.75), (29.1, 3.45), (28.9, 3.45)] + turn(28.9, 3.45, 27.9, 3.9, .18, 5) + [(27.5, 3.8), (27.3, 3.2), (27.3, .9), (26.6, .5)], 'aurum', hard=30)
# the dial, very slightly domed like fired enamel
seg, rings = 180, 24; v, f, uv = [(0, 0, .75)], [], []
for i in range(1, rings + 1): r = 27 * i / rings; v += [(r * math.sin(math.tau * k / seg), r * math.cos(math.tau * k / seg), .75 - .35 * (i / rings) ** 2) for k in range(seg)]
q = lambda i: (v[i][0] / 27 / 2 + .5, v[i][1] / 27 / 2 + .5)
for k in range(seg): t = (0, 1 + (k + 1) % seg, 1 + k); f.append(t); uv += [q(x) for x in t]
for i in range(rings - 1):
    for k in range(seg): j = (k + 1) % seg; t = (1 + i * seg + k, 1 + i * seg + j, 1 + (i + 1) * seg + j, 1 + (i + 1) * seg + k); f.append(t); uv += [q(x) for x in t]
o = part('dial', v, f, 'enamel', uv=uv); [p.flip() for p in o.data.polygons if (o.data.polygons[0].normal.z < 0)]
for y in (27 * .40, -27 * .42): lathe('lip', [(6.42, .60), (6.50, .80), (6.62, .80), (6.70, .62)], 'aurum', 160, cage=Matrix.Translation((0, y, 0)))
# hands. Hour and minute stand at one minute to twelve; the long centre hand is left out here, the page moves it
def hand(shape, z, a, thick=.16, at=(0, 0), m='blued'):
    n = len(shape); v = [(x, y, 0) for x, y in shape] + [(x, y, thick) for x, y in shape]; f = [tuple(range(n)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    o = part('hand', v, f, m, False, cage=Matrix.Translation((*at, z)) @ Matrix.Rotation(-a, 4, 'Z')); k = o.modifiers.new('b', 'BEVEL'); k.width = .07; k.segments = 2; k.limit_method = 'ANGLE'; return o
def outline(half): return half + [(-x, y) for x, y in reversed(half) if abs(x) > 1e-6]
def spade(l, w, head): return outline([(0, -3.6), (w * .8, -3.6), (w * .5, 0), (w * .42, l * .50)] + [(w * .42 + head * math.sin(math.pi * k / 10) ** .8 * (1 - .25 * k / 10), l * (.50 + .20 * k / 10)) for k in range(1, 10)] + [(w * .36, l * .71), (w * .22, l * .93), (0, l)])
MIN, HR = math.radians(59 * 6 + 1.0), math.radians(359.5); hand(spade(14.2, 1.7, 1.55), 1.25, HR, .2); hand(spade(20.6, 1.45, 1.05), 1.70, MIN, .2)
hand(outline([(0, -1.6), (.30, -1.6), (.16, 0), (.10, 5.4), (0, 5.6)]), .95, math.radians(212), .1, (0, -27 * .42)); hand(outline([(0, -1.4), (.34, -1.4), (.20, 0), (.12, 5.0), (0, 5.2)]), .95, 0, .1, (0, 27 * .40))
for at in ((0, -27 * .42), (0, 27 * .40)): lathe('boss', [(.62, .9), (.62, 1.2), (.40, 1.3), (0, 1.3)], 'blued', 40, cage=Matrix.Translation((*at, 0)))
lathe('cannon', [(1.35, .8), (1.35, 1.95), (1.0, 2.05), (0, 2.05)], 'aurum', 60)
# neck, ribbed onion crown with the button on it, bow
up = Matrix.Translation((0, 31.2, -.8)) @ Matrix.Rotation(-math.pi / 2, 4, 'X')
lathe('neck', [(4.4, -.6), (3.9, .6), (3.4, 1.4), (3.4, 4.0), (4.1, 4.3), (4.1, 5.0), (3.0, 5.2)], 'aurum', 90, cage=up)
lathe('crown', [(2.6, 5.2), (4.4, 5.3)] + turn(4.4, 5.3, 3.9, 12.3, 1.75, 16) + [(3.2, 12.9), (2.2, 13.1)], 'aurum', 480, lambda a, r, z: .62 * (abs(math.cos(a * 15)) ** 3) * min(1, max(0, (z - 5.3) / 1.0), max(0, (12.8 - z) / 1.0)) if 5.3 < z < 12.8 else 0, up, 70)
lathe('button', [(2.0, 12.9), (2.0, 15.0), (1.7, 15.35), (0, 15.45)], 'aurum', 80, cage=up)
def tube(pts, r, m, closed=True, seg=14, name='tube', squash=1):
    n = len(pts); v, f = [], []; prev = None
    for i in range(n):
        p = Vector(pts[i]); a = Vector(pts[(i + 1) % n if closed else min(i + 1, n - 1)]) - Vector(pts[(i - 1) % n if closed else max(i - 1, 0)]); a.normalize(); s = Vector((0, 0, 1)); s = (s - a * s.dot(a)); s = s.normalized() if s.length > .05 else (prev or Vector((1, 0, 0))); prev = s; w = a.cross(s); v += [tuple(p + (s * math.cos(math.tau * k / seg) * squash + w * math.sin(math.tau * k / seg)) * (r(i / n) if callable(r) else r)) for k in range(seg)]
    f = [(i * seg + k, i * seg + (k + 1) % seg, ((i + 1) % n) * seg + (k + 1) % seg, ((i + 1) % n) * seg + k) for i in range(n if closed else n - 1) for k in range(seg)]; return part(name, v, f, m)
BOW = (0, 31.2 + 11.6, -.8); tube([(BOW[0] + 9.2 * math.sin(a), BOW[1] - 8.6 * math.cos(a), BOW[2] + 0) for a in [math.radians(26 + 308 * k / 70) for k in range(71)]], lambda t: 1.25 + .45 * math.cos(math.tau * (t - .5)) * -1, 'aurum', False, 18, 'bow')
for s in (-1, 1): lathe('ear', [(0, 0), (1.7, 0), (1.9, .5), (1.6, 1.3), (0, 1.5)], 'aurum', 40, cage=Matrix.Translation((s * 3.3, 35.1, -.8)) @ Matrix.Rotation(s * math.pi / 2, 4, 'Y'))
# curb chain: it leaves the bow, falls to the cushion and lies in one loose curve under the watch
def bez(t, k): u = 1 - t; return sum((Vector(p) * c for p, c in zip(k, (u**3, 3*u*u*t, 3*u*t*t, t**3))), Vector((0, 0, 0)))
path = [bez(i / 200, ((0, 51.5, -.8), (18, 60, -1.6), (44, 52, -1.9), (50, 24, -1.9))) for i in range(200)] + [bez(i / 260, ((50, 24, -1.9), (56, -4, -1.9), (56, -36, -1.9), (36, -40, -1.9))) for i in range(260)] + [bez(i / 200, ((36, -40, -1.9), (18, -44, -1.9), (8, -47, -1.9), (-18, -43, -1.9))) for i in range(201)]
step, run, last, k = 3.15, 0, path[0], 0; links = [(path[0], path[1] - path[0])]
for p, p2 in zip(path[1:], path[2:]):
    run += (p - last).length; last = p
    if run >= step: links.append((p, p2 - p)); run = 0
for i, (p, a) in enumerate(links):
    a = a.normalized(); z = Vector((0, 0, 1)); w = z.cross(a).normalized(); z = a.cross(w); lay = Matrix((a, w, z)).transposed().to_4x4(); tw = Matrix.Rotation(math.radians(38 if i % 2 else -38), 4, 'X'); pts = [((2.35 * math.cos(q) + .35 * math.copysign(1, math.cos(q))) * .92, 1.55 * math.sin(q), 0) for q in [math.tau * k / 28 for k in range(28)]]
    o = tube(pts, .56, 'aurum', True, 10, 'link'); o.matrix_world = G @ Matrix.Translation(p) @ lay @ tw
p, a = links[-1]; lay = Matrix.Translation(p + a.normalized() * 4); lathe('bar', [(0, -11), (.9, -10.6), (1.25, -9.8), (.85, -8.8), (.85, -1.5), (1.3, -1), (1.3, 1), (.85, 1.5), (.85, 8.8), (1.25, 9.8), (.9, 10.6), (0, 11)], 'aurum', 40, cage=lay @ Matrix.Rotation(math.pi / 2, 4, 'X'))
# watch glass: thin and domed
dome = [(27.35 * math.sin(i / 20 * math.pi / 2), 3.4 + 1.9 * math.cos(i / 20 * math.pi / 2)) for i in range(21)]
if PASS != 'watch': o = lathe('glass', dome + [(27.2, 3.0)] + [(r * .985, z - .55) for r, z in reversed(dome)], 'crystal', 240, hard=60); o['thing'] = 'glass'

if PASS != 'closed':  # the cushion: velvet pressed down where the watch lies
    n, m = 150, 210; V = []; inv = G.inverted(); W, L = .0895, .1295; O = Matrix(((0, 1, 0, 0), (-1, 0, 0, 0), (0, 0, 1, 0), (0, 0, 0, 1)))
    for i in range(n + 1):
        for j in range(m + 1):
            u, w = i / n * 2 - 1, j / m * 2 - 1; x, z = u * W, w * L; edge = min((1 - abs(u)) * W, (1 - abs(w)) * L); lean = T + .056 + (x - .004) * math.tan(LEAN); Pw = P((b[0] + x, lean, b[2] + z)); q = inv @ Pw; r = math.hypot(q.x, q.y); press = 1 / (1 + math.exp((r - 35.5) * .7)); press = max(press, 1 / (1 + math.exp((max(abs(q.x) - 10, abs(q.y - 40) - 14)) * .9)))
            d = -.0036 - .0062 * press + .0045 * (1 - math.exp(-edge * 160)) - .0045 + .00035 * math.sin(q.x * .19 + 1) * math.sin(q.y * .16); V.append((b[0] + x, lean + d / math.cos(LEAN), b[2] + z))
    F = [(i * (m + 1) + j, i * (m + 1) + j + 1, (i + 1) * (m + 1) + j + 1, (i + 1) * (m + 1) + j) for i in range(n) for j in range(m)]; mesh('cushion', V, F, 'velvet', True, 'tray')

# a jeweller's light: a long soft window that only gold and glass really notice, and the cold of the city from the left
lamp((7.10, 1.62, 6.10), (7.58, .72, 5.55), 'AREA', 1.0, (1, .86, .68), .42, .07); lamp((6.95, 1.15, 4.75), (7.58, .72, 5.55), 'AREA', 1.0, (.55, .72, 1), .07, .50); lamp((7.62, 1.75, 5.40), (7.58, .72, 5.55), 'AREA', .45, (1, .80, .58), .26, .04)
if PASS == 'glint':
    for x in D.objects:
        if x.type == 'MESH' and x.get('thing') and x['thing'] != 'glass':
            for i in range(len(x.data.materials)): x.data.materials[i] = shader('void', lambda t, o: principled(t, o, (0, 0, 0), 1)); x.data.materials[i].node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = 0
eye, to, fov, W, H = EYES[PASS]; cam = D.cameras.new('c'); cam.sensor_fit = 'HORIZONTAL'; cam.angle = math.radians(fov); o = D.objects.new('c', cam); o.location = P(eye); o.rotation_euler = (P(to) - P(eye)).to_track_quat('-Z', 'Y').to_euler(); S.collection.objects.link(o); S.camera = o; cam.clip_start = .01
S.render.engine = 'CYCLES'; C = S.cycles; C.samples = SPP; C.use_denoising = True; C.max_bounces = 10; C.transmission_bounces = 8; C.glossy_bounces = 6; C.sample_clamp_indirect = 5; C.blur_glossy = .4; C.use_adaptive_sampling = True; C.adaptive_threshold = .02
S.view_layers[0].use_pass_z = True; S.render.resolution_x, S.render.resolution_y = round(W * ZOOM), round(H * ZOOM); S.render.image_settings.media_type = 'MULTI_LAYER_IMAGE'; S.render.image_settings.file_format = 'OPEN_EXR_MULTILAYER'; S.render.image_settings.color_depth = '16'; S.view_settings.view_transform = 'Raw'; S.render.filepath = f'{OUT}/{PASS}.exr'
print('LEAN frame', [tuple(round(x, 6) for x in r) for r in G]); bpy.ops.render.render(write_still=True)
