import sys,json
src=open('g2.py').read().split("# the sea from the satellite")[0];exec(src)
mm=np.zeros((Hh,W),'u1');fo=m.ravel()[order];q=k&fo;mm[Vv[q],U[q]]=255;mm=cv2.morphologyEx(mm,cv2.MORPH_CLOSE,np.ones((5,5)));mm=cv2.morphologyEx(mm,cv2.MORPH_OPEN,np.ones((3,3)));cv2.imwrite('Ga_m.png',mm);json.dump(dict(p=[f,x*10,-y*10,a,yaw,pit,0],w=W,h=Hh),open('gcam.json','w'))
