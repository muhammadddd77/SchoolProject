# Sculta model -> materials, props, culling, lightmap UVs -> scene.blend + two GLBs
import sys,os,json,random,time; sys.path.insert(0,os.path.dirname(__file__))
from common import *
import bmesh, numpy as np
from mathutils import Matrix, Euler
from mathutils.bvhtree import BVHTree
HERE=os.path.dirname(os.path.abspath(__file__)); TEX=os.path.join(HERE,'tex'); OUT=os.path.join(HERE,'out')
EYE=1.62; random.seed(5)
t0=time.time()
def log(*a): print('##',round(time.time()-t0,1),*a,flush=True)
s=reset(); objs=load(os.path.join(OUT,'interior.glb'))
# equal parts share one mesh in the file: give each its own, with the placement applied
for o in objs:
    o['part']=o.name; M=o.matrix_world.copy(); o.data=o.data.copy(); o.parent=None; o.data.transform(M); o.matrix_world=Matrix.Identity(4)
    if M.determinant()<0: o.data.flip_normals()
for o in list(s.objects):
    if o.type=='EMPTY': bpy.data.objects.remove(o)

# ------------------------------------------------------------------ materials
def img(n,data=False):
    p=os.path.join(TEX,n); im=bpy.data.images.load(p,check_existing=True)
    if data: im.colorspace_settings.name='Non-Color'
    return im
def mat(name,col=None,tex=None,nor=None,mr=None,rough=.5,metal=0,nstr=1.0,double=False):
    m=bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes=True; nt=m.node_tree; nt.nodes.clear()
    out=nt.nodes.new('ShaderNodeOutputMaterial'); b=nt.nodes.new('ShaderNodeBsdfPrincipled'); nt.links.new(b.outputs[0],out.inputs[0])
    b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    if col: b.inputs['Base Color'].default_value=(*[ (c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4) for c in col],1)
    uv=nt.nodes.new('ShaderNodeUVMap'); uv.uv_map='UVMap'
    def t(n,data=False):
        x=nt.nodes.new('ShaderNodeTexImage'); x.image=img(n,data); nt.links.new(uv.outputs[0],x.inputs[0]); return x
    if tex: nt.links.new(t(tex).outputs[0],b.inputs['Base Color'])
    if nor:
        nm=nt.nodes.new('ShaderNodeNormalMap'); nm.uv_map='UVMap'; nm.inputs[0].default_value=nstr
        nt.links.new(t(nor,True).outputs[0],nm.inputs[1]); nt.links.new(nm.outputs[0],b.inputs['Normal'])
    if mr:
        sp=nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(t(mr,True).outputs[0],sp.inputs[0])
        nt.links.new(sp.outputs[1],b.inputs['Roughness']); nt.links.new(sp.outputs[2],b.inputs['Metallic'])
    m.use_backface_culling=not double
    return m,b
mat('floor',tex='t_floor.jpg',rough=.14); mat('marble',tex='t_marble.jpg',rough=.18)
mat('honey',tex='t_honey.jpg',rough=.16); mat('emperador',tex='t_emperador.jpg',rough=.16)
mat('stucco',tex='t_stucco.jpg',nor='t_stucco_n.jpg',nstr=.55,rough=.72); mat('white',(.955,.945,.92),rough=.55)
mat('walnut',tex='t_walnut.jpg',rough=.36); mat('fluted',tex='t_fluted.jpg',nor='t_fluted_n.png',rough=.42)
mat('leather',(.50,.36,.24),nor='t_leather_n.jpg',nstr=.6,rough=.5); mat('carpet',(.15,.155,.17),rough=1)
mat('pot',(.94,.93,.90),rough=.28); mat('shade',(.88,.83,.74),rough=.9,double=True); mat('caseback',(.93,.915,.88),rough=.6)
mat('gold',(.90,.75,.50),metal=1,rough=.2); mat('bronze',(.12,.10,.09),metal=.85,rough=.34)
mat('lattice',tex='t_lattice.jpg',nor='t_lattice_n.jpg',mr='t_lattice_mr.png',nstr=.9)
mat('diploma',tex='t_diplomas.jpg',rough=.35)
mat('leaf',(.13,.30,.12),rough=.38,double=True); mat('soil',(.16,.11,.08),rough=1)
_,g=mat('glass',(.93,.98,.975),rough=.03); g.inputs['Alpha'].default_value=.12
for n,c,e in(('led',(1,.86,.66),5),('lamp',(1,.93,.8),8)):
    _,b=mat(n,(1,1,1)); b.inputs['Emission Color'].default_value=(*c,1); b.inputs['Emission Strength'].default_value=e
