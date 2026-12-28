"""
Renders on the page look exactly as they did when they were approved. Blender's own film (AgX) is laid on the scene light, and the page's film is
taken off again beforehand, so that what comes out at the end is the first of the two. from look import look; look('door.exr') -> rgb, alpha, depth
Run once per render with Blender's Python: python look.py <files.exr>, which leaves <file>.look.tif beside each of them.
"""
import sys
import numpy as np
def load(f):
    import OpenEXR
    p = {q.name().split('.')[-1]: q for q in OpenEXR.File(f).parts}; q = p.get('Combined') or list(p.values())[0]; c = list(q.channels.values())[0].pixels.astype('f4'); return c, list(p['Depth'].channels.values())[0].pixels.astype('f4') if 'Depth' in p else None
def unfilm(d):
    """the page's film (src/main.ts), backwards"""
    d = np.clip(d, 0, .985); x = .5 - np.sin(np.arcsin(1 - 2 * d) / 3); y = np.clip(x * 1.032 - .012, 0, 1) ** 2.2; a, b, c = 2.51 - 2.43 * y, .03 - .59 * y, -.14 * y; v = (-b + np.sqrt(b * b - 4 * a * c)) / (2 * a); l = (v @ np.array([.2126, .7152, .0722], 'f4'))[..., None]; return np.clip(l + (v - l) / 1.06, 0, None) / 1.5
def look(f):
    import cv2
    c, z = load(f); return unfilm(cv2.imread(f[:-4] + '.look.tif', cv2.IMREAD_UNCHANGED)[..., 2::-1].astype('f4') / 65535), c[..., 3] if c.shape[-1] > 3 else None, z
if __name__ == '__main__':
    import bpy
    S = bpy.context.scene; S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'; S.render.image_settings.file_format = 'TIFF'; S.render.image_settings.color_mode = 'RGB'; S.render.image_settings.color_depth = '16'
    for f in sys.argv[1:]:
        c, _ = load(f); h, w = c.shape[:2]; rgb = c[..., :3]
        if c.shape[-1] > 3: rgb = rgb / np.maximum(c[..., 3:4], 1e-3)
        i = bpy.data.images.new('x', w, h, float_buffer=True, is_data=False); i.colorspace_settings.name = 'Linear Rec.709'; i.pixels.foreach_set(np.concatenate([rgb[::-1], np.ones((h, w, 1), 'f4')], -1).astype('f4').ravel()); i.save_render(f[:-4] + '.look.tif', scene=S); bpy.data.images.remove(i); print(f, w, h)
