import sys;from kit import *
from PIL import ImageDraw,ImageFont,ImageFilter
view=sys.argv[5]
F='work/fonts/'
def art():
    W,H=3400,2400;im=Image.new('RGB',(W,H),(238,229,207));ht=Image.new('L',(W,H),128);d=ImageDraw.Draw(im);g=(150,108,48);k=(38,30,26)
    y,x=np.mgrid[0:H,0:W].astype('f4');a=np.asarray(im).astype('f4');q=np.hypot((x-W/2),(y-H/2)*1.25);an=np.arctan2((y-H/2)*1.25,x-W/2);r=np.sin(q*.055+4*np.sin(an*12));ros=(np.abs(r)<.10)*(q<760)*np.clip(1-q/760,0,1);a-=ros[...,None]*np.array([26,34,44]);im=Image.fromarray(a.clip(0,255).astype('u1'));d=ImageDraw.Draw(im)
    for m,w in((150,10),(172,3),(300,3),(312,8)):d.rectangle([m,m,W-m,H-m],outline=g,width=w)
    # guilloche band between the rules
    for ph in range(6):
        for side in range(4):
            L=W-472 if side%2==0 else H-472;n=1400;t=np.linspace(0,L,n);c=np.sin(t*math.tau/(L/round(L/150))+ph*math.tau/6)*46;p=[((236+u,236+v) if side==0 else (W-236+v,236+u) if side==1 else (236+u,H-236+v) if side==2 else (236+v,236+u)) for u,v in zip(t,c)];d.line(p,fill=(168,128,66),width=3)
    f=lambda n,z:ImageFont.truetype(F+n,z);C=lambda y,s,ft,c=k:d.text((W/2,y),s,font=ft,fill=c,anchor='mm')
    C(640,'Certificate',f('playfair-display-latin-700-normal.ttf',300));d.line([(1250,850),(2150,850)],fill=g,width=5);d.polygon([(1700,832),(1722,850),(1700,868),(1678,850)],fill=g)
    C(1060,'This place is being kept',f('old-standard-tt-latin-400-normal.ttf',120));C(1230,'The real certificate will hang here',f('old-standard-tt-latin-400-normal.ttf',120))
    for x0,s in((620,'Date'),(2180,'Signature')):d.line([(x0,1900),(x0+600,1900)],fill=k,width=4);d.text((x0+300,1955),s,font=f('old-standard-tt-latin-400-normal.ttf',64),fill=k,anchor='mm')
    im.save('work/cert.png')
    h=np.zeros((900,900),'f4');y,x=np.mgrid[0:900,0:900]-449.5;r=np.hypot(x,y);an=np.arctan2(y,x);h+=np.clip((r<330)*1.,0,1)*.4;h+=np.exp(-((r-320)/9)**2)*.6+np.exp(-((r-250)/6)**2)*.5;h+=(r<235)*(.18+.12*np.cos(an*24)*(r>80));Image.fromarray((np.clip(h,0,1)*255).astype('u1')).save('work/sealh.png')
art()
walnut=mat('walnut','acg_wood_066',.34,tint=(.60,.46,.38),rmul=.40,radd=.08,bump=.5,coat=.6);walv=mat('walv','acg_wood_066',.34,tint=(.60,.46,.38),rmul=.40,radd=.08,bump=.5,coat=.6,rot=(0,math.pi/2,0))
gilt=mat('gilt','acg_metal_012',.12,base=(.88,.60,.26),metal=1,rmul=.40,radd=.16,bump=.45,wear=.75);linen=mat('linen','acg_fabric_',.1) if 0 else None
# linen mount: woven by two crossed threads
mt=mat('mount',base=(.60,.55,.45),rough=.9,spec=.2);t=mt.node_tree;b=t.nodes['Principled BSDF'];tc=t.nodes.new('ShaderNodeTexCoord');h=None
adds=t.nodes.new('ShaderNodeMath');adds.operation='ADD'
for i,s in enumerate(((1500,1,30),(30,1,1500))):
    mp=t.nodes.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=s;nz=t.nodes.new('ShaderNodeTexNoise');nz.inputs['Scale'].default_value=1;nz.inputs['Detail'].default_value=2;t.links.new(tc.outputs['Object'],mp.inputs[0]);t.links.new(mp.outputs[0],nz.inputs[0]);t.links.new(nz.outputs[0],adds.inputs[i])
