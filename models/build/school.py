# The school from outside: Sculta model -> letters, hidden faces, light-map UVs
# -> out/school.blend for the bake, out/school-web.glb for the site, out/school-full.glb for download
import sys,os,json,random,time,math; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
import bmesh, numpy as np
from mathutils import Matrix
from mathutils.bvhtree import BVHTree
from bpy_extras.mesh_utils import mesh_linked_uv_islands
HERE=os.path.dirname(os.path.abspath(__file__)); OUT=os.path.join(HERE,'out'); random.seed(3)
t0=time.time()
def log(*a): print('##',round(time.time()-t0,1),*a,flush=True)
s=reset(); objs=load(os.path.join(OUT,'school.glb')); J=json.load(open(os.path.join(OUT,'school.json')))
for o in objs:
    o['part']=o.name; M=o.matrix_world.copy(); o.data=o.data.copy(); o.parent=None; o.data.transform(M); o.matrix_world=Matrix.Identity(4)
    if M.determinant()<0: o.data.flip_normals()
for o in list(s.objects):
    if o.type=='EMPTY': bpy.data.objects.remove(o)
finish=lambda o:o.data.materials[0].name

# ------------------------------------------------------------------ gold letters
fnt=bpy.data.fonts.load('C:/Windows/Fonts/cambriab.ttf')
for i,L in enumerate(J['letters']):
    c=bpy.data.curves.new('txt','FONT'); c.body=L['text']; c.font=fnt; c.size=L['size']; c.extrude=.022; c.bevel_depth=.004; c.bevel_resolution=0; c.resolution_u=2; c.align_x='CENTER'; c.space_character=1.1
    o=bpy.data.objects.new('txt',c); s.collection.objects.link(o); bpy.context.view_layer.update()
    k=min(1,L['width']/o.dimensions.x) if L.get('width') else 1
    p=L['p']; o.scale=(k,k,1); o.location=(p[0]+.012,p[1],p[2]); o.rotation_euler=(math.radians(90),0,math.radians(L['turn'])); bpy.context.view_layer.update()
    me=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); me.transform(o.matrix_world); bpy.data.objects.remove(o)
    me.materials.clear(); me.materials.append(bpy.data.materials['gold']); q=bpy.data.objects.new(f's_letters{i}',me); s.collection.objects.link(q); q['part']=q.name
ROUND=('pipe','handle')
for o in s.objects:
    if any(k in o['part'] for k in ROUND) or 's_arch' in o['part']:
        o.select_set(True); bpy.context.view_layer.objects.active=o
        for p in o.data.polygons: p.use_smooth=True
        o.data.set_sharp_from_angle(angle=math.radians(32)); o.select_set(False)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,'school-full.glb'),export_format='GLB',export_yup=True,export_apply=False,export_animations=False,export_draco_mesh_compression_enable=False)
