from lay import *
import sys
im=cv2.resize(cv2.imread('F1.png'),(1920,1080),interpolation=cv2.INTER_CUBIC);m=cv2.imread('F1m.png',0)>0
c=cam(np.load('f2cam.npy'));t=cv2.resize(np.nan_to_num(np.load('F1d.npy'),nan=60000),(1920,1080),interpolation=cv2.INTER_NEAREST)
ms=m.copy();ok=ms&(t<5200);i=DT(~ok,return_distances=False,return_indices=True);tf=t[i[0],i[1]]
D=rays(c,0,90,1920,1080,1)
# sea plane depth where the terrain is flat
back=t.copy();bad=(~m)&(t<5200)&(t>2500);yy,xx=np.mgrid[0:1080,0:1920]
sil=bad&(yy<300)&(xx<1000)&(cv2.dilate(m.astype('u1'),np.ones((41,41)))>0);j=DT(sil|m,return_distances=False,return_indices=True);back=np.where(sil,t[j[0],j[1]],back)
d=np.where(m,tf,back);np.save('F1full.npy',d.astype('f4'));P=c['o']+D*d[...,None]
G0=[float(v) for v in sys.argv[1].split(',')];x,y,a,yaw,pit,f=G0;W,Hh=1280,720
g=cam([f,x*10,-y*10,a,yaw,pit,0]);g['px'],g['py']=W/2,Hh/2
wet=(P[...,2]<2.5)
u,v,w=proj(g,P);S=1;o=np.zeros((Hh,W,3),'f4');zb=np.full((Hh,W),1e9,'f4');have=np.zeros((Hh,W),'u1')
order=np.argsort(-w.ravel());U=np.round(u.ravel()[order]).astype(int);Vv=np.round(v.ravel()[order]).astype(int);col=im.reshape(-1,3)[order];wt=wet.ravel()[order]
k=(U>=0)&(U<W)&(Vv>=0)&(Vv<Hh);o[Vv[k],U[k]]=col[k];have[Vv[k],U[k]]=np.where(wt[k],1,2)
# the sea from the satellite, under the same eye
R=rays(g,0,0,W,Hh,1);q=-g['o'][2]/np.minimum(R[...,2],-1e-4);X=g['o'][0]+R[...,0]*q;Y=g['o'][1]+R[...,1]*q
sea=N['sea'][...,::-1].astype('f4');s=sea.shape[1]/1150;mx=((X/10-150)*s).astype('f4');my=((-Y/10-60)*s).astype('f4');se=cv2.remap(sea,mx,my,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE).clip(0,255);inn=np.minimum.reduce([mx,my,sea.shape[1]-mx,sea.shape[0]-my]);kk=np.clip(inn/60,0,1)[...,None];se=se*kk+np.array([110,60,12])*(1-kk)
near=(R[...,2]<-.002)
from scipy.ndimage import binary_closing,binary_opening
land=binary_opening(binary_closing(have==2,iterations=3),iterations=2);# keep real sand rim
land=cv2.dilate(land.astype('u1'),np.ones((5,5)))>0
fill=cv2.inpaint(o.astype('u1'),((have==0)&land).astype('u1'),3,cv2.INPAINT_TELEA).astype('f4')
A=G(land.astype('f4'),1.0)[...,None];far=np.clip((q-7500)/3500,0,1)[...,None]
skyfar=o.copy();hz=(have>0)
out=np.where(near[...,None],se,0);out=out*(1-A)+fill*A
el=R[...,2]/np.hypot(R[...,0],R[...,1])  # height above the horizon
sky=np.array([250,214,150])*np.clip(1-el*4,0,1)[...,None]+np.array([214,120,40])*np.clip(el*4,0,1)[...,None]
sea2=np.array([214,140,30]);gr=np.where((el>0)[...,None],sky,0)
farsea=np.clip((q-6500)/4000,0,1)[...,None];se2=se*1.0
g_=se2.mean(-1,keepdims=True);se2=(g_+(se2-g_)*1.12)*1.28+np.array([10,10,2]);se2=se2*(1-farsea)+np.array([200,130,30])*farsea
base=np.where((el>0)[...,None],sky,se2)
hv=(have>0)&((have==2)|(el>-.10));hv=binary_opening(binary_closing(hv,iterations=2),iterations=2)
f2=cv2.inpaint(o.astype('u1'),((have==0)&hv).astype('u1'),3,cv2.INPAINT_TELEA).astype('f4');A2=G(hv.astype('f4'),1.2)[...,None]
out=base*(1-A2)+f2*A2;cv2.imwrite(sys.argv[2],out.clip(0,255).astype('u1'))
B=out.clip(0,255).astype('u1');hole=((~hv)&(el>-.17)&(np.arange(Hh)[:,None]>58)).astype('u1');lab,n=cv2.connectedComponents(hole)[1],0
hole=cv2.dilate(hole,np.ones((7,7)));sm=cv2.resize(B,(W//4,Hh//4),interpolation=cv2.INTER_AREA);hs=cv2.resize(hole,(W//4,Hh//4),interpolation=cv2.INTER_NEAREST)
fl=cv2.resize(cv2.inpaint(sm,hs,6,cv2.INPAINT_TELEA),(W,Hh),interpolation=cv2.INTER_CUBIC);ah=G(hole.astype('f4'),2)[...,None];B=(B*(1-ah)+fl*ah).clip(0,255).astype('u1');cv2.imwrite(sys.argv[2],B)
