# Sculta model -> finishes, plants, hidden faces dropped, light-map coordinates -> scene.blend, full.glb, web.glb
#   scene.py -- cull <k> <n>    one of n helpers that run first, side by side: finds faces nobody can see -> out/hidden-<k>.json
#   scene.py                    everything else, with what the helpers found
import sys,os,json,random,time; sys.path.insert(0,os.path.dirname(__file__))
from common import *
import bmesh, numpy as np
from mathutils import Matrix, Euler
from mathutils.bvhtree import BVHTree
HERE=os.path.dirname(os.path.abspath(__file__)); TEX=os.path.join(HERE,'tex'); OUT=os.path.join(HERE,'out')
EYE=1.62; random.seed(5)
ARG=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []; HELPER=(int(ARG[1]),int(ARG[2])) if ARG[:1]==['cull'] else None
t0=time.time()
def log(*a): print('##',round(time.time()-t0,1),*a,flush=True)
s=reset(); objs=load(os.path.join(OUT,'interior.glb'))
# equal parts share one mesh in the file: give each its own, with the placement applied
for o in objs:
    o['part']=o.name; M=o.matrix_world.copy(); o.data=o.data.copy(); o.parent=None; o.data.transform(M); o.matrix_world=Matrix.Identity(4)
    if M.determinant()<0: o.data.flip_normals()
for o in list(s.objects):
    if o.type=='EMPTY': bpy.data.objects.remove(o)

# ------------------------------------------------------------------ finishes
def mat(name,col=None,tex=None,rough=.5,metal=0,double=False,glow=None):
    m=bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes=True; nt=m.node_tree; nt.nodes.clear()
    out=nt.nodes.new('ShaderNodeOutputMaterial'); b=nt.nodes.new('ShaderNodeBsdfPrincipled'); nt.links.new(b.outputs[0],out.inputs[0])
    b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    if col: b.inputs['Base Color'].default_value=(*[ (c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4) for c in col],1)
    if tex:
        uv=nt.nodes.new('ShaderNodeUVMap'); uv.uv_map='UVMap'; x=nt.nodes.new('ShaderNodeTexImage')
        x.image=bpy.data.images.load(os.path.join(TEX,tex),check_existing=True); nt.links.new(uv.outputs[0],x.inputs[0]); nt.links.new(x.outputs[0],b.inputs['Base Color'])
    if glow: b.inputs['Emission Color'].default_value=(*glow[0],1); b.inputs['Emission Strength'].default_value=glow[1]
    m.use_backface_culling=not double
    return m,b
mat('tile',tex='t_tile.jpg',rough=.13); mat('ochre',tex='t_ochre.jpg',rough=.16); mat('umber',(.29,.19,.13),rough=.16)
mat('wall',(.93,.915,.88),rough=.75); mat('white',(.96,.955,.935),rough=.5); mat('sand',(.80,.70,.565),rough=.7)
mat('granite',tex='t_granite.jpg',rough=.3); mat('oak',tex='t_casing.jpg',rough=.4); mat('wenge',(.17,.10,.075),rough=.35)
mat('steel',(.80,.81,.83),metal=1,rough=.22); mat('clay',(.66,.35,.23),rough=.6); mat('checker',tex='t_checker.jpg',rough=.85)
mat('blind',tex='t_blind.jpg',rough=.9,double=True); mat('carpet',(.15,.155,.17),rough=1); mat('black',(.03,.03,.035),rough=.4)
mat('gold',(.90,.70,.32),metal=1,rough=.28); mat('art',tex='t_art.jpg',rough=.38); mat('leaf',(.13,.30,.12),rough=.38,double=True); mat('soil',(.16,.11,.08),rough=1)
_,g=mat('glass',(.93,.98,.975),rough=.03); g.inputs['Alpha'].default_value=.12
for n,c,e in(('led',(.12,.22,1),6),('lamp',(1,.97,.9),8),('pane',(1,.95,.84),1.5),('digit',(1,.05,.02),5)): mat(n,(1,1,1),glow=(c,e))
ART=json.load(open(os.path.join(TEX,'art.json')))

# ------------------------------------------------------------------ diplomas and cups on the shelves, the sign over them, plants
def mesh(name,verts,faces,material,uvs=None):
    me=bpy.data.meshes.new(name); me.from_pydata(verts,[],faces); me.update()
    if uvs:
        l=me.uv_layers.new(name='UVMap')
        for p in me.polygons:
            for li,vi in zip(p.loop_indices,p.vertices): l.data[li].uv=uvs[vi]
    me.materials.append(bpy.data.materials[material]); o=bpy.data.objects.new(name,me); s.collection.objects.link(o); o['part']=name; return o
V=[];Fc=[];U=[]; cv=[];cf=[]
prof=[(.055,0),(.055,.035),(.018,.05),(.015,.1),(.03,.13),(.06,.18),(.068,.26),(.063,.26),(.05,.18),(0,.14)]
def cup(x,y,z,k):
    b=len(cv); n=14
    for r,h in prof:
        for i in range(n): a=i/n*math.tau; cv.append((x+math.cos(a)*r*k,y+math.sin(a)*r*k,z+h*k))
    for j in range(len(prof)-1):
        for i in range(n): cf.append((b+j*n+i,b+j*n+(i+1)%n,b+(j+1)*n+(i+1)%n,b+(j+1)*n+i))
