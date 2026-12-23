import bpy, math, os, json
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
WHITE=(1,0.95,0.87); BLUE=(0.07,0.17,1.0)
UP=(math.pi,0,0); DOWN=(0,0,0)
def emis(name,strength,color):
    m=bpy.data.materials.get(name)
    if not m: return
    b=m.node_tree.nodes.get('Principled BSDF')
    b.inputs['Emission Color'].default_value=(*color,1); b.inputs['Emission Strength'].default_value=strength
    m.cycles.emission_sampling='NONE'
PARTS=('lamps','led','sky','sun')
def lights(mode):
    """The light of the hall: lamps, spots and blue strips where models/interior.mjs put them, the sky and the sun.
    mode is one of PARTS, each at full strength (they are baked apart and mixed in post.py), or day / dusk for a quick look."""
    day=mode in('day','sky','sun'); parts=(mode,) if mode in PARTS else ('lamps','led','sky','sun') if day else ('lamps','led','sky')
    k=0.5 if mode=='day' else 1.0
    I=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'hall.json')))
    emis('led',7,BLUE); emis('lamp',9*k,(1,.97,.9)); emis('pane',1.2,(1,.95,.84)); emis('digit',4,(1,.05,.02))
    for x0,y0,x1,y1,z,p in I['leds'] if 'led' in parts else ():
        n=math.hypot(x1-x0,y1-y0); o=area('led',((x0+x1)/2,(y0+y1)/2,z),(n,0.03),UP,n*26*p*(0.6 if day else 1),BLUE)
        o.rotation_euler=(math.pi,0,-math.atan2(y1-y0,x1-x0))
    if 'lamps' in parts:
        for x,y,z,w,h,p in I['lamps']: area('lamp',(x,y,z),(w,h),DOWN,p*k*0.72,WHITE)
        for x,y,z,p in I['spots']: spot((x,y,z),p*k*0.9,WHITE)
        # light inside the case with the awards
        area('case',(-7.72,8.2,2.84),(0.25,6.3),DOWN,46*k,WHITE)
        # light on the mosaic over the landing
        for x in(-4.55,0,4.55): spot((x,16.4,8.15),70*k,WHITE,0.8,0.8,(x,D,5.9))
    # daylight through the windows
    sky=(0.72,0.85,1.0) if day else (0.16,0.26,0.62)
    q=1.0 if day else 0.055
    def win(at,w,h,to,p=1):
        o=area('sky',at,(w,h),(0,0,0),w*h*95*q*p,sky); o.rotation_euler=Vector(to).to_track_quat('-Z','Z').to_euler()
    IN=(0,1,-0.12)
    if 'sky' in parts:
        for x in(-5.5,-2.75,0,2.75,5.5):
            win((x,-0.35,5.65),1.9,1.4,IN); win((x,0.06,7.25),1.7,1.4,IN,0.4)
        win((0,-0.35,1.65),5.4,2.8,IN)
        for s in(-1,1): win((s*6.2,0.06,1.95),1.6,1.9,IN,0.45)
        win((26.35,10.5,F+1.35),1.55,0.8,(-1,0,-0.12)); win((25.95,10.5,F+2.2),1.5,0.9,(-1,0,-0.12),0.5)
    if 'sun' in parts:
        l=bpy.data.lights.new('sun','SUN'); l.energy=22; l.color=(1,0.9,0.74); l.angle=0.012
        o=bpy.data.objects.new('sun',l); o.rotation_euler=Vector((0.42,1,-0.62)).to_track_quat('-Z','Y').to_euler(); bpy.context.scene.collection.objects.link(o)
    w=bpy.data.worlds.new('w'); bpy.context.scene.world=w; w.use_nodes=True
    w.node_tree.nodes['Background'].inputs[0].default_value=(*sky,1); w.node_tree.nodes['Background'].inputs[1].default_value=(1.2 if day else 0.12) if 'sky' in parts else 0
def cam(loc,aim,lens=18):
    c=bpy.data.cameras.new('c'); c.lens=lens; o=bpy.data.objects.new('c',c); o.location=loc
    o.rotation_euler=(Vector(aim)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); bpy.context.scene.collection.objects.link(o); return o
