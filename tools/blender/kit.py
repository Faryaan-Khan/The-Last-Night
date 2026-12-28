"""Shared pieces for the renders of scene 2: scanned materials, solids with bevels, lamps, render set-up. Metres, z up.
The scans lie in work/m (MatSynth, all CC0), the pictures of the room in work."""
import os,bpy,bmesh,math,sys,numpy as np
from PIL import Image
from mathutils import Vector,Matrix,Euler
T='work/m/'
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;D=bpy.data
def img(n,data=False):
    i=D.images.load(os.path.abspath(n if n.startswith('work/') else T+n),check_existing=True)
    if data:i.colorspace_settings.name='Non-Color'
    return i
def mat(name,scan=None,size=.3,base=None,tint=None,metal=0,rough=None,rmul=1,radd=0,bump=1,coat=0,sheen=None,rot=0,wear=0,fine=0,spec=.5,hue=None,aniso=0,nscan=None,art=None,artuv=False):
    """scan laid on by the object's own metres (box mapping), so grain never stretches"""
    m=D.materials.new(name);m.use_nodes=True;t=m.node_tree;L=t.links.new;b=t.nodes['Principled BSDF'];N=lambda k,**kw:_n(t,k,kw)
    b.inputs['Metallic'].default_value=metal;b.inputs['Specular IOR Level'].default_value=spec;b.inputs['Coat Weight'].default_value=coat;b.inputs['Coat Roughness'].default_value=.06;b.inputs['Anisotropic'].default_value=aniso
    tc=N('TexCoord');mp=N('Mapping');mp.inputs['Scale'].default_value=(1/size,)*3;mp.inputs['Rotation'].default_value=(rot,)*3 if not isinstance(rot,tuple) else rot;L(tc.outputs['Object'],mp.inputs[0])
    def tex(n,data):
        x=N('TexImage');x.image=img(n,data);x.projection='BOX';x.projection_blend=.15;L(mp.outputs[0],x.inputs[0]);return x
    col=None
    if scan and base is None:
        x=tex(scan+'-basecolor.jpg',False);col=x.outputs[0]
        if tint or hue:
            q=N('Mix');q.data_type='RGBA';q.blend_type='MULTIPLY';q.inputs[0].default_value=1;L(col,q.inputs[6]);q.inputs[7].default_value=(*(tint or (1,1,1)),1);col=q.outputs[2]
    elif base:b.inputs['Base Color'].default_value=(*base,1)
    big=N('TexNoise');big.inputs['Scale'].default_value=14;big.inputs['Detail'].default_value=8;big.inputs['Roughness'].default_value=.62;L(tc.outputs['Object'],big.inputs[0])
    if wear:
        q=N('Mix');q.data_type='RGBA';q.blend_type='MULTIPLY';r=N('MapRange');r.inputs[1].default_value=.42;r.inputs[2].default_value=.72;r.inputs[4].default_value=wear;L(big.outputs[0],r.inputs[0]);L(r.outputs[0],q.inputs[0])
        if col:L(col,q.inputs[6])
        else:q.inputs[6].default_value=(*base,1)
        q.inputs[7].default_value=(.35,.24,.14,1);col=q.outputs[2]
    if col:L(col,b.inputs['Base Color'])
    if scan:
        x=tex(scan+'-roughness.jpg',True);a=N('Math');a.operation='MULTIPLY_ADD';a.inputs[1].default_value=rmul;a.inputs[2].default_value=radd;L(x.outputs[0],a.inputs[0]);a2=N('Math');a2.operation='MULTIPLY_ADD';a2.inputs[1].default_value=.16 if metal else .05;L(big.outputs[0],a2.inputs[0]);L(a.outputs[0],a2.inputs[2]);c=N('Clamp');c.inputs[1].default_value=.05;L(a2.outputs[0],c.inputs[0]);L(c.outputs[0],b.inputs['Roughness'])
        n=tex(scan+'-normal.jpg',True);u=N('NormalMap');u.space='TANGENT';u.inputs[0].default_value=bump
        # box mapping has no tangents: use the green and red of the scan as a height slope through bump
        g=N('RGBToBW');L(n.outputs[0],g.inputs[0]);h=N('Bump');h.inputs['Strength'].default_value=min(1,bump);h.inputs['Distance'].default_value=.0009*bump*size/.3;L(g.outputs[0],h.inputs['Height']);last=h
        L(h.outputs[0],b.inputs['Normal'])
    elif rough is not None:
        a=N('MapRange');a.inputs[1].default_value=.3;a.inputs[2].default_value=.75;a.inputs[3].default_value=rough*.8;a.inputs[4].default_value=rough*1.5;L(big.outputs[0],a.inputs[0]);L(a.outputs[0],b.inputs['Roughness'])
    if fine: # hairline scratches
        w=N('TexNoise');w.inputs['Scale'].default_value=1;w.inputs['Detail'].default_value=3;m2=N('Mapping');m2.inputs['Scale'].default_value=(90,2600,2600) if fine>0 else (2600,90,2600);L(tc.outputs['Object'],m2.inputs[0]);L(m2.outputs[0],w.inputs[0]);h=N('Bump');h.inputs['Strength'].default_value=abs(fine);h.inputs['Distance'].default_value=.00005;L(w.outputs[0],h.inputs['Height']);
        if b.inputs['Normal'].links:L(b.inputs['Normal'].links[0].from_socket,h.inputs['Normal'])
        L(h.outputs[0],b.inputs['Normal'])
    if sheen:b.inputs['Sheen Weight'].default_value=1;b.inputs['Sheen Roughness'].default_value=.35;b.inputs['Sheen Tint'].default_value=(*sheen,1)
    return m
