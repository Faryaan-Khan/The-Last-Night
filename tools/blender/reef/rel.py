# depth of the real ground seen from a photograph's camera, tidied so that every silhouette of the photograph has its own depth
import numpy as np,cv2
from scipy.ndimage import map_coordinates,distance_transform_edt as DT,gaussian_filter as G
N=np.load('land.npz');z=np.where(N['z']<1.5,0,N['z']).astype('f4')
def cam(p):  # f,cx,cy,cz,yaw,pit,rol,px,py for a 1920x1279 picture
    p=list(p)+[0,0][:9-len(p)];f,cx,cy,cz,yaw,pit,rol,px,py=p
    fw=np.array([np.sin(yaw)*np.cos(pit),np.cos(yaw)*np.cos(pit),np.sin(pit)]);r=np.array([np.cos(yaw),-np.sin(yaw),0.]);u=np.cross(r,fw)
    return dict(f=f,o=np.array([cx,cy,cz]),fw=fw,r=r*np.cos(rol)+u*np.sin(rol),u=u*np.cos(rol)-r*np.sin(rol),px=960+px*100,py=639.5+py*100)
def rays(c,x0,y0,w,h,s):  # window of the picture, s picture pixels per sample
    X=x0+(np.arange(w)+.5)*s;Y=y0+(np.arange(h)+.5)*s;a=(X-c['px'])/c['f'];b=-(Y-c['py'])/c['f']
    return c['fw']+a[None,:,None]*c['r']+b[:,None,None]*c['u']
H=lambda X,Y:map_coordinates(z,[-Y/10-60,X/10-150],order=1,mode='constant')
def march(c,D,far=30000):
    o=c['o'];t=np.full(D.shape[:2],np.nan,'f4');s=np.geomspace(150,far,700);prev=np.zeros_like(t);pg=np.full_like(t,1e3)
    for d in s:
        g=o[2]+D[...,2]*d-H(o[0]+D[...,0]*d,o[1]+D[...,1]*d);hit=np.isnan(t)&(g<0);k=pg/(pg-g+1e-6);t=np.where(hit,prev+(d-prev)*k,t);prev=np.full_like(t,d);pg=g
    return t  # along fw (view depth)
def proj(c,P):
    d=P-c['o'];w=d@c['fw'];return c['px']+c['f']*(d@c['r'])/w,c['py']-c['f']*(d@c['u'])/w,w