log('full',os.path.getsize(os.path.join(OUT,'school-full.glb'))//1024,'KB')

# ------------------------------------------------------------------ faces nobody can see
def bvh(obs):
    v=[];f=[]
    for o in obs:
        b=len(v); v+=[p.co.copy() for p in o.data.vertices]; f+=[tuple(b+i for i in p.vertices) for p in o.data.polygons]
    return BVHTree.FromPolygons(v,f)
# glowing lines are drawn by the site (models/school-parts.json); the download keeps them
for o in list(s.objects):
    if finish(o)=='led' or o['part'].startswith('s_dentil'): bpy.data.objects.remove(o)
tree=bvh([o for o in s.objects if o.type=='MESH' and finish(o)!='lamp'])
# the windows are drawn by a shader on one flat pane each; their real frames are only in the download
for o in list(s.objects):
    if o['part'].startswith(('s_glass','s_frame_')) or o['part'] in('s_frame',): bpy.data.objects.remove(o)
DIR=[Vector((math.cos(a)*math.sqrt(1-z*z),math.sin(a)*math.sqrt(1-z*z),z)) for i in range(220) for z,a in(((i+.5)/220*2-1,i*2.399963),)]
def seen(p,n):
    for d in random.sample(DIR,48):
        if d.dot(n)<.04 or d.z<-.55: continue
        if tree.ray_cast(p+n*.004,d,500)[0] is None: return True
    return False
tot=kept=0; RINGS=('s_belt','s_cornice','s_clayband','s_plinth','s_porch_')
for o in list(s.objects):
    keep=any(k in o['part'] for k in('letters','lamp','handle')); m=finish(o)
    bm=bmesh.new(); bm.from_mesh(o.data)
    if o['part'].startswith(RINGS): # mouldings run around corners: keep one quad per wall, or their flat sides become huge rings on the sheet
        bmesh.ops.join_triangles(bm,faces=bm.faces,angle_face_threshold=.01,angle_shape_threshold=3.2)
        bmesh.ops.split_edges(bm,edges=[e for e in bm.edges if len(e.link_faces)==2 and all(abs(f.normal.z)>.35 for f in e.link_faces)])
    elif not keep: bmesh.ops.dissolve_limit(bm,angle_limit=.004,verts=bm.verts,edges=bm.edges)
    bm.faces.index_update(); dead=[]; TR={}
    for t in bm.calc_loop_triangles(): TR.setdefault(t[0].face.index,[]).append([l.vert.co.copy() for l in t]) # faces with holes need the true triangles
    for f in bm.faces:
        tot+=1; n=f.normal; vs=[v.co for v in f.verts]; pts=[f.calc_center_median()]; ar=f.calc_area()
        if ar>.003:
            tr=TR[f.index]; size=[(b-a).cross(d-a).length+1e-9 for a,b,d in tr]
            for a,b,d in random.choices(tr,size,k=min(30,7+int(ar*1.2))):
                u,v=random.random(),random.random()
                if u+v>1:u,v=1-u,1-v
                pts.append(a+(b-a)*u+(d-a)*v)
        covered=(m=='roof' and n.z<-.5) or ('core' in o['part'] and abs(n.z)>.5) # the roof lies on the core
        if not covered and any(seen(p,n) for p in pts): kept+=1
        else: dead.append(f)
    if len(dead)==len(bm.faces): bpy.data.objects.remove(o); bm.free(); continue
    bmesh.ops.delete(bm,geom=dead,context='FACES'); bm.to_mesh(o.data); bm.free()
log('cull',tot,'->',kept)

# ------------------------------------------------------------------ one pane per window
def panes(name,rows,k):
    V=[];U=[];S=[];I=[]
    for w in rows:
        ox,oy=w['o']; tx,ty=-oy,ox; x,y=w['x']+ox*k,w['y']+oy*k
        for u,v in((0,0),(1,0),(1,1),(0,1)): V.append((x+tx*(u-.5)*w['w'],y+ty*(u-.5)*w['w'],w['z']+v*w['h'])); U.append((u,v)); S.append((w['w'],w['h'])); I.append((w['r'],w['lit']))
    me=bpy.data.meshes.new(name); me.from_pydata(V,[],[tuple(range(i,i+4)) for i in range(0,len(V),4)]); me.update()
    for n,d in(('UVMap',U),('LM',U),('SIZE',S),('ID',I)): me.uv_layers.new(name=n).data.foreach_set('uv',np.array(d,np.float32).ravel())
    m=bpy.data.materials.get(name) or bpy.data.materials.new(name); m.use_nodes=True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.35,.35,.36,1)
    me.materials.append(m); o=bpy.data.objects.new(name,me); s.collection.objects.link(o); o['part']=name; return o
panes('window',[w for w in J['windows'] if not w.get('tall')],.055)
panes('pane',[w for w in J['windows'] if w.get('tall')]+[dict(d,r=.5+.01*i,lit=1) for i,d in enumerate(J['doors'])],.004)

# the teeth under the cornices: hundreds of small blocks become one flat strip per wall with a picture of them
V=[];U=[]
for q in J['teeth']:
    a,b=q['a'],q['b']
    for (x,y,z),h,u in((a,-.01,0),(b,-.01,q['c']),(b,.16,q['c']),(a,.16,0)): V.append((x,y,z+h)); U.append((u,0 if h<0 else 1))
me=bpy.data.meshes.new('dentil'); me.from_pydata(V,[],[tuple(range(i,i+4)) for i in range(0,len(V),4)]); me.update()
for n in('UVMap','LM'): me.uv_layers.new(name=n).data.foreach_set('uv',np.array(U,np.float32).ravel())
m=bpy.data.materials.new('dentil'); m.use_nodes=True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.7,.67,.62,1)
me.materials.append(m); o=bpy.data.objects.new('dentil',me); s.collection.objects.link(o); o['part']='dentil'

# ------------------------------------------------------------------ join by finish
NOLM={'gold','bronze','lamp','rail'}
groups={}
for o in s.objects:
    m=finish(o); z='g' if o['part'].startswith('g_') else 's'
    groups.setdefault((z,m),[]).append(o)
lm=[]
for (z,m),os_ in groups.items():
    bpy.ops.object.select_all(action='DESELECT')
    for o in os_:
        o.select_set(True)
        if m not in NOLM and 'LM' not in o.data.uv_layers:
            while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
            o.data.uv_layers.new(name='LM')
    bpy.context.view_layer.objects.active=os_[0]
    if len(os_)>1: bpy.ops.object.join()
    o=bpy.context.view_layer.objects.active; o.name=f'{z}__{m}'; o.data.name=o.name
    if m not in NOLM: lm.append(o)
