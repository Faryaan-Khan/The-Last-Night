import sys;from kit import *
import kit
view=sys.argv[5]
wood=mat('wood','acg_wood_066',.62,tint=(.70,.55,.45),rmul=.42,radd=.10,bump=.55,coat=.55)
hide=mat('hide','cgbc_black_leather_001',.085,tint=(.34,.32,.31),rmul=.85,radd=.06,bump=1,wear=.0,spec=.45)
nick=mat('nick',base=(.62,.60,.56),metal=1,rough=.22,wear=.25);brass=mat('brass','acg_metal_041_a',.08,base=(.80,.55,.25),metal=1,rmul=.35,radd=.09,bump=.2,wear=.4);thread=mat('thr',base=(.10,.085,.07),rough=.8)
box((0,0,-.02),(2.2,1.3,.04),wood,.003)
W,H=.236,.318;TH=.026
# worn leather covers with rounded edges, a page block of uneven sheets between them
def cover(z,t,dx=0):
    o=box((dx,0,z),(W,H,t),hide,.0016,seg=5);return o
cover(.0019,.0038);cover(TH,.0038)
rng=np.random.default_rng(2);pg=mat('pg','acg_paper_005',.1,tint=(.86,.80,.70),rmul=.9,radd=.1,bump=.5)
for i in range(46):
    e=rng.normal(size=4)*.0006;c=.0042+i*(TH-.0065)/46;box((-.0005+e[0],e[1],c),(W-.010+e[2],H-.010+e[3],.00030),pg,0,(0,0,rng.normal()*.0014))
lathe([(0,-H/2),(.0145,-H/2),(.0150,-H/2+.001),(.0150,H/2-.001),(.0145,H/2),(0,H/2)],hide,Matrix.Translation((-W/2+.0035,0,TH/2+.0009))@Matrix.Diagonal((.62,1,1,1))@Matrix.Rotation(-math.pi/2,4,'X'),64)
TOP=TH+.0019
# a pressed groove along the spine and a blind line round the cover, stitched
dk=mat('dk',base=(.006,.006,.006),rough=.8);box((-W/2+.021,0,TOP-.0001),(.0016,H-.002,.0005),dk,.0002)
for s in(-1,1):
    for k in range(int((W-.045)/.0042)):
        lathe([(0,-.0014),(.0003,-.0011),(.0003,.0011),(0,.0014)],thread,Matrix.Translation((-W/2+.032+k*.0042,s*(H/2-.0065),TOP+.0001))@Matrix.Rotation(math.pi/2,4,'Y'),8)
for k in range(int((H-.02)/.0042)):lathe([(0,-.0014),(.0003,-.0011),(.0003,.0011),(0,.0014)],thread,Matrix.Translation((W/2-.0065,-H/2+.011+k*.0042,TOP+.0001))@Matrix.Rotation(math.pi/2,4,'X'),8)
def sheet(name,c,w,rot,seed,lift=.0022,z=TOP+.0003,glue=.5,rough=.75,scan='acg_paper_003'):
    """a scrap with its own curl: glued in the middle, free at the torn edge"""
    im=Image.open(f'work/{name}.png');h=w*im.height/im.width;n=110;r=np.random.default_rng(seed);ph=r.uniform(0,6,6);v=[];uv=[]
    for i in range(n+1):
        for j in range(n+1):
            u,q=i/n,j/n;x=(u-.5)*w;y=(q-.5)*h;e=min(u,1-u)*w,min(q,1-q)*h;ed=math.exp(-min(e)/.011);cr=lift*ed*(.55+.45*math.sin(x*70+y*55+ph[0])*math.sin(y*90-x*30+ph[1]))+.00022*(math.sin(x*160+ph[2]+y*60)+math.sin(y*210+ph[3])*.7)*glue;v.append((x,y,max(cr,-.0001)+.00022));uv.append((u,q))
    f=[(i*(n+1)+j,(i+1)*(n+1)+j,(i+1)*(n+1)+j+1,i*(n+1)+j+1) for i in range(n) for j in range(n)];me=D.meshes.new(name);me.from_pydata(v,[],f);l=me.uv_layers.new(name='UVMap')
    for p in me.polygons:
        for li in p.loop_indices:l.data[li].uv=uv[me.loops[li].vertex_index]
    me.polygons.foreach_set('use_smooth',[True]*len(f));m=mat(name,scan,.16,base=(1,1,1),rmul=0,radd=rough,bump=.55,spec=.25);t=m.node_tree;L=t.links.new;b=t.nodes['Principled BSDF'];uvn=t.nodes.new('ShaderNodeUVMap');i=t.nodes.new('ShaderNodeTexImage');i.image=img(f'work/{name}.png');i.interpolation='Cubic';L(uvn.outputs[0],i.inputs[0]);L(i.outputs[0],b.inputs['Base Color']);L(i.outputs[1],b.inputs['Alpha']);k=t.nodes.new('ShaderNodeTexImage');k.image=img(f'work/{name}-h.png',True);L(uvn.outputs[0],k.inputs[0]);hb=t.nodes.new('ShaderNodeBump');hb.inputs['Distance'].default_value=.0007;hb.inputs['Strength'].default_value=.9;L(k.outputs[0],hb.inputs['Height']);L(b.inputs['Normal'].links[0].from_socket,hb.inputs['Normal']);L(hb.outputs[0],b.inputs['Normal'])
    me.materials.append(m);o=D.objects.new(name,me);S.collection.objects.link(o);o.matrix_world=Matrix.Translation((*c,z))@Matrix.Rotation(rot,4,'Z');return o
