# Light around the school. Day: the sky, and the sun only as bounced light (its direct light and shadows
# are drawn live on the site). Dusk: a blue sky and the lamps seen in the video of the opening.
import json
from common import *
from mathutils import Matrix
SOFT=(1,.80,.56); LED=(.93,.96,1); AMBER=(1,.50,.10); SODIUM=(1,.56,.20)
J=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'out','school.json')))
def look(o,d,up='Y'): o.rotation_euler=Vector(d).to_track_quat('-Z',up).to_euler()
def disc(loc,r,power,color,d=(0,0,-1),spread=math.pi):
    l=bpy.data.lights.new('disc','AREA'); l.shape='DISK'; l.size=r*2; l.energy=power; l.color=color; l.spread=spread
    o=bpy.data.objects.new('disc',l); o.location=loc; look(o,d); bpy.context.scene.collection.objects.link(o); return o
def point(loc,r,power,color):
    l=bpy.data.lights.new('pt','POINT'); l.energy=power; l.color=color; l.shadow_soft_size=r
    o=bpy.data.objects.new('pt',l); o.location=loc; bpy.context.scene.collection.objects.link(o); return o
def pane(w,k,power,color):
    ox,oy=w['o']; l=bpy.data.lights.new('win','AREA'); l.shape='RECTANGLE'; l.size=w['w']*.9; l.size_y=w['h']*.95; l.energy=power*w['w']*w['h']; l.color=color
    o=bpy.data.objects.new('win',l); o.location=(w['x']+ox*k,w['y']+oy*k,w['z']+w['h']/2); look(o,(ox,oy,0),'Z')
    o.rotation_euler=Vector((ox,oy,0)).to_track_quat('-Z','Y').to_euler(); bpy.context.scene.collection.objects.link(o)
def line(loc,along,length,d,power,color):
    # a thin strip: its long side lies along the wall, its light goes to d
    l=bpy.data.lights.new('line','AREA'); l.shape='RECTANGLE'; l.size=length; l.size_y=.03; l.energy=power; l.color=color
    o=bpy.data.objects.new('line',l); o.location=loc; x=Vector(along).normalized(); z=-(Vector(d)-x*x.dot(d)).normalized(); y=z.cross(x)
    m=Matrix((x,y,z)).transposed().to_4x4(); m.translation=loc; o.matrix_world=m; bpy.context.scene.collection.objects.link(o)
def lights(mode,kind):
    s=bpy.context.scene; s.cycles.max_bounces=4; s.cycles.diffuse_bounces=4
    w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; nt=w.node_tree; bg=nt.nodes['Background']
    # sky: lighter and warmer near the horizon
    g=nt.nodes.new('ShaderNodeNewGeometry') if False else nt.nodes.new('ShaderNodeTexCoord'); x=nt.nodes.new('ShaderNodeSeparateXYZ'); r=nt.nodes.new('ShaderNodeValToRGB')
    nt.links.new(g.outputs['Generated'],x.inputs[0]); nt.links.new(x.outputs[2],r.inputs[0]); nt.links.new(r.outputs[0],bg.inputs[0]); e=r.color_ramp.elements
    if mode=='day':
        e[0].position=0; e[0].color=(1.05,1.08,1.12,1); e[1].position=.7; e[1].color=(.62,.80,1.12,1); bg.inputs[1].default_value=1
        if kind=='indirect':
            l=bpy.data.lights.new('sun','SUN'); l.energy=10; l.color=(1,.93,.82); l.angle=.01
            o=bpy.data.objects.new('sun',l); look(o,(-165,160,-255)); s.collection.objects.link(o)
        return
    # the blue hour, and every lamp of the video: white lines along the cornices and over the ground floor,
    # amber floodlights on the porches, small lamps on the piers, masts in the yard, lamps of the street
    e[0].position=0; e[0].color=(.17,.22,.40,1); e[1].position=.55; e[1].color=(.05,.09,.25,1); bg.inputs[1].default_value=.42
    for q in J['leds']:
        a,b=Vector(q['a']),Vector(q['b']); L=(b-a).length; n_=Vector((*q['o'],0))
        for up in(-1,1): line((a+b)/2+n_*.03,b-a,L,(n_+Vector((0,0,up))).normalized(),2.1*L,LED)
    for q in J['ambers']:
        p=Vector(q['p']); n_=Vector((*q['o'],0))
        a=spot(p,430,AMBER,.62,.8); look(a,Vector((0,0,1))-n_*.13)
        a=spot(p,70,AMBER,1.7,1); look(a,Vector((0,0,1))-n_*.25)
    for q in J['beams']:
        p=Vector(q['p']); n_=Vector((*q['o'],0)); a=spot(p,120,(1,.90,.86),.42,1); look(a,Vector((0,0,1))-n_*.04)
    for q in J['sconces']:
        p=Vector(q['p']); n_=Vector((*q['o'],0))
        for up in(-1,1): a=spot(p+Vector((0,0,up*.16)),46,LED,1.0,.7); look(a,Vector((0,0,up))-n_*.10)
    for q in J['posts']:
        p=q['p']; c=SODIUM if q.get('street') else LED if q.get('aim') else SOFT
        disc((p[0],p[1],p[2]-.03),q.get('r',.22),95*q['power'],c,q.get('aim',(0,0,-1)))
    # what the masts do together: an even light over the yard that also reaches the walls
    a=area('yard',(24,-4.7,13),(9,64),(0,0,0),1500,(1,.93,.84)); look(a,(-.62,0,-1),'X')
    for w_ in J['windows']:
        if w_['lit']: pane(w_,.09,(2.6 if w_.get('tall') else 3.4)*w_['lit'],SOFT)
    for d in J['doors']: pane(d,.03,6,SOFT)
