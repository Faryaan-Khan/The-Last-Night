"""The steel door with its number lock and bolts, seen straight on from far and from near. python door.py <near|wheels|door|bolts|shade> <samples> <size>"""
import sys;from kit import *
from PIL import Image,ImageDraw,ImageFont,ImageFilter
PASS,SPP,Z=sys.argv[1],int(sys.argv[2]),float(sys.argv[3]);OUT='work/d/'
steel=mat('steel','acg_metal_009',.55,tint=(.86,.87,.90),metal=1,rmul=.62,radd=.10,bump=.35,fine=.10)
blk=mat('blk','acg_metal_041_a',.35,tint=(.52,.52,.54),metal=1,rmul=.55,radd=.10,bump=.5)
bar=mat('bar','acg_metal_041_a',.25,tint=(1.0,.99,.97),metal=1,rmul=.35,radd=.07,bump=.25)
brass=mat('brass','acg_metal_009',.30,base=(.80,.55,.24),metal=1,rmul=.55,radd=.06,bump=.22,wear=.55)
brassp=mat('brassp',base=(.86,.60,.27),metal=1,rough=.14,wear=.35)
dark=mat('dark',base=(.012,.011,.010),rough=.6)
XZ=lambda x,z,y=0:Matrix.Translation((x,y,z))@Matrix.Rotation(math.pi/2,4,'X') # local z -> -y (towards us)
# door leaves, a shallow raised panel on each, rivets along the seam strip
for s in(-1,1):
    box((s*.3489,.030,0),(.6962,.060,.914),steel,.0025);[box((s*.030,-.004,q*.2685),(.046,.010,.377),steel,.0022) for q in(-1,1)]
    box((s*.674,-.004,0),(.046,.010,.914),steel,.0022)
    for q in(-1,1):box((s*.352,-.004,q*.434),(.596,.010,.046),steel,.0022)
    for z in np.arange(-.40,.41,.10):lathe([(0,.0052),(.0030,.0046),(.0050,.0026),(.0056,0)],blk,XZ(s*.674,z,-.0085),32)
    for x in np.arange(.13,.62,.0975):
        for q in(-1,1):lathe([(0,.0052),(.0030,.0046),(.0050,.0026),(.0056,0)],blk,XZ(s*x,q*.434,-.0085),32)
    for q in(-1,1): # hinges: three knuckles on a leaf, bright where the oil is
        for k in(-1,0,1):lathe([(0,-.0165),(.0085,-.0165),(.0095,-.0155),(.0095,.0155),(.0085,.0165),(0,.0165)],bar if k else brass,Matrix.Translation((s*.690,-.012,q*.27+k*.035)),48)
        box((s*.655,-.0095,q*.27),(.072,.006,.092),blk,.0018)
        for u in(-1,1):lathe([(0,.0052),(.0030,.0046),(.0050,.0026),(.0056,0)],bar,XZ(s*.640,q*.27+u*.030,-.0125),32)
    for z in np.arange(-.40,.41,.10):
        if abs(z)>.09 and min(abs(abs(z)-.170),abs(abs(z)-.285))>.04:lathe([(0,.0052),(.0030,.0046),(.0050,.0026),(.0056,0)],blk,XZ(s*.041,z,-.0085),32)
def screw(x,z,y,r=.0075,m=brassp,a=.4,slot=True):
    o=lathe([(0,.0030),(r*.55,.0029),(r*.86,.0022),(r,.0008),(r,-.002)],m,XZ(x,z,y),48)
    c=box((x,y-.0035,z),(r*2.4,.0030,r*.26),None,0,(0,a,0));cutout(o,[c]);lathe([(r*1.22,.0002),(r*1.22,.0006),(r*1.02,.0006),(r*1.02,.0002)],dark,XZ(x,z,y),48)
# lock plate in two halves, one on each leaf
PW,PH,PT=.400,.168,.014;WX=(-.144,-.057,.057,.144);cuts=[box((x,-.02,0),(.058,.08,.074),None,.003) for x in WX]
for s in(-1,1):
    p=box((s*PW/4,-.0165,0),(PW/2-.0012,PT,PH),brass,.0030,seg=6);cutout(p,[c for c,x in zip(cuts,WX) if x*s>0])
    for z in(-1,1):
        for x in(.012,PW/2-.016):screw(s*x if x>.02 else s*.0135,z*(PH/2-.014),-.0235,.0062,a=.3+x*9+z)
    # engraved line round the plate
    for (cx,cz,sx,sz) in((PW/4,PH/2-.026,PW/2-.040,.0012),(PW/4,-PH/2+.026,PW/2-.040,.0012)):box((s*cx,-.02352,cz),(sx,.0005,sz),dark,0)
for x in WX: # raised window frames and the dark well behind
    ring=box((x,-.0250,0),(.072,.0085,.090),brassp,.0026);c=box((x,-.025,0),(.0566,.05,.0726),None,.0025);cutout(ring,[c]);box((x,.058,0),(.062,.004,.10),dark,0)