def _n(t,k,kw):return t.nodes.new('ShaderNode'+k)
def obj(name,v,f,m,smooth=40,at=None):
    me=D.meshes.new(name);me.from_pydata(v,[],f);b=bmesh.new();b.from_mesh(me);bmesh.ops.remove_doubles(b,verts=b.verts,dist=1e-7);bmesh.ops.recalc_face_normals(b,faces=b.faces);b.to_mesh(me);b.free();o=D.objects.new(name,me);S.collection.objects.link(o)
    if m:me.materials.append(m)
    if smooth:me.polygons.foreach_set('use_smooth',[True]*len(me.polygons));me.set_sharp_from_angle(angle=math.radians(smooth))
    if at:o.matrix_world=at if isinstance(at,Matrix) else Matrix.Translation(at)
    return o
def bevel(o,w,seg=4):
    b=o.modifiers.new('b','BEVEL');b.width=w;b.segments=seg;b.limit_method='ANGLE';b.angle_limit=math.radians(35);b.harden_normals=False;o.data.polygons.foreach_set('use_smooth',[True]*len(o.data.polygons));n=o.modifiers.new('n','WEIGHTED_NORMAL');n.keep_sharp=False;return o
def box(c,s,m,bev=.001,rot=None,seg=4):
    x,y,z=(k/2 for k in s);v=[(i*x,j*y,k*z) for i in(-1,1) for j in(-1,1) for k in(-1,1)];o=obj('box',v,[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)],m,None,Matrix.Translation(c)@(Euler(rot).to_matrix().to_4x4() if rot else Matrix()));return bevel(o,bev,seg) if bev else o
def lathe(prof,m,at=None,seg=128,cut=None,hard=35):
    v=[];n=len(prof)
    for r,z in prof:v+=[((r-(cut(math.tau*k/seg,r,z) if cut else 0))*math.cos(math.tau*k/seg),(r-(cut(math.tau*k/seg,r,z) if cut else 0))*math.sin(math.tau*k/seg),z) for k in range(seg)]
    f=[(i*seg+k,i*seg+(k+1)%seg,(i+1)*seg+(k+1)%seg,(i+1)*seg+k) for i in range(n-1) for k in range(seg)]
    if prof[0][0]>1e-6:f.append(tuple(range(seg)))
    if prof[-1][0]>1e-6:f.append(tuple((n-1)*seg+k for k in range(seg)))
    return obj('lathe',v,f,m,hard,at)
def cutout(o,cs,bev=0):
    n=o.modifiers.get('n')
    if n:o.modifiers.remove(n);o.data.polygons.foreach_set('use_smooth',[False]*len(o.data.polygons))
    for c in cs:
        k=o.modifiers.new('c','BOOLEAN');k.object=c;k.solver='EXACT';c.hide_render=True;c.display_type='WIRE'
        while o.modifiers.find(k.name)>0 and False:pass
def area(p,to,size,power,col=(1,.78,.52),sy=None,spread=None):
    l=D.lights.new('a','AREA');l.shape='RECTANGLE';l.size=size;l.size_y=sy or size;l.energy=power;l.color=col
    if spread:l.spread=math.radians(spread)
    o=D.objects.new('a',l);o.location=p;o.rotation_euler=(Vector(to)-Vector(p)).to_track_quat('-Z','Y').to_euler();S.collection.objects.link(o);return o
def room(k=.35,turn=0):
    """what shiny things mirror: his own night city, dim, through a black room"""
    w=D.worlds.new('w');S.world=w;w.use_nodes=True;t=w.node_tree;e=t.nodes.new('ShaderNodeTexEnvironment');e.image=img('work/room.png');mp=t.nodes.new('ShaderNodeMapping');mp.inputs['Rotation'].default_value=(0,0,turn);tc=t.nodes.new('ShaderNodeTexCoord');t.links.new(tc.outputs['Generated'],mp.inputs[0]);t.links.new(mp.outputs[0],e.inputs[0]);t.links.new(e.outputs[0],t.nodes['Background'].inputs[0]);t.nodes['Background'].inputs[1].default_value=k
def shoot(out,w,h,spp,eye,to,fov,fstop=None,focus=None,look='AgX - Medium High Contrast',exp=0,up='Y'):
    c=D.cameras.new('c');c.angle=math.radians(fov);c.clip_start=.001;o=D.objects.new('c',c);o.location=eye;o.rotation_euler=(Vector(to)-Vector(eye)).to_track_quat('-Z',up).to_euler();S.collection.objects.link(o);S.camera=o
    if fstop:c.dof.use_dof=True;c.dof.aperture_fstop=fstop;c.dof.focus_distance=(Vector(focus or to)-Vector(eye)).length
    S.render.engine='CYCLES';C=S.cycles;C.samples=spp;C.use_adaptive_sampling=True;C.adaptive_threshold=.02;C.use_denoising=True;C.max_bounces=8;C.glossy_bounces=6;C.sample_clamp_indirect=6;S.render.resolution_x=w;S.render.resolution_y=h;S.view_settings.view_transform='AgX';S.view_settings.look=look;S.view_settings.exposure=exp;S.render.filepath=out;S.render.image_settings.file_format='PNG';bpy.ops.render.render(write_still=True)
