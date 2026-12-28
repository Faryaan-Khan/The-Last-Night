"""The box, the pocket watch and the console, with scanned materials, in the same place and seen from the same points as watch.py.
python watch3.py <pass> <samples> <out folder> <zoom>   passes: closed lining watch glint tableshut tableopen test"""
import math,sys,numpy as np
PASS,SPP,OUT=sys.argv[1],int(sys.argv[2]),sys.argv[3];ZOOM=float(sys.argv[4]);RP=PASS
BL='/home/user/the-last-night/tools/blender/';REAL=PASS
if PASS in('tableopen','test'):PASS='lining'
if PASS=='tableshut':PASS='closed'
src=open(BL+'watch.py').read();import os;os.chdir(BL)
DIAL='work/dial.png';b=None
head=src[src.index("keep = sys.argv"):src.index("# ---- the box: take")]
exec(head)
EYES['table']=((6.55,1.42,5.40),(7.60,.62,5.35),58,2600,1500)
K={'__name__':'kit'};ks=open('work/kit.py').read().replace("bpy.ops.wm.read_factory_settings(use_empty=True);","")
exec(ks,K);mat=K['mat']
exec(src[src.index("for o in list(D.objects):"):src.index("def hair(name")])
if PASS=='closed':
    pass
g=D.materials.new('glass');g.use_nodes=True;t=g.node_tree;t.nodes.clear();N=t.nodes.new;L=t.links.new
o=N('ShaderNodeOutputMaterial');gl=N('ShaderNodeBsdfGlossy');gl.inputs['Roughness'].default_value=0;tr=N('ShaderNodeBsdfTransparent');mx=N('ShaderNodeMixShader');fr=N('ShaderNodeFresnel');fr.inputs[0].default_value=1.38;ge=N('ShaderNodeNewGeometry');m1=N('ShaderNodeMath');m1.operation='MULTIPLY_ADD';m1.inputs[1].default_value=-.42;m1.inputs[2].default_value=.42;m2=N('ShaderNodeMath');m2.operation='MULTIPLY'
L(ge.outputs['Backfacing'],m1.inputs[0]);L(m1.outputs[0],m2.inputs[0]);L(fr.outputs[0],m2.inputs[1]);L(m2.outputs[0],mx.inputs[0]);L(tr.outputs[0],mx.inputs[1]);L(gl.outputs[0],mx.inputs[2]);L(mx.outputs[0],o.inputs[0])
M['crystal2']=g
M['aurum']=mat('aurum','acg_metal_041_a',.05,base=(.93,.63,.27),metal=1,rmul=.28,radd=.05,bump=.10);sat=mat('satin','acg_metal_009',.05,base=(.92,.62,.27),metal=1,rmul=.6,radd=.10,bump=.35)
M['blued']=mat('blued',base=(.012,.030,.13),metal=1,rough=.13,coat=.6);M['steel']=mat('steel2',base=(.6,.6,.62),metal=1,rough=.2)
m=mat('enamel',base=(.8,.8,.8),rough=.16,coat=1);t=m.node_tree;B=t.nodes['Principled BSDF'];i=t.nodes.new('ShaderNodeTexImage');i.image=K['img'](DIAL);i.interpolation='Cubic';t.links.new(i.outputs[0],B.inputs['Base Color']);j=t.nodes.new('ShaderNodeTexImage');j.image=K['img']('work/dial-h.png',True);hb=t.nodes.new('ShaderNodeBump');hb.inputs['Distance'].default_value=.0006;t.links.new(j.outputs[0],hb.inputs['Height']);t.links.new(hb.outputs[0],B.inputs['Normal']);B.inputs['Subsurface Weight'].default_value=.12;B.inputs['Subsurface Radius'].default_value=(.0006,.0005,.0004);M['enamel']=m
velvet=mat('velvet','st_velvet_002',.045,tint=(.03,1.25,.72),rmul=.4,radd=.55,bump=1,sheen=(.30,.75,.52),spec=.1);velvet.node_tree.nodes['Principled BSDF'].inputs['Sheen Weight'].default_value=.9;M['velvet']=velvet
hide=mat('hide','acg_leather_037',.075,tint=(.60,.32,.24),rmul=.75,radd=.02,bump=1,coat=.12,spec=.45,wear=.30);M['leather']=hide
wal=mat('walnut','acg_wood_066',.16,tint=(.62,.50,.42),rmul=.45,radd=.05,bump=.4,coat=.8)
thread=mat('thread',base=(.62,.42,.20),rough=.7);brass=mat('brass3','acg_metal_041_a',.05,base=(.90,.62,.28),metal=1,rmul=.3,radd=.07,bump=.12);M['brass']=brass
# the console: near-black stained walnut under a deep polish, with the grain, a few hairlines and a little dust
top=mat('top','acg_wood_066',.75,tint=(.25,.20,.165),rmul=.30,radd=.10,bump=.35,coat=1,rot=(0,0,math.pi/2),spec=.5);t=top.node_tree;B=t.nodes['Principled BSDF'];B.inputs['Coat Roughness'].default_value=.045
tc=t.nodes.new('ShaderNodeTexCoord');nz=t.nodes.new('ShaderNodeTexNoise');nz.inputs['Scale'].default_value=9;nz.inputs['Detail'].default_value=9;nz.inputs['Roughness'].default_value=.72;t.links.new(tc.outputs['Object'],nz.inputs[0]);r=t.nodes.new('ShaderNodeMapRange');r.inputs[1].default_value=.35;r.inputs[2].default_value=.75;r.inputs[3].default_value=.03;r.inputs[4].default_value=.13;t.links.new(nz.outputs[0],r.inputs[0]);t.links.new(r.outputs[0],B.inputs['Coat Roughness'])
nb=t.nodes.new('ShaderNodeTexNoise');nb.inputs['Scale'].default_value=7;nb.inputs['Detail'].default_value=2;t.links.new(tc.outputs['Object'],nb.inputs[0]);cb=t.nodes.new('ShaderNodeBump');cb.inputs['Distance'].default_value=.0006;cb.inputs['Strength'].default_value=.25;t.links.new(nb.outputs[0],cb.inputs['Height']);t.links.new(cb.outputs[0],B.inputs['Coat Normal'])
for o in D.objects:
    if o.type=='MESH' and o.data.materials and o.data.materials[0] and o.data.materials[0].name.startswith('lacquer'):o.data.materials[0]=top
    if o.type=='MESH' and o.data.materials and o.data.materials[0]:
        n=o.data.materials[0].name
        if n=='leather':o.data.materials[0]=hide
        if n=='thread':o.data.materials[0]=thread
        if n=='brass':o.data.materials[0]=brass
