"""The certificate frame, straight on: once with an empty white sheet (light, mount, frame), once with the seal. frame4.py <frame|seal> <spp> <zoom>"""
import sys
WHAT,SPP,Z4=sys.argv[1],int(sys.argv[2]),float(sys.argv[3]);s=open('frame-shape.py').read()
s=s.replace("view=sys.argv[5]","").replace("W,H=.420,.300;","W,H=.420,.2912;").replace("    im.save('work/cert.png')","    Image.new('RGB',(W,H),(238,238,238)).save('work/white.png')").replace("work/cert.png","work/white.png")
a=s.index("lathe([(0,.0004),(.0255,.0004)");b=s.index("# frame: gilded inner lip")
if WHAT=='frame':s=s[:a]+s[b:]
else:s=s.replace("Matrix.Translation((0,.0005,-.088))","Matrix.Translation((0,.0005,-.0815))")
s=s[:s.index("shoot('work/front.png'")];exec(s)
c=D.cameras.new('c');c.type='ORTHO';c.ortho_scale=.600;o=D.objects.new('c',c);o.location=(0,-1.2,0);o.rotation_euler=(math.pi/2,0,0);S.collection.objects.link(o);S.camera=o
S.render.engine='CYCLES';C=S.cycles;C.samples=SPP;C.use_adaptive_sampling=True;C.adaptive_threshold=.02;C.use_denoising=True;C.max_bounces=8;C.sample_clamp_indirect=6;S.render.resolution_x=round(2400*Z4);S.render.resolution_y=round(2400*Z4/1.2877)
if WHAT=='seal':S.render.use_border=True;S.render.use_crop_to_border=True;S.render.border_min_x=.5-.035/.6;S.render.border_max_x=.5+.035/.6;h=.6/1.2877;S.render.border_min_y=.5+(-.0815-.035)/h;S.render.border_max_y=.5+(-.0815+.035)/h
S.view_settings.view_transform='Raw';S.render.image_settings.file_format='OPEN_EXR';S.render.image_settings.color_depth='16';S.render.filepath=f'work/f/{WHAT}.exr';bpy.ops.render.render(write_still=True)
