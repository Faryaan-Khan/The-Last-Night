import numpy as np
from PIL import Image,ImageDraw
from scipy.optimize import least_squares
N=np.load('land.npz');z=N['z']
Z=lambda x,y:float(z[int(round(y-60)),int(round(x-150))])
# world: metres, X east, Y north, relative (x*10,-y*10)
C=[((880,520,1),(1622,402)),((582,398,1),(20,565)),((579,473,1),(245,697)),((651,494,1),(860,590)),((708,397,1),(718,440)),((734,319,None),(590,150)),((680,447,1),(826,520))]
P=np.array([(x*10,-y*10,Z(x,y) if h is None else h) for (x,y,h),_ in C],float);U=np.array([u for _,u in C],float)
def proj(p,P):
    f,cx,cy,cz,yaw,pit,rol=p;d=P-np.array([cx,cy,cz])
    fw=np.array([np.sin(yaw)*np.cos(pit),np.cos(yaw)*np.cos(pit),np.sin(pit)]);r=np.array([np.cos(yaw),-np.sin(yaw),0.]);u=np.cross(r,fw)
    r2=r*np.cos(rol)+u*np.sin(rol);u2=u*np.cos(rol)-r*np.sin(rol);w=d@fw;return np.stack([960+f*(d@r2)/w,639.5-f*(d@u2)/w],-1),w
best=None
for f in(1200,1400,1700):
  for dx in(-1000,0,1500):
    for yy in(0,.3,.6):
      p0=[f,6500+dx,-7500,700,yy,-.2,0]
      r=least_squares(lambda p:np.concatenate([(proj(p,P)[0]-U).ravel()*.1,[(p[0]-1330)/150,p[6]*20]]),p0,x_scale=[100,500,500,100,.1,.1,.05],loss='soft_l1')
      if best is None or r.cost<best.cost:best=r
p=best.x;print(best.cost,p.round(3));print((proj(p,P)[0]-U).round(0))
np.save('f2cam.npy',p)
im=Image.open('mo/fall2.jpg').convert('RGB');d=ImageDraw.Draw(im)
H,W=z.shape;yy,xx=np.mgrid[0:H:2,0:W:2];zz=z[::2,::2]
from skimage import measure
for lv,col in((3,'red'),(100,'yellow'),(300,'orange'),(500,'white')):
    for c in measure.find_contours(z,lv):
        if len(c)<60:continue
        Q=np.stack([(c[:,1]+150)*10,-(c[:,0]+60)*10,np.full(len(c),lv)],-1);q,w=proj(p,Q)
        for a,b,wa,wb in zip(q[:-1],q[1:],w[:-1],w[1:]):
            if wa>50 and wb>50 and abs(a).max()<4000:d.line([tuple(a),tuple(b)],fill=col,width=2)
im.save('check.jpg',quality=88)
