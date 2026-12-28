"""Tell the painting of Le Morne which parts may move. Run: python alive.py ../../public/a/painting.webp ../../public/b/alive.webp
Red: water. Green: sky and cloud. Blue: distance to the nearest foam or beach, so waves can run at it."""
import sys, numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter as G, distance_transform_edt as DT
a = np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype('f4') / 255; h, w = a.shape[:2]; s = G(a, (4, 4, 0)); y = np.arange(h)[:, None] / h
# land outlined by hand on this one painting, in 1200 x 786 dots
LAND = [[(80,533),(270,528),(300,480),(320,425),(370,383),(450,367),(530,365),(585,395),(620,455),(690,478),(780,480),(800,520),(870,530),(920,540),(890,555),(760,562),(900,568),(1060,600),(900,635),(650,657),(440,645),(200,600)],
        [(690,478),(790,468),(810,443),(900,433),(1040,428),(1200,452),(1200,550),(1110,548),(995,540),(1015,512),(860,515),(800,520)], [(0,500),(150,478),(280,505),(275,517),(0,517)]]
im = Image.new('L', (w, h)); d_ = ImageDraw.Draw(im); [d_.polygon([(x * w / 1200, q * h / 786) for x, q in p], 255) for p in LAND]; land = np.asarray(im) > 127; sea = (y > 515 / 786) & ~land; sky = (y <= 515 / 786) & ~land
foam = (s.min(-1) > .52) & sea; d = np.minimum(DT(~foam), 90) / 90
out = np.dstack([G(np.where(sea, 1., 0) * np.clip(DT(sea) / 7, 0, 1), 2.5), G(np.where(sky, 1., 0) * np.clip(DT(sky) / 40, 0, 1), 6), G(1 - d, 1.5)]); Image.fromarray((out.clip(0, 1) * 255).astype('u1')).resize((w // 2, h // 2), Image.LANCZOS).save(sys.argv[2], quality=88, method=6)