bp=t.nodes.new('ShaderNodeBump');bp.inputs['Distance'].default_value=.0007;bp.inputs['Strength'].default_value=.9;t.links.new(adds.outputs[0],bp.inputs['Height']);t.links.new(bp.outputs[0],b.inputs['Normal']);cr=t.nodes.new('ShaderNodeMapRange');cr.inputs[1].default_value=.7;cr.inputs[2].default_value=1.3;cr.inputs[3].default_value=.42;cr.inputs[4].default_value=.62
rgb=t.nodes.new('ShaderNodeCombineColor');mu=[t.nodes.new('ShaderNodeMath') for _ in range(2)];t.links.new(adds.outputs[0],cr.inputs[0]);t.links.new(cr.outputs[0],rgb.inputs[0])
for i,(q,k) in enumerate(zip(mu,(.90,.72))):q.operation='MULTIPLY';q.inputs[1].default_value=k;t.links.new(cr.outputs[0],q.inputs[0]);t.links.new(q.outputs[0],rgb.inputs[i+1])
t.links.new(rgb.outputs[0],b.inputs['Base Color'])
def molding(W,H,prof,m1,m2,y0=0):
    """mitred frame round a W x H opening, facing -y; prof: (outwards, towards us)"""
    c=[(-W/2,-H/2),(W/2,-H/2),(W/2,H/2),(-W/2,H/2)];dr=[(-1,-1),(1,-1),(1,1),(-1,1)];n=len(prof)
    for s in range(4):
        v=[]
        for k in(s,(s+1)%4):v+=[(c[k][0]+dr[k][0]*o,y0-u,c[k][1]+dr[k][1]*o) for o,u in prof]
        f=[(i,i+1,n+i+1,n+i) for i in range(n-1)];obj('mold',v,f,m1 if s%2==0 else m2,32)
def arcp(x0,y0,x1,y1,b,n=10):L=math.hypot(x1-x0,y1-y0);return [(x0+(x1-x0)*i/n-b*math.sin(math.pi*i/n)*(y1-y0)/L,y0+(y1-y0)*i/n+b*math.sin(math.pi*i/n)*(x1-x0)/L) for i in range(n+1)]
W,H=.420,.300;MT=.034;OW,OH=W+2*MT,H+2*MT
# certificate on laid paper, slightly bowed, inside a bevelled mount
pm=mat('paper','acg_paper_003',.35,base=(1,1,1),rmul=0,radd=.62,bump=.35,spec=.25);t=pm.node_tree;b=t.nodes['Principled BSDF'];uv=t.nodes.new('ShaderNodeUVMap');i=t.nodes.new('ShaderNodeTexImage');i.image=img('work/cert.png');i.interpolation='Cubic';t.links.new(uv.outputs[0],i.inputs[0]);t.links.new(i.outputs[0],b.inputs['Base Color'])
n=30;v=[];u=[]
for a in range(n+1):
    for c in range(n+1):x,z=(a/n-.5),(c/n-.5);v.append((x*W*1.02,.0016-.0006*math.cos(x*3)*math.cos(z*3),z*H*1.02));u.append((a/n,c/n))
f=[(a*(n+1)+c,(a+1)*(n+1)+c,(a+1)*(n+1)+c+1,a*(n+1)+c+1) for a in range(n) for c in range(n)];me=D.meshes.new('p');me.from_pydata(v,[],f);l=me.uv_layers.new(name='UVMap')
for p in me.polygons:
    for li in p.loop_indices:l.data[li].uv=u[me.loops[li].vertex_index]
me.polygons.foreach_set('use_smooth',[True]*len(f));me.materials.append(pm);S.collection.objects.link(D.objects.new('p',me))
core=mat('core',base=(.80,.76,.68),rough=.8);molding(W,H,[(0,.0002),(.0022,.0030)],core,core);molding(W+.0044,H+.0044,[(0,.0030),(MT+.004,.0030)],mt,mt)
molding(W+.0165,H+.0165,[(0,.0031),(.0006,.00335),(.0012,.0031)],gilt,gilt)
# seal pressed in wax red? no: gold foil, stamped
sm=mat('seal',base=(.80,.55,.22),metal=1,rough=.24,wear=.3);t=sm.node_tree;b=t.nodes['Principled BSDF'];tc=t.nodes.new('ShaderNodeTexCoord');mp=t.nodes.new('ShaderNodeMapping');mp.inputs['Rotation'].default_value=(math.pi/2,0,0);i=t.nodes.new('ShaderNodeTexImage');i.image=img('work/sealh.png',True);hb=t.nodes.new('ShaderNodeBump');hb.inputs['Distance'].default_value=.0010;t.links.new(tc.outputs['Generated'],mp.inputs[0]);t.links.new(tc.outputs['Generated'],i.inputs[0]);t.links.new(i.outputs[0],hb.inputs['Height']);t.links.new(hb.outputs[0],b.inputs['Normal'])
lathe([(0,.0004),(.0255,.0004),(.0262,0)],sm,Matrix.Translation((0,.0005,-.088))@Matrix.Rotation(math.pi/2,4,'X'),240,lambda a,r,z:.0011*(.5+.5*math.cos(a*40)) if r>.025 else 0)
# frame: gilded inner lip with beads, a walnut hollow and a rolled back edge
molding(OW,OH,[(0,.0040),(0,.0072)]+arcp(0,.0072,.0062,.0092,.0016)+[(.0062,.0082),(.0090,.0082)],gilt,gilt)
P=[(.0090,.0080)]+arcp(.0090,.0110,.0135,.0135,.0012)+arcp(.0145,.0135,.0330,.0265,-.0040,16)+[(.0335,.0285)]+arcp(.0335,.0285,.0430,.0260,.0030,14)+[(.0436,.0245),(.0440,.0060),(.0440,-.004)]
molding(OW,OH,P,walnut,walv)
for s in range(4): # beads
    L=(OW if s%2==0 else OH)+.0152;k=round(L/.0056);
    for j in range(k):
        q=(j+.5)/k*L-L/2;x,z=((q,-(OH+.0152)/2) if s==0 else ((OW+.0152)/2,q) if s==1 else (q,(OH+.0152)/2) if s==2 else (-(OW+.0152)/2,q))
        lathe([(0,.0022),(.0012,.0018),(.0021,.0006),(.0022,-.0006)],gilt,Matrix.Translation((x,-.0084,z))@Matrix.Rotation(math.pi/2,4,'X'),12)
