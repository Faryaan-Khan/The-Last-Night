"""Grade the city passes and write the web files. Run in the folder that holds city/show/flash/dist/id.exr."""
import numpy as np, json, os, math
from PIL import Image
from scipy.ndimage import gaussian_filter as G, zoom
from post import exr
OUT='../../public/a/'


C=exr('city.exr')[...,:3].copy(); D=exr('dist.exr')[...,0].copy(); S=exr('show.exr')[...,:2].copy(); H,W=D.shape; F=exr("flash.exr")[...,:3].copy(); F=np.dstack([zoom(F[...,c],(H/F.shape[0],W/F.shape[1]),order=1) for c in range(3)]) if F.shape[1]!=W else F
LON=np.radians((-100,58)); LAT=np.radians((-36,42)); lon=np.linspace(LON[0],LON[1],W)[None,:].repeat(H,0).astype('f4'); lat=np.linspace(LAT[1],LAT[0],H)[:,None].repeat(W,1).astype('f4'); sy=np.tan(lat)
C0=C.copy(); sky=D>5e4; dist=np.minimum(D,2e4); z=178+np.sin(lat)*dist; rng=np.random.default_rng(3)
def fbm(u,v,oct=6,seed=0,gain=.52):
    r=np.random.default_rng(seed); g=r.random((256,256)).astype('f4'); o=0;a=1;t=0
    for k in range(oct):
        x=(u*2**k)%256; y=(v*2**k)%256; i=np.floor(x).astype(int);j=np.floor(y).astype(int); fx=x-i;fy=y-j; fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy); i2=(i+1)%256;j2=(j+1)%256; i%=256;j%=256
        o=o+a*((g[j,i]*(1-fx)+g[j,i2]*fx)*(1-fy)+(g[j2,i]*(1-fx)+g[j2,i2]*fx)*fy); t+=a;a*=gain
    return o/t
def blur(a,s):
    f=max(1,int(s/3)); n=a.shape[2]
    if f==1: return G(a,(s,s,0))
    h,w=a.shape[0]//f*f,a.shape[1]//f*f; q=a[:h,:w].reshape(h//f,f,w//f,f,n).mean((1,3)); q=G(q,(s/f,s/f,0),mode='nearest'); return np.dstack([zoom(q[...,k],(a.shape[0]/q.shape[0],a.shape[1]/q.shape[1]),order=1) for k in range(n)])[:a.shape[0],:a.shape[1]]