a0,a1=4.93,11.47; dx_,dy_,dw,dh=ART['diploma']
for row,z in enumerate((.452,.967,1.457,1.947,2.427)):
    for c in range(6):
        for i in range(3):
            y=a0+.06+(c+(i+.5)/3)*(a1-a0-.12)/6; r=random.random()
            if r<.16: continue
            if r<.32 and row<4: cup(-7.72,y,z,random.uniform(.95,1.4)); continue
            tall=random.random()<.4; w,h=(.23,.31) if tall else (.32,.235)
            if row==4: h=min(h,.29)
            k=random.randrange(8); t=random.uniform(-.14,.14); x=-7.84+random.uniform(0,.08); b=len(V)
            dx=math.sin(t)*w/2; dy=math.cos(t)*w/2
            V+=[(x-dx,y-dy,z),(x+dx,y+dy,z),(x+dx-.05,y+dy,z+h),(x-dx-.05,y-dy,z+h)]
            Fc.append((b,b+1,b+2,b+3)); u=(k%4)/4; v=(k//4)*.5; e=.004
            q=[dx_+(u+e)*dw,dx_+(u+.25-e)*dw,1-dy_-(v+.5-e)*dh,1-dy_-(v+e)*dh]; U+=[(q[0],q[2]),(q[1],q[2]),(q[1],q[3]),(q[0],q[3])]
mesh('h_diplomas',V,Fc,'art',U); mesh('h_cups',cv,cf,'gold')
fnt=bpy.data.fonts.load('C:/Windows/Fonts/cambriaz.ttf')
for tx,y in(('ДАСТОВАРДҲОИ',6.72),('ГИМНАЗИЯ',10.02)):
    c=bpy.data.curves.new('txt','FONT'); c.body=tx; c.font=fnt; c.size=.47; c.extrude=.012; c.bevel_depth=0; c.resolution_u=2; c.align_x='CENTER'
    o=bpy.data.objects.new('txt',c); s.collection.objects.link(o); o.location=(-7.538,y,3.0); o.rotation_euler=(math.radians(90),0,math.radians(90))
    dg=bpy.context.evaluated_depsgraph_get(); me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); me.transform(o.matrix_world); bpy.data.objects.remove(o)
    me.materials.clear(); me.materials.append(bpy.data.materials['gold']); q=bpy.data.objects.new('h_letters',me); s.collection.objects.link(q); q['part']='h_letters'
def leaf(L,W):
    v=[];f=[]; n=5
    for j in range(n+1):
        t=j/n; w=W*math.sin(math.pi*min(1,t*.93+.05))**.8; dr=-t*t*.35*L
        v+=[(-w/2,t*L,dr+w*.22),(0,t*L,dr),(w/2,t*L,dr+w*.22)]
        if j: b=(j-1)*3; f+=[(b,b+1,b+4,b+3),(b+1,b+2,b+5,b+4)]
    return v,f
LV,LF=leaf(1,.46)
INFO=json.load(open(os.path.join(HERE,'hall.json')))
for g in('h','w'):
    lv=[];lf=[];sv=[];sf=[]
    for x,y,z,k in INFO['plants']:
        if ('w' if z and x>8 else 'h')!=g: continue
        n=20; b=len(sv); sv+=[(x,y,z+.385*k)]+[(x+math.cos(i/n*math.tau)*.207*k,y+math.sin(i/n*math.tau)*.207*k,z+.38*k) for i in range(n)]; sf+=[(b,b+1+i,b+1+(i+1)%n) for i in range(n)]
        for st in range(6):
            a=st/6*math.tau+random.random(); lean=random.uniform(.1,.26)*k if st else .02; H=random.uniform(.8,1.35)*k
            pts=[Vector((x+math.cos(a)*(.05+lean*t*t),y+math.sin(a)*(.05+lean*t*t),z+(.36*k+H*t))) for t in (0,.35,.7,1)]
            for p,q in zip(pts,pts[1:]):
                b=len(lv)
                for c in(p,q):
                    for i in range(4): lv.append((c.x+math.cos(i*math.pi/2)*.008,c.y+math.sin(i*math.pi/2)*.008,c.z))
                lf+=[(b+i,b+(i+1)%4,b+4+(i+1)%4,b+4+i) for i in range(4)]
            for i in range(15):
                t=.2+i/14*.82; tt=min(t,1); c=Vector((x+math.cos(a)*(.05+lean*tt*tt),y+math.sin(a)*(.05+lean*tt*tt),z+.36*k+H*tt))
                ln=random.uniform(.2,.3)*k*(1.1-.35*tt); yaw=i*2.4+st; el=random.uniform(.15,.75)+(.35 if t>=1 else 0)
                M=Matrix.Translation(c)@Euler((el,0,yaw)).to_matrix().to_4x4()@Matrix.Scale(ln,4); b=len(lv)
                lv+=[tuple(M@Vector(p)) for p in LV]; lf+=[tuple(b+i for i in q) for q in LF]
    o=mesh(g+'_leaves',lv,lf,'leaf'); mesh(g+'_soil',sv,sf,'soil')
    for p in o.data.polygons: p.use_smooth=True
log('props')

# ------------------------------------------------------------------ separate bodies inside one part
def arrays(me):
    co=np.empty(len(me.vertices)*3); me.vertices.foreach_get('co',co); co=co.reshape(-1,3)
    vi=np.empty(len(me.loops),int); me.loops.foreach_get('vertex_index',vi)
    ls=np.empty(len(me.polygons),int); me.polygons.foreach_get('loop_start',ls); lt=np.empty(len(me.polygons),int); me.polygons.foreach_get('loop_total',lt)
    pn=np.empty(len(me.polygons)*3); me.polygons.foreach_get('normal',pn)
    return co,vi,ls,lt,pn.reshape(-1,3)