log('joined',{o.name:len(o.data.polygons) for o in s.objects})

# ------------------------------------------------------------------ light-map coordinates
bpy.ops.object.select_all(action='DESELECT')
for o in lm: o.data.uv_layers.active=o.data.uv_layers['LM']; o.select_set(True)
bpy.context.view_layer.objects.active=lm[0]
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(50),island_margin=0,area_weight=0,correct_aspect=False,scale_to_bounds=False)
bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
auv=a3=0
for o in lm:
    me=o.data; me.calc_loop_triangles(); u=me.uv_layers['LM'].data
    for t in me.loop_triangles:
        a,b,c=[u[i].uv for i in t.loops]; auv+=abs((b.x-a.x)*(c.y-a.y)-(c.x-a.x)*(b.y-a.y))/2; a3+=t.area
sc=math.sqrt(auv/a3)
def weight(o,c,n):
    # how much of the sheet a surface deserves: the street front most, roofs and yards least
    m=o.name
    if m.endswith(('roof','campus','turf','asphalt')): return .12
    if m.endswith(('pave','lawn')): return .34 if c.x>3 else .12
    if m.startswith('g_'): return .3 if c.x>3 and c.z<.6 else .12
    if m.endswith('step'): return .55
    if c.x<-14.8 and n.x<.5: return .22
    if n.x>.5 or c.x>3: return 1
    return .3
wide=0; n_isl=0
for o in lm:
    me=o.data; u=me.uv_layers['LM'].data
    me.uv_layers.active=me.uv_layers['LM']
    for isl in mesh_linked_uv_islands(me):
        n_isl+=1; L_=[l for f in isl for l in me.polygons[f].loop_indices]; xs=[u[l].uv.x for l in L_]; ys=[u[l].uv.y for l in L_]
        c=Vector((0,0,0)); nn=Vector((0,0,0)); A=0
        for f in isl: p=me.polygons[f]; c+=p.center*p.area; nn+=p.normal*p.area; A+=p.area
        k=weight(o,c/max(A,1e-9),nn/max(A,1e-9))
        x0,y0=min(xs),min(ys); w,h=(max(xs)-x0)/sc,(max(ys)-y0)/sc; lim=.17 if c.x/max(A,1e-9)>3 else .1
        kx=max(k,min(6,lim/max(w,1e-4))) if w<lim/k else k; ky=max(k,min(6,lim/max(h,1e-4))) if h<lim/k else k
        if kx>k or ky>k: wide+=1
        for l in L_: q=u[l].uv; u[l].uv=(x0+(q.x-x0)*kx,y0+(q.y-y0)*ky)
log('pieces',n_isl,'widened',wide)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
bpy.ops.uv.pack_islands(rotate=True,rotate_method='AXIS_ALIGNED',scale=True,margin_method='FRACTION',margin=.0008,shape_method='AABB')
bpy.ops.object.mode_set(mode='OBJECT')
P=[];A=0;W3=0
for o in lm:
    me=o.data; me.uv_layers.active=me.uv_layers['LM']; u=me.uv_layers['LM'].data
    for isl in mesh_linked_uv_islands(me):
        L_=[l for f in isl for l in me.polygons[f].loop_indices]; xs=[u[l].uv.x for l in L_]; ys=[u[l].uv.y for l in L_]
        P.append([round(v,6) for v in(min(xs),min(ys),max(xs),max(ys))])
    me.calc_loop_triangles()
    if o.name=='s__tile':
        for t in me.loop_triangles:
            if me.polygons[t.polygon_index].normal.x<.9: continue
            a,b,c=[u[i].uv for i in t.loops]; A+=abs((b.x-a.x)*(c.y-a.y)-(c.x-a.x)*(b.y-a.y))/2; W3+=t.area
json.dump(P,open(os.path.join(OUT,'pieces-school.json'),'w'))
log('front %.1f px/m at 2048'%math.sqrt(A*2048*2048/W3),'tris',sum(len(p.vertices)-2 for o in s.objects for p in o.data.polygons),'sheet used %.2f'%sum((p[2]-p[0])*(p[3]-p[1]) for p in P))
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT,'school.blend'))
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,'school-web.glb'),export_format='GLB',export_yup=True,export_animations=False,export_draco_mesh_compression_enable=True,export_draco_mesh_compression_level=6,export_draco_position_quantization=15,export_draco_normal_quantization=9,export_draco_texcoord_quantization=14)
log('web',os.path.getsize(os.path.join(OUT,'school-web.glb'))//1024,'KB')
