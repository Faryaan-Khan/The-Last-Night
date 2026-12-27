import json,math,numpy as np
T1,T2=np.array((-42,-22.)),np.array((40,48.)); cam=np.array((642.,-356.)); f=(T1+T2)/2-cam; f/=np.linalg.norm(f); right=np.array((f[1],-f[0])); LON0,LAT0=101.7118,3.1578; KX=111320*math.cos(math.radians(3.157))
def pt(p,z): d=np.array(p)-cam; return [round(float(d@right),2),round(z-178,2),round(float(-(d@f)),2)]
W=[]
def wall(a,b,z0,z1):
    a,b=np.array(a),np.array(b); P=[pt(a,z0),pt(b,z0),pt(b,z1),pt(a,z1)]
    if P[0][0]>P[1][0]: P=[P[1],P[0],P[3],P[2]]
    W.append({'p':P,'w':round(float(np.hypot(*(b-a))),1),'h':z1-z0,'name':'tall' if z1-z0>60 else 'wide'})
wall((266.8,-513.5),(265.9,-475.3),96,250); wall((-129.6,-253.3),(-110.2,-198.4),84,152); wall((252.4,5.9),(264.1,31.1),60,340); wall((313.2,357.3),(350.7,385.4),78,141); wall((298.6,-626.9),(296.9,-563.2),98,161); wall((273.7,-946.8),(234.0,-920.8),92,149); wall((-273.7,52.6),(-240.8,70.3),110,233)
D='../../src/'; json.dump(W,open(D+'walls.json','w')); K=np.array(((101.70372-LON0)*KX,(3.15281-LAT0)*110574)); M=np.array((-1235.,-1792.))
json.dump({'klt':pt(K,440),'mk':pt(M,640),'man':{'height':1.93,'aspect':0.7097}},open(D+'places.json','w')); print(open(D+'places.json').read())
