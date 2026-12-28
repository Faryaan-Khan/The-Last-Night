from rel import *
def mask(img,poly,s=1):  # the mountain cut out along its real outline; the land below its foot belongs to the ground
    h,w=img.shape[:2];a=np.zeros((h,w),'u1');q=(np.array(poly)*s).astype('i4');cv2.fillPoly(a,[q],1);k=int(26*s)|1;K=np.ones((k,k),'u1')
    inn=cv2.erode(a,K);out=cv2.dilate(a,K);g=np.where(inn>0,1,np.where(out>0,np.where(a>0,3,2),0)).astype('u1')
    x0,y0,x1,y1=[int(v) for v in(max(0,q[:,0].min()-80*s),max(0,q[:,1].min()-80*s),min(w,q[:,0].max()+80*s),min(h,q[:,1].max()+40*s))]
    gg=g[y0:y1,x0:x1].copy();cv2.grabCut(img[y0:y1,x0:x1].copy(),gg,None,np.zeros((1,65)),np.zeros((1,65)),4,cv2.GC_INIT_WITH_MASK)
    m=np.zeros((h,w),'u1');m[y0:y1,x0:x1]=((gg==1)|(gg==3));m=cv2.morphologyEx(cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((3,3),'u1')),cv2.MORPH_CLOSE,np.ones((5,5),'u1'));foot=np.zeros_like(m);cv2.fillPoly(foot,[q],1);return m
V=[(430,850),(455,825),(490,780),(500,730),(530,690),(575,675),(590,655),(610,625),(700,610),(780,598),(835,600),(850,615),(900,632),(915,650),(940,700),(965,715),(972,730),(1010,755),(1060,775),(1180,795),(1210,815),(1240,840),(1290,858),(1330,885),(1000,1000),(400,880)]
F=[(300,355),(335,245),(370,225),(400,205),(410,180),(455,160),(540,152),(595,145),(640,170),(662,180),(700,222),(730,250),(800,290),(900,300),(925,325),(980,350),(1040,358),(1060,375),(800,470),(290,400)]
def layers(t,m):  # depth of the ground sheet without the mountain, and of the mountain alone, both without holes
    # t depth map, m mask at the same size
    mt=(t<9000)&~np.isnan(t);far=~mt|(m==0)
    fg=(m>0)&mt;i=DT(~fg,return_distances=False,return_indices=True);front=t[i[0],i[1]]
    return front
