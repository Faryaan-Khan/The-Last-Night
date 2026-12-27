"""The still life under the painting: a cut crystal decanter, two tumblers and a leather watch box, path traced with real refraction.

Coordinates here are the page's (metres: x right, y up, z into the room). Run: python still.py <pass> <samples> <out folder>
Passes: glass (decanter and tumblers), box, table (the console with their reflections and shadows but without the things themselves),
and glass-a / box-a for the silhouettes. stillweb.py turns them into web images.
"""
import math, sys
import bpy, numpy as np
from mathutils import Vector
PASS, SPP, OUT = sys.argv[1], int(sys.argv[2]), sys.argv[3]
A = '../../public/a/'; EYE = (3.87, 1.86, 5.50)
VIEW = {'glass': ((7.56, .765, 3.565), 9.2, 1500, 800), 'box': ((7.58, .70, 5.55), 6.4, 900, 560), 'table': ((7.58, .66, 4.55), 46, 2600, 520)}
P = lambda p: Vector((p[0], -p[2], p[1]))
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; D = bpy.data

def shader(name, build):
    m = D.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); o = t.nodes.new('ShaderNodeOutputMaterial'); build(t, o); return m
def node(t, kind, **kw):
    n = t.nodes.new('ShaderNode' + kind)
    for k, v in kw.items(): n.inputs[k.replace('_', ' ')].default_value = v
    return n
def principled(t, o, col, rough, metal=0, coat=0):
    n = node(t, 'BsdfPrincipled', Base_Color=(*col, 1), Roughness=rough, Metallic=metal, Coat_Weight=coat, Coat_Roughness=.05); t.links.new(n.outputs[0], o.inputs[0]); return n
def crystal(t, o): g = node(t, 'BsdfGlass', Color=(.985, .99, 1, 1), Roughness=0, IOR=1.54); t.links.new(g.outputs[0], o.inputs[0])
def whisky(t, o):
    g = node(t, 'BsdfGlass', Color=(1, 1, 1, 1), Roughness=0, IOR=1.36); t.links.new(g.outputs[0], o.inputs[0]); a = node(t, 'VolumeAbsorption', Color=(.96, .50, .07, 1), Density=17); t.links.new(a.outputs[0], o.inputs[1])
def glow(col, k, img=None):
    def b(t, o):
        e = node(t, 'Emission', Color=(*col, 1), Strength=k); t.links.new(e.outputs[0], o.inputs[0])
        if img: i = t.nodes.new('ShaderNodeTexImage'); i.image = D.images.load(bpy.path.abspath(img)); t.links.new(i.outputs[0], e.inputs[0])
    return b
def leather(t, o):
    n = principled(t, o, (.105, .022, .014), .38); v = node(t, 'TexVoronoi', Scale=520); v.feature = 'DISTANCE_TO_EDGE'; w = node(t, 'TexNoise', Scale=38, Detail=5); c = t.nodes.new('ShaderNodeTexCoord')
    for x in (v, w): t.links.new(c.outputs['Object'], x.inputs['Vector'])
    r = t.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color = (.045, .009, .006, 1); r.color_ramp.elements[1].color = (.165, .040, .022, 1); r.color_ramp.elements[0].position = .32; r.color_ramp.elements[1].position = .72; t.links.new(w.outputs[0], r.inputs[0]); t.links.new(r.outputs[0], n.inputs['Base Color'])
    m = node(t, 'MapRange', From_Max=.22); t.links.new(v.outputs[0], m.inputs[0]); b = node(t, 'Bump', Strength=.42, Distance=.0006); t.links.new(m.outputs[0], b.inputs['Height']); t.links.new(b.outputs[0], n.inputs['Normal'])
M = {'crystal': shader('crystal', crystal), 'whisky': shader('whisky', whisky), 'leather': shader('leather', leather), 'brass': shader('brass', lambda t, o: principled(t, o, (.72, .47, .20), .20, 1)), 'thread': shader('thread', lambda t, o: principled(t, o, (.50, .33, .17), .8)),
     'lacquer': shader('lacquer', lambda t, o: principled(t, o, (.010, .009, .009), .085, 0, 1)), 'wall': shader('wall', lambda t, o: principled(t, o, (.055, .052, .05), .8)), 'gold': shader('gold', lambda t, o: principled(t, o, (.50, .30, .10), .35, 1)), 'dark': shader('dark', lambda t, o: principled(t, o, (.02, .02, .022), .6)),
     'white': shader('white', glow((1, 1, 1), 1)), 'art': shader('art', glow((1, 1, 1), .55, A + 'painting.webp')), 'city': shader('city', glow((1, 1, 1), .9, A + 'city.webp'))}