def bodies(co,vi,ls,lt):
    # number of the body for every face; points at the same place count as one
    _,w=np.unique(np.round(co,4),axis=0,return_inverse=True); w=w.ravel(); par=list(range(w.max()+1))
    def root(a):
        while par[a]!=a: par[a]=par[par[a]]; a=par[a]
        return a
    for a,n in zip(ls,lt):
        r=root(w[vi[a]])
        for i in range(1,n): par[root(w[vi[a+i]])]=r
    r=np.array([root(w[vi[a]]) for a in ls]); return np.unique(r,return_inverse=True)[1].ravel()

# ------------------------------------------------------------------ texture coordinates in metres
SIZE={'tile':2.4,'ochre':.9,'granite':.55,'oak':1.1,'checker':1.2,'blind':.96}
strip=0
for o in s.objects:
    if o.type!='MESH' or not o.data.materials: continue
    me=o.data; name=o['part']; m=me.materials[0].name
    if name=='h_diplomas': continue
    l=me.uv_layers.get('UVMap') or me.uv_layers.new(name='UVMap')
    while len(me.uv_layers)>1: me.uv_layers.remove(me.uv_layers[1])
    co,vi,ls,lt,pn=arrays(me); P=co[vi]; N=np.repeat(pn,lt,axis=0); A=np.abs(N); x,y,z=P.T
    if '_art_' in name:
        # each picture fills its board; the thin sides take the colour of the edge
        rx,ry,rw,rh=ART[name.split('_art_')[1].split('_')[0]]; body=np.repeat(bodies(co,vi,ls,lt),lt); uv=np.zeros((len(vi),2))
        for b in range(body.max()+1):
            q=body==b; Q=P[q]; lo=Q.min(0); d=np.maximum(Q.max(0)-lo,1e-6); ax=0 if d[0]>d[1] else 1
            h=(Q[:,ax]-lo[ax])/d[ax]; c=Q.mean(0)
            # walls that look toward -x or +y are read from the other side
            back=(ax==1 and ((name[0]=='h' and c[0]>0) or (name[0]=='w'))) or (ax==0 and ((name[0]=='w' and c[1]<10.5) or (name[0]=='h' and c[1]<1)))
            if back: h=1-h
            uv[q]=np.stack([rx+h*rw,1-ry-rh+(Q[:,2]-lo[2])/d[2]*rh],1)
    else:
        k=SIZE.get(m,1.0); top=(A[:,2]>=A[:,0])&(A[:,2]>=A[:,1]); sx=(~top)&(A[:,0]>A[:,1])
        U_=np.where(sx,y,x)/k; V_=np.where(top,y,z)/k
        if m=='blind': U_=U_*.96
        if m=='oak': # the grain runs along the board
            body=np.repeat(bodies(co,vi,ls,lt),lt)
            for b in range(body.max()+1):
                q=body==b; d=P[q].max(0)-P[q].min(0)
                if d[2]<max(d[0],d[1]): U_[q],V_[q]=z[q]/k,(x[q] if d[0]>d[1] else y[q])/k
        uv=np.stack([U_,V_],1)
    l.data.foreach_set('uv',uv.astype(np.float32).ravel())
    # mouldings: every side of a frame becomes one straight strip of the light map
    if '_fr_' in name or '_colfr_' in name:
        body=bodies(co,vi,ls,lt); fb=np.repeat(body,lt); fc=np.array([P[a:a+n].mean(0) for a,n in zip(ls,lt)]); fid=np.zeros(len(ls),np.int32); st=np.zeros((len(vi),2))
        for b in range(body.max()+1):
            q=fb==b; Q=P[q]; lo,hi=Q.min(0),Q.max(0); d=hi-lo; o_=int(np.argmin(d)); i,j=[a for a in range(3) if a!=o_]; f=body==b
            # the slanted faces look to the room; the flat ones that look the other way lie on the wall
            slope=np.abs(pn[f][:,o_]); front=np.sign(pn[f][(slope>.05)&(slope<.95),o_].sum()) or 1; back=np.sign(pn[f][:,o_])*(slope>.95)==-front
            c=(lo+hi)/2; du=np.abs(fc[f]-c); vert=(d[i]/2-du[:,i])<(d[j]/2-du[:,j]); neg=np.where(vert,fc[f][:,i]<c[i],fc[f][:,j]<c[j])
            fid[f]=np.where(back,-1,strip+1+vert*2+neg); strip+=4; n_=lt[f]; V=np.repeat(vert,n_)
            st[q]=np.where(V[:,None],np.stack([Q[:,j]-lo[j],d[i]/2-np.abs(Q[:,i]-c[i])],1),np.stack([Q[:,i]-lo[i],d[j]/2-np.abs(Q[:,j]-c[j])],1))
    if '_col_' in name: # every side of a column becomes one strip too, rolled out along its profile
        body=bodies(co,vi,ls,lt); fid=np.zeros(len(ls),np.int32); st=np.zeros((len(vi),2))
        for b in range(body.max()+1):
            f=np.nonzero(body==b)[0]; li=np.concatenate([np.arange(ls[i],ls[i]+lt[i]) for i in f]); Q=P[li]; c=(Q.min(0)+Q.max(0))/2; zz=np.round(Q[:,2],4); zs=np.unique(zz); arc=[]
            for a in(0,1): r=np.array([np.abs(Q[zz==z,a]-c[a]).max() for z in zs]); arc.append(np.concatenate([[0],np.cumsum(np.hypot(np.diff(zs),np.diff(r)))]))
            for i in f:
                if abs(pn[i,2])>.95: continue
                a=0 if abs(pn[i,0])>abs(pn[i,1]) else 1; fid[i]=strip+1+a*2+int(pn[i,a]<0); k=np.arange(ls[i],ls[i]+lt[i])
                st[k,0]=arc[a][np.searchsorted(zs,np.round(P[k,2],4))]; st[k,1]=P[k,1-a]-c[1-a]+.8
            strip+=4
    if '_fr_' in name or '_colfr_' in name or '_col_' in name:
        me.attributes.new('strip','INT','FACE').data.foreach_set('value',fid); me.uv_layers.new(name='ST').data.foreach_set('uv',st.astype(np.float32).ravel()); me.uv_layers.active=me.uv_layers['UVMap']
    me.update()
    if any(k in name for k in('rail','post','pot','handle','spot','plate','art_disc','art_seal','clock','cups')):
        o.select_set(True); bpy.context.view_layer.objects.active=o
        for p in me.polygons: p.use_smooth=True
        me.set_sharp_from_angle(angle=math.radians(35)); o.select_set(False)