sheet('news1',(.012,-.012),.205,-.075,1,z=TOP+.0002);sheet('news2',(.055,.088),.112,.13,2,z=TOP+.0011);sheet('label',(-.012,.052),.148,.030,3,.0030,z=TOP+.0022,rough=.7);sheet('card',(.006,-.062),.122,-.028,4,.0016,z=TOP+.0017,rough=.6)
# bulldog-free: a heavy steel paper clip over the label's top edge, a brass pin through the card
def tube(p,r,m,seg=14):
    v=[];n=len(p);prev=None
    for i in range(n):
        a=(Vector(p[min(i+1,n-1)])-Vector(p[max(i-1,0)])).normalized();s=Vector((0,0,1));s=(s-a*s.dot(a)).normalized();w_=a.cross(s);v+=[tuple(Vector(p[i])+(s*math.cos(math.tau*k/seg)+w_*math.sin(math.tau*k/seg))*r) for k in range(seg)]
    f=[(i*seg+k,i*seg+(k+1)%seg,(i+1)*seg+(k+1)%seg,(i+1)*seg+k) for i in range(n-1) for k in range(seg)]+[tuple(range(seg)),tuple((n-1)*seg+k for k in range(seg))];return obj('t',v,f,m,60)
def clip(at,rot,s=1):
    p=[];q=lambda cx,cy,r,a0,a1:[(cx+r*math.cos(math.radians(a0+(a1-a0)*k/18)),cy+r*math.sin(math.radians(a0+(a1-a0)*k/18))) for k in range(19)]
    P=[(-.0045,-.012)]+[(-.0045,.010)]+q(0,.010,.0045,180,0)+[(.0045,-.014)]+q(.0010,-.014,.0035,0,-180)+[(-.0025,.006)]+q(.0003,.006,.0028,180,0)+[(.0031,-.009)]
    Q=[]
    for a,b in zip(P,P[1:]):
        k=max(1,int(math.dist(a,b)/.0008));Q+=[(a[0]+(b[0]-a[0])*i/k,a[1]+(b[1]-a[1])*i/k) for i in range(k)]
    Q.append(P[-1]);n=len(Q);o=tube([(x*s,y*s,.0009+.0013*math.sin(math.pi*i/n)) for i,(x,y) in enumerate(Q)],.00052*s,nick);o.matrix_world=Matrix.Translation((*at,TOP+.0036))@Matrix.Rotation(rot,4,'Z')
clip((.048,.074),.10,1.25)
o=lathe([(0,.0052),(.0020,.0050),(.0033,.0040),(.0035,.0030),(.0026,.0022),(.0014,.0018),(.0012,.0004),(.0022,0)],brass,(.052,-.030,TOP+.0030),64)
# the A, pressed into the leather in dull foil
f=D.fonts.load('work/fonts/homemade-apple-latin-400-normal.ttf');c=D.curves.new('A','FONT');c.body='A';c.font=f;c.size=.026;c.extrude=.00012;o=D.objects.new('A',c);o.location=(.076,-.136,TOP+.0001);c.materials.append(brass);S.collection.objects.link(o)
# the lamp that lights it: only its brass foot shows
lathe([(0,.0),(.078,0),(.080,.002),(.080,.007),(.076,.010),(.060,.013),(.056,.017),(.030,.021),(.012,.028),(.0085,.036),(.0085,.40)],brass,(-.235,.150,0),160,hard=25)
room(.30,2.4)
l=D.lights.new('s','SPOT');l.energy=21;l.color=(1,.74,.44);l.spot_size=math.radians(82);l.spot_blend=.7;l.shadow_soft_size=.045;o=D.objects.new('s',l);o.location=(-.20,.20,.52);o.rotation_euler=(Vector((.01,-.01,0))-Vector(o.location)).to_track_quat('-Z','Y').to_euler();S.collection.objects.link(o)
area((.9,.9,.5),(0,0,0),.4,3.2,(.45,.60,1),.9);area((.05,.8,.35),(0,0,0),.5,1.6,(1,.72,.45),.05)
V={'wide':((.035,-.42,.43),(-.012,-.014,.02),46,9,(-.012,.0,.03)),'close':((.10,-.18,.135),(-.010,.022,.028),38,9,(.012,.040,.03))}[view]
shoot(sys.argv[1],*map(int,sys.argv[2:5]),*V)
