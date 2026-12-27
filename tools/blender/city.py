import os, bpy, shapely.prepared, shapely.affinity, json, sys, math, random, numpy as np, shapely, pyarrow.parquet as pq
from mathutils import Vector
from shapely.geometry import Polygon, LineString, Point
W=int(sys.argv[1]) if len(sys.argv)>1 else 1280; SPP=int(sys.argv[2]) if len(sys.argv)>2 else 12
LAT0,LON0=3.1578,101.7118; KX=111320*math.cos(math.radians(3.157)); KY=110574
def loc(g): return shapely.transform(shapely.from_wkb(g),lambda c:np.c_[(c[:,0]-LON0)*KX,(c[:,1]-LAT0)*KY])
T1,T2=np.array((-42,-22)),np.array((40,48)); MID=(T1+T2)/2; ax=(T2-T1)/np.linalg.norm(T2-T1); out=np.array((ax[1],-ax[0]))
CAM=np.array((642.,-356.,178.)); fwd=(MID-CAM[:2])/np.linalg.norm(MID-CAM[:2]); right=np.array((fwd[1],-fwd[0]))
LON=(-100,58); LAT=(-36,42)
def lonr(d): return math.degrees(math.atan2(d@right,d@fwd))
random.seed(4); rng=np.random.default_rng(4)
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; PASS=os.environ.get('PASS','base')
V=[];F=[];UV=[];AT=[];OWN={}   # one big mesh: position, uv (m), seed, kind, height, tier; OWN: face -> (building, wall) for walls that carry a light show
def quad(a,b,c,d,ua,ub,va,vb,at):
    n=len(V); V.extend((a,b,c,d)); F.append((n,n+1,n+2,n+3)); UV.extend(((ua,va),(ub,va),(ub,vb),(ua,vb))); AT.append(at)
def prism(ring,z0,z1,seed,kind,h=None,tier0=None,roof=True,own=0):
    ring=np.asarray(ring); 
    if np.allclose(ring[0],ring[-1]): ring=ring[:-1]
    if Polygon(ring).exterior.is_ccw is False: ring=ring[::-1]
    u=0; h=h or z1
    for i in range(len(ring)):
        a,b=ring[i],ring[(i+1)%len(ring)]; L=math.hypot(*(b-a))
        if own: OWN[len(F)]=(own,i%255+1)
        quad((*a,z0),(*b,z0),(*b,z1),(*a,z1),u,u+L,z0,z1,(seed,kind,h,z0 if tier0 is None else tier0)); u+=L
    if roof:
        n=len(V); V.extend((*p,z1) for p in ring); F.append(tuple(range(n,n+len(ring)))); UV.extend([(0,0)]*len(ring)); AT.append((seed,-1,h,0))
# Rooftops as they are: a parapet, cracked and patched screed, and the machines every tower in the tropics carries
RR=random.Random(11); BULB=[]
def bx(c,ux,w,d,z0,z1,kind,seed=1,top=True):   # a box of w along ux and d across it
    ux=np.asarray(ux,float); uy=np.array((-ux[1],ux[0])); c=np.asarray(c,float); r=[c-ux*w/2-uy*d/2,c+ux*w/2-uy*d/2,c+ux*w/2+uy*d/2,c-ux*w/2+uy*d/2]
    prism(np.array(r),z0,z1,seed,kind,z1,z0,top)
def can(c,r,z0,z1,kind,seed=1,m=10): t=np.linspace(0,2*math.pi,m,endpoint=False); prism(np.c_[r*np.cos(t),r*np.sin(t)]+np.asarray(c),z0,z1,seed,kind,z1,z0)
def parapet(ring,z,hh,th,seed):
    ring=np.asarray(ring); ring=ring[:-1] if np.allclose(ring[0],ring[-1]) else ring
    if not Polygon(ring).exterior.is_ccw: ring=ring[::-1]
    for i in range(len(ring)):
        a,b=ring[i],ring[(i+1)%len(ring)]; L=math.hypot(*(b-a))
        if L<.3: continue
        n=np.array((-(b-a)[1],(b-a)[0]))/L*th; at=(seed,-2,z+hh,z)
        quad((*a,z),(*b,z),(*b,z+hh),(*a,z+hh),0,L,0,hh,at); quad((*a,z+hh),(*b,z+hh),(*(b+n),z+hh),(*(a+n),z+hh),0,L,0,th,at); quad((*(b+n),z),(*(a+n),z),(*(a+n),z+hh),(*(b+n),z+hh),0,L,0,hh,at)
def condenser(c,u,z,n,s):
    u=np.asarray(u); bx(c,u,n*1.35+.2,.9,z+.12,z+.25,-2,s)
    for k in range(n): q=np.asarray(c)+u*(k-(n-1)/2)*1.35; bx(q,u,1.05,.75,z+.25,z+1.55,-3,s+k); can(q,.36,z+1.55,z+1.66,-4,s,8)
def cooler(c,u,z,s):
    bx(c,u,3.6,3.4,z+.5,z+3.6,-3,s); can(c,1.25,z+3.6,z+4.3,-3,s,14); can(c,1.12,z+4.3,z+4.32,-4,s,14)
def tanks(c,u,z,s,near):
    u=np.asarray(u); v=np.array((-u[1],u[0]))
    if RR.random()<.5:
        for a in (-1,0,1): bx(np.asarray(c)+u*a*1.9,u,.3,3.2,z,z+.8,-2,s)
        bx(c,u,5,3.2,z+.8,z+3.4,-6,s)
        if near: bx(np.asarray(c)+v*1.75,u,.5,.08,z,z+3.8,-2,s)
    else:
        for k in range(RR.choice((2,3,4))): q=np.asarray(c)+u*(k-1)*2.7; can(q,1.15,z+.5,z+2.7,-7,s+k,14); can(q,.5,z+2.7,z+2.95,-7,s+k,10); can(q,1.0,z,z+.5,-2,s,8)
def head(c,u,z,s):
    u=np.asarray(u); v=np.array((-u[1],u[0])); bx(c,u,4.6,3.2,z,z+3.1,-2,s); bx(c,u,5,3.6,z+3.1,z+3.3,-2,s)
    side=-1 if (v@(c2-np.asarray(c)))<0 else 1; bx(np.asarray(c)+v*side*1.62,u,1,.08,z,z+2.1,-4,s); BULB.append((*(np.asarray(c)+v*side*1.75),z+2.5))
