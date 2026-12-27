"""Regrade the photograph of Le Morne to a stormy dusk before it is painted."""
import sys, numpy as np; from PIL import Image
from scipy.ndimage import gaussian_filter as G
a=np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype('f4')/255; h,w=a.shape[:2]; y=np.linspace(0,1,h)[:,None,None]; x=np.linspace(0,1,w)[None,:,None]
S=lambda p,q,v:(lambda t:t*t*(3-2*t))(np.clip((v-p)/(q-p),0,1))
l=a.mean(-1,keepdims=True); up=1-S(.52,.66,y); blue=np.clip((a[...,2:]-a[...,:1])*2.2,0,1)*up
b=l*.45+a*np.array((.80,.66,.56))*.55; b=b**1.45*np.array((1,.97,.95))
sky=np.array((.050,.095,.120))*(1-np.clip(y/.62,0,1))+np.array((.66,.33,.11))*np.clip(y/.60,0,1)**2.4
b=b*(1-blue*.95)+sky*blue*.95; cl=S(.50,.74,l)*(1-blue)*up; b=b*(1-cl*.8)+cl*.8*(np.array((.80,.46,.19))*np.clip(y/.55,0,1)**1.5+np.array((.12,.16,.18))*(1-np.clip(y/.62,0,1)))*(.10+1.15*l**1.5)
sea=S(.640,.662,y)*S(.50,.66,l); b=b*(1-sea*.8)+sea*.8*(np.array((.040,.125,.130))+np.array((.62,.33,.11))*np.exp(-((x-.12)/.24)**2)*np.exp(-(y-.65)*6))*(.4+l*.9)
hz=np.exp(-((y-.63)/.05)**2)*(1-S(.45,.6,l)*0); b=b+hz*np.array((.16,.075,.02))*S(.42,.6,l)
v=1-.45*((x-.5)**2*2.2+(y-.5)**2*1.6); Image.fromarray(((b*v*1.15).clip(0,1)*255).astype('uint8')).save(sys.argv[2])
