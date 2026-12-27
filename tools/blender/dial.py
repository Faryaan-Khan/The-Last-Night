"""The dial of the pocket watch: white enamel, black numerals fired into it, a fifth-of-a-second track and two sunk registers.
Run: python dial.py <numeral font .ttf/.woff2> <out.png>. Writes the print and, beside it, <out>-h.png with the depth of the two registers."""
import math, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter
N = 4096; C = N/2; R = N/2; im = Image.new('RGB', (N, N), (238, 233, 220)); d = ImageDraw.Draw(im); INK = (16, 15, 17); BLUE = (28, 44, 92); RED = (142, 24, 20)
face = lambda z: ImageFont.truetype(sys.argv[1], int(z))
P = lambda a, r, c=(C, C): (c[0]+r*math.sin(a), c[1]-r*math.cos(a))
def ring(r, w, c=(C, C), col=INK): d.ellipse([c[0]-r, c[1]-r, c[0]+r, c[1]+r], outline=col, width=int(w))
def tick(a, r0, r1, w, c=(C, C), col=INK):
    x, y = math.cos(a)*w/2, math.sin(a)*w/2; p, q = P(a, r0, c), P(a, r1, c); d.polygon([(p[0]-x, p[1]-y), (p[0]+x, p[1]+y), (q[0]+x, q[1]+y), (q[0]-x, q[1]-y)], fill=col)
def word(s, z, at, col=INK, turn=0):
    f = face(z); b = f.getbbox(s); w, h = b[2]-b[0], b[3]-b[1]; t = Image.new('L', (w+40, h+40), 0); ImageDraw.Draw(t).text((20-b[0], 20-b[1]), s, 255, font=f); t = t.rotate(-math.degrees(turn), Image.BICUBIC, expand=True); im.paste(col, (round(at[0]-t.width/2), round(at[1]-t.height/2)), t)
S1, S2, RS = (C, C-R*.40), (C, C+R*.42), R*.235
# outer track: fifths of a second, then the railway minutes
ring(R*.955, 8); ring(R*.905, 8)
for k in range(300): a = math.tau*k/300; tick(a, R*.905, R*(.955 if k % 5 == 0 else .932), 13 if k % 25 == 0 else 9 if k % 5 == 0 else 6)
for k in range(12): a = math.tau*k/12; t = a if math.cos(a) > -.2 else a+math.pi; word(str(k*5 or 60), R*.072, P(a, R*.862), RED if k == 0 else BLUE, t)
ring(R*.800, 8); ring(R*.772, 8)
for k in range(60): tick(math.tau*k/60, R*.772, R*.800, 26 if k % 5 == 0 else 12)
# hours. The registers bite into the twelve and the six, as they do on the old ones
for k in range(1, 13):
    a = math.tau*k/12; r = R*.645
    if k == 12: continue
    if k == 6: continue
    word(str(k), R*.185, P(a, r))
for c, n, names in ((S1, 30, (30, 10, 20)), (S2, 60, (60, 15, 30, 45))):
    d.ellipse([c[0]-RS, c[1]-RS, c[0]+RS, c[1]+RS], fill=(232, 227, 213)); ring(RS*.985, 5, c); ring(RS*.86, 4, c)
    for k in range(n): tick(math.tau*k/n, RS*.86, RS*(.985 if k % 5 == 0 else .93), 9 if k % 5 == 0 else 5, c)
    for i, s in enumerate(names): word(str(s), RS*.31, P(math.tau*i/len(names), RS*.62, c))
im = im.filter(ImageFilter.GaussianBlur(1.1)); im.save(sys.argv[2])
h = Image.new('L', (N, N), 255); e = ImageDraw.Draw(h)
for c in (S1, S2): e.ellipse([c[0]-RS*1.04, c[1]-RS*1.04, c[0]+RS*1.04, c[1]+RS*1.04], fill=0)
h.filter(ImageFilter.GaussianBlur(9)).save(sys.argv[2].replace('.png', '-h.png'))