a=src.index("hinge = (b[0]");z=src.index("if PASS != 'closed':  # the cushion");code=src[a:z]
# lid lining is made again below, quilted
q0=code.index("    n, m = 60, 84; V, F = [], []");q1=code.index("    for z in (-.09, .09): turned_");code=code[:q0]+code[q1:]
code=code.replace("'crystal'","'crystal2'").replace("if PASS != 'watch': o = lathe('glass'","if REAL not in('watch',): o = lathe('glass'")
if PASS!='closed':exec(code)
else:exec(code[:code.index("if PASS != 'closed':")])
CF=Matrix.Translation(P((b[0],T,b[2])))@Matrix(((0,1,0,0),(-1,0,0,0),(0,0,1,0),(0,0,0,1)))@Matrix.Diagonal((1.26,1.26,1.26,1))
OLD=set(D.objects);box,obj,KL=K['box'],K['obj'],K['lathe'];OX,OY=.1111,.0794 # design axes: x across the watch (page z), y up the watch (page x)
if PASS!='closed':
    for k in range(150):
        an=math.tau*k/150;lathe('bead',[(0,.42),(.30,.34),(.44,.12),(.46,-.1)],'aurum',14,cage=Matrix.Translation((28.15*math.sin(an),28.15*math.cos(an),3.55)))
    for o in D.objects:
        if o.name.startswith('band'):o.data.materials[0]=sat
    OLD=set(D.objects);OXX,OYY=.1111,.0794;RIM=.0573
    iw,il=OXX-.0151,OYY-.0151
    def frame(iw,il,t,z,hh,m,bev,yo=0):
        r=[]
        for s in(-1,1):r+=[box((s*(iw+t/2),yo,z),(t,2*il+2*t,hh),m,bev),box((0,yo+s*(il+t/2),z),(2*iw+2*t,t,hh),m,bev)]
        return r
    frame(iw,il,.0055,RIM/2+.002,RIM-.002,wal,.0014);frame(iw+.0019,il+.0019,.0010,RIM+.0012,.0010,brass,.00025)
    frame(iw+.0055,il+.0055,.0012,RIM/2+.0006,RIM-.001,thread,0)
    def stitch(p,q,step=.0034):
        p,q=Vector(p),Vector(q);n=int((q-p).length/step);d=(q-p).normalized();an=math.atan2(d.y,d.x)
        for i in range(n):c=p+d*(i+.5)*step;KL([(0,-.00125),(.00026,-.0011),(.00036,-.0006),(.00036,.0006),(.00026,.0011),(0,.00125)],thread,Matrix.Translation(c)@Matrix.Rotation(an+.10,4,'Z')@Matrix.Rotation(math.pi/2,4,'Y'),10)
    e=.0046;zz=RIM+.00015
    for s in(-1,1):stitch((s*(OXX-e),-OYY+.006,zz),(s*(OXX-e),OYY-.006,zz));stitch((-OXX+.006,s*(OYY-e),zz),(OXX-.006,s*(OYY-e),zz))
    # cushion with the hollow the watch lies in, soft creases running out of it; it levels off towards the hinge
    n=420;W,Lq=iw+.0004,il+.0004;v=[];Gi=(CF.inverted()@G).inverted();tl=math.tan(LEAN)
    for i in range(n+1):
        for j in range(n+1):
            x=(i/n*2-1)*W;y=(j/n*2-1)*Lq;edge=min(W-abs(x),Lq-abs(y));lean=.0444+(y-.0032)*tl;c0=.0655;lean=c0-math.log(1+math.exp((c0-lean)*260))/260
            q=Gi@Vector((x,y,lean));r=math.hypot(q.x,q.y);press=1/(1+math.exp((r-33.6)*1.15));press=max(press,1/(1+math.exp((max(abs(q.x)-6.5,abs(q.y-40)-12))*1.0)))
            an=math.atan2(q.y,q.x);crease=math.exp(-((r-37)/7)**2)*(.5*math.sin(an*17+math.sin(an*5)*2)+.5*math.sin(an*29+1))*.00055;lip=.0021*math.exp(-((r-38)/4.2)**2);rd=-.008*math.exp(-edge*210)
            v.append((x,y,lean-.0032-.0052*press+crease*(1-press)+lip*(1-press)+rd+.0004*math.sin(x*70+1)*math.sin(y*60)))
    obj('cushion',v,[(i*(n+1)+j,(i+1)*(n+1)+j,(i+1)*(n+1)+j+1,i*(n+1)+j+1) for i in range(n) for j in range(n)],velvet,180)
    for o in set(D.objects)-OLD:o.matrix_world=CF@o.matrix_world;o['thing']='tray'
    # the lid's lining, quilted
    n=150;v=[]
    for i in range(n+1):
        for j in range(n+1):
            u,w=i/n*2-1,j/n*2-1;e_=min(1-abs(u),(1-abs(w))*1.4);X,Y=u*.0915,w*.1315;a_=.040;u1=((X+Y)/a_)%1;u2=((X-Y)/a_)%1;tu=.0036*(math.exp(-(min(u1,1-u1)/.10)**2)+math.exp(-(min(u2,1-u2)/.10)**2))*min(1,e_*6)
            puff=.013*(1-math.exp(-e_*6))-tu;v.append(tuple(P(swing((b[0]+X,T+.1050-puff,b[2]+Y),OPEN))))
    o=obj('lining',v,[(i*(n+1)+j,(i+1)*(n+1)+j,(i+1)*(n+1)+j+1,i*(n+1)+j+1) for i in range(n) for j in range(n)],velvet,180);o['thing']='lid'