gl=D.materials.new('gl');gl.use_nodes=True;t=gl.node_tree;t.nodes.clear();o=t.nodes.new('ShaderNodeOutputMaterial');a=t.nodes.new('ShaderNodeBsdfGlossy');a.inputs['Roughness'].default_value=0;c=t.nodes.new('ShaderNodeBsdfTransparent');m=t.nodes.new('ShaderNodeMixShader');fr=t.nodes.new('ShaderNodeFresnel');fr.inputs[0].default_value=1.36;t.links.new(fr.outputs[0],m.inputs[0]);t.links.new(c.outputs[0],m.inputs[1]);t.links.new(a.outputs[0],m.inputs[2]);t.links.new(m.outputs[0],o.inputs[0]);obj('glass',[(-OW/2,-.0060,-OH/2),(OW/2,-.0060,-OH/2),(OW/2,-.0060,OH/2),(-OW/2,-.0060,OH/2)],[(0,1,2,3)],gl,None)
vel=mat('vel','st_velvet_002',.06,tint=(.04,.42,.24),rmul=.4,radd=.55,bump=1,sheen=(.25,.6,.42),spec=.1);vel.node_tree.nodes['Principled BSDF'].inputs['Sheen Weight'].default_value=.4;box((0,.008,0),(1.7,.01,1.2),vel,0)
# picture lamp above
brass=mat('brass','acg_metal_041_a',.08,base=(.84,.58,.26),metal=1,rmul=.3,radd=.08,bump=.2,wear=.3);Z=OH/2+.105
lathe([(0,.010),(.020,.009),(.024,.004),(.024,0)],brass,Matrix.Translation((0,.003,Z))@Matrix.Rotation(math.pi/2,4,'X'),64)
lathe([(0,-.05),(.0035,-.05),(.0035,.05),(0,.05)],brass,Matrix.Translation((0,-.052,Z+.006))@Matrix.Rotation(math.pi/2,4,'X'),24)
v=[];n=40;Lh=.105
for t_ in(0,1):
    for i in range(n+1):a=math.radians(-20+220*i/n);r=.019-.0012*t_;v+=[(-Lh,-.108+r*math.cos(a),Z+r*math.sin(a)),(Lh,-.108+r*math.cos(a),Z+r*math.sin(a))]
k=2*(n+1);obj('shade',v,[(i*2+q*k,i*2+1+q*k,i*2+3+q*k,i*2+2+q*k) for q in(0,1) for i in range(n)],brass,60)
for s in(-1,1):lathe([(0,.0022),(.017,.0016),(.0192,0),(.0192,-.001),(0,-.001)],brass,Matrix.Translation((s*Lh,-.108,Z))@Matrix.Rotation(s*math.pi/2,4,'Y'),64)
area((0,-.108,Z-.002),(0,-.03,-.06),.19,4.6,(1,.78,.50),.012)
D.objects['glass'].visible_shadow=False
room(.30,2.4);area((-1.6,-.7,.3),(0,0,0),.5,5.0,(.5,.65,1),1.1);area((1.2,-1.1,.9),(0,0,0),.7,3.4,(1,.80,.58),.2)
shoot('work/front.png',*map(int,sys.argv[2:5]),(0,-3,0),(0,0,0),10.9,None)