def furnish(p,z,seed,dist,skip=None):
    R=np.array(p.minimum_rotated_rectangle.exterior.coords) if p.area>30 else None
    if R is None: return
    e=R[1]-R[0]; e2=R[2]-R[1]; u=e if e@e>e2@e2 else e2; u=u/np.linalg.norm(u); v=np.array((-u[1],u[0])); near=dist<750
    q=shapely.prepared.prep(p.buffer(-2.2)); x0,y0,x1,y1=p.bounds; used=[]
    if p.buffer(-2.2).is_empty: return
    def spot(r):
        for _ in range(14):
            c=np.array((RR.uniform(x0,x1),RR.uniform(y0,y1)))
            if q.contains(Point(c).buffer(r*.8)) and all(np.hypot(*(c-o))>r+t for o,t in used) and not(skip and skip.intersects(Point(c).buffer(r))): used.append((c,r)); return c
    k=min(1,p.area/900); many=max(2,int((p.area/105)**.86*(1.25 if dist<1100 else .6)))
    if p.area>120:
        c=spot(2.8)
        if c is not None: head(c,u,z,seed)
        for _ in range(1+(p.area>900)+int(p.area>3000)*2+int(p.area>9000)*3):
            c=spot(3.3)
            if c is not None: tanks(c,u,z,seed,near)
    if p.area>700:
        for _ in range(1+int(p.area>1800)+int(p.area>4000)*2+int(p.area>10000)*3):
            c=spot(3)
            if c is not None:
                for j in range(RR.choice((1,2,3))): cooler(c+u*j*4,u,z,seed+j) if q.contains(Point(c+u*j*4)) else None
                used.append((c+u*4,5))
    for _ in range(min(many,75)):
        n=RR.choice((2,3,4,5,6)); c=spot(n*.62+.4)
        if c is not None: condenser(c,u if RR.random()<.7 else v,z,n,seed+_)
    if dist<1100:
        for _ in range(min(26,2+int(p.area/330))):   # ducts and pipe runs on low blocks, clipped to the roof
            c=np.array((RR.uniform(x0,x1),RR.uniform(y0,y1))); d=u if RR.random()<.6 else v; L=RR.uniform(8,34); ln=LineString([c-d*L/2,c+d*L/2]).intersection(p.buffer(-1.6)); ln=max(ln.geoms,key=lambda t:t.length) if hasattr(ln,'geoms') and len(ln.geoms) else ln
            if ln.geom_type!='LineString' or ln.length<5 or (skip and skip.intersects(ln)): continue
            m_=np.array(ln.interpolate(.5,normalized=True).coords[0]); big=RR.random()<.45
            if big: bx(m_,d,ln.length,.85,z+.35,z+1.0,-3,seed+_)
            else:
                for o in (-.35,0,.35): bx(m_+np.array((-d[1],d[0]))*o,d,ln.length,.16,z+.25,z+.41,-3,seed+_)
        for _ in range(min(45,int(p.area/110))):
            c=spot(.8)
            if c is not None: bx(c,u,RR.uniform(.6,1.5),RR.uniform(.6,1.2),z,z+RR.uniform(.5,1.3),RR.choice((-2,-3)),seed+_)
    if z>45 and p.area>250:
        for _ in range(RR.choice((1,2,3))):
            c=spot(.5)
            if c is not None: can(c,.09,z,z+RR.uniform(4,9),-3,seed,5)
def polys(g): return list(g.geoms) if g.geom_type.startswith('Multi') else [g] if g.geom_type=='Polygon' else []
MK=np.array((-1236.,-1790.)); KLT=np.array(((101.70372-LON0)*KX,(3.15281-LAT0)*KY)); base=pq.read_table('building.parquet').to_pylist(); n=0
c2=CAM[:2]; RED=[]
# published heights (m) for landmarks the map has wrong or leaves empty
TRUE={'Four Seasons Place':343,'Menara Maxis':212,'Banyan Tree Signature':240,'Vortex Tower':235,'Equatorial Plaza':230,'Menara AmBank':210,'THE FACE Platinum':207,'The Face Platinum':207,'Menara 3 Petronas':267,'Menara Multi-Purpose':198,'Menara Citibank':190,'Menara Bangkok Bank':187,'Pavilion Suites':230,'Public Mutual':179}
# buildings that put on a show: every side the window can see is exported, wrapped by one running measure round the plan
SHOW={'Four Seasons Place':0,'Menara Permata Sapura':1,'Banyan Tree Signature':2,'Equatorial Plaza':3,'Vortex Tower':4,'Menara 3 Petronas':5,'Menara Maxis':6,'Menara AmBank':7,'ONE KL':8,'Mandarin Oriental':5,'The RuMa':9,'The Face Platinum':3,'THE FACE Platinum':3,'The FACE Victory':8,'Menara Bangkok Bank':2,'The Ritz-Carlton Residences':6,'AIA Cap Square':1,'Hampshire Place Luxury':8,'Hampshire Place Office':2,'Menara Citibank':4,'Pavilion Suites':7,'Pavilion Residences Tower 1':2,'Pavilion Residences Tower 2':2,'Menara KPJ':6,'Parkview Service':9,'Menara Darussalam':9,'Menara TA One':4,'Idaman Residence':7}
SR=random.Random(5)   # its own dice, so the city keeps its heights
def sign(p,h,dist):   # on the widest wall that faces the window, clear of its corners
    r=np.array(p.exterior.coords)[:-1]; r=r if p.exterior.is_ccw else r[::-1]; best=None
    for a,b in zip(r,np.roll(r,-1,0)):
        L=np.hypot(*(b-a)); n=np.array((b[1]-a[1],a[0]-b[0]))/max(L,.1); m=(a+b)/2-c2; f=-(n@m)/np.hypot(*m)
        if f>.35 and L>14 and (best is None or L*f>best[0]): best=(L*f,a,b,L,n)
    if not best: return
    _,a,b,L,n=best; w_=min(L*.55,26,max(12,dist*.022)); hh=w_/7.2; e=(b-a)/L; s0=(L-w_)*SR.choice((.12,.5,.88)); q0=a+e*s0+n*.35; q1=q0+e*w_; k_=SR.randrange(8)
    quad((*q0,h-hh-.5),(*q1,h-hh-.5),(*q1,h-.5),(*q0,h-.5),0,1,k_,k_+1,(k_,13,h,SR.choice((0,0,1,2,3))))
