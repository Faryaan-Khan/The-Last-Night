import numpy as np,cv2
v=cv2.imread('mo/v.jpg')[11:1268].astype('f4');d=cv2.imread('mo/dayc.png').astype('f4');s=cv2.imread('S1.png');m=np.load('mo/seam.npy')[11:1268];h,w=m.shape
# the bay behind the trees is sea as well, the slope above the far shore is not
yy,xx=np.mgrid[0:h,0:w];m=m*np.clip((yy-820)/6,0,1);m[(yy<873)&(xx>1330)]=0
bay=(yy>868)&(yy<905)&(xx>1200);
k=1920/1248;X=((xx-960)/1.30+867)/k;Y=((yy-822)/1.72+772)/k;W=cv2.remap(s,X.astype('f4'),Y.astype('f4'),cv2.INTER_CUBIC,borderMode=cv2.BORDER_REFLECT).astype('f4')
# colour of the land and the sky: towards the clear midday of the other view
lab=lambda a:cv2.cvtColor((a/255).clip(0,1).astype('f4'),cv2.COLOR_BGR2LAB)
def to(a,ma,b,mb,k):
    A,B=lab(a),lab(b);o=A.copy()
    for i in range(3):p,q=A[...,i][ma],B[...,i][mb];o[...,i]=(A[...,i]-p.mean())*(1+(q.std()/p.std()-1)*k)+p.mean()*(1-k)+q.mean()*k
    return cv2.cvtColor(o,cv2.COLOR_LAB2BGR)*255
S=s.astype('f4');mv=cv2.imread('Vm.png',0)>0;ms=np.zeros(s.shape[:2],bool);ms[375:520,330:780]=True;ms&=S.mean(-1)<150
land=to(d,mv,S,ms,.55);landm=cv2.GaussianBlur(((yy>585)&((d[...,2]>d[...,0]-6)|(d.mean(-1)<110))).astype('f4'),(0,0),2)[...,None]
base=d*(1-landm)+land*landm;base=np.where(((yy>800)&(yy<873)&(xx>1330))[...,None],to(v,mv,S,ms,.4),base)
kb=(np.clip((xx-1150)/60,0,1)*np.clip((955-yy)/16,0,1))[...,None];W=W*(1-kb)+d*kb
M=m[...,None];C=base*(1-M)+W*M;cv2.imwrite('Sc.png',C.clip(0,255).astype('u1'));np.save('Sm.npy',m);cv2.imwrite('Sc_s.png',cv2.resize(C.clip(0,255).astype('u1'),(1248,816),interpolation=cv2.INTER_AREA))
# the lagoon as clear as in the painting
D=cv2.imread('Sc.png').astype('f4')/255;p=cv2.imread('/home/user/the-last-night/public/a/painting.webp');p=cv2.GaussianBlur(cv2.resize(p,(1920,1257)),(0,0),40).astype('f4')/255
g=D.mean(-1,keepdims=True);W2=g+(D-g)*1.55;tint=cv2.GaussianBlur(W2.clip(0,1).astype('f4'),(0,0),40);W2=W2*(1-.38)+.38*W2.mean(-1,keepdims=True)/np.maximum(p.mean(-1,keepdims=True),.1)*p
near=np.clip((yy-990)/120,0,1)[...,None];foam=np.clip((g-.72)*6,0,1);W2=(W2*1.04)*(1-foam)+D*foam
D=D*(1-M)+W2.clip(0,1)*M;L=np.clip(landm-M,0,1);D=D*(1-L)+(D**.90)*L;D=(D*255).clip(0,255).astype('u1');cv2.imwrite('Sc.png',D);cv2.imwrite('Sc_s.png',cv2.resize(D,(1248,816),interpolation=cv2.INTER_AREA))
import os
if os.path.exists('S2.png'):
    q=cv2.resize(cv2.imread('S2.png'),(1920,1257),interpolation=cv2.INTER_LANCZOS4).astype('f4');sh=cv2.GaussianBlur(q,(0,0),1.5);q=q*1.5-sh*.5;w_=M*(1-np.clip((xx-1130)/60,0,1)*np.clip((985-yy)/16,0,1))[...,None];D=(D*(1-w_)+q*w_).clip(0,255).astype('u1')
cv2.imwrite('S.png',D)