PHOTO={'h_photo1':'lesson_5a.jpg','h_photo2':'russian_week.jpg','h_photo3':'ass10.jpg','w_photo1':'ass8.jpg','w_photo2':'ass6.jpg','h_sealdisc':'surattt.jpg'}
for o in list(s.objects):
    for k,f in PHOTO.items():
        if o.name.startswith(k):
            n='pic_'+k; mat(n,tex='../../../images/'+f,rough=.35); o.data.materials.clear(); o.data.materials.append(bpy.data.materials[n]); o['pic']=k

# ------------------------------------------------------------------ props
def mesh(name,verts,faces,material,uvs=None):
    me=bpy.data.meshes.new(name); me.from_pydata(verts,[],faces); me.update()
    if uvs:
        l=me.uv_layers.new(name='UVMap')
        for p in me.polygons:
            for li,vi in zip(p.loop_indices,p.vertices): l.data[li].uv=uvs[vi]
    me.materials.append(bpy.data.materials[material]); o=bpy.data.objects.new(name,me); s.collection.objects.link(o); o['part']=name; return o
# diplomas and cups on the shelves
V=[];Fc=[];U=[]; cv=[];cf=[]
prof=[(.055,0),(.055,.035),(.018,.05),(.015,.1),(.03,.13),(.06,.18),(.068,.26),(.063,.26),(.05,.18),(0,.14)]
def cup(x,y,z,k):
    b=len(cv); n=14
    for r,h in prof:
        for i in range(n): a=i/n*math.tau; cv.append((x+math.cos(a)*r*k,y+math.sin(a)*r*k,z+h*k))
    for j in range(len(prof)-1):
        for i in range(n): cf.append((b+j*n+i,b+j*n+(i+1)%n,b+(j+1)*n+(i+1)%n,b+(j+1)*n+i))