FEST=[]; NAMES=json.load(open('../../src/walls.json' if os.path.exists('../../src/walls.json') else 'walls.json')); OID=[0]
def fest(name,style,ring,h,i,oid):
    r=np.asarray(ring)[:-1]; r=r if Polygon(r).exterior.is_ccw else r[::-1]; u=0; fs=[]
    for k in range(len(r)):
        a,b=r[k],r[(k+1)%len(r)]; L=float(np.hypot(*(b-a))); m=(a+b)/2-c2; nr=np.array((b[1]-a[1],a[0]-b[0]))
        if nr@m<0 and L>1.2: loc3=lambda q:[round(float((q-c2)@right),2),round(float(-((q-c2)@fwd)),2)]; fs.append([*loc3(a),*loc3(b),round(u,1),round(L,2),k%255+1])
        u+=L
    if fs: FEST.append({'n':name,'s':style,'h':round(h,1),'seed':i%97,'id':oid,'w':len(r),'f':fs})
for i,r in enumerate(base):
    g=loc(r['geometry']); c=np.array(g.centroid.coords[0]); d=c-c2; dist=np.hypot(*d); fz=d@fwd
    if not(LON[0]-6<lonr(d)<LON[1]+6) or dist>5200 or dist<48: continue
    if np.hypot(*(c-MK))<75: continue
    if min(np.hypot(*(c-T1)),np.hypot(*(c-T2)))<48 or np.hypot(*(c-KLT))<45: continue
    a=g.area
    if dist>1500 and a<250: continue
    nm=(r['names'] or {}).get('primary') or ''
    h=r['height'] or (r['num_floors'] or 0)*3.6
    if not h:
        k=random.random()
        h= 5+k*5 if a<220 else (9+k*16 if a<700 else (18+90*k**2.2 if a<2600 else 16+45*k**2))
        if 'KLCC' in nm: h=30
    if 'Mandarin Oriental' in nm: h=112
    for k_,v_ in TRUE.items():
        if nm.startswith(k_): h=v_
    if dist<330: h=min(h,CAM[2]-75)
    kind=1 if (h>70 and random.random()<.62) else 0
    st=next((v_ for k_,v_ in SHOW.items() if nm.startswith(k_)),None); P_=polys(shapely.simplify(g,.6 if st is not None or h>90 or 'KLCC' in nm else min(2.2,.04*math.sqrt(a)+.6)));   # traced outlines wobble; ordinary walls are straight
    kind=11 if 'Suria KLCC' in nm else kind;
    big=max(P_,key=lambda q:q.area) if P_ else None; mine=0
    if big is not None:
        on=[w_ for w_ in NAMES if big.exterior.distance(Point(c2+right*(w_['p'][0][0]+w_['p'][1][0])/2-fwd*(w_['p'][0][2]+w_['p'][1][2])/2))<1.5]
        if st is not None or on: OID[0]+=1; mine=OID[0]
        for w_ in on:
            if h>w_.get('of',0): w_['id']=mine; w_['of']=h
    if st is not None and P_: fest(nm,st,big.exterior.coords[:],h,i,mine); kind=1 if st in (0,1,3,4,5,6,7) else kind
    for p in P_:
        prism(p.exterior.coords[:],0,h,i,kind,h,-1 if dist<560 else 0,own=mine if p is big else 0)
        plant=None
        if h>60 and a>500 and random.random()<.7:   # plant room so roofs are not all flat
            plant=shapely.affinity.scale(p,.5,.5); ph=h+5+random.random()*7; prism(plant.exterior.coords[:],h,ph,i,-2,h)
            if dist<1900 and ph<CAM[2]: parapet(plant.exterior.coords[:],ph,.7,.25,i); furnish(plant,ph,i,dist)
        if dist<1900 and h<CAM[2]+4 and 'Suria KLCC' not in nm: parapet(p.exterior.coords[:],h,1.15,.3,i); furnish(p,h,i,dist,plant)
    if h>150:
        q_=np.array(P_[0].representative_point().coords[0]) if P_ else c; can(q_,.22 if dist<900 else .4,h,h+16,-3,i,6); RED.append((*q_,h+16.6))   # aircraft warning light on its mast
    if h>62 and st is None and not mine and P_ and SR.random()<.30: sign(P_[0],h,dist)
    n+=1
print('buildings',n,'cam',CAM); json.dump(FEST,open('festive.json','w'),separators=(',',':')); [w_.pop('of',0) for w_ in NAMES]; json.dump(NAMES,open('walls_out.json','w'),separators=(',',':')); print('names without a building',[w_['p'][0] for w_ in NAMES if 'id' not in w_]); print('festive',[(f['n'],f['h'],len(f['f'])) for f in FEST])
if os.environ.get('LIST'): sys.exit()
# Petronas: two overlaid squares with rounded lobes between the points
def star(area,rot,m=208):
    t=np.linspace(0,2*math.pi,m,endpoint=False); sq=lambda a:1/np.maximum(np.abs(np.cos(a)),np.abs(np.sin(a)))
    r=np.minimum(np.maximum(sq(t),sq(t+math.pi/4)),1.395)
    d=np.mod(t,math.pi/4)-math.pi/8; c=1.09; q=.185**2-(c*np.sin(d))**2   # a round bay in every inner corner
    r=np.maximum(r,np.where(q>0,c*np.cos(d)+np.sqrt(np.maximum(q,0)),0))
    p=np.c_[r*np.cos(t+rot),r*np.sin(t+rot)]; return p*math.sqrt(area/Polygon(p).area)
def circ(r,m=32): t=np.linspace(0,2*math.pi,m,endpoint=False); return np.c_[r*np.cos(t),r*np.sin(t)]
def ring_quads(p0,z0,p1,z1,c,at):   # one band between two rings, only the half that faces the window
    m=len(p0); u=np.r_[0,np.cumsum(np.hypot(*(np.roll(p0,-1,0)-p0).T))]
    for i in range(m):
        j=(i+1)%m; e=p0[j]-p0[i]; nr=np.array((e[1],-e[0]))
        if nr@(c2-c)<-.35*np.hypot(*e)*np.hypot(*(c2-c)): continue
        quad((*p0[i],z0),(*p0[j],z0),(*p1[j],z1),(*p1[i],z1),u[i],u[i+1],z0,z1,at)