k=W/1100
# Depth you can feel: what stands behind an edge falls into its shade, the edge itself catches a little light
ld=np.log(np.clip(dist,60,6000)).astype('f4')[...,None]; off=lambda s:(ld-blur(ld,s))[...,0]; o1,o2=off(1.7*k),off(8*k); fade=np.clip((4200-dist)/2600,0,1)
SH=1-fade*(.42*np.clip(o1/.45,0,1)**.8+.34*np.clip(o2/.55,0,1)**.8); SH=np.where(sky,1,SH); LIFT=1+.75*np.clip(-o1/.30,0,1)*fade*(~sky)
# sky: a low, even deck of cloud over a hazy tropical city, grey-teal above and amber at the horizon
sw,sh=1408,round(1408*H/W); ln=np.linspace(LON[0],LON[1],sw)[None,:].repeat(sh,0); la=np.linspace(LAT[1],LAT[0],sh)[:,None].repeat(sw,1); t=np.tan(la); e=np.maximum(t,0)+.085
u=np.sin(ln)/e*1.1+30; v=np.cos(ln)/e*1.1+30; n=fbm(u*1.2+40,v*1.2+9,5,1); n2=fbm(u*.45+7,v*.45+80,4,2); den=np.clip((n*.6+n2*.9-.52)*1.7,0,1)
hz=np.exp(-np.maximum(t,0)/.15)[...,None]; dn=G(den,1.2)[...,None]
clouds=np.array((.0048,.0066,.0082))+dn*np.array((.0085,.0095,.0105))*(1+1.2*hz); warm=np.array((.040,.030,.023)); f=np.clip((t-.002)/.16,0,1)[...,None]; f=f*f*(3-2*f); clouds=clouds*(f)+warm*(1-f)*(.92+.16*dn)+hz*(1-f*.6)*np.array((.012,.0085,.006))
clouds=np.dstack([zoom(clouds[...,c],(H/sh,W/sw),order=1)[:H,:W] for c in range(3)])
C=np.where(sky[...,None],clouds,C*(SH*LIFT)[...,None]+((1-SH)*np.exp(-np.maximum(z,0)/110)+.10*(LIFT-1))[...,None]*np.array((.030,.023,.018))); S=S*SH[...,None]; F=F*SH[...,None]
# haze thickens with distance and near the streets
rim=np.array([clouds[(np.abs(sy[:,0]-.012)).argmin()]]); fz=(np.clip((dist-3000)/3200,0,1)**1.5)[...,None]*(~sky)[...,None]   # the ground melts into the sky, no line at the horizon
bank=fbm(lon*3.2+3,sy*7+11,4,5); dens=(1/1850)*(1.2*np.exp(-np.maximum(z,0)/170)+.38)*(.65+.7*bank); T=np.exp(-dens*dist*(1+np.clip(dist/2600-.6,0,3))); T=np.where(sky,1,T)[...,None]
dimmed=(np.clip((dist-1500)/900,0,1)*np.clip((z-70)/40,0,1)*(~sky))[...,None]; C=C*(1-dimmed)+np.minimum(C,.05)*dimmed   # a lit crown whose tower has vanished in the haze would hang in the sky like a scratch
low=np.exp(-np.maximum(z,0)/120)[...,None]; far=np.clip(dist/3200,0,1)[...,None]; low=low+(1-low)*far**1.5; air=np.array((.012,.0140,.0165))*(1-low)+warm*low
C=C*T+air*(1-T); C=C*(1-fz)+rim*fz; hal=np.minimum(C,6); C=C*.88+(blur(C,2.0*k)*.08+blur(hal,7*k)*.10+blur(hal,22*k)*.11+blur(hal,70*k)*.14)*.62
def enc(x): return Image.fromarray((x*255+rng.random(x.shape[:2])[...,None]*.99).clip(0,255).astype('uint8'))
def put(im,name,w,q=93): im=im if im.width==w else im.resize((w,round(w*H/W)),Image.LANCZOS); im.save(OUT+name,quality=q,method=5); print(name,im.size,os.path.getsize(OUT+name)//1000)
P=enc(np.clip(np.cbrt(C/6),0,1)); put(P,'city.webp',W,94); put(P,'city-phone.webp',3072,91)
S=S*np.where(sky[...,None],1,T); lit=(S[...,0]>1e-4).astype('f4'); near=G(S[...,0]*lit,7)/np.maximum(G(lit,7),1e-3); S=S*(lit*np.clip(S[...,0]/np.maximum(near,1e-5),.25,2.2)**.75)[...,None] # let the ledges stand out against the glass behind them
m=np.clip(S[...,0],0,2)/2; v=np.where(S[...,0]>1e-5,S[...,1]/np.maximum(S[...,0],1e-5),0); s2=np.dstack([np.sqrt(m),np.sqrt(m*np.clip(v,0,1)),np.zeros_like(m)]); I=enc(s2); put(I,'show.webp',W,93); put(I,'show-phone.webp',2048,94)
hs=np.dstack([m,m*np.clip(v,0,1)]); g=(blur(hs,5*k)*.35+blur(hs,18*k)*.6+blur(hs,55*k)*1.0); gg=np.dstack([np.sqrt(np.clip(g*6,0,1)),np.zeros((H,W))]); gi=enc(gg).resize((512,253),Image.BOX); gi.save(OUT+'glow.webp',lossless=True)
lum=C0.mean(2); body=(~sky).astype('f4'); mean=G(np.minimum(lum,.25)*body,9)/np.maximum(G(body,9),1e-3); F=F*(np.clip((np.minimum(lum,.25)+.004)/(mean+.004),.35,1.7)**.8)[...,None]*.85 # the burst shows the same grain, pipes and ledges as the room lights do
F=F*T; F=np.where(sky[...,None],0,F); q=np.percentile(F[~sky].max(1),99.6); print('flash scale',q); F=np.clip(F/q,0,1); F=F+blur(F,14*k)*.15; put(enc(np.sqrt(np.clip(F,0,1))),'flash.webp',2816,88)
d=np.where(sky,1,np.clip(np.log(np.clip(dist,40,9000)/40)/math.log(225),0,.98)); 
for w,nm in((2816,'depth.webp'),(1536,'depth-phone.webp')):
    st=W/w; iy=((np.arange(round(w*H/W))+.5)*st).astype(int).clip(0,H-1); ix=((np.arange(w)+.5)*st).astype(int).clip(0,W-1); a=(d[iy][:,ix]*255).round().astype('uint8'); Image.fromarray(np.dstack([a]*3)).save(OUT+nm,lossless=True,method=5); print(nm,os.path.getsize(OUT+nm)//1000)
# which building and wall each pixel shows, with the shade above for the lights drawn live on them
I=exr('id.exr'); ids=np.dstack([I[...,0].round(),I[...,1].round(),np.where(I[...,0]>0,np.round(SH*31)*8,0)]).astype('uint8')
for w,nm in((W,'walls.webp'),(3072,'walls-phone.webp')):
    st=W/w; iy=((np.arange(round(w*H/W))+.5)*st).astype(int).clip(0,H-1); ix=((np.arange(w)+.5)*st).astype(int).clip(0,W-1); Image.fromarray(ids[iy][:,ix]).save(OUT+nm,lossless=True,exact=True,method=5); print(nm,os.path.getsize(OUT+nm)//1000)