a0,a1=4.5,11.9
for row,z in enumerate((.452,1.006,1.556,2.106,2.626)):
    for c in range(6):
        for i in range(3):
            y=a0+.03+(c+(i+.5)/3)*(a1-a0-.06)/6; r=random.random()
            if r<.06: continue
            if r<.24 and row<4: cup(-7.72,y,z,random.uniform(.9,1.35)); continue
            tall=random.random()<.45; w,h=(.235,.32) if tall else (.33,.24)
            if row==4: h=min(h,.3)
            k=random.randrange(8); t=random.uniform(-.12,.12); x=-7.86+random.uniform(0,.08); b=len(V)
            dx=math.sin(t)*w/2; dy=math.cos(t)*w/2
            V+= [(x-dx,y-dy,z),(x+dx,y+dy,z),(x+dx-.05,y+dy,z+h),(x-dx-.05,y-dy,z+h)]
            Fc.append((b,b+1,b+2,b+3)); u=(k%4)/4; v=.5-(k//4)*.5; U+=[(u,v),(u+.25,v),(u+.25,v+.5),(u,v+.5)]
mesh('h_diplomas',V,Fc,'diploma',U); mesh('h_cups',cv,cf,'gold')
# plants
def leaf(L,W):
    v=[];f=[]; n=5
    for j in range(n+1):
        t=j/n; w=W*math.sin(math.pi*min(1,t*.93+.05))**.8; dr=-t*t*.35*L
        v+=[(-w/2,t*L,dr+w*.22),(0,t*L,dr),(w/2,t*L,dr+w*.22)]
        if j: b=(j-1)*3; f+=[(b,b+1,b+4,b+3),(b+1,b+2,b+5,b+4)]
    return v,f
LV,LF=leaf(1,.46)
plants=json.loads(open(os.path.join(HERE,'plants.json')).read())
for g in('h','w'):
    lv=[];lf=[];sv=[];sf=[]
    for x,y,z,k in plants:
        if ('w' if z and x>8 else 'h')!=g: continue
        n=20; b=len(sv); sv+=[(x,y,z+.405*k)]+[(x+math.cos(i/n*math.tau)*.185*k,y+math.sin(i/n*math.tau)*.185*k,z+.4*k) for i in range(n)]; sf+=[(b,b+1+i,b+1+(i+1)%n) for i in range(n)]
        for st in range(5):
            a=st/5*math.tau+random.random(); lean=random.uniform(.1,.24)*k if st else .02; H=random.uniform(.75,1.25)*k
            pts=[Vector((x+math.cos(a)*(.05+lean*t*t),y+math.sin(a)*(.05+lean*t*t),z+(.38*k+H*t))) for t in (0,.35,.7,1)]
            for p,q in zip(pts,pts[1:]):
                b=len(lv)
                for c in(p,q):
                    for i in range(4): lv.append((c.x+math.cos(i*math.pi/2)*.008,c.y+math.sin(i*math.pi/2)*.008,c.z))
                lf+=[(b+i,b+(i+1)%4,b+4+(i+1)%4,b+4+i) for i in range(4)]
            for i in range(13):
                t=.22+i/12*.8; tt=min(t,1); c=Vector((x+math.cos(a)*(.05+lean*tt*tt),y+math.sin(a)*(.05+lean*tt*tt),z+.38*k+H*tt))
                ln=random.uniform(.2,.3)*k*(1.1-.35*tt); yaw=i*2.4+st; el=random.uniform(.15,.75)+(.35 if t>=1 else 0)
                M=Matrix.Translation(c)@Euler((el,0,yaw)).to_matrix().to_4x4()@Matrix.Scale(ln,4); b=len(lv)
                lv+=[tuple(M@Vector(p)) for p in LV]; lf+=[tuple(b+i for i in q) for q in LF]
    o=mesh(g+'_leaves',lv,lf,'leaf'); mesh(g+'_soil',sv,sf,'soil')
    for p in o.data.polygons: p.use_smooth=True
# gold letters under the seal and over the award cabinet
fnt=bpy.data.fonts.load('C:/Windows/Fonts/cambriab.ttf')
for i,(tx,size,at,turn) in enumerate((('ГИМНАЗИЯИ БА НОМИ',.24,(0,D-.135,3.94),0),('АСАДУЛЛО ҒУЛОМОВ',.40,(0,D-.135,3.42),0),('ДАСТОВАРДҲОИ ГИМНАЗИЯ',.36,(-7.523,8.2,3.232),90))):
    c=bpy.data.curves.new('txt','FONT'); c.body=tx; c.font=fnt; c.size=size; c.extrude=.016; c.bevel_depth=0; c.resolution_u=2; c.align_x='CENTER'; c.space_character=1.12
    o=bpy.data.objects.new('txt',c); s.collection.objects.link(o); o.location=at; o.rotation_euler=(math.radians(90),0,math.radians(turn))
    dg=bpy.context.evaluated_depsgraph_get(); me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); me.transform(o.matrix_world); bpy.data.objects.remove(o)
    me.materials.clear(); me.materials.append(bpy.data.materials['gold']); q=bpy.data.objects.new(f'h_letters{i}',me); s.collection.objects.link(q); q['part']=q.name
log('props')