def floors(plan,c,z0,z1,seed,tier,fh=4.0):
    # every storey: dark glass, then a slim teardrop sunscreen and a round steel nose that stand out from it
    # like the treads of a stair, each carried on brackets, as on the real curtain wall
    R=math.sqrt(Polygon(plan).area/math.pi); at=lambda k:(seed,k,z1,tier); P=lambda o:plan*(1+o/R)+c
    z=z0
    while z<z1-.5:
        for y,o,t in ((.50,.95,.26),(.80,1.25,.62)):
            a=z+y*fh; b=a+t
            if b>z1+.3: continue
            ring_quads(P(0),a-.10,P(o),a,c,at(9.2)); ring_quads(P(o),a,P(o),b,c,at(9.3)); ring_quads(P(o),b,P(0),b+.18,c,at(9.4))
        z+=fh
rot=math.atan2(ax[1],ax[0]); tiers=[(0,240,2223),(240,295,1864),(295,325,1475),(325,355,934),(355,370,426),(370,380,180),(380,390,96),(390,400,38),(400,410,19)]
for k,T in enumerate((T1,T2)):
    for z0,z1,a in tiers:
        prism(star(a,rot)+T,z0,z1,900+k,9,z1,z0)
        if a>90: floors(star(a,rot),T,max(z0,28),z1,900+k,z0)
    for (z0,z1,a),(_,_,a2) in zip(tiers[:7],tiers[1:]):   # lamps along each setback, a ring of pinnacles above them
        prism(star(a*1.012,rot)+T,z1-1.1,z1+.5,1,8,460,1.5)
        q=star((a+a2)/2,rot,16)+T
        for v_ in q: prism(circ(.45+.012*math.sqrt(a),6)+v_,z1,z1+3+.11*math.sqrt(a)*1.1,1,8,460,1.0)
    for j in range(10): prism(circ(1.9-.17*j,12)+T,410+j*4.4,414.4+j*4.4,1,8,460,1.5)
    for j in range(8):
        y=-1+(j+.5)/4; prism(circ(4.2*math.sqrt(1-y*y),16)+T,424+y*4.2-.6,424+y*4.2+.6,1,8,460,1.3)
    B=T+(np.array((-24,36)) if k==0 else np.array((-33,28)))
    prism(circ(11.3,40)+B,0,180,910+k,9,180,0); floors(circ(11.3,40),B,28,180,910+k,0); parapet(np.r_[circ(11.3,40),circ(11.3,1)]+B,180,1.2,.4,910); furnish(Polygon(circ(11.3,40)+B),180,910,700)
mid=[T1+ax*24,T2-ax*24]
q=np.array([mid[0]+out*2.6,mid[1]+out*2.6,mid[1]-out*2.6,mid[0]-out*2.6]); prism(q,170,179,920,9,179,170)
C=(T1+T2)/2
for s,e in ((-1,T1+ax*22),(1,T2-ax*22)):
    for w in (-2.2,2.2):
        a=np.array((*(e+out*w),118)); b=np.array((*(C+ax*s*1.0+out*w),170)); 
        for dv in (out*.8,ax*.8): quad(tuple(a-[*dv,0]),tuple(a+[*dv,0]),tuple(b+[*dv,0]),tuple(b-[*dv,0]),0,1,0,1,(1,8,460,.8))
# Suria KLCC between the towers and the park: glass dome, two long skylights, slatted metal roofs
SK=lambda o,a: MID+out*o+ax*a
def dome(c,r,rise,z,n,rings,sd):
    R=(r*r+rise*rise)/(2*rise); th=math.asin(r/R); pr=[(R*math.sin(th*(1-k/rings)),z+R*math.cos(th*(1-k/rings))-(R-rise)) for k in range(rings+1)]
    for k in range(rings):
        for j in range(n):
            a,b=2*math.pi*j/n,2*math.pi*(j+1)/n; p=lambda q,w:(c[0]+q[0]*math.cos(w),c[1]+q[0]*math.sin(w),q[1])
            quad(p(pr[k],a),p(pr[k],b),p(pr[k+1],b),p(pr[k+1],a),j,j+1,k,k+1,(sd,12,1,0))
prism(circ(28.5,48)+SK(52,0),30,33.2,1,-2); dome(SK(52,0),27.5,10,33.2,24,5,1)
for s_ in (-1,1):
    dome(SK(58,s_*106),5.5,2.4,31.2,16,3,2)
    A_,B_=SK(66,s_*33),SK(52,s_*84); d_=(B_-A_)/np.linalg.norm(B_-A_); n_=np.array((-d_[1],d_[0])); L_=np.linalg.norm(B_-A_)
    bx((A_+B_)/2,d_,L_,7.6,30,31.3,-2)
    for j in range(int(L_/2.2)):
        for k in range(8):
            f0,f1=math.pi*k/8,math.pi*(k+1)/8; q=lambda t,f_:(*(A_+d_*t*2.2+n_*3.5*math.cos(f_)),31.3+3.0*math.sin(f_)); quad(q(j,f0),q(j+1,f0),q(j+1,f1),q(j,f1),j,j+1,k,k+1,(3,12,1,0))
mall=next(max(polys(loc(r['geometry'])),key=lambda g:g.area) for r in base if (r['names'] or {}).get('primary')=='Suria KLCC'); hole=shapely.unary_union([Point(SK(52,0)).buffer(30),Point(T1).buffer(33),Point(T2).buffer(33),LineString([SK(66,33),SK(52,84)]).buffer(6),LineString([SK(66,-33),SK(52,-84)]).buffer(6),Point(SK(58,106)).buffer(7),Point(SK(58,-106)).buffer(7)])
parapet(mall.exterior.coords[:],30,1.5,.6,77); free=mall.buffer(-2).difference(hole)
for s_ in (-1,1):
    d_=(-out+ax*s_)/math.sqrt(2); n_=np.array((-d_[1],d_[0])); wing=free.intersection(Polygon([SK(74,s_*30),SK(74,s_*140),SK(170,s_*140),SK(170,s_*30)]))
    for j in range(-60,61):
        ln=LineString([SK(118,s_*75)+n_*j*2.6-d_*120,SK(118,s_*75)+n_*j*2.6+d_*120]).intersection(wing)
        for g_ in (ln.geoms if hasattr(ln,'geoms') else [ln]):
            if g_.geom_type=='LineString' and g_.length>3: m_=np.array(g_.interpolate(.5,normalized=True).coords[0]); bx(m_,d_,g_.length,1.5,30.5,31.1+.12*(j%2),-5,j%31)
