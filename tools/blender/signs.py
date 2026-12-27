"""The sheet of roof signs: only names that really stand on these buildings, set in plain open-licensed type, not copied logos."""
import sys, json
from PIL import Image, ImageDraw, ImageFont
D = sys.argv[1]   # folder with varela-round, montserrat, cinzel and marcellus as .ttf
SIGNS = [('maxis', 'varela-round'), ('11:59', 'digits'), ('AmBank', 'montserrat'), ('FOUR SEASONS', 'cinzel'), ('GRAND | HYATT', 'josefin-sans'), ('citi', 'varela-round'), ('TRADERS', 'marcellus'), ('HOTEL', 'marcellus')]
W, H = 1536, 160; im = Image.new('L', (W, H * len(SIGNS))); rows = {}
SEG = {'1': 'bc', '5': 'afgcd', '9': 'abcdfg'}
for i, (word, face) in enumerate(SIGNS):
    if face == 'digits':   # the lamp digits of a clock
        t = Image.new('L', (400, 150)); d = ImageDraw.Draw(t); x = 8
        for ch in word:
            if ch == ':': d.rectangle((x, 40, x + 16, 56), fill=255); d.rectangle((x, 94, x + 16, 110), fill=255); x += 34; continue
            s = {'a': (x + 10, 4, x + 58, 20), 'b': (x + 52, 12, x + 68, 70), 'c': (x + 52, 78, x + 68, 138), 'd': (x + 10, 130, x + 58, 146), 'f': (x, 12, x + 16, 70), 'g': (x + 10, 67, x + 58, 83)}
            for q in SEG[ch]: d.rectangle(s[q], fill=255)
            x += 84
        t = t.crop((0, 0, x, 150))
    else:
        f = ImageFont.truetype(f'{D}/{face}.ttf', 170); b = f.getbbox(word); t = Image.new('L', (b[2] - b[0] + 4, b[3] - b[1] + 4)); ImageDraw.Draw(t).text((2 - b[0], 2 - b[1]), word, font=f, fill=255)
    h = 150; t = t.resize((min(W - 12, round(t.width * h / t.height)), h), Image.LANCZOS); im.paste(t, (4, H * i + 5)); rows[word] = [i, round((t.width + 8) / H, 4)]
im.save('signs.png'); json.dump({'rows': rows, 'n': len(SIGNS), 'w': W / H}, open('signs.json', 'w'))