# ------------------------------------------------------------------ texture coordinates in metres
SIZE={'floor':2.4,'marble':3.6,'honey':1.2,'emperador':1.4,'stucco':3.2,'walnut':1.25,'fluted':.96,'leather':.6,'lattice':.5}
def uv0(o):
    me=o.data; name=o['part']
    if not me.materials: return
    m=me.materials[0].name
    if m=='diploma': return
    l=me.uv_layers.get('UVMap') or me.uv_layers.new(name='UVMap')
    while len(me.uv_layers)>1: me.uv_layers.remove(me.uv_layers[1])
    n=len(me.loops); co=np.empty(len(me.vertices)*3); me.vertices.foreach_get('co',co); co=co.reshape(-1,3)
    vi=np.empty(n,int); me.loops.foreach_get('vertex_index',vi); P=co[vi]
    pn=np.empty(len(me.polygons)*3); me.polygons.foreach_get('normal',pn); pn=pn.reshape(-1,3)
    ls=np.empty(len(me.polygons),int); me.polygons.foreach_get('loop_start',ls); lt=np.empty(len(me.polygons),int); me.polygons.foreach_get('loop_total',lt)
    N=np.repeat(pn,lt,axis=0); A=np.abs(N); x,y,z=P.T
    if o.get('pic'):
        im=None
        for nd in me.materials[0].node_tree.nodes:
            if nd.type=='TEX_IMAGE': im=nd.image
        lo=co.min(0); hi=co.max(0); d=hi-lo
        if d[0]<d[1]: h,w=(y-lo[1])/d[1],d[1]; flip=name.startswith('h_photo')  # wall x=8 faces -x
        else: h,w=(x-lo[0])/d[0],d[0]; flip=False
        if flip: h=1-h
        v=(z-lo[2])/d[2]; ar=(im.size[0]/im.size[1])/(w/d[2]); 
        if ar>1: h=.5+(h-.5)/ar
        else: v=.5+(v-.5)*ar
        uv=np.stack([h,v],1)
        side=A[:,0]<.6 if d[0]<d[1] else A[:,1]<.6
        uv[side]=.02
    elif name.startswith('h_column') and m=='marble':
        cx=np.sign(x)*4.95; ys=np.array([3.98,8.1,12.25,16.4]); cy=ys[np.argmin(np.abs(y[:,None]-ys[None]),1)]
        an=np.arctan2(y-cy,-(x-cx)*np.sign(x)) # the seam faces the wall
        if '_marble' in name:
            side=np.abs(pn[:,2])<.5; cid=np.zeros(len(lt),int); f0=vi[ls]; cid[side]=1+(co[f0,0]>0)[side]*8+(co[f0,2]>4.1)[side]*4+np.argmin(np.abs(co[f0,1][:,None]-ys[None]),1)[side]
            me.attributes.new('col','INT','FACE').data.foreach_set('value',cid.astype(np.int32))
        
        f=np.repeat(np.arange(len(lt)),lt); mx=np.full(len(lt),-9.); np.maximum.at(mx,f,an); an=np.where(mx[f]-an>math.pi,an+math.tau,an)
        uv=np.stack([an*.3/3.6*1.2+cy*.37+(cx>0)*.4,z/3.6+cy*.21],1)
    else:
        k=SIZE.get(m,1.0); off=(abs(hash(name))%97)/97 if m in('walnut',) else 0
        top=(A[:,2]>=A[:,0])&(A[:,2]>=A[:,1]); sx=(~top)&(A[:,0]>A[:,1]); xx=x
        U_=np.where(sx,y,xx)/k; V_=np.where(top,y,z)/k
        if m=='walnut': # grain runs along the long side
            d=co.max(0)-co.min(0)
            if 'bench' in name: U_,V_=np.where(sx,z,x)/k,(y if d[1]>d[0] else x)/k
        uv=np.stack([U_+off,V_],1)
    l.data.foreach_set('uv',uv.astype(np.float32).ravel()); me.update()
for o in s.objects:
    if o.type=='MESH': uv0(o)
for o in s.objects: # smooth shading where the model is round
    if o.type=='MESH' and any(k in o['part'] for k in('column','rail','handle','ring','pot','newel','post','cups','seal','curtain','wire','riser','tread')):
        o.select_set(True); bpy.context.view_layer.objects.active=o
        for p in o.data.polygons: p.use_smooth=True
        o.data.set_sharp_from_angle(angle=math.radians(35)); o.select_set(False)