core=free.intersection(Polygon([SK(74,-29),SK(74,29),SK(130,29),SK(130,-29)])); furnish(max(polys(core),key=lambda g:g.area),30,78,600)
for s_ in (-1,1):
    for o_,a_,w_ in ((86,s_*47,1),(20,s_*112,0),(84,s_*112,1)):
        c_=SK(o_,a_)
        if mall.contains(Point(c_).buffer(4)):
            for j in range(3): cooler(c_+ax*(j-1)*4.4,ax,30.4,80+j)
for T in (T1,T2):   # small lamps round the foot of each tower
    for w_ in np.linspace(0,2*math.pi,40,endpoint=False):
        q=T+31*np.array((math.cos(w_),math.sin(w_)))
        if mall.contains(Point(q)): BULB.append((*q,31))
# KL Tower on its hill: ribbed shaft, a flared head with a lattice of light, a stepped mast
def turn(prof,c,kd,seed,m=64):
    t=np.linspace(0,2*math.pi,m+1)
    for (r0,z0,t0),(r1,z1,_) in zip(prof,prof[1:]):
        for j in range(m):
            q=[(c[0]+r*math.cos(w_),c[1]+r*math.sin(w_),z_) for r,w_,z_ in ((r0,t[j],z0),(r0,t[j+1],z0),(r1,t[j+1],z1),(r1,t[j],z1))]
            n_=len(V); V.extend(q); F.append((n_,n_+1,n_+2,n_+3)); UV.extend(((t[j],z0),(t[j+1],z0),(t[j+1],z1),(t[j],z1))); AT.append((seed,kd,476,t0))
z=55
turn([(10.5,z,1),(8,z+30,1),(6.9,z+120,1),(6.6,z+262,1),(7.6,z+268,2),(11,z+276,2),(15.5,z+282,2),(19.2,z+287,2),(21,z+292,3),(21,z+296,2),(20.2,z+300,2),(17.5,z+304,3),(17,z+308,2),(13.5,z+313,2),(12.8,z+319,3),(9,z+323,2),(8.2,z+330,2),(5,z+333,4),(3.6,z+336,4),(3.2,z+358,4),(2.4,z+359,4),(2.2,z+384,4),(1.5,z+385,4),(1.3,z+406,4),(.7,z+407,4),(.5,z+421,4)],KLT,10,930)
def flute(z0,z1,r0,r1,c,m=192,step=9.):   # the shaft is ribbed concrete cast in lifts
    t=np.linspace(0,2*math.pi,m+1); g=1+.075*(np.abs(np.cos(t*8))**.6-.55); n=int((z1-z0)/step)
    for k in range(n):
        a,b=z0+(z1-z0)*k/n,z0+(z1-z0)*(k+1)/n; ra,rb=r0+(r1-r0)*k/n,r0+(r1-r0)*(k+1)/n
        for j in range(m):
            q=lambda r,i,z_:(c[0]+r*g[i]*math.cos(t[i]),c[1]+r*g[i]*math.sin(t[i]),z_)
            if (np.array((math.cos(t[j]),math.sin(t[j])))@(c2-c))<-.3*np.hypot(*(c2-c)): continue
            quad(q(ra,j,a),q(ra,j+1,a),q(rb,j+1,b-.35),q(rb,j,b-.35),t[j],t[j+1],a,b-.35,(930,10,476,1)); quad(q(rb,j,b-.35),q(rb,j+1,b-.35),q(rb*1.035,j+1,b-.3),q(rb*1.035,j,b-.3),t[j],t[j+1],b,b,(930,10,476,5)); quad(q(rb*1.035,j,b-.3),q(rb*1.035,j+1,b-.3),q(rb*1.035,j+1,b),q(rb*1.035,j,b),t[j],t[j+1],b,b,(930,10,476,1))
flute(z+30,z+262,8.05,6.7,KLT)
def ledge(r,za,o,h_):   # a deck edge: soffit, nose and top
    p0,p1=circ(r,72),circ(r+o,72)
    ring_quads(p0+KLT,z+za-.25,p1+KLT,z+za,KLT,(930,10,476,5)); ring_quads(p1+KLT,z+za,p1+KLT,z+za+h_,KLT,(930,10,476,6)); ring_quads(p1+KLT,z+za+h_,p0+KLT,z+za+h_+.15,KLT,(930,10,476,7))
prof=[(268,7.6),(276,11),(282,15.5),(287,19.2),(292,21),(296,21),(300,20.2),(304,17.5),(308,17),(313,13.5),(319,12.8),(323,9),(330,8.2)]; rad=lambda y:float(np.interp(y,[p[0] for p in prof],[p[1] for p in prof]))
for y in (269,272.5,276,279.2,282.2,284.8,287.2,289.6,296.2,298.4,300.6,306.4,308.2,310.6,313.2,321.2,323.2,326.6): ledge(rad(y),y,.62 if y<300 else .5,.34)
for r_,z_ in ((21.6,292),(18.2,304.5),(13.6,319.5),(9.2,330.5)): prism(circ(r_,40)+KLT,z+z_,z+z_+.9,1,8,476,1.8,roof=False)
# Merdeka 118, read off photographs: the plan goes octagon, square, octagon, square (0, 189, 355, 518 m), so every
# corner of a square splits into two edges above and below it; light strips follow all of those edges
fp=[loc(r['geometry']) for r in base if (r['height'] or 0)>600]; mr=max(fp,key=lambda g:g.area).minimum_rotated_rectangle if fp else None
if mr is not None: MK=np.array(mr.centroid.coords[0]); q=np.array(mr.exterior.coords); mang=math.atan2(*(q[1]-q[0])[::-1]); print('M118 footprint',round(mr.area),MK.round(),round(math.degrees(mang)))
else: mang=0
c_,s_=math.cos(mang),math.sin(mang); RT=np.array(((c_,s_),(-s_,c_)))
def octo(h,k): return np.array([(h,-h*k),(h,h*k),(h*k,h),(-h*k,h),(-h,h*k),(-h,-h*k),(-h*k,-h),(h*k,-h)])@RT+MK
def sqr(h): return np.array([(h,h),(-h,h),(-h,-h),(h,-h)])@RT+MK
def tri(a,b,c,u): 
    n=len(V); V.extend((a,b,c)); F.append((n,n+1,n+2)); UV.extend(u); AT.append((941,7,518,0))
