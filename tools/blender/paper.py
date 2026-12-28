"""Torn newsprint, a typed label and the card, drawn with their torn edges, ink spread, folds and age"""
import numpy as np,math
from PIL import Image,ImageDraw,ImageFont,ImageFilter
from scipy.ndimage import gaussian_filter as G,distance_transform_edt as DT
F='work/fonts/';OS=lambda z,b=0:ImageFont.truetype(F+f'old-standard-tt-latin-{700 if b else 400}-normal.ttf',z);PF=lambda z:ImageFont.truetype(F+'playfair-display-latin-700-normal.ttf',z);SE=lambda z:ImageFont.truetype('work/se.ttf',z);HA=lambda z:ImageFont.truetype(F+'homemade-apple-latin-400-normal.ttf',z)
def noise(h,w,s,seed):r=np.random.default_rng(seed);k=max(1,int(s/4));q=G(r.normal(size=(h//k+3,w//k+3)),s/k);q=np.asarray(Image.fromarray(q.astype('f4')).resize((w,h),Image.BICUBIC));return q/q.std()
def tear(w,h,seed,m=60,rough=1,straight=()):
    """how far each point is inside the torn outline"""
    y,x=np.mgrid[0:h,0:w].astype('f4');n=[noise(h,w,s,seed+i)*a for i,(s,a) in enumerate(((160,17),(45,8),(12,4),(3,1.6)))];j=sum(n)*rough;d=1e9
    for k,e in(('l',x),('r',w-1-x),('t',y),('b',h-1-y)):d=np.minimum(d,e-(m*.35 if k in straight else m)-(j*.05 if k in straight else j))
    return d
def finish(ink,name,seed,tone=(.80,.735,.60),torn=(),m=60,folds=(),grey=.88,straight=(),age=1):
    """ink: L picture, 0 is black"""
    h,w=ink.size[1],ink.size[0];p=np.asarray(ink).astype('f4')/255;p=G(p,.9);p=np.clip((p-.12+noise(h,w,3,seed+9)*.05)*1.2,0,1);fib=noise(h,w,4,seed+3)*.012+noise(h,w,60,seed+4)*.022;c=np.array(tone,'f4')[None,None]*(1+fib[...,None])
    st=np.clip(noise(h,w,190,seed+5)-.7,0,2)[...,None]*age;c*=1-st*np.array([.05,.09,.16]);d=tear(w,h,seed,m,1,straight);c*=1-.22*age*np.exp(-np.clip(d,0,None)/90)[...,None]*np.array([.4,.7,1.2])
    ht=noise(h,w,5,seed+6)*.05
    for ax,at,k in folds:
        y,x=np.mgrid[0:h,0:w].astype('f4');q=(x-at*w if ax=='x' else y-at*h)+noise(h,w,80,seed+7)*3;f=np.exp(-(q/7)**2);c+=(f*.10*k*(.6+.4*noise(h,w,6,2)))[...,None];p=np.maximum(p,f*.55*np.clip(noise(h,w,5,3)+.4,0,1));ht-=np.exp(-(q/12)**2)*k
    inkc=np.array([.055,.05,.05]);bleed=(1-p)[...,None]*grey;c=c*(1-bleed)+inkc*bleed
    core=np.clip(1-(d-0)/np.clip(13+6*noise(h,w,20,seed+8),7,30),0,1)*(d>0);core=np.where(np.minimum.reduce([np.ones_like(d)])>0,core,0)[...,None];
    if straight!='all':c=c*(1-core*.85)+np.array([.93,.90,.83])*(1+noise(h,w,2,seed+2)[...,None]*.05)*core*.85
    a=np.clip(d/1.5+noise(h,w,2,seed+1)*.25,0,1);im=np.dstack([np.clip(c,0,1),a]);Image.fromarray((im*255).astype('u1')).save(f'work/{name}.png');Image.fromarray(np.clip(128+ht*70-core[...,0]*30,0,255).astype('u1')).save(f'work/{name}-h.png')
def column(d,x,y,w,h,text,z,seed):
    f=OS(z);r=np.random.default_rng(seed);ws=text.split();i=int(r.integers(0,len(ws)));yy=y
    while yy<y+h:
        l=[];n=0
        while True:
            t=ws[i%len(ws)];q=d.textlength(t,font=f)
            if l and n+q+z*.22*len(l)>w:break
            l.append((t,q));n+=q;i+=1
        g=(w-n)/max(1,len(l)-1);xx=x
        for t,q in l:d.text((xx,yy),t,font=f,fill=22);xx+=q+g
        yy+=int(z*1.17)
T1="The rain came in from the west and nobody moved. From every roof and every window the city was looking up. The towers were lit from the foot to the crown and the crowd had already begun to count. One minute to midnight. Nobody asked who paid for the lights. "
T2="It was said that a watch had stopped. It was said that the minute would not pass. Those who stood at the glass saw the first of the fireworks go up, and then saw it go up again. The clock has read eleven fifty nine ever since. "
def news(w,h,seed,head,sub,cols=3,z=34,hz=170,pic=False):
    im=Image.new('L',(w,h),255);d=ImageDraw.Draw(im);y=95
    d.text((100,y),'KUALA LUMPUR',font=OS(40,1),fill=20);t='31 DECEMBER';d.text((w-100-d.textlength(t,font=OS(40,1)),y),t,font=OS(40,1),fill=20);y+=58;d.line([(90,y),(w-90,y)],fill=20,width=6);d.line([(90,y+12),(w-90,y+12)],fill=20,width=2);y+=26
    for l in head:d.text((w/2,y),l,font=PF(hz),fill=12,anchor='ma');y+=int(hz*1.16)
    y+=int(hz*.20);d.text((w/2,y),sub,font=OS(int(hz*.33)),fill=20,anchor='ma');y+=int(hz*.5);d.line([(90,y),(w-90,y)],fill=20,width=3);y+=22;cw=(w-180-(cols-1)*44)/cols
    for k in range(cols):
        x=90+k*(cw+44);y0=y
        if pic and k==1:
            c=Image.open('/home/user/the-last-night/public/a/city.webp').convert('L').crop((1500,650,4300,2150)).resize((int(cw*1),int(cw*.62)));a=np.asarray(c).astype('f4')/255;a=np.clip(a*3.2+.05,0,1)**.6;yy,xx=np.mgrid[0:a.shape[0],0:a.shape[1]];s=.5+.25*(np.sin((xx+yy)*.95)+np.sin((xx-yy)*.95));im.paste(Image.fromarray(((a>s*.9)*225+20).astype('u1')).filter(ImageFilter.GaussianBlur(.8)),(int(x),int(y0)));y0+=int(cw*.62)+26
        column(d,x,y0,cw,h-y0,(T1+T2) if k%2==0 else (T2+T1),z,seed+k)
        if k:d.line([(x-22,y+4),(x-22,h)],fill=90,width=2)
    return im
if __name__=='__main__':
    finish(news(3000,2300,1,['THE WHOLE CITY','IS LOOKING UP'],'One minute to midnight, and the lights stay on',4,34,250,True),'news1',11,tone=(.76,.69,.55),folds=(('y',.47,1),('x',.62,.7)))
    finish(news(1700,1500,5,['11:59'],'The minute that would not pass',2,34,300),'news2',23,tone=(.70,.62,.48),folds=(('x',.4,.8),))
    im=Image.new('L',(1750,620),255);d=ImageDraw.Draw(im)
    x=875-sum(d.textlength(c,font=SE(300)) for c in 'FARYAAN')/2;r=np.random.default_rng(4)
    for c in 'FARYAAN':d.text((x,170+r.integers(-7,8)),c,font=SE(300),fill=int(r.integers(8,50)));x+=d.textlength(c,font=SE(300))
    finish(im,'label',37,tone=(.86,.79,.64),folds=(('x',.78,.5),),grey=.95)
    im=Image.new('L',(1500,1050),255);d=ImageDraw.Draw(im);d.text((130,120),'Opened',font=SE(110),fill=25)
    for k in range(4):d.line([(120,400+k*170),(1380,400+k*170)],fill=120,width=4)
    finish(im,'card',51,tone=(.84,.77,.62),straight=('l','r','b'),m=36,folds=(('y',.62,.5),),grey=.9)
    # handwriting in blue black ink, laid over the card
    c=Image.open('work/card.png');t=Image.new('L',c.size,0);ImageDraw.Draw(t).text((190,250),'11:59 PM',font=HA(118),fill=235);t=t.filter(ImageFilter.GaussianBlur(1.2));a=np.asarray(c).astype('f4');k=np.asarray(t).astype('f4')[...,None]/255*(.82+.18*noise(c.size[1],c.size[0],14,8)[...,None].clip(-1,1));a[...,:3]=a[...,:3]*(1-k)+np.array([16,22,58])*k;Image.fromarray(a.clip(0,255).astype('u1')).save('work/card.png')