# wheels: engraved figures, black wax in them, knurled rims
def ringtex():
    W,H=4000,560;im=Image.new('L',(W,H),255);d=ImageDraw.Draw(im);f=ImageFont.truetype('work/fonts/old-standard-tt-latin-700-normal.ttf',330)
    for k in range(10):
        t=Image.new('L',(H,W//10),255);q=ImageDraw.Draw(t);b=q.textbbox((0,0),str(k),font=f);q.text(((H-b[2]-b[0])/2,(W/10-b[3]-b[1])/2),str(k),font=f,fill=0);t=t.rotate(90,expand=True);im.paste(t,(k*W//10,0))
        d.line([(k*W//10,60),(k*W//10,H-60)],fill=60,width=6)
    im.save('work/ring.png');im.filter(ImageFilter.GaussianBlur(4)).save('work/ringh.png')
ringtex()
Image.new('L',(4000,560),255).save('work/ring0.png')
RG='work/ring0.png' if PASS!='test' else 'work/ring.png'
def wheelmat():
    m=mat('wheel','acg_metal_009',.12,base=(.86,.68,.40),metal=1,rmul=.6,radd=.12,bump=.25,wear=.35);t=m.node_tree;L=t.links.new;b=t.nodes['Principled BSDF'];uv=t.nodes.new('ShaderNodeUVMap');i=t.nodes.new('ShaderNodeTexImage');i.image=img(RG,True);L(uv.outputs[0],i.inputs[0])
    q=t.nodes.new('ShaderNodeMix');q.data_type='RGBA';L(i.outputs[0],q.inputs[0]);q.inputs[6].default_value=(.008,.007,.006,1);old=b.inputs['Base Color'].links;L(old[0].from_socket,q.inputs[7]) if old else setattr(q.inputs[7],'default_value',(.86,.68,.40,1));L(q.outputs[2],b.inputs['Base Color']);L(i.outputs[0],b.inputs['Metallic'])
    j=t.nodes.new('ShaderNodeTexImage');j.image=img(RG if PASS!='test' else 'work/ringh.png',True);L(uv.outputs[0],j.inputs[0]);h=t.nodes.new('ShaderNodeBump');h.inputs['Distance'].default_value=.0008;h.inputs['Strength'].default_value=1;L(j.outputs[0],h.inputs['Height']);L(b.inputs['Normal'].links[0].from_socket,h.inputs['Normal']);L(h.outputs[0],b.inputs['Normal']);return m
wm=wheelmat();R=.0400;CY=.0165
def wheel(x,digit):
    seg=400;hw=.0175;v=[];uv=[];ys=[-hw,hw]
    for i in range(seg+1):
        a=i/seg;th=-(a-(digit+.5)/10)*math.tau
        for k,xx in enumerate(ys):v.append((x+xx,CY-R*math.cos(th),R*math.sin(th)*1));uv.append((a,k))
    f=[(i*2,i*2+2,i*2+3,i*2+1) for i in range(seg)];me=D.meshes.new('w');me.from_pydata(v,[],f);l=me.uv_layers.new(name='UVMap')
    for p in me.polygons:
        for li in p.loop_indices:l.data[li].uv=uv[me.loops[li].vertex_index]
    me.materials.append(wm);me.polygons.foreach_set('use_smooth',[True]*len(f));o=D.objects.new('w',me);S.collection.objects.link(o)
    for s in(-1,1): # milled grips either side
        lathe([(.02,0),(R+.0005,0),(R+.0030,.0010),(R+.0030,.0072),(R+.0005,.0082),(.02,.0082)],brassp,Matrix.Translation((x+s*(hw+.0005)+(0 if s>0 else 0),CY,0))@Matrix.Rotation(s*math.pi/2,4,'Y'),720,lambda a,r,z:.0016*(.5+.5*math.cos(a*60)) if r>R+.002 else 0,50)
PRE=set(D.objects)
code=[int(c) for c in '2004']
WH=[]
for x,c in zip(WX,code):
    a=set(D.objects);wheel(x,c);WH.append([o for o in D.objects if o not in a])
# bolts: turned bars in milled guides, each guide held by two screws
def guide(x,z,wd=.040):
    g=box((x,-.024,z),(wd,.046,.060),blk,.0045);c=lathe([(.0166,-.1),(.0166,.1)],None,Matrix.Translation((x,-.027,z))@Matrix.Rotation(math.pi/2,4,'Y'),96);cutout(g,[c])
    box((x,-.006,z),(wd+.016,.010,.098),blk,.0028)
    for s in(-1,1):screw(x,z+s*.0395,-.0110,.0056,bar,.6*s+x*7)
BO=[]
def bolt(z,x0=-.215,x1=.150):
    a0=set(D.objects);r=.0158;e=x1-x0;lathe([(0,0),(r*.55,.0006),(r*.82,.0028),(r*.96,.0065),(r,.011)]+[(r,e-.011),(r*.96,e-.0065),(r*.82,e-.0028),(r*.55,e-.0006),(0,e)],bar,Matrix.Translation((x0,-.027,z))@Matrix.Rotation(math.pi/2,4,'Y'),160,hard=30)
    for q in(.082,):lathe([(r,0),(r+.0042,0),(r+.0050,.0012),(r+.0050,.0040),(r+.0034,.0052),(r+.0034,.0112),(r+.0050,.0124),(r+.0050,.0152),(r+.0042,.0164),(r,.0164)],brassp,Matrix.Translation((x0+e-q,-.027,z))@Matrix.Rotation(math.pi/2,4,'Y'),160)
    BO.append([o for o in D.objects if o not in a0])
    for x in(-.130,.040):guide(x,z)
    guide(.250,z,.034)
for z in(.170,.285,-.170,-.285):bolt(z)
room(.55,2.2)
area((-.05,-.42,1.05),(0,0,.1),.55,30,(1,.72,.44),.06);area((-1.6,-1.3,.25),(0,0,0),.7,11,(.50,.64,1),1.3);area((1.1,-1.5,-.5),(0,0,0),.5,2.5,(1,.66,.40),.9);area((.15,-1.7,.55),(0,0,0),1.2,3.6,(1,.80,.58),.12)


for o in [o for b in BO for o in b]:o.matrix_world=Matrix.Translation((.118,0,0))@o.matrix_world
BB=[o for b in BO for o in b];WW=[o for w in WH for o in w]
def cam(D_,hw,w,h,cz=0):
    c=D.cameras.new('c');c.angle=2*math.atan(hw/D_);c.clip_start=.01;o=D.objects.new('c',c);o.location=(0,-D_,cz);o.rotation_euler=(math.pi/2,0,0);S.collection.objects.link(o);S.camera=o;S.render.resolution_x,S.render.resolution_y=round(w*Z),round(h*Z)
FAR=(1.187,.72,3072,2010);NEAR=(.375,.272,2720,1760)
S.render.engine='CYCLES';C=S.cycles;C.samples=SPP;C.use_adaptive_sampling=True;C.adaptive_threshold=.02;C.use_denoising=True;C.max_bounces=8;C.glossy_bounces=6;C.sample_clamp_indirect=6;S.render.use_persistent_data=True
S.view_settings.view_transform='Raw';S.render.image_settings.file_format='OPEN_EXR';S.render.image_settings.color_depth='16';S.render.image_settings.color_mode='RGBA'
def go(n):S.render.filepath=OUT+n+'.exr';bpy.ops.render.render(write_still=True)
if PASS=='test':cam(*FAR);go('test')
if PASS=='door':
    for o in BB:o.hide_render=True
    cam(*FAR);go('door')
if PASS=='near':
    for o in BB:o.hide_render=True
    cam(*NEAR);go('near')
if PASS=='shade':
    for o in BB:o.visible_camera=False
    cam(*FAR);go('shade1')
    for o in BB:o.hide_render=True
    go('shade0')
if PASS=='bolts':
    S.render.film_transparent=True
    for o in D.objects:
        if o.type=='MESH' and o not in BB:o.visible_camera=False
    cam(*FAR);go('bolts')
if PASS=='wheels':
    for o in BB:o.hide_render=True
    cam(*NEAR);S.render.use_border=True;S.render.use_crop_to_border=False
    K=(NEAR[0]-.0235)*NEAR[1]/NEAR[0];S.render.border_min_x=.5-.19/(2*K);S.render.border_max_x=.5+.19/(2*K);r=NEAR[3]/NEAR[2];S.render.border_min_y=.5-.047/(2*K*r);S.render.border_max_y=.5+.047/(2*K*r)
    base={o:o.matrix_world.copy() for o in WW}
    for p in range(6):
        R0=Matrix.Translation((0,CY,0))@Matrix.Rotation(-math.radians(p),4,'X')@Matrix.Translation((0,-CY,0))
        for o in WW:o.matrix_world=R0@base[o]
        go(f'wheel{p}')
    # which dots show the band itself
    e=D.materials.new('e');e.use_nodes=True;t=e.node_tree;t.nodes.clear();a=t.nodes.new('ShaderNodeEmission');b=t.nodes.new('ShaderNodeOutputMaterial');t.links.new(a.outputs[0],b.inputs[0])
    k=D.materials.new('k');k.use_nodes=True;t=k.node_tree;t.nodes.clear();a=t.nodes.new('ShaderNodeEmission');a.inputs[1].default_value=0;b=t.nodes.new('ShaderNodeOutputMaterial');t.links.new(a.outputs[0],b.inputs[0])
    for o in D.objects:
        if o.type=='MESH' and o.data.materials:o.data.materials[0]=e if o.data.materials[0]==wm else k
    C.use_denoising=False;C.samples=32;go('wheelmask')