for o in D.objects:
    if o.type=='MESH' and any(k and k.name=='glass' for k in o.data.materials):o.visible_shadow=False
lights=src[src.index("# a jeweller's light"):src.index("if PASS == 'glint':")];exec(lights)
lamp((7.86,.72+.52,5.25),(7.58,.70,5.55),'AREA',.7,(1,.80,.56),.36,.04)   # a low warm strip from the wall side draws the edge of gold, wood and stitching
lamp((6.85,1.75,5.05),(7.58,.70,5.55),'AREA',7,(1,.86,.70),.5,.5);lamp((7.30,1.60,6.35),(7.62,.75,5.55),'AREA',3,(.80,.88,1),.4,.4)
if PASS=='glint':
    for x in D.objects:
        if x.type=='MESH' and x.get('thing') and x['thing']!='glass':
            for i in range(len(x.data.materials)):x.data.materials[i]=shader('void',lambda t,o:principled(t,o,(0,0,0),1));x.data.materials[i].node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value=0
key='table' if REAL.startswith('table') else 'lining' if REAL=='test' else REAL
if REAL.startswith('table'):
    for x in D.objects:
        if x.type=='MESH' and x.get('thing'):x.visible_camera=False
eye,to,fov,W,H=EYES[key];cam=D.cameras.new('c');cam.sensor_fit='HORIZONTAL';cam.angle=math.radians(fov);o=D.objects.new('c',cam);o.location=P(eye);o.rotation_euler=(P(to)-P(eye)).to_track_quat('-Z','Y').to_euler();S.collection.objects.link(o);S.camera=o
S.render.engine='CYCLES';C=S.cycles;C.samples=SPP;C.use_denoising=True;C.max_bounces=10;C.transmission_bounces=8;C.glossy_bounces=6;C.sample_clamp_indirect=5;C.blur_glossy=.3;C.use_adaptive_sampling=True;C.adaptive_threshold=.02
S.view_layers[0].use_pass_z=True;S.render.resolution_x,S.render.resolution_y=round(W*ZOOM),round(H*ZOOM);S.render.image_settings.media_type='MULTI_LAYER_IMAGE';S.render.image_settings.file_format='OPEN_EXR_MULTILAYER';S.render.image_settings.color_depth='16';S.view_settings.view_transform='Raw';S.render.filepath=f'{OUT}/{REAL}.exr'
bpy.ops.render.render(write_still=True)
