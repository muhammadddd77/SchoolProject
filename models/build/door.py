# Draws the classroom door (one wide leaf, one narrow, raised panels with an arched top) from a small model:
#   blender -b --factory-startup -P models/build/door.py      -> models/build/tex/t_door.jpg
import bpy,math,os
from mathutils import Vector
TEX=os.path.join(os.path.dirname(os.path.abspath(__file__)),'tex')
bpy.ops.wm.read_factory_settings(use_empty=True); s=bpy.context.scene
W,H=1.40,2.15
m=bpy.data.materials.new('oak'); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value=.38
co=nt.nodes.new('ShaderNodeNewGeometry'); mp=nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1/1.1,1/1.1,1); nt.links.new(co.outputs['Position'],mp.inputs[0])
im=nt.nodes.new('ShaderNodeTexImage'); im.image=bpy.data.images.load(os.path.join(TEX,'t_oak.jpg')); nt.links.new(mp.outputs[0],im.inputs[0])
ao=nt.nodes.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value=.035; ao.samples=16
rp=nt.nodes.new('ShaderNodeValToRGB'); rp.color_ramp.elements[0].position=.35; rp.color_ramp.elements[0].color=(.16,.13,.11,1); rp.color_ramp.elements[1].position=.95
nt.links.new(ao.outputs['AO'],rp.inputs[0]); mx=nt.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs[0].default_value=1
nt.links.new(im.outputs[0],mx.inputs[6]); nt.links.new(rp.outputs[0],mx.inputs[7]); nt.links.new(mx.outputs[2],b.inputs['Base Color'])
def mesh(v,f):
    me=bpy.data.meshes.new('m'); me.from_pydata(v,[],f); me.materials.append(m); o=bpy.data.objects.new('o',me); s.collection.objects.link(o)
def plate(x0,x1,y0,y1,z):
    e=.006; mesh([(x0,y0,0),(x1,y0,0),(x1,y1,0),(x0,y1,0),(x0+e,y0+e,z),(x1-e,y0+e,z),(x1-e,y1-e,z),(x0+e,y1-e,z)],[(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])
def panel(x0,x1,y0,y1,z,rise=0):
    # rings from the outside in; the top edge is an arch when rise > 0
    n=24 if rise else 1
    def ring(d):
        a,c,lo,hi=x0+d,x1-d,y0+d,y1-d; p=[(a,lo),(c,lo)]
        for i in range(n+1):
            t=i/n; x=c+(a-c)*t; u=2*t-1; p.append((x,hi-(rise*(1-(math.cos(u*math.pi)+1)/2) if rise else 0)))
        return p
    L=[(0,0),(.012,.016),(.026,.016),(.036,.002),(.046,.002),(.085,.013)]
    V=[];F=[]
    for d,h in L: V+=[(x,y,z+h) for x,y in ring(d)]
    k=len(V)//len(L)
    for j in range(len(L)-1): F+=[(j*k+i,j*k+(i+1)%k,(j+1)*k+(i+1)%k,(j+1)*k+i) for i in range(k)]
    F.append(tuple((len(L)-1)*k+i for i in range(k))); mesh(V,F)
mesh([(-.1,-.1,-.004),(W+.1,-.1,-.004),(W+.1,H+.1,-.004),(-.1,H+.1,-.004)],[(0,1,2,3)])
split=.92
for x0,x1 in((.004,split-.003),(split+.003,W-.004)):
    plate(x0,x1,.004,H-.004,.014); g=.11 if x1-x0>.6 else .085
    panel(x0+g,x1-g,.14,.80,.014); panel(x0+g,x1-g,.93,H-.13,.014,.10 if x1-x0>.6 else .06)
# handle plate
k=bpy.data.materials.new('k'); k.use_nodes=True; k.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.02,.018,.016,1); k.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value=.3
def box(x0,x1,y0,y1,z0,z1):
    bpy.ops.mesh.primitive_cube_add(size=1,location=((x0+x1)/2,(y0+y1)/2,(z0+z1)/2)); o=bpy.context.object; o.scale=(x1-x0,y1-y0,z1-z0); o.data.materials.append(k)
    q=o.modifiers.new('b','BEVEL'); q.width=.004; q.segments=3
box(split-.075,split-.035,.93,1.15,.014,.024); box(split-.17,split-.045,1.045,1.066,.04,.056)
c=bpy.data.cameras.new('c'); c.type='ORTHO'; c.ortho_scale=H; co_=bpy.data.objects.new('c',c); co_.location=(W/2,H/2,3); s.collection.objects.link(co_); s.camera=co_
def area(loc,size,p):
    l=bpy.data.lights.new('a','AREA'); l.size=size; l.energy=p; o=bpy.data.objects.new('a',l); o.location=loc; o.rotation_euler=(Vector((W/2,H/2,0))-Vector(loc)).to_track_quat('-Z','Y').to_euler(); s.collection.objects.link(o)
area((W/2-.6,H+1.6,1.7),1.1,46); area((W/2+1.4,H/2,2.6),2.4,30)
w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(1,1,1,1); w.node_tree.nodes['Background'].inputs[1].default_value=.55
s.render.engine='CYCLES'; s.cycles.samples=48; s.cycles.use_denoising=True; s.view_settings.view_transform='Standard'
s.render.resolution_x=round(1000*W/H); s.render.resolution_y=1000; s.render.image_settings.file_format='JPEG'; s.render.image_settings.quality=93; s.render.filepath=os.path.join(TEX,'t_door.jpg'); bpy.ops.render.render(write_still=True)
print('## door drawn')
