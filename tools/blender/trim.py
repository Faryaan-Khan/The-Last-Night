"""Leave out the parts of vault.glb that door.py now draws. Run: python trim.py <vault.glb>"""
import json, struct, sys
f = sys.argv[1]; d = open(f, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; g = json.loads(d[20:20 + n]); b = d[28 + n:]; out = {'leafL', 'leafR', 'wheel', 'bolt'}
keep = [i for i, x in enumerate(g['nodes']) if x['name'] not in out]; g['nodes'] = [g['nodes'][i] for i in keep]; g['scenes'][0]['nodes'] = [keep.index(i) for i in g['scenes'][0]['nodes'] if i in keep]
assert not any('children' in x for x in g['nodes'])
ms = sorted({x['mesh'] for x in g['nodes']}); g['meshes'] = [g['meshes'][i] for i in ms]
for x in g['nodes']: x['mesh'] = ms.index(x['mesh'])
new, acc, views = b'', [], []
def move(i):
    global new
    a = dict(g['accessors'][i]); v = dict(g['bufferViews'][a['bufferView']]); o = v.get('byteOffset', 0); part = b[o:o + v['byteLength']]; new += b'\0' * (-len(new) % 4); v['byteOffset'] = len(new); new += part; views.append(v); a['bufferView'] = len(views) - 1; acc.append(a); return len(acc) - 1
seen = {}
for m in g['meshes']:
    for p in m['primitives']:
        for k, i in p['attributes'].items(): p['attributes'][k] = seen.setdefault(i, None) if seen.get(i) is not None else seen.__setitem__(i, move(i)) or seen[i]
        if 'indices' in p: i = p['indices']; seen.setdefault(i, None); seen[i] = seen[i] if seen[i] is not None else move(i); p['indices'] = seen[i]
g['accessors'], g['bufferViews'] = acc, views; new += b'\0' * (-len(new) % 4); g['buffers'] = [{'byteLength': len(new)}]; j = json.dumps(g, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
open(f, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(new)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(new), 0x004E4942) + new); print(len(d), '->', 28 + len(j) + len(new))
