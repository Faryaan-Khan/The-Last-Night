"""Original sound for the shot, made from scratch: rain on glass, a low drone, a pulse, one hit, one piano figure, far thunder."""
import numpy as np, subprocess, sys
from scipy.signal import butter,sosfilt,fftconvolve
SR=44100; r=np.random.default_rng(5); t_=lambda s:np.arange(int(s*SR))/SR
def bp(x,lo=None,hi=None,o=2):
    if lo: x=sosfilt(butter(o,lo,'hp',fs=SR,output='sos'),x)
    if hi: x=sosfilt(butter(o,hi,'lp',fs=SR,output='sos'),x)
    return x
def room(d,seed,dark=3500): n=t_(d); return bp(np.random.default_rng(seed).normal(size=len(n))*np.exp(-n*6.9/d),120,dark)
def st(f): return np.stack([f(0),f(1)])
def wet(x,d,m,dark=3000): 
    y=np.stack([fftconvolve(x[c],room(d,40+c,dark)) for c in(0,1)]); y/=np.abs(y).max()+1e-9; z=np.zeros_like(y); z[:,:x.shape[1]]=x/ (np.abs(x).max()+1e-9); return z*(1-m)+y*m
def loop(x,f=2.0):
    n=int(f*SR); a=np.sqrt(np.linspace(0,1,n)); x=x.copy(); h=x[:,:n]*a+x[:,-n:]*a[::-1]; return np.concatenate([h,x[:,n:-n]],1)
def save(n,x,peak=.8):
    x=x/np.abs(x).max()*peak; subprocess.run(['ffmpeg','-y','-loglevel','error','-f','f32le','-ar',str(SR),'-ac','2','-i','-','-b:a','112k','../../public/a/'+n+'.mp3'],input=x.T.astype('<f4').tobytes(),check=True)

def boom(c):
    n=np.random.default_rng(40+c).normal(size=len(t_(4))); t=t_(4); x=bp(n,28,240)*np.exp(-t*3.2)*np.minimum(1,t*400)*2.4+np.sin(2*np.pi*(38*t+14*(1-np.exp(-t*20))/20))*np.exp(-t*4.5)*1.1
    for d,a in((.19,.35),(.43,.25),(.81,.16),(1.3,.09)): k=int(d*SR); x[k:]+=bp(n,30,150)[:len(x)-k]*np.exp(-t[:len(x)-k]*3.5)*a*2.2
    return np.tanh(x)
save('boom',wet(st(boom),2.5,.35,700),.85)
def crackle(c):
    r2=np.random.default_rng(60+c); t=t_(2.6); x=np.zeros(len(t))
    for _ in range(230):
        k=int(r2.beta(1.6,2.6)*2.2*SR); m=int(.012*SR); e=r2.normal(size=m)*np.exp(-np.arange(m)/SR*520)*r2.uniform(.15,1); x[k:k+m]+=e
    return bp(x,900,7000)
save('crackle',wet(st(crackle),1.6,.3,3500),.7)
