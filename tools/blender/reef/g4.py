from lay import *
g=cv2.imread('G1.png');q=[(306,262),(312,250),(318,215),(335,185),(350,165),(375,145),(410,131),(450,130),(480,140),(505,158),(520,175),(545,190),(570,205),(610,222),(625,212),(645,235),(680,250),(700,262),(560,300),(330,300)]
b=cv2.resize(g,(1920,1080),interpolation=cv2.INTER_LANCZOS4);m=mask(b,[(x*1.5,y*1.5) for x,y in q]);cv2.imwrite('Ga_m.png',m*255)
s=cv2.GaussianBlur(b,(0,0),1.6);b=cv2.addWeighted(b,1.55,s,-.55,0);cv2.imwrite('G.png',b)
a=b.copy();a[m>0]=a[m>0]*.5+np.array([0,0,127]);cv2.imwrite('check.jpg',a[120:640,300:1300])
f=cv2.imread('G.png').astype('f4')/255;l=cv2.cvtColor(f,cv2.COLOR_BGR2LAB);a=l[...,1:];sea=np.clip((-l[...,1:2]-2)/14,0,1);l[...,1:]=a*(1.18+.22*sea);l[...,2:]+=1.5;l[...,:1]=l[...,:1]+4*sea;f=cv2.cvtColor(l,cv2.COLOR_LAB2BGR);cv2.imwrite('G.png',(f*255).clip(0,255).astype('u1'))
