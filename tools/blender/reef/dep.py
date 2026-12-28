from rel import *
c=cam(np.load('f2cam.npy'));s=3;D=rays(c,0,90,640,360,s);t=march(c,D);np.save('F1d.npy',t);v=np.log(t);v=(v-np.nanmin(v))/(np.nanmax(v)-np.nanmin(v));cv2.imwrite('/tmp/kl/b.png',np.nan_to_num(v*255,nan=0).astype('u1'))
c=cam(np.load('vcam_p.npy'));D=rays(c,0,11,640,419,s);t=march(c,D);np.save('Vd.npy',t);v=np.log(t);v=(v-np.nanmin(v))/(np.nanmax(v)-np.nanmin(v));cv2.imwrite('/tmp/kl/c.png',np.nan_to_num(v*255,nan=0).astype('u1'))