SEG=[]
def band(z0,o,z1,q):   # o octagon ring at z0, q square ring at z1: folded sides and corner facets, waisted half way up
    zm=(z0+z1)/2; w=.925; pin=lambda p,r:((np.array(p)+np.array(r))/2-MK)*w+MK
    def face(pts,u):
        c=sum(np.array(p[:2]) for p in pts)/len(pts)-MK; n_=np.cross(np.array(pts[1])-np.array(pts[0]),np.array(pts[2])-np.array(pts[0]))
        if n_[:2]@c<0: pts=pts[::-1];u=u[::-1]
        n=len(V); V.extend([tuple(map(float,p)) for p in pts]); F.append(tuple(range(n,n+len(pts)))); UV.extend(u); AT.append((941,7,518,0))
    for i in range(4):
        a,b,c,d,e=o[2*i],o[2*i+1],q[i],q[(i+3)%4],o[(2*i+2)%8]; bc,ad,ec=pin(b,c),pin(a,d),pin(e,c); L=np.hypot(*(b-a))/2; L1=np.hypot(*(bc-ad))/2; L2=np.hypot(*(c-d))/2; M=np.hypot(*(e-b))/2; M1=np.hypot(*(ec-bc))/2
        face([(*a,z0),(*b,z0),(*bc,zm),(*ad,zm)],[(-L,z0),(L,z0),(L1,zm),(-L1,zm)]); face([(*ad,zm),(*bc,zm),(*c,z1),(*d,z1)],[(-L1,zm),(L1,zm),(L2,z1),(-L2,z1)])
        face([(*b,z0),(*e,z0),(*ec,zm),(*bc,zm)],[(-M,z0),(M,z0),(M1,zm),(-M1,zm)]); face([(*bc,zm),(*ec,zm),(*c,z1)],[(-M1,zm),(M1,zm),(0,z1)])
        SEG.extend([((*b,z0),(*bc,zm)),((*bc,zm),(*c,z1)),((*e,z0),(*ec,zm)),((*ec,zm),(*c,z1))])
O0,S1,O2,S3=octo(41,.52),sqr(29.5),octo(29,.50),sqr(22.5)
band(0,O0,189,S1); band(355,O2,189,S1); band(355,O2,518,S3)
for i in range(4): SEG.append(((*S1[i],189),(*S1[(i+1)%4],189))); SEG.append(((*O2[2*i],355),(*O2[2*i+1],355)))
# crown: the far half stands taller and is cut on a slope, the mast rises from one side of it
S4=S3.copy(); top=[(*p,518+t) for p,t in zip(S3,(0,14,14,0))]
for i in range(4): j=(i+1)%4; quad((*S3[i],518),(*S3[j],518),top[j],top[i],0,45,518,530,(941,7,518,0)); SEG.append((top[i],top[j]))
n=len(V); V.extend(top); F.append((n,n+1,n+2,n+3)); UV.extend([(0,0)]*4); AT.append((941,-1,518,0))
def strip(a,b,w,at):
    a,b=np.array(a,float),np.array(b,float); m=(a+b)/2; d=(b-a)/np.linalg.norm(b-a); o=m-np.array((*MK,m[2])); o/=np.linalg.norm(o)+1e-6
    v=np.array((*CAM[:2],CAM[2]))-m; s=np.cross(d,v); s/=np.linalg.norm(s); a=a+o*.9;b=b+o*.9; quad(tuple(a-s*w),tuple(a+s*w),tuple(b+s*w),tuple(b-s*w),0,1,a[2],b[2],at)
for a_,b_ in SEG: strip(a_,b_,.62,(1,8,1,1.0))
tip=(S4[1]*.5+S4[2]*.5)*.55+MK*.45
for j in range(24): z0=528+j*6.2; prism(circ(3.0-.105*j,8)+tip,z0,z0+6.2,1,8,1,.9)
me=bpy.data.meshes.new('city'); me.from_pydata(V,[],F); uv=me.uv_layers.new(name='UVMap'); uv.data.foreach_set('uv',np.array(UV,'f').ravel())
AT=np.array(AT,'f')
for i,nm in enumerate(('seed','kind','bh','tier')): me.attributes.new(nm,'FLOAT','FACE').data.foreach_set('value',AT[:,i])
city=bpy.data.objects.new('city',me); S.collection.objects.link(city)
def osl(mname,path,attrs,extra=None):
    m=bpy.data.materials.new(mname); m.use_nodes=True; t=m.node_tree; b=t.nodes['Principled BSDF']; s=t.nodes.new('ShaderNodeScript'); s.mode='EXTERNAL'; s.filepath=path; s.update() if hasattr(s,'update') else None
    u=t.nodes.new('ShaderNodeUVMap'); t.links.new(u.outputs[0],s.inputs['uv'])
    for a,i in attrs.items(): 
        n=t.nodes.new('ShaderNodeAttribute'); n.attribute_name=a; t.links.new(n.outputs['Fac'],s.inputs[i])
    t.links.new(s.outputs['Emit'],b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=1
    for o,i in (('Base','Base Color'),('Rough','Roughness'),('Metal','Metallic')):
        if o in s.outputs: t.links.new(s.outputs[o],b.inputs[i])
    return m
S.render.engine='CYCLES'; S.cycles.shading_system=True
import os
open('facade_here.osl','w').write(open('facade.osl').read().replace('signs.png',os.path.abspath('signs.png')))   # shaders only find pictures by their full path
fm=osl('facade',os.path.abspath('facade_here.osl'),{'seed':'seed','kind':'kind','bh':'height','tier':'tier'}); me.materials.append(fm)
for n_ in fm.node_tree.nodes:
    if n_.type=='SCRIPT': n_.inputs['mode'].default_value={'base':0,'show':1,'flash':2,'id':0}[PASS]
# roads
RV=[];RF=[];RU=[];RA=[]; lamps=[]
width={'motorway':16,'trunk':15,'primary':14,'secondary':12,'tertiary':9,'residential':6,'unclassified':6,'service':4}
for i,r in enumerate(pq.read_table('segment.parquet').to_pylist()):
    w=width.get(r['class']); 
    if not w or r['subtype']!='road': continue
    g=loc(r['geometry']); 
    if g.geom_type!='LineString': continue
    P=np.array(g.coords); d=P-c2; 
    if np.hypot(*d.T).min()>4000 or not any(LON[0]-10<lonr(q)<LON[1]+10 for q in d): continue
    dd=np.gradient(P,axis=0); nn=np.c_[-dd[:,1],dd[:,0]]; nn/=np.linalg.norm(nn,axis=1,keepdims=True)+1e-9
    s=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))]; zz={'motorway':9}.get(r['class'],.25)
    for j in range(len(P)-1):
        k=len(RV); 
        for p,q,sv,yv in ((P[j]-nn[j]*w/2,0,s[j],0),(P[j+1]-nn[j+1]*w/2,0,s[j+1],0),(P[j+1]+nn[j+1]*w/2,0,s[j+1],w),(P[j]+nn[j]*w/2,0,s[j],w)): RV.append((*p,zz)); RU.append((sv,yv))
        RF.append((k,k+1,k+2,k+3)); RA.append((w,i))
    if w>=6:
        for t in np.arange(8,s[-1],34): 
            q=g.interpolate(t); lamps.append((q.x+random.uniform(-w/2,w/2),q.y,zz+9))
