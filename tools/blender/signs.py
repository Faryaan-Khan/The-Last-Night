"""The sheet of roof signs: plain Malay words for what a building is, no company names."""
import sys
from PIL import Image, ImageDraw, ImageFont
WORDS=['MENARA','RESIDENSI','PLAZA','WISMA','PANGSAPURI','KOMPLEKS','HOTEL','KEDIAMAN']; W,H=1024,142
im=Image.new('L',(W,H*8)); d=ImageDraw.Draw(im); f=ImageFont.truetype(sys.argv[1],118)
for i,w in enumerate(WORDS):
    b=f.getbbox(w); t=Image.new('L',(b[2]-b[0]+4,b[3]-b[1]+4)); ImageDraw.Draw(t).text((2-b[0],2-b[1]),w,font=f,fill=255); h=104; k=min(980/t.width,h/t.height*1.25); t=t.resize((int(min(980,t.width*k)),h)); im.paste(t,((W-t.width)//2,H*i+(H-h)//2))
im.save('signs.png')
