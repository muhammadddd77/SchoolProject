# quick look at a GLB: args: file.glb out-prefix  "x,y,z>x,y,z@lens" ...
import bpy,sys,math
from mathutils import Vector
a=sys.argv[sys.argv.index('--')+1:]; bpy.ops.wm.read_factory_settings(use_empty=True); s=bpy.context.scene
bpy.ops.import_scene.gltf(filepath=a[0])
s.render.engine='BLENDER_WORKBENCH'; d=s.display.shading; d.light='STUDIO'; d.studio_light='rim.sl' if False else d.studio_light; d.color_type='MATERIAL'; d.show_shadows=True; d.shadow_intensity=.45; d.show_cavity=True; d.cavity_type='BOTH'; d.curvature_ridge_factor=.6
s.display.light_direction=(-.45,-.35,.8); s.render.film_transparent=False; s.view_settings.view_transform='Standard'
for m in bpy.data.materials:
    b=m.node_tree.nodes.get('Principled BSDF') if m.node_tree else None
    if b: m.diffuse_color=tuple(b.inputs['Base Color'].default_value)
s.render.resolution_x=1500; s.render.resolution_y=940; s.render.image_settings.file_format='JPEG'; s.render.image_settings.quality=88
for i,v in enumerate(a[2:]):
    p,l=v.split('@'); f,t=p.split('>'); f=Vector(map(float,f.split(','))); t=Vector(map(float,t.split(',')))
    c=bpy.data.cameras.new('c'); c.lens=float(l); c.clip_end=2000; o=bpy.data.objects.new('c',c); o.location=f; o.rotation_euler=(t-f).to_track_quat('-Z','Y').to_euler(); s.collection.objects.link(o); s.camera=o
    s.render.filepath=f'{a[1]}{i}.jpg'; bpy.ops.render.render(write_still=True)
print('## looked',len(a)-2)