rm=bpy.data.meshes.new('roads'); rm.from_pydata(RV,[],RF); rm.uv_layers.new(name='UVMap').data.foreach_set('uv',np.array(RU,'f').ravel())
for i,nm in enumerate(('w','seed')): rm.attributes.new(nm,'FLOAT','FACE').data.foreach_set('value',np.array(RA,'f')[:,i])
S.collection.objects.link(bpy.data.objects.new('roads',rm)); rm.materials.append(osl('road',os.path.abspath('road.osl'),{'w':'width','seed':'seed'}))
def simple(nm,col,rough=.8,em=None,st=1,metal=0):
    m=bpy.data.materials.new(nm); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    if em: b.inputs['Emission Color'].default_value=(*em,1); b.inputs['Emission Strength'].default_value=st
    return m
def scatter(name,pts,r,sub,mt,squash=1):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub,radius=1); o=bpy.context.object; b=np.array([v.co[:] for v in o.data.vertices]); f=np.array([p.vertices[:] for p in o.data.polygons]); bpy.data.objects.remove(o)
    pts=np.asarray(pts,float); r=np.broadcast_to(np.asarray(r,float),(len(pts),)); nb=len(b)
    jit=1+rng.normal(0,.14 if sub>1 else 0,(len(pts),nb,1)); vv=(pts[:,None]+b[None]*jit*r[:,None,None]*np.array((1,1,squash))).reshape(-1,3); ff=(f[None]+np.arange(len(pts))[:,None,None]*nb).reshape(-1,3)
    m=bpy.data.meshes.new(name); m.from_pydata(vv.tolist(),[],ff.tolist()); m.materials.append(mt); S.collection.objects.link(bpy.data.objects.new(name,m))
scatter('lamps',lamps,.8,1,simple('lamp',(0,0,0),em=(1,.58,.24),st=22)); print('lamps',len(lamps))
scatter('bulbs',BULB,.22,1,simple('bulb',(0,0,0),em=(1,.72,.42),st=26)); print('roof lamps',len(BULB),'faces',len(F))
scatter('red',RED,1.1,1,simple('red',(0,0,0),em=(1,.05,.03),st=9))
# KLCC park between the towers and the penthouse
bld=shapely.STRtree([loc(r['geometry']) for r in base]); wat=[g for g in (loc(r['geometry']) for r in pq.read_table('water.parquet').to_pylist()) if 'Polygon' in g.geom_type]; wt=shapely.STRtree(wat)
tr=[];rr=[];pl=[]
while len(tr)<1500:
    q=CAM[:2]+fwd*random.uniform(150,690)+right*random.uniform(-260,200); p=Point(q)
    if len(bld.query(p,'within')) or len(wt.query(p,'within')): continue
    r=random.uniform(3,6.5); tr.append((*q,r*.9)); rr.append(r)
    if random.random()<.12: pl.append((*(q+rng.normal(0,4,2)),random.uniform(3,6)))
lobe=[(*(np.array(t[:2])+rng.normal(0,.55,2)*r),t[2]*rng.uniform(.75,1.35)) for t,r in zip(tr,rr) for _ in range(4)]; scatter('trees',lobe,[r*rng.uniform(.42,.72) for r in rr for _ in range(4)],2,simple('leaf',(.055,.085,.035),.7),.9); scatter('parklamps',pl,.45,1,simple('pl',(0,0,0),em=(1,.8,.5),st=45))
def flat(name,geoms,z,m):
    v=[];f=[]
    for g in geoms:
        for p in polys(g):
            k=len(v); c=list(p.exterior.coords)[:-1]; v+=[(*q[:2],z) for q in c]; f.append(tuple(range(k,k+len(c))))
    e=bpy.data.meshes.new(name); e.from_pydata(v,[],f); e.materials.append(m); S.collection.objects.link(bpy.data.objects.new(name,e))
