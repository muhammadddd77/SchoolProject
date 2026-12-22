import bpy, math, os
from mathutils import Vector
F=4.2; C=8.8; D=19.4
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene
    s.render.engine='CYCLES'
    s.cycles.device='CPU'
    s.render.threads_mode='FIXED'; s.render.threads=6
    s.cycles.use_denoising=True
    s.cycles.max_bounces=8; s.cycles.diffuse_bounces=5; s.cycles.glossy_bounces=3; s.cycles.transparent_max_bounces=12
    s.cycles.sample_clamp_indirect=4
    s.cycles.caustics_reflective=False; s.cycles.caustics_refractive=False
    s.view_settings.view_transform='AgX'
    return s
def load(path):
    bpy.ops.import_scene.gltf(filepath=path)
    return [o for o in bpy.context.scene.objects if o.type=='MESH']
def area(name,loc,size,rot,power,color,spread=math.pi):
    l=bpy.data.lights.new(name,'AREA'); l.shape='RECTANGLE'; l.size=size[0]; l.size_y=size[1]
    l.energy=power; l.color=color; l.spread=spread
    o=bpy.data.objects.new(name,l); o.location=loc; o.rotation_euler=rot; bpy.context.scene.collection.objects.link(o)
    o.visible_camera=False; o.visible_glossy=False
    return o
def spot(loc,power,color,angle=1.5,blend=0.7,aim=None):
    l=bpy.data.lights.new('sp','SPOT'); l.energy=power; l.color=color; l.spot_size=angle; l.spot_blend=blend; l.shadow_soft_size=0.05
    o=bpy.data.objects.new('sp',l); o.location=loc; bpy.context.scene.collection.objects.link(o)
    if aim: o.rotation_euler=(Vector(aim)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    return o
WARM=(1,0.80,0.58); NEUT=(1,0.88,0.72)
UP=(math.pi,0,0); DOWN=(0,0,0)
def emis(name,strength,color,sample=False):
    m=bpy.data.materials.get(name)
    if not m: return
    b=m.node_tree.nodes.get('Principled BSDF')
    b.inputs['Emission Color'].default_value=(*color,1); b.inputs['Emission Strength'].default_value=strength
    m.cycles.emission_sampling='AUTO' if sample else 'NONE'
def lights(mode):
    day=mode=='day'
    k=0.42 if day else 1.0
    emis('led',5*k,(1,0.82,0.6)); emis('lamp',9*k,(1,0.9,0.74))
    # cove
    for s in(-1,1): area('cove',(s*4.5,10.2,8.5),(0.08,13.4),UP,75*k,WARM)
    for y in(3.2,17.2): area('cove',(0,y,8.5),(8.6,0.08),UP,48*k,WARM)
    # gallery fascia
    for s in(-1,1): area('fas',(s*4.62,10.3,3.73),(0.04,13.4),DOWN,26*k,WARM)
    area('fas',(0,3.48,3.73),(9.2,0.04),DOWN,18*k,WARM)
    # chandelier
    for r,z,p in((2.05,6.95,150),(1.5,6.35,110),(0.95,5.85,70)):
        n=10
        for i in range(n):
            t=i/n*math.tau
            l=bpy.data.lights.new('ch','POINT'); l.energy=p*k/n; l.color=NEUT; l.shadow_soft_size=0.12
            o=bpy.data.objects.new('ch',l); o.location=(math.cos(t)*(r-0.12),8.6+math.sin(t)*(r-0.12),z); bpy.context.scene.collection.objects.link(o)
    for s in(-1,1):
        for i in range(8):
            spot((s*6.5,4.6+i*1.65,3.7),34*k,NEUT)
            spot((s*6.4,4.6+i*1.65,8.25),34*k,NEUT)
    for i in range(7):
        spot((-6+i*2,1.8,3.7),30*k,NEUT); spot((-6+i*2,1.7,8.25),34*k,NEUT)
    for i in range(5): spot((-5+i*2.5,18.2,8.25),46*k,NEUT)
    # feature wall and seal
    for s in(-1,1): area('halo',(s*2.8,D-0.05,5.2),(0.05,5.9),(math.radians(90),0,math.radians(-90*s)),14*k,WARM)
    spot((0,16.2,8.2),110*k,NEUT,0.75,0.8,(0,D,5.75))
    for s in(-1,1): spot((s*4.4,16.6,8.2),60*k,WARM,0.9,0.8,(s*4.35,D,6.4))
    # steps
    for i in range(12):
        pass
    # cabinet
    area('case',(-7.9,8.2,3.06),(0.06,7.1),DOWN,36*k,NEUT)
    area('case2',(-7.62,8.2,3.05),(0.3,7.1),DOWN,20*k,NEUT)
    for y in(5.95,8.2,10.45): spot((6.6,y,3.6),36*k,NEUT,1.1,0.8,(8,y,1.9))
    # sconces of the second floor
    for s in(-1,1):
        for y in(2.22,7.65,17.9):
            if s>0 or True: area('sc',(s*7.9,y,F+2.3),(1.1,0.06),(0,math.radians(90*s),0),9*k,WARM)
    # corridor
    for y in(9.35,11.65): area('wl',(17.15,y,7.47),(17,0.08),DOWN,120*(0.6 if day else 1)*1.0,NEUT)
    for x in(9.35,12.9,15.1,18.1,20.3,23.3,25.0): area('ws',(x,12.02,F+2),(0.06,0.7),(math.radians(90),0,0),5*k,WARM)
    for s in(-1,1): area('wh',(25.96,10.5+s*0.82,F+1.75),(0.05,2.5),(math.radians(90),0,math.radians(90 if s>0 else -90)),5*k,WARM)
    # daylight through the windows
    sky=(0.72,0.85,1.0) if day else (0.16,0.26,0.62)
    q=1.0 if day else 0.055
    face=(math.radians(-90),0,0)  # toward +y
    face=(math.radians(90),0,0)
    def win(x,z,w,h,y=-0.35,p=1): 
        o=area('sky',(x,y,z),(w,h),(math.radians(90),0,math.radians(180)),w*h*95*q*p,sky)
        # aim at +y
        o.rotation_euler=Vector((0,1,-0.12)).to_track_quat('-Z','Z').to_euler()
    for x in(-5.5,-2.75,0,2.75,5.5): win(x,6.35,1.9,3.4)
    win(0,1.55,5.4,3.1)
    for s in(-1,1): win(s*6,1.95,1.7,2.3)
    for x in(10.6,14.0,17.4,20.8,24.2): win(x,F+1.85,2.1,2.0,8.55,0.45)
    if day:
        l=bpy.data.lights.new('sun','SUN'); l.energy=26; l.color=(1,0.9,0.74); l.angle=0.012
        o=bpy.data.objects.new('sun',l); o.rotation_euler=Vector((0.42,1,-0.62)).to_track_quat('-Z','Y').to_euler(); bpy.context.scene.collection.objects.link(o)
    w=bpy.data.worlds.new('w'); bpy.context.scene.world=w; w.use_nodes=True
    w.node_tree.nodes['Background'].inputs[0].default_value=(*sky,1); w.node_tree.nodes['Background'].inputs[1].default_value=1.2 if day else 0.12
def cam(loc,aim,lens=18):
    c=bpy.data.cameras.new('c'); c.lens=lens; o=bpy.data.objects.new('c',c); o.location=loc
    o.rotation_euler=(Vector(aim)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); bpy.context.scene.collection.objects.link(o); return o