log('coordinates, strips of mouldings',strip)
# ------------------------------------------------------------------ the full model for download
if not HELPER: bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,'full.glb'),export_format='GLB',export_image_format='JPEG',export_jpeg_quality=82,export_yup=True,export_apply=False,export_animations=False)
if not HELPER: log('full glb',os.path.getsize(os.path.join(OUT,'full.glb'))//1024,'KB')

# ------------------------------------------------------------------ drop faces nobody can see
def grid(x0,x1,y0,y1,z,sx=1.1,sy=1.1):
    nx=max(2,int((x1-x0)/sx)+1); ny=max(2,int((y1-y0)/sy)+1)
    return [(x0+(x1-x0)*i/(nx-1),y0+(y1-y0)*j/(ny-1),z+EYE) for i in range(nx) for j in range(ny)]
G=grid(-7.3,7.3,.6,12.2,0,1.9,1.8)+grid(-7.3,-2.7,12.4,16.8,0,1.5,1.4)+grid(2.7,7.3,12.4,16.8,0,1.5,1.4)
S_=[(x,12.6+i*.32,(i+1)*2.1/13+EYE) for i in range(0,13,2) for x in(-1.8,0,1.8)]+grid(-1.8,1.8,16.6,19,2.1)+[(q*(2.2+i*.32),yy,2.1+(i+1)*2.1/13+EYE) for q in(-1,1) for i in range(0,13,2) for yy in(17.6,18.9)]
Up=grid(-7.4,7.4,.5,3.3,F,1.4,1.3)+grid(-7.4,-4.95,3.6,17,F,1.2,1.4)+grid(4.95,7.4,3.6,17,F,1.2,1.4)+grid(-7.4,-6.3,17,18.9,F)+grid(6.3,7.4,17,18.9,F)
Wi=grid(8.2,25.3,9.3,11.7,F,1.4,1.2)
SOLID=[o for o in s.objects if o.type=='MESH' and o.data.materials and o.data.materials[0].name not in('glass','leaf','led','lamp','pane','digit','steel','gold')]
def bvh(objs):
    v=[];f=[]
    for o in objs:
        b=len(v); v+=[p.co.copy() for p in o.data.vertices]; f+=[tuple(b+i for i in p.vertices) for p in o.data.polygons]
    return BVHTree.FromPolygons(v,f)
low=('h_floor_','h_line_','h_mat')
EYES=[(np.array(G+S_+Up+Wi),None),(np.array(G+S_),0.0),(np.array(Up+Wi),F)]; TREE=bvh(SOLID) if HELPER else None
def clear(a,b): d=b-a; L=d.length; return L<.03 or TREE.ray_cast(a,d/L,L-.02)[0] is None
def polished(x,y,h): # places where the floor mirrors the room
    hall=(np.abs(x)<8)&(y>0)&(y<D)
    return hall if h==0 else (hall&~((np.abs(x)<4.5)&(y>3.5)&(y<17)))|((x>8)&(x<26)&(y>8.9)&(y<12.1))
def seen(pts,n,need=1):
    nn=np.array(n); got=0
    for E,h in EYES:
        for p in pts:
            q=p+n*.004; Q=np.array(q); M=E
            if h is not None: # in the floor: from the face down to the floor, from there up to the eye
                if p.z<h+.02: continue
                M=E*(1,1,-1)+(0,0,2*h)
            d=M-Q; L=np.sqrt((d*d).sum(1)); ok=(d@nn>0)&(L<34)
            if h is not None: c=Q+d*((Q[2]-h)/(Q[2]-M[:,2]))[:,None]; ok&=polished(c[:,0],c[:,1],h)
            ok=np.nonzero(ok)[0]
            for i in ok[np.argsort(L[ok])]:
                e=Vector(E[i])
                g=None if h is None else Vector((c[i,0],c[i,1],h+.006))
                if clear(q,e) if g is None else (clear(q,g) and clear(g,e)): got+=1; break
            if got>=need: return True
    return False
def ease(bm):
    """Cuts big faces with openings into pieces that fill their boxes: less empty space on the light sheet."""
    def box(f,i,j): P=[v.co for v in f.verts]; return (max(p[i] for p in P)-min(p[i] for p in P))*(max(p[j] for p in P)-min(p[j] for p in P))
    work=list(bm.faces); cuts=0
    while work:
        f=work.pop()
        if not f.is_valid: continue
        A_=f.calc_area(); n=[abs(v) for v in f.normal]; ax=n.index(max(n))
        if A_<.02 or n[ax]<.98: continue
        i,j=[a for a in range(3) if a!=ax]; B=box(f,i,j)
        if B-A_<max(.5,.12*A_): continue
        P=np.array([v.co for v in f.verts]); lo,hi=P.min(0),P.max(0); best=(B+.5,None)
        for a in(i,j):
            cs=np.unique(np.round(P[:,a],3)); cs=np.unique(np.append(cs[(cs>lo[a]+.012)&(cs<hi[a]-.012)],(lo[a]+hi[a])/2))
            if len(cs)>16: cs=cs[np.linspace(0,len(cs)-1,16).astype(int)]
            no=Vector((0,0,0)); no[a]=1
            for c in cs:
                t=bmesh.new(); t.faces.new([t.verts.new(v.co) for v in f.verts]); at_=Vector(lo); at_[a]=c
                bmesh.ops.bisect_plane(t,geom=t.verts[:]+t.edges[:]+t.faces[:],plane_co=at_,plane_no=no); v=sum(box(g,i,j) for g in t.faces)+.06*len(t.faces)+.02*abs(c-(lo[a]+hi[a])/2); t.free() # a first cut through an opening gains nothing yet, the next ones do
                if v<best[0]: best=(v,(at_,no))
        if best[1] is None: continue
        r=bmesh.ops.bisect_plane(bm,geom=[f]+list(f.edges)+list(f.verts),plane_co=best[1][0],plane_no=best[1][1])
        e=[g for g in r['geom_cut'] if isinstance(g,bmesh.types.BMEdge)]
        if not e: continue
        for x in e: x.seam=True
        work+=list(dict.fromkeys(g for x in e for g in x.link_faces)); cuts+=1 # always in the same order: the helpers count on it
    bm.faces.ensure_lookup_table(); bm.faces.index_update(); return cuts
def rims(bm):
    """A column is seen only around its panels: the white rims become narrow strips of their own, the covered middle goes."""
    lay=bm.faces.layers.int.get('strip'); cuts=0; new=100000+rims.n; seen_=set()
    for first in list(bm.faces):
        if first in seen_: continue
        body=[first]; seen_.add(first)
        for f in body:
            for e in f.edges:
                for g in e.link_faces:
                    if g not in seen_: seen_.add(g); body.append(g)
        P=np.array([v.co for f in body for v in f.verts]); c=(P.min(0)+P.max(0))/2; z0=P[:,2].min(); h=P[:,2].max()-z0
        # half width, bottom and top of the two frames on every side (models/interior.mjs: h_colfr)
        for hw,a,b in((.25,.28,.84),(.24,1.16,h-.46)):
            a+=z0; b+=z0
            for f in body:
                if abs(f.normal.z)>.5: continue
                zs=[v.co.z for v in f.verts]
                if min(zs)>a+.02 or max(zs)<b-.02: continue
                ax=0 if abs(f.normal.x)>abs(f.normal.y) else 1; u=1-ax; mid=f
                for i,to,no in((u,c[u]-hw+.012,1),(u,c[u]+hw-.012,-1),(2,a+.012,1),(2,b-.012,-1)):
                    at=Vector((0,0,0)); n=Vector((0,0,0)); at[i]=to; n[i]=no
                    r=bmesh.ops.bisect_plane(bm,geom=[mid]+list(mid.edges)+list(mid.verts),plane_co=at,plane_no=n); e=[x for x in r['geom_cut'] if isinstance(x,bmesh.types.BMEdge)]
                    assert len(e)==1,'Error: a column does not match its panels'
                    e[0].seam=True; out,mid=sorted(e[0].link_faces,key=lambda q:(q.calc_center_median()-at).dot(n)); new+=1; out[lay]=new; seen_.add(out); seen_.add(mid); cuts+=1
                mid[lay]=-1
    rims.n=new-100000; bm.faces.ensure_lookup_table(); bm.faces.index_update(); return cuts
rims.n=0
def pieces_of(me):
    """Pieces of the light sheet: faces that share an edge and lie side by side on the sheet, up to the seams."""
    u=np.empty(len(me.loops)*2,np.float32); me.uv_layers['LM'].data.foreach_get('uv',u); u=u.reshape(-1,2); par=list(range(len(me.polygons))); was={}
    seam=np.empty(len(me.edges),bool); me.edges.foreach_get('use_seam',seam); ei=np.empty(len(me.loops),int); me.loops.foreach_get('edge_index',ei); vi=np.empty(len(me.loops),int); me.loops.foreach_get('vertex_index',vi)
    def root(a):
        while par[a]!=a: par[a]=par[par[a]]; a=par[a]
        return a
    for p in me.polygons:
        a=p.loop_start; n=p.loop_total
        for i in range(n):
            l,l2=a+i,a+(i+1)%n; e=ei[l]
            if seam[e]: continue
            x={vi[l]:u[l],vi[l2]:u[l2]}
            for q,y in was.get(e,()):
                if all(abs(x[k]-y[k]).max()<1e-5 for k in x): par[root(p.index)]=root(q)
            was.setdefault(e,[]).append((p.index,x))
    g={}
    for i in range(len(par)): g.setdefault(root(i),[]).append(i)
    return list(g.values())
HID={}
if not HELPER:
    import glob
    found=glob.glob(os.path.join(OUT,'hidden-*.json')); assert len(found)==6,'Error: a helper did not finish'
    for p in found:
        for k,v in json.load(open(p)).items(): HID.setdefault(k,[v[0],set()])[1].update(v[1:]); assert HID[k][0]==v[0],'Error: helpers disagree'
hid={}; num=cuts=0
if ARG[:1]==['why']:
    TREE=bvh(SOLID); names=[]
    for o in SOLID: names+=[o.name]*len(o.data.polygons)
    p=Vector(map(float,ARG[1:4])); n=Vector(map(float,ARG[4:7])); q=p+n*.004
    for E,h in EYES:
        for e in E:
            if h is None and (Vector(e)-q).dot(n)>0 and clear(q,Vector(e)): log('eye',[round(float(v),2) for v in e]); break
            if h is not None and p.z>h+.02:
                m=np.array((e[0],e[1],2*h-e[2])); d=m-np.array(q); c=np.array(q)+d*((q.z-h)/(q.z-m[2]))
                if d@np.array(n)>0 and polished(c[0],c[1],h):
                    g=Vector((c[0],c[1],h+.006))
                    if clear(q,g) and clear(g,Vector(e)): log('mirror',h,[round(float(v),2) for v in e],'floor',[round(float(v),2) for v in c]); break
    sys.exit()
tot=kept=0
KEEP=('pot','rail','post','handle','clock','cups','letters','clip','spotrim','diplomas')
for o in list(s.objects):
    if o.type!='MESH' or not o.data.materials: continue
    m=o.data.materials[0].name
    if m=='leaf' or any(k in o['part'] for k in KEEP): continue
    bm=bmesh.new(); bm.from_mesh(o.data)
    bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-5)
    bmesh.ops.dissolve_limit(bm,angle_limit=.004,verts=bm.verts,edges=bm.edges,delimit={'MATERIAL','SHARP'} if m!='art' and o.data.attributes.get('strip') is None else {'MATERIAL','UV'})
    bm.faces.ensure_lookup_table()
    if o.data.attributes.get('strip') is None and m not in('art','steel','black','blind'): cuts+=ease(bm)
    if '_col_' in o['part']: cuts+=rims(bm)
    if not HELPER:
        assert HID[o.name][0]==len(bm.faces),'Error: helpers saw another '+o.name
        dead=[bm.faces[i] for i in HID[o.name][1]]; tot+=len(bm.faces); kept+=len(bm.faces)-len(dead)
        if len(dead)==len(bm.faces): bpy.data.objects.remove(o); bm.free(); continue
        bmesh.ops.delete(bm,geom=dead,context='FACES')
        bm.to_mesh(o.data); bm.free(); continue
    dead=[]; TR={}
    for t in bm.calc_loop_triangles(): TR.setdefault(t[0].face.index,[]).append([l.vert.co.copy() for l in t]) # true triangles: a face may have holes
    flat=bm.faces.layers.int.get('strip')
    for f in bm.faces:
        num+=1
        if num%HELPER[1]!=HELPER[0]: continue
        if flat and f[flat]<0: dead.append(f); continue # the side of a frame that lies on the wall, the shaft behind a panel
        n=f.normal; tr=TR[f.index]; pts=[]
        ar=f.calc_area()
        wt=[max(1e-9,(b-a).cross(c-a).length) for a,b,c in tr]
        for a,b,c in tr[:6]: pts.append((a+b+c)/3)
        lng=max(1e-6,max(e.calc_length() for e in f.edges))
        if ar/lng<.0035: dead.append(f); continue # edges of boards laid flush
        # next to the corners: the middle may be covered while the rim is in sight
        for a,b,c in random.sample(tr,min(8,len(tr))):
            for p,q,r in((a,b,c),(b,c,a),(c,a,b)):
                g_=(p+q+r)/3-p; pts.append(p+g_*min(.6,.03/max(g_.length,1e-6)))
        if ar>.002:
            for a,b,c in random.choices(tr,wt,k=min(18,3+int(ar*1.5))):
                u,v=random.random(),random.random()
                if u+v>1:u,v=1-u,1-v
                pts.append(a+(b-a)*u+(c-a)*v)
        # inside the floors and above the ceilings nobody looks; one lucky point of a big face is a crack
        if (o['part'].startswith(('h_floor','w_floor')) and n.z<-.5) or (o['part'].startswith('h_slab') and n.z>.5) or not seen(pts,n,2 if ar>.4 else 1): dead.append(f)
    hid[o.name]=[len(bm.faces)]+[f.index for f in dead]
    bm.free()