log('uv0')
# ------------------------------------------------------------------ the full model for download
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,'full.glb'),export_format='GLB',export_image_format='JPEG',export_jpeg_quality=82,export_yup=True,export_apply=False,export_animations=False)
log('full glb',os.path.getsize(os.path.join(OUT,'full.glb'))//1024,'KB')

# ------------------------------------------------------------------ drop faces nobody can see
eyes=[]
def grid(x0,x1,y0,y1,z,sx=1.1,sy=1.1):
    nx=max(2,int((x1-x0)/sx)+1); ny=max(2,int((y1-y0)/sy)+1)
    return [Vector((x0+(x1-x0)*i/(nx-1),y0+(y1-y0)*j/(ny-1),z+EYE)) for i in range(nx) for j in range(ny)]
G=grid(-7.3,7.3,.6,12.2,0,1.9,1.8)+grid(-7.3,-2.7,12.4,16.8,0,1.5,1.4)+grid(2.7,7.3,12.4,16.8,0,1.5,1.4)
S_=[Vector((x,YS_+i*.32,(i+1)*2.1/13+EYE)) for YS_ in(12.6,) for i in range(0,13,2) for x in(-1.8,0,1.8)]+grid(-1.8,1.8,16.6,19,2.1)+[Vector((q*(2.2+i*.32),yy,2.1+(i+1)*2.1/13+EYE)) for q in(-1,1) for i in range(0,13,2) for yy in(17.6,18.9)]
Up=grid(-7.4,7.4,.5,3.3,F,1.4,1.3)+grid(-7.4,-4.95,3.6,17,F,1.2,1.4)+grid(4.95,7.4,3.6,17,F,1.2,1.4)+grid(-7.4,-6.3,17,18.9,F)+grid(6.3,7.4,17,18.9,F)
Wi=grid(8.2,25.3,9.3,11.7,F,1.4,1.2)
mir=lambda pts,h:[Vector((p.x,p.y,2*h-p.z)) for p in pts]
SOLID=[o for o in s.objects if o.type=='MESH' and o.data.materials and o.data.materials[0].name not in('glass','leaf','led','lamp','shade')]
def bvh(objs):
    v=[];f=[]
    for o in objs:
        b=len(v); v+=[p.co.copy() for p in o.data.vertices]; f+=[tuple(b+i for i in p.vertices) for p in o.data.polygons]
    return BVHTree.FromPolygons(v,f)
full=bvh(SOLID)
lower=bvh([o for o in SOLID if not any(o['part'].startswith(k) for k in('h_floor_','h_inlay','h_rose','h_star','h_mat'))])
nofl2=bvh([o for o in SOLID if not any(o['part'].startswith(k) for k in('h_floor_','h_inlay','h_rose','h_star','h_mat','h_floor2','h_slab','w_floor','w_line'))])
sets=[(G+S_+Up+Wi,full,None),(mir(G,0)+mir(S_,0),lower,0.0),(mir(Up,F)+mir(Wi,F),nofl2,F)]
def seen(pts,n):
    for eyes,tree,h in sets:
        for p in pts:
            if h is not None and p.z<h: continue
            q=p+n*.004
            for e in eyes:
                d=e-q; L=d.length
                if d.dot(n)<=0 or L>34: continue
                d/=L
                if tree.ray_cast(q,d,L-.02)[0] is None: return True
    return False
tot=kept=0
for o in list(s.objects):
    if o.type!='MESH' or not o.data.materials: continue
    m=o.data.materials[0].name
    bm=bmesh.new(); bm.from_mesh(o.data)
    if m not in('leaf','diploma','gold'): bmesh.ops.dissolve_limit(bm,angle_limit=.004,verts=bm.verts,edges=bm.edges,delimit={'MATERIAL'})
    if m in('leaf','diploma') or (m in('gold','pot') and any(k in o['part'] for k in('letters','cups','column','seal','spot','handle','ring','wire','rail','post','newel','pot','curtain'))): bm.to_mesh(o.data); bm.free(); continue
    bm.faces.ensure_lookup_table(); dead=[]
    for f in bm.faces:
        tot+=1; n=f.normal; vs=[v.co for v in f.verts]; c=f.calc_center_median(); pts=[c]
        ar=f.calc_area()
        if ar>.002:
            tr=[(vs[0],vs[i],vs[i+1]) for i in range(1,len(vs)-1)]
            for _ in range(min(26,4+int(ar*1.5))):
                a,b,d=random.choice(tr); u,v=random.random(),random.random()
                if u+v>1:u,v=1-u,1-v
                pts.append(a+(b-a)*u+(d-a)*v)
        if seen(pts,n): kept+=1
        else: dead.append(f)
    if len(dead)==len(bm.faces): bpy.data.objects.remove(o); bm.free(); continue
    bmesh.ops.delete(bm,geom=dead,context='FACES'); bm.to_mesh(o.data); bm.free()
log('cull',tot,'->',kept)

# ------------------------------------------------------------------ join, lightmap coordinates
NOLM={'gold','bronze','glass','led','lamp','leaf','soil'}
groups={}
for o in s.objects:
    if o.type!='MESH' or not o.data.materials: continue
    m=o.data.materials[0].name
    r=o['part'][0]
    if m=='floor': r=o['part'].split('_')[0]+('0' if o['part'].startswith('h_floor_') else '2')
    elif m in('honey','emperador','carpet'): r='h0' if r=='h' else 'w2'
    groups.setdefault((r,m),[]).append(o)
lm=[]
for (r,m),os_ in groups.items():
    bpy.ops.object.select_all(action='DESELECT')
    for o in os_: o.select_set(True)
    bpy.context.view_layer.objects.active=os_[0]
    if len(os_)>1: bpy.ops.object.join()
    o=bpy.context.view_layer.objects.active; o.name=f'{r}__{m}'; o.data.name=o.name
    if m not in NOLM: lm.append(o)
bpy.ops.object.select_all(action='DESELECT')
for o in lm:
    u=o.data.uv_layers.new(name='LM'); o.data.uv_layers.active=u; o.select_set(True)
bpy.context.view_layer.objects.active=lm[0]
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(50),island_margin=0,area_weight=0,correct_aspect=False,scale_to_bounds=False)
bpy.ops.uv.average_islands_scale()
bpy.ops.object.mode_set(mode='OBJECT')
# columns become one unrolled sheet each; strips thinner than 16 cm are widened, so they get enough of the light map
from bpy_extras.mesh_utils import mesh_linked_uv_islands
auv=a3=0
for o in lm:
    me=o.data; me.calc_loop_triangles(); u=me.uv_layers['LM'].data
    for t in me.loop_triangles:
        a,b,c=[u[i].uv for i in t.loops]; auv+=abs((b.x-a.x)*(c.y-a.y)-(c.x-a.x)*(b.y-a.y))/2; a3+=t.area