flat('water',wat,.4,simple('water',(.01,.015,.02),.04)); 
flat('ground',[Polygon([(-9000,-9000),(9000,-9000),(9000,9000),(-9000,9000)])],0,simple('ground',(.03,.03,.033),.45))
def POST():
    if PASS in ('base','id'): return
    w.node_tree.nodes['Background'].inputs[0].default_value=(0,0,0,1)
    for m in bpy.data.materials:
        if m is fm or not m.use_nodes: continue
        b=m.node_tree.nodes.get('Principled BSDF')
        if b: 
            for l in list(b.inputs['Emission Color'].links): m.node_tree.links.remove(l)
            b.inputs['Emission Color'].default_value=(0,0,0,1); b.inputs['Emission Strength'].default_value=0
    if PASS=='show': S.cycles.max_bounces=0; S.cycles.use_denoising=False; S.cycles.sample_clamp_indirect=0
    else:  # what a burst in each of three places lights up: red KLCC, green KL Tower, blue Merdeka 118
        S.cycles.max_bounces=2
        for (p,z),col,e in (((MID+(CAM[:2]-MID)*.10,520),(1,0,0),1),((KLT,470),(0,1,0),1),((MK+(CAM[:2]-MK)*.05,720),(0,0,1),1)):
            l=bpy.data.lights.new('b','POINT'); l.color=col; l.energy=4*math.pi**2*380**2*4*e; l.shadow_soft_size=45; o=bpy.data.objects.new('b',l); o.location=(*p,z); S.collection.objects.link(o)
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.050,.047,.052,1)
cd=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cd); S.collection.objects.link(co); S.camera=co; co.location=CAM
co.rotation_euler=Vector((*fwd,0)).to_track_quat('-Z','Y').to_euler(); cd.clip_end=20000
cd.type='PANO'; T_=cd if hasattr(cd,'panorama_type') else cd.cycles; T_.panorama_type='EQUIRECTANGULAR'; T_.latitude_min=math.radians(LAT[0]); T_.latitude_max=math.radians(LAT[1]); T_.longitude_min=math.radians(LON[0]); T_.longitude_max=math.radians(LON[1]); AS=(LAT[1]-LAT[0])/(LON[1]-LON[0])
S.render.resolution_x=W; S.render.resolution_y=round(W*AS); S.cycles.samples=SPP; S.cycles.max_bounces=3; S.cycles.use_denoising=True; S.cycles.sample_clamp_indirect=3
v=S.view_layers[0]; v.use_pass_z=True
POST()
if os.environ.get('SAVE'): bpy.ops.wm.save_as_mainfile(filepath='city.blend')
S.render.image_settings.file_format='OPEN_EXR'
S.view_settings.view_transform='Raw'; S.render.filepath=''+{'base':'city','show':'show','flash':'flash','id':'id'}[PASS]+'.exr'
if os.environ.get('EDGES'):
    seen=set()
    for (i0,i1,i2,i3),(sd,kd,h,_) in zip([f for f in F if len(f)==4],[a for f,a in zip(F,AT.tolist()) if len(f)==4]):
        a,b=np.array(V[i0]),np.array(V[i1]); L=np.hypot(*(b-a)[:2]); m=(a+b)[:2]/2; d=m-c2; z=np.hypot(*d)
        nrm=np.array((b[1]-a[1],-(b[0]-a[0])))/max(L,.1); cosv=-(nrm@d)/np.hypot(*d)
        if 0<=kd<2 and L>18 and h>90 and z<1500 and LON[0]<lonr(d)<LON[1] and cosv>.35: print('EDGE',int(sd),'h',round(h),'L',round(L),'dist',round(z),'lon',round(lonr(d),1),'top',round(math.degrees(math.atan((h-CAM[2])/z)),1),'cos',round(cosv,2),a.round(1).tolist(),b.round(1).tolist())
if os.environ.get('CROP'):
    a,b,c,d=map(float,os.environ['CROP'].split(',')); r_=S.render; r_.use_border=r_.use_crop_to_border=True; r_.border_min_x=(a-LON[0])/(LON[1]-LON[0]); r_.border_max_x=(b-LON[0])/(LON[1]-LON[0]); r_.border_min_y=(c-LAT[0])/(LAT[1]-LAT[0]); r_.border_max_y=(d-LAT[0])/(LAT[1]-LAT[0]); r_.filepath+=os.environ.get('TAG','')
if PASS=='id':   # which wall of which building every pixel shows, so a light show can never spill onto its neighbour
    from bpy import data as D_
    own=np.zeros((len(F),2),'f'); 
    for f_,o_ in OWN.items(): own[f_]=o_
    def sheet(nm_,attr):
        m=D_.materials.new(nm_); m.use_nodes=True; t=m.node_tree; t.nodes.clear(); e=t.nodes.new('ShaderNodeEmission'); o=t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(e.outputs[0],o.inputs[0]); e.inputs[0].default_value=(0,0,0,1)
        if attr:
            c=t.nodes.new('ShaderNodeCombineXYZ'); t.links.new(c.outputs[0],e.inputs[0])
            for k,a in enumerate(('own','wall')): n=t.nodes.new('ShaderNodeAttribute'); n.attribute_name=a; t.links.new(n.outputs['Fac'],c.inputs[k])
        return m
    for k,a in enumerate(('own','wall')): me.attributes.new(a,'FLOAT','FACE').data.foreach_set('value',own[:,k])
    none=sheet('none',False)
    for o_ in S.objects:
        if o_.type=='MESH': o_.data.materials.clear(); o_.data.materials.append(sheet('id',True) if o_ is city else none)
    w.node_tree.nodes['Background'].inputs[0].default_value=(0,0,0,1); S.cycles.samples=1; S.cycles.use_denoising=False; S.cycles.max_bounces=0; S.cycles.sample_clamp_indirect=0; S.cycles.sample_clamp_direct=0; S.cycles.pixel_filter_type='BOX'; S.cycles.filter_width=.01
import time; t=time.time(); bpy.ops.render.render(write_still=True); print('render s',round(time.time()-t,1),S.render.image_settings.file_format)

if PASS!='base' or os.environ.get('CROP'): sys.exit()
# distance pass
m=bpy.data.materials.new('dist'); m.use_nodes=True; t=m.node_tree; t.nodes.clear(); e=t.nodes.new('ShaderNodeEmission'); k=t.nodes.new('ShaderNodeCameraData'); o=t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(k.outputs['View Distance'],e.inputs[1]); t.links.new(e.outputs[0],o.inputs[0])
S.view_layers[0].material_override=m; w.node_tree.nodes['Background'].inputs[0].default_value=(1e5,1e5,1e5,1); S.cycles.samples=1; S.cycles.use_denoising=False; S.cycles.max_bounces=0; S.cycles.sample_clamp_indirect=0; S.cycles.pixel_filter_type='BOX'; S.cycles.filter_width=.01
S.render.filepath='dist.exr'; bpy.ops.render.render(write_still=True)