things = []
def mesh(name, v, f, m, smooth=False, thing=None, uv=None):
    me = D.meshes.new(name); me.from_pydata([P(p) for p in v], [], f); me.materials.append(M[m]); o = D.objects.new(name, me); S.collection.objects.link(o)
    if uv: l = me.uv_layers.new(); [setattr(l.data[i], 'uv', uv[i]) for i in range(len(uv))]
    if smooth: me.polygons.foreach_set('use_smooth', [True] * len(f))
    me.update(); import bmesh; b = bmesh.new(); b.from_mesh(me); bmesh.ops.recalc_face_normals(b, faces=b.faces) if not uv else None; b.to_mesh(me); b.free()
    if thing: o['thing'] = thing; things.append(o)
    return o
def quad(name, a, b, c, d, m): return mesh(name, [a, b, c, d], [(0, 1, 2, 3)], m, uv=[(0, 0), (1, 0), (1, 1), (0, 1)])
def block(c, s, m, bev=0, thing=None, seg=4):
    x, y, z = (k / 2 for k in s); v = [(c[0] + i * x, c[1] + j * y, c[2] + k * z) for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)]; o = mesh('block', v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], m, thing=thing)
    if bev: b = o.modifiers.new('b', 'BEVEL'); b.width = bev; b.segments = seg; b.harden_normals = False; o.data.polygons.foreach_set('use_smooth', [True] * 6)
    return o
