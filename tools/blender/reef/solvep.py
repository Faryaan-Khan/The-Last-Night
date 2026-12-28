exec(open('solvec.py').read().split('def proj')[0])
C+=[((716,318,None),(715,618)),((816,309,None),(1160,795))][:0]
def persp(p,P):
    f,cx,cy,cz,yaw,pit,rol,px,py=p;d=P-np.array([cx,cy,cz])
    fw=np.array([np.sin(yaw)*np.cos(pit),np.cos(yaw)*np.cos(pit),np.sin(pit)]);r=np.array([np.cos(yaw),-np.sin(yaw),0.]);u=np.cross(r,fw)
    r2=r*np.cos(rol)+u*np.sin(rol);u2=u*np.cos(rol)-r*np.sin(rol);w=d@fw;return np.stack([960+px*100+f*(d@r2)/w,639.5+py*100-f*(d@u2)/w],-1),w
def cyl(p,P):
    f,cx,cy,cz,yaw,pit,rol,px,py=p;d=P-np.array([cx,cy,cz]);R=np.hypot(d[:,0],d[:,1]);a=np.arctan2(d[:,0],d[:,1])-yaw;a=(a+np.pi)%(2*np.pi)-np.pi
    x=f*a;return np.stack([960+x+px*100,840+py*30-f*d[:,2]/R*(1+pit)+rol*x],-1),np.where(abs(a)<1.3,R,-1)
for name,M,reg in(('p',persp,lambda p:[p[5]*3,p[6]*30,p[7]*.3,(p[8]-2)*.5]),('c',cyl,lambda p:[p[5]*10,p[6]*30,p[7]*5,p[8]*.5])):
  best=None
  for f in(800,1100,1500,2000):
    for dx in(-1500,-800,0,900):
     for dy in(-5300,-6200):
      for yy in(.4,.8,1.1):
       try:r=least_squares(lambda p:np.concatenate([(M(p,P)[0]-U).ravel()*.1,reg(p)]),[f,5000+dx,dy,150,yy,0,0,0,2 if name=='p' else 0],x_scale=[100,500,500,50,.1,.05,.05,1,1])
       except Exception:continue
       if best is None or r.cost<best.cost:best=r
  p=best.x;print(name,best.cost,p.round(3));print((M(p,P)[0]-U).round(0).tolist());np.save('vcam_%s.npy'%name,p)
