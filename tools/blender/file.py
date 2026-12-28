"""The file on its own, straight on, with its depth, and the picture of it on the desk. file4.py <file|blank|desk|tall> <spp> <zoom>"""
import sys
WHAT,SPP,Z4=sys.argv[1],int(sys.argv[2]),float(sys.argv[3]);s=open('file-shape.py').read()
s=s.replace("view=sys.argv[5]","").replace("sheet('card',","sheet('card0' if WHAT=='blank' else 'card',")
if WHAT in('file','blank'):
    a=s.index("# the lamp that lights it: only its brass foot shows");b=s.index("room(.30,2.4)");s=s[:a]+s[b:]
s=s[:s.index("V={'wide'")];exec(s)
S.render.engine='CYCLES';C=S.cycles;C.samples=SPP;C.use_adaptive_sampling=True;C.adaptive_threshold=.02;C.use_denoising=True;C.max_bounces=8;C.glossy_bounces=6;C.sample_clamp_indirect=6;S.view_settings.view_transform='Raw';c=D.cameras.new('c');c.clip_start=.001;o=D.objects.new('c',c);S.collection.objects.link(o);S.camera=o
if WHAT in('file','blank'):
    for x in D.objects:
        if x.type=='MESH' and any(m and m.name.startswith('wood') for m in x.data.materials):x.visible_camera=False
    S.render.film_transparent=True;c.type='ORTHO';c.ortho_scale=.346;c.sensor_fit='VERTICAL';o.location=(0,0,.6);S.render.resolution_x=round(1560*Z4);S.render.resolution_y=round(2000*Z4)
    if WHAT=='file':S.view_layers[0].use_pass_z=True;S.render.image_settings.media_type='MULTI_LAYER_IMAGE';S.render.image_settings.file_format='OPEN_EXR_MULTILAYER'
    else:S.render.image_settings.file_format='OPEN_EXR'
    S.render.image_settings.color_mode='RGBA'
else:
    e,t,fov=((.035,-.42,.43),(-.012,-.014,.02),46) if WHAT=='desk' else ((.020,-.52,.60),(.002,-.004,.01),30)
    if WHAT=='tall':l=D.lights.new('fill','AREA');l.energy=.55;l.size=.5;l.color=(1,.78,.55);q=D.objects.new('fill',l);q.location=(.05,-.75,.16);q.rotation_euler=(Vector((0,-.1,.0))-q.location).to_track_quat('-Z','Y').to_euler();q.visible_glossy=False;S.collection.objects.link(q)   # so the near side of the file is not lost in black
    c.angle=math.radians(fov);o.location=e;o.rotation_euler=(Vector(t)-Vector(e)).to_track_quat('-Z','Y').to_euler();c.dof.use_dof=True;c.dof.aperture_fstop=11;c.dof.focus_distance=(Vector((-.012,.0,.03))-Vector(e)).length
    S.render.resolution_x,S.render.resolution_y=[round(v*Z4) for v in((2560,1440) if WHAT=='desk' else (1170,1800))];S.render.image_settings.file_format='OPEN_EXR'
S.render.image_settings.color_depth='16';S.render.filepath=f'work/f/{WHAT}.exr';bpy.ops.render.render(write_still=True)