def turned(c, prof, m, thing, cut=None, seg=240, smooth=False):
    """A closed profile (radius, height) turned round the axis; cut(angle, height, radius) grinds the surface like a wheel would."""
    v, f, n = [], [], len(prof)
    for r, h, outer in prof:
        for k in range(seg): a = 2 * math.pi * k / seg; q = r - (cut(a, h, r) if cut and outer else 0); v.append((c[0] + q * math.cos(a), c[1] + h, c[2] + q * math.sin(a)))
    for i in range(n - 1):
        for k in range(seg): j = (k + 1) % seg; f.append((i * seg + k, i * seg + j, (i + 1) * seg + j, (i + 1) * seg + k))
    f.append(tuple(range(seg))); f.append(tuple((n - 1) * seg + k for k in reversed(range(seg)))); o = mesh('turned', v, f, m, smooth, thing)
    if not smooth: o.data.polygons.foreach_set('use_smooth', [i < (n - 1) * seg and not prof[i // seg][2] for i in range(len(f))])  # blown inside, ground outside
    return o
def line(pts, outer, step=.0012):
    out = []
    for (r0, h0), (r1, h1) in zip(pts, pts[1:]): k = max(1, int(math.hypot(r1 - r0, h1 - h0) / step)) if outer else max(1, int(math.hypot(r1 - r0, h1 - h0) / .004)); out += [(r0 + (r1 - r0) * i / k, h0 + (h1 - h0) * i / k, outer) for i in range(k)]
    return out + [(*pts[-1], outer)]
def diamonds(lo, hi, n, depth, flutes=None):
    """Crossed V grooves between two heights, upright flutes above them."""
    def cut(a, h, r):
        d = 0
        if lo < h < hi: p = 2 * math.pi * .072 / n; u = a / (2 * math.pi) * n; w = (h - lo) / p; g = lambda x: abs((x % 1) - .5) * 2; d = depth * max(0, max(g(u + w), g(u - w)) * 1.25 - .25) * min(1, (h - lo) / .003, (hi - h) / .003)
        if flutes and flutes[0] < h < flutes[1]: d = max(d, flutes[2] * (1 - abs(math.cos(a * n / 4))) * min(1, (h - flutes[0]) / .006, (flutes[1] - h) / .006))
        return d
    return cut
def arc(r0, h0, r1, h1, bulge, n=10): return [(r0 + (r1 - r0) * (i / n) + bulge * math.sin(math.pi * i / n), h0 + (h1 - h0) * i / n) for i in range(n + 1)]
T = .6465  # console top
# decanter: heavy foot, cut body, fluted shoulder, collar
c = (7.58, T, 3.72); body = [(.0, 0), (.066, 0), (.0715, .003), (.0745, .010), (.0750, .115)] + arc(.0750, .115, .0205, .178, .012)[1:] + [(.0175, .190), (.0170, .222), (.0245, .226), (.0255, .230), (.0245, .234), (.0150, .236)]
cave = [(.0125, .234), (.0120, .190)] + arc(.0140, .180, .0665, .116, .010)[1:] + [(.0668, .026), (.060, .019), (.0, .017)]
turned(c, line(body, True) + line(cave, False), 'crystal', 'decanter', diamonds(.014, .098, 26, .0042, (.118, .176, .0030)))
turned(c, line([(.0, .0168), (.0602, .0188), (.0671, .0258), (.0671, .0840), (.0, .0840)], False), 'whisky', 'decanter', smooth=False)
def facet(p, r, m, thing):  # ground ball stopper: large flat faces
    v, f = [], []; rings = [(.30, 0), (.72, .16), (1, .5), (.86, .80), (.42, 1.0)]
    for i, (q, h) in enumerate(rings): v += [(p[0] + r * q * math.cos(2 * math.pi * (k + .5 * (i % 2)) / 10), p[1] + h * r * 1.75, p[2] + r * q * math.sin(2 * math.pi * (k + .5 * (i % 2)) / 10)) for k in range(10)]
    for i in range(4):
        for k in range(10):
            j = (k + 1) % 10; a, b, d, e = i * 10 + k, i * 10 + j, i * 10 + 10 + k, i * 10 + 10 + j; f += [(a, b, d), (b, e, d)] if i % 2 == 0 else [(a, b, e), (a, e, d)]
    f += [tuple(range(10)), tuple(range(40, 50))[::-1]]; mesh('stopper', v, f, m, False, thing)
facet((c[0], T + .2415, c[2]), .0290, 'crystal', 'decanter'); turned((c[0], T + .206, c[2]), line([(0, 0), (.0100, 0), (.0114, .034), (.0095, .0364), (0, .0364)], False), 'crystal', 'decanter', smooth=False)
for i, (z, fill) in enumerate(((3.48, .030), (3.32, .024))):
    c = (7.54, T, z); w = lambda h: .0385 + h * .040
    turned(c, line([(0, 0), (.0365, 0), (.0385, .0025), (w(.088), .088), (w(.088) - .0009, .0890)], True) + line([(w(.088) - .0022, .0885), (w(.02) - .0040, .020), (w(.02) - .010, .0155), (0, .0145)], False), 'crystal', f'tumbler{i}', diamonds(.008, .056, 18, .0032))
    turned(c, line([(0, .0143), (w(.02) - .0098, .0153), (w(.02) - .0038, .020), (w(.0145 + fill) - .0032, .0145 + fill), (0, .0145 + fill)], False), 'whisky', f'tumbler{i}')
# watch box: leather over wood, a lid with a gap, stitching, brass clasp and feet
b = (7.58, T, 5.55); block((b[0], T + .038, b[2]), (.20, .068, .28), 'leather', .007, 'box', 5); block((b[0], T + .092, b[2]), (.204, .036, .284), 'leather', .011, 'box', 6); block((b[0], T + .0735, b[2]), (.192, .006, .272), 'dark', 0, 'box')
for s in (-1, 1):
    for q in (-1, 1): block((b[0] + s * .08, T + .003, b[2] + q * .12), (.016, .006, .016), 'brass', .002, 'box')
fx = b[0] - .1025; block((fx, T + .079, b[2]), (.005, .026, .030), 'brass', .0016, 'box'); block((fx - .003, T + .070, b[2]), (.005, .010, .012), 'brass', .002, 'box')
def stitch(p, q, along): d = [q[i] - p[i] for i in range(3)]; n = int(math.dist(p, q) / .0052); [block(tuple(p[i] + d[i] * (k + .5) / n for i in range(3)), along, 'thread', .0004, 'box', 1) for k in range(n)]
y1 = T + .1100; x0, x1, z0, z1 = b[0] - .088, b[0] + .088, b[2] - .128, b[2] + .128
for x in (x0, x1): stitch((x, y1, z0), (x, y1, z1), (.0008, .0009, .0034))
for z in (z0, z1): stitch((x0, y1, z), (x1, y1, z), (.0034, .0009, .0008))
stitch((b[0] - .1004, T + .0665, b[2] - .128), (b[0] - .1004, T + .0665, b[2] - .02), (.0009, .0008, .0034)); stitch((b[0] - .1004, T + .0665, b[2] + .02), (b[0] - .1004, T + .0665, b[2] + .128), (.0009, .0008, .0034))
# the room round them: only what glass and lacquer can see
block((7.58, T - .0265, 4.75), (.44, .05, 3.0), 'lacquer', .004); quad('wall', (7.94, 0, 8), (7.94, 0, 0), (7.94, 3.2, 0), (7.94, 3.2, 8), 'wall'); quad('art', (7.88, 1.10, 3.30), (7.88, 1.10, 6.20), (7.88, 3.00, 6.20), (7.88, 3.00, 3.30), 'art')
for y in (1.02, 3.08): block((7.84, y, 4.75), (.12, .16, 3.2), 'gold', .02)
for z in (3.22, 6.28): block((7.84, 2.05, z), (.12, 2.1, .16), 'gold', .02)
quad('city', (8, .06, 0), (-8, .06, 0), (-8, 4.9, 0), (8, 4.9, 0), 'city'); quad('floor', (-8, 0, 0), (8, 0, 0), (8, 0, 10), (-8, 0, 10), 'dark')
def lamp(p, to, kind, e, col, size=.1, sy=None):
    l = D.lights.new('l', kind); l.energy = e; l.color = col; o = D.objects.new('l', l); o.location = P(p); o.rotation_euler = (P(to) - P(p)).to_track_quat('-Z', 'Y').to_euler(); S.collection.objects.link(o)
    if kind == 'AREA': l.shape = 'RECTANGLE'; l.size = size; l.size_y = sy or size
    else: l.shadow_soft_size = size
lamp((7.45, 3.12, 4.75), (7.62, .6, 4.75), 'AREA', 34, (1, .74, .46), 1.6, .05); lamp((6.6, 1.62, 1.7), (7.5, .7, 3.7), 'POINT', 26, (1, .62, .30), .09)
lamp((7.80, .66, 4.75), (7.95, 1.2, 4.75), 'AREA', 5, (1, .66, .36), 2.7, .02); lamp((6.3, 3.1, 3.2), (7.56, .75, 3.6), 'SPOT', 38, (1, .86, .70), .025); lamp((6.2, 3.1, 5.9), (7.58, .7, 5.55), 'SPOT', 20, (1, .84, .66), .03)

name = PASS.split('-')[0]; to, fov, W, H = VIEW[name]; cam = D.cameras.new('c'); cam.sensor_fit = 'HORIZONTAL'; cam.angle = math.radians(fov); o = D.objects.new('c', cam); o.location = P(EYE); o.rotation_euler = (P(to) - P(EYE)).to_track_quat('-Z', 'Y').to_euler(); S.collection.objects.link(o); S.camera = o
if PASS == 'table':
    for t in things: t.visible_camera = False
if PASS.endswith('-a'):
    want = sys.argv[4]
    for x in list(D.objects):
        if x.type == 'LIGHT': x.hide_render = True
        elif x.type == 'MESH':
            if x.get('thing') == want: x.data.materials[0] = M['white']
            else: x.hide_render = True
S.render.engine = 'CYCLES'; C = S.cycles; C.samples = SPP; C.use_denoising = not PASS.endswith('-a'); C.max_bounces = 22; C.transmission_bounces = 20; C.glossy_bounces = 8; C.volume_bounces = 0; C.sample_clamp_indirect = 6; C.blur_glossy = .3; C.use_adaptive_sampling = True; C.adaptive_threshold = .02
S.render.resolution_x, S.render.resolution_y = W, H; S.render.image_settings.file_format = 'OPEN_EXR'; S.render.image_settings.color_depth = '16'; S.view_settings.view_transform = 'Raw'; S.render.filepath = f'{OUT}/{PASS}{"-" + sys.argv[4] if len(sys.argv) > 4 else ""}.exr'; bpy.ops.render.render(write_still=True)