if HELPER:
    json.dump(hid,open(os.path.join(OUT,f'hidden-{HELPER[0]}.json'),'w')); log('helper',HELPER[0],'hidden',sum(len(v)-1 for v in hid.values()),'of',num//HELPER[1]); sys.exit()
log('cull',tot,'->',kept,'cuts',cuts)
if 'parts' in ARG:
    import collections; T=collections.Counter()
    for o in s.objects:
        if o.type=='MESH':
            for p in o.data.polygons: n=p.normal; T[(o['part'],'up' if n.z>.7 else 'down' if n.z<-.7 else 'side',round(p.center.z,1) if abs(n.z)>.7 else '')]+=p.area
    for k,a in T.most_common(40): print('##',*k,'%.0f'%a)

# ------------------------------------------------------------------ join, light-map coordinates
NOLM={'steel','gold','black','glass','led','lamp','pane','digit','leaf','soil'}
groups={}
for o in s.objects:
    if o.type!='MESH' or not o.data.materials: continue
    p=o['part']; r=p[0]
    if p.startswith(low): r='h0'
    elif p.startswith(('h_floor2','h_line2')): r='h2'
    elif p.startswith(('w_floor','w_line')): r='w2'
    groups.setdefault((r,o.data.materials[0].name),[]).append(o)
lm=[]
for (r,m),os_ in groups.items():
    bpy.ops.object.select_all(action='DESELECT')
    for o in os_: o.select_set(True)
    bpy.context.view_layer.objects.active=max(os_,key=lambda o:len(o.data.uv_layers))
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
auv=a3=0
for o in lm:
    me=o.data; me.calc_loop_triangles(); u=me.uv_layers['LM'].data
    if me.attributes.get('strip'): continue
    for t in me.loop_triangles:
        a,b,c=[u[i].uv for i in t.loops]; auv+=abs((b.x-a.x)*(c.y-a.y)-(c.x-a.x)*(b.y-a.y))/2; a3+=t.area
sc=math.sqrt(auv/a3); wide=0
for o in lm:
    me=o.data; u=me.uv_layers['LM'].data; at=me.attributes.get('strip')
    thin={p.index for p in me.polygons if at.data[p.index].value>=100000} if at else () # rims of columns
    if at:
        st=me.uv_layers['ST'].data
        for p in me.polygons:
            k=at.data[p.index].value
            if k:
                for li in p.loop_indices: q=st[li].uv; u[li].uv=(q.x*sc+(k%64)*20*sc,q.y*sc+(k//64)*2*sc)
        me.uv_layers.remove(me.uv_layers['ST']); me.attributes.remove(me.attributes['strip']); me.update(); u=me.uv_layers['LM'].data
    me.uv_layers.active=me.uv_layers['LM']
    # strips thinner than 12 cm are widened, so they get enough of the light map
    for isl in pieces_of(me):
        L_=[l for f in isl for l in me.polygons[f].loop_indices]; xs=[u[l].uv.x for l in L_]; ys=[u[l].uv.y for l in L_]
        x0,y0=min(xs),min(ys); w,h=(max(xs)-x0)/sc,(max(ys)-y0)/sc
        least=.21 if isl[0] in thin else .12; kx=min(6,max(1,least/max(w,1e-4))); ky=min(6,max(1,least/max(h,1e-4)))
        if kx>1.01 or ky>1.01:
            wide+=1
            for l in L_: q=u[l].uv; u[l].uv=(x0+(q.x-x0)*kx,y0+(q.y-y0)*ky)
log('widened strips',wide)
def compact(me,groups):
    """Frames and other loose shapes are taken apart where that saves room."""
    u=me.uv_layers['LM'].data
    def area(b): return (b[2]-b[0]+.08)*(b[3]-b[1]+.08)
    for g in groups:
        B={}
        for f in g: q=[u[l].uv for l in me.polygons[f].loop_indices]; B[f]=[min(p.x for p in q)/sc,min(p.y for p in q)/sc,max(p.x for p in q)/sc,max(p.y for p in q)/sc]
        full=[min(b[0] for b in B.values()),min(b[1] for b in B.values()),max(b[2] for b in B.values()),max(b[3] for b in B.values())]
        if len(g)<2 or area(full)-sum(me.polygons[f].area for f in g)<2.5: yield g; continue
        by={}; part={f:[f] for f in g}; own={f:f for f in g}
        for f in g:
            for e in me.polygons[f].edge_keys: by.setdefault(e,[]).append(f)
        pairs=[p for p in by.values() if len(p)==2]; again=True
        while again:
            again=False
            for a,b in pairs:
                a,b=own[a],own[b]
                if a==b: continue
                x,y=B[a],B[b]; m=[min(x[0],y[0]),min(x[1],y[1]),max(x[2],y[2]),max(x[3],y[3])]
                if area(m)<=(area(x)+area(y))*1.02:
                    B[a]=m; part[a]+=part.pop(b); again=True
                    for f in part[a]: own[f]=a
        yield from part.values()
# every piece lies along the sheet; then they are laid in rows, the tall ones first
R=[]; WHERE=[]
for o in lm:
    me=o.data; u=me.uv_layers['LM'].data
    for isl in compact(me,pieces_of(me)):
        L_=np.array([l for f in isl for l in me.polygons[f].loop_indices]); q=np.array([u[l].uv for l in L_])/sc; an={0.0}
        ed=[]
        for f in isl[:40]:
            li=me.polygons[f].loop_indices; c=np.array([u[l].uv for l in li])/sc; e=np.roll(c,-1,0)-c; ed+=[(-math.hypot(*v),round(math.degrees(math.atan2(v[1],v[0]))%90,1)) for v in e]
        an|={a for _,a in sorted(ed)[:8]}; best=None
        for a in an:
            c_,s_=math.cos(math.radians(-a)),math.sin(math.radians(-a)); r=np.stack([q[:,0]*c_-q[:,1]*s_,q[:,0]*s_+q[:,1]*c_],1); d=r.max(0)-r.min(0)
            if best is None or d[0]*d[1]<best[0]-1e-6: best=(d[0]*d[1],r-r.min(0),d)
        _,r,d=best
        if d[1]>d[0]: r=np.stack([r[:,1],d[0]-r[:,0]],1); d=d[::-1]
        far=.75 if me.vertices[me.loops[L_[0]].vertex_index].co.z>8.2 else 1 # the high ceiling is never seen from near
        WHERE.append((o,L_,r*far)); R.append(d*far)
R=np.array(R); order=np.lexsort((-R[:,0],-R[:,1])); SHEET=2048
def lay(k,gap=2):
    w=np.ceil(R[:,0]*k).astype(int)+gap; h=np.ceil(R[:,1]*k).astype(int)+gap; top=np.zeros(SHEET,int); at=np.zeros((len(R),2),int)
    for i in order:
        a,b=w[i],h[i]
        if a>SHEET: return None
        m=top; n=1
        while n*2<=a: m=np.maximum(m[:-n],m[n:]); n*=2
        if n<a: m=np.maximum(m[:len(m)-(a-n)],m[a-n:])
        x=int(m.argmin()); y=int(m[x])
        if y+b>SHEET: return None
        at[i]=x,y; top[x:x+a]=y+b
    return at
k0,k1,at=8.,60.,None
for _ in range(12):
    k=(k0+k1)/2; q=lay(k)
    if q is None: k1=k
    else: k0,at=k,q
for (o,L_,r),(x,y) in zip(WHERE,at):
    u=o.data.uv_layers['LM'].data; q=(r*k0+(x+1,y+1))/SHEET
    for l,v in zip(L_,q): u[l].uv=v
log('laid',len(R),'pieces at %.1f px/m'%k0)
# every piece of the sheet, for the clean-up after baking: [x0,y0,x1,y1] in 0..1
pieces=[]; A=0;W3=0
for o in lm:
    me=o.data; me.uv_layers.active=me.uv_layers['LM']; u=me.uv_layers['LM'].data
    for isl in pieces_of(me):
        L_=[l for f in isl for l in me.polygons[f].loop_indices]; xs=[u[l].uv.x for l in L_]; ys=[u[l].uv.y for l in L_]
        pieces.append([round(v,6) for v in(min(xs),min(ys),max(xs),max(ys))])
    me.calc_loop_triangles()
    for t in me.loop_triangles:
        a,b,c=[u[i].uv for i in t.loops]; A+=abs((b.x-a.x)*(c.y-a.y)-(c.x-a.x)*(b.y-a.y))/2; W3+=t.area
json.dump(pieces,open(os.path.join(OUT,'pieces.json'),'w'))
# the number of the piece at every point of the sheet: boxes of pieces may overlap, their shapes do not
M_=2048; ids=np.zeros((M_,M_),np.uint16); k=0; SEAMS=[]
for o in lm:
    me=o.data; u=me.uv_layers['LM'].data; me.calc_loop_triangles(); num={}
    for isl in pieces_of(me):
        k+=1
        for f in isl: num[f]=k
    for t in me.loop_triangles:
        p=np.array([u[i].uv for i in t.loops])*M_; x0,y0=np.floor(p.min(0)-.8).astype(int).clip(0,M_-1); x1,y1=np.ceil(p.max(0)+.8).astype(int).clip(1,M_)
        X,Y=np.meshgrid(np.arange(x0,x1)+.5,np.arange(y0,y1)+.5); e=p[[1,2,0]]-p; ln=np.maximum(np.hypot(e[:,0],e[:,1]),1e-9); w=np.sign((e[0,0])*(p[2,1]-p[0,1])-(e[0,1])*(p[2,0]-p[0,0]))
        ok=np.ones(X.shape,bool)
        for i in range(3): ok&=((e[i,0]*(Y-p[i,1])-e[i,1]*(X-p[i,0]))*w/ln[i])>-.75
        q=ids[y0:y1,x0:x1]; q[ok&(q==0)]=num[t.polygon_index]
    # where one flat surface is cut into pieces: the two places of every shared edge on the sheet
    at={}
    for p in me.polygons:
        for i in range(p.loop_total):
            a,b=p.loop_start+i,p.loop_start+(i+1)%p.loop_total; at.setdefault(me.loops[a].edge_index,[]).append((p.index,{me.loops[a].vertex_index:u[a].uv.copy(),me.loops[b].vertex_index:u[b].uv.copy()}))
    for q in at.values():
        if len(q)!=2 or num[q[0][0]]==num[q[1][0]] or me.polygons[q[0][0]].normal.dot(me.polygons[q[1][0]].normal)<.9995: continue
        r=[]
        for f,ends in q:
            c=sum((u[l].uv for l in me.polygons[f].loop_indices),Vector((0,0)))/me.polygons[f].loop_total; r+=[num[f],*[v for i in sorted(ends) for v in ends[i]],c.x,c.y]
        SEAMS.append(r)
np.save(os.path.join(OUT,'seams.npy'),np.array(SEAMS,np.float32)); np.save(os.path.join(OUT,'pieces.npy'),ids); log('pieces',len(pieces),'cut edges',len(SEAMS))
log('lightmap use %.2f, %.0f m2, %.1f px/m at 2048'%(A,W3,math.sqrt(A*2048*2048/W3)), 'tris',sum(len(p.vertices)-2 for o in s.objects if o.type=='MESH' for p in o.data.polygons))
for o in lm: o.data.uv_layers.active=o.data.uv_layers['UVMap']; o.data.uv_layers['UVMap'].active_render=True
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT,'scene.blend'))
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,'web.glb'),export_format='GLB',export_image_format='WEBP',export_image_quality=84,export_yup=True,export_animations=False,export_draco_mesh_compression_enable=True,export_draco_mesh_compression_level=6,export_draco_position_quantization=14,export_draco_normal_quantization=9,export_draco_texcoord_quantization=14)
log('web glb',os.path.getsize(os.path.join(OUT,'web.glb'))//1024,'KB', sorted(o.name for o in s.objects))