sc=math.sqrt(auv/a3); wide=0
CY=(3.98,8.1,12.25,16.4)
for o in lm:
    me=o.data; u=me.uv_layers['LM'].data; col=me.attributes.get('col')
    if col:
        for p in me.polygons:
            k=col.data[p.index].value
            if not k: continue
            k-=1; sx=1 if k&8 else -1; cy=CY[k&3]
            an=[math.atan2(me.vertices[v].co.y-cy,-(me.vertices[v].co.x-sx*4.95)*sx) for v in p.vertices]
            if max(an)-min(an)>math.pi: an=[x+math.tau if x<0 else x for x in an]
            for li,v,x in zip(p.loop_indices,p.vertices,an): u[li].uv=(k*3*sc+x*.285*sc,me.vertices[v].co.z*sc)
        me.update()
    me.uv_layers.active=me.uv_layers['LM']
    for isl in mesh_linked_uv_islands(me):
        L_=[l for f in isl for l in me.polygons[f].loop_indices]; xs=[u[l].uv.x for l in L_]; ys=[u[l].uv.y for l in L_]
        x0,y0=min(xs),min(ys); w,h=(max(xs)-x0)/sc,(max(ys)-y0)/sc
        kx=min(6,max(1,.16/max(w,1e-4))); ky=min(6,max(1,.16/max(h,1e-4)))
        if kx>1.01 or ky>1.01:
            wide+=1
            for l in L_: q=u[l].uv; u[l].uv=(x0+(q.x-x0)*kx,y0+(q.y-y0)*ky)
log('widened strips',wide)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
bpy.ops.uv.pack_islands(rotate=True,rotate_method='AXIS_ALIGNED',scale=True,margin_method='FRACTION',margin=.0011,shape_method='AABB')
bpy.ops.object.mode_set(mode='OBJECT')
# every piece of the sheet, for the clean-up after baking: [x0,y0,x1,y1] in 0..1
pieces=[]
for o in lm:
    me=o.data; me.uv_layers.active=me.uv_layers['LM']; u=me.uv_layers['LM'].data
    for isl in mesh_linked_uv_islands(me):
        L_=[l for f in isl for l in me.polygons[f].loop_indices]; xs=[u[l].uv.x for l in L_]; ys=[u[l].uv.y for l in L_]
        b=[min(xs),min(ys),max(xs),max(ys)]
        pieces.append([round(v,6) for v in b])
json.dump(pieces,open(os.path.join(OUT,'pieces.json'),'w')); log('pieces',len(pieces))
# how well the sheet is used
A=0;W3=0
for o in lm:
    me=o.data; me.calc_loop_triangles(); u=me.uv_layers['LM'].data
    for t in me.loop_triangles:
        a,b,c=[u[i].uv for i in t.loops]; A+=abs((b.x-a.x)*(c.y-a.y)-(c.x-a.x)*(b.y-a.y))/2; W3+=t.area
log('lightmap use %.2f, %.0f m2, %.1f px/m at 2048'%(A,W3,math.sqrt(A*2048*2048/W3)), 'tris',sum(len(p.vertices)-2 for o in s.objects if o.type=='MESH' for p in o.data.polygons))
for o in lm: o.data.uv_layers.active=o.data.uv_layers['UVMap']; o.data.uv_layers['UVMap'].active_render=True
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT,'scene.blend'))
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,'web.glb'),export_format='GLB',export_image_format='WEBP',export_image_quality=82,export_yup=True,export_animations=False,export_draco_mesh_compression_enable=True,export_draco_mesh_compression_level=6,export_draco_position_quantization=14,export_draco_normal_quantization=9,export_draco_texcoord_quantization=14)
log('web glb',os.path.getsize(os.path.join(OUT,'web.glb'))//1024,'KB', sorted(o.name for o in s.objects))
