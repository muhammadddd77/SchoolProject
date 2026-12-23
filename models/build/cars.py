# Cars and a city bus for the streets around the school: own shapes, no makes and no badges.
# Every body is a smooth shell drawn from a few curves (plan, sides, roof line); windows, lamps and grilles
# are cut into it, so they keep sharp edges. Run: build.sh cars  ->  models/cars.glb
# x points forward, y to the left, z up, metres. args: [out.glb] [preview.png name]
import bpy,bmesh,math,os,sys
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
HERE=os.path.dirname(os.path.abspath(__file__)); A=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
bpy.ops.wm.read_factory_settings(use_empty=True)

# --- finishes: colour, metal, rough. "paint" takes the colour of each car on the site
LOOK={'paint':((.62,.63,.65),.35,.28),'glass':((.012,.016,.02),0,.06),'trim':((.014,.014,.016),0,.55),'gap':((.02,.02,.022),0,.8),
 'lamp':((.16,.17,.185),.75,.14),'lens':((.86,.89,.92),.15,.1),'tail':((.36,.008,.01),.15,.14),'chrome':((.72,.73,.75),1,.18),'tyre':((.022,.022,.024),0,.85),
 'rim':((.58,.59,.61),.85,.32),'plate':((.82,.83,.82),0,.5),'band':((.05,.3,.17),.2,.35),'seat':((.05,.05,.055),0,.9)}
MATS={}
for k,(c,m,r) in LOOK.items():
    x=bpy.data.materials.new(k); x.use_nodes=True; b=x.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*c,1); b.inputs['Metallic'].default_value=m; b.inputs['Roughness'].default_value=r; MATS[k]=x
ORDER=list(LOOK); ID={k:i for i,k in enumerate(ORDER)}
FAR=False # the same cars once more with few triangles, for the far streets

def curve(pts):
    """A smooth line through the points that never overshoots them."""
    p=sorted(pts); X=np.array([a for a,_ in p],float); Y=np.array([b for _,b in p],float); h=np.diff(X); d=np.diff(Y)/h; m=np.zeros(len(X))
    for i in range(1,len(X)-1):
        if d[i-1]*d[i]>0: w1,w2=2*h[i]+h[i-1],h[i]+2*h[i-1]; m[i]=(w1+w2)/(w1/d[i-1]+w2/d[i])
    m[0],m[-1]=d[0],d[-1]
    def f(x):
        x=min(max(x,X[0]),X[-1]); i=min(len(h)-1,max(0,int(np.searchsorted(X,x))-1)); t=(x-X[i])/h[i]
        return float((1+2*t)*(1-t)**2*Y[i]+t*(1-t)**2*h[i]*m[i]+t*t*(3-2*t)*Y[i+1]+t*t*(t-1)*h[i]*m[i+1])
    return f
def step(a,b,x): t=min(1,max(0,(x-a)/(b-a))); return t*t*(3-2*t)

def section(w,z0,zc,z1,n0,n1,taper,count):
    """Half of a rounded cross-section from the middle of the bottom to the middle of the top."""
    t=np.linspace(-math.pi/2,math.pi/2,500); c=np.abs(np.cos(t)); s=np.sin(t); n=np.where(s<0,n0,n1)
    y=w*c**(2/n); z=np.where(s<0,zc-(zc-z0)*np.abs(s)**(2/n),zc+(z1-zc)*np.abs(s)**(2/n)); y=y*(1-(1-taper)*np.clip((z-zc)/max(1e-6,z1-zc),0,1))
    L=np.concatenate([[0],np.cumsum(np.hypot(np.diff(y),np.diff(z)))]); q=np.linspace(0,L[-1],count); return np.interp(q,L,y),np.interp(q,L,z)

class Shell:
    def __init__(s,xs,sec,count=24,bend=None):
        s.bm=bm=bmesh.new(); s.mat=bm.faces.layers.int.new('m'); rows=[]
        if FAR: xs=[*xs[:-1:2],xs[-1]]; count=16
        for x in xs:
            y,z=sec(x,count); ring=[(a,b) for a,b in zip(y,z)]; ring=ring+[(-a,b) for a,b in ring[-2:0:-1]]; row=[]
            for a,b in ring:
                p=Vector((x,a,b))
                if bend: p=Vector(bend(*p))
                row.append(bm.verts.new(p))
            rows.append(row)
        n=len(rows[0])
        for r,q in zip(rows,rows[1:]):
            for i in range(n): j=(i+1)%n; bm.faces.new((r[i],q[i],q[j],r[j]))
        bm.faces.new(rows[0]); bm.faces.new(rows[-1][::-1]); bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]); bm.normal_update()
        # the uncut surface keeps the true normals
        s.ref=bm.copy(); bmesh.ops.triangulate(s.ref,faces=s.ref.faces[:]); s.ref.normal_update(); s.ref.verts.ensure_lookup_table(); s.ref.faces.ensure_lookup_table(); s.tree=BVHTree.FromBMesh(s.ref)
    AX={'xz':(0,2),'xy':(0,1),'yz':(1,2)}
    def cut(s,outline,view,ok,name=None,within=None):
        """Cuts an outline into the shell, seen along one axis; the inside gets the finish (or is removed).
        within: a second outline and its axis, the finish stays inside both."""
        s.slit(outline,view,ok)
        if within: s.slit(*within,ok)
        s.bm.normal_update(); hit=[f for f in s.bm.faces if ok(f) and s.has(f,outline,view) and (not within or s.has(f,*within))]
        if name is None: bmesh.ops.delete(s.bm,geom=hit,context='FACES')
        else:
            for f in hit: f[s.mat]=ID[name]
        return len(hit)
    def has(s,f,outline,view):
        u,v=s.AX[view]; c=f.calc_center_median(); x,y=c[u],c[v]; on=False
        for (x0,y0),(x1,y1) in zip([outline[-1],*outline],outline):
            if (y0>y)!=(y1>y) and x<(x1-x0)*(y-y0)/(y1-y0)+x0: on=not on
        return on
    def slit(s,outline,view,ok):
        u,v=s.AX[view]; w=3-u-v; bm=s.bm; n=len(outline)
        for i in range(n):
            a,b=np.array(outline[i],float),np.array(outline[(i+1)%n],float); d=b-a; L=np.hypot(*d)
            if L<1e-5: continue
            d/=L; nn=(-d[1],d[0]); co=Vector((0,0,0)); co[u],co[v]=a; no=Vector((0,0,0)); no[u],no[v]=nn; geom=set()
            for f in bm.faces:
                if not ok(f): continue
                P=[(q.co[u]-a[0],q.co[v]-a[1]) for q in f.verts]; side=[p[0]*nn[0]+p[1]*nn[1] for p in P]
                if min(side)>-1e-5 or max(side)<1e-5: continue
                # the part of the face that crosses the line must meet the segment
                al=[]
                for k in range(len(P)):
                    s0,s1=side[k-1],side[k]
                    if (s0<0)!=(s1<0): t=s0/(s0-s1); al.append((P[k-1][0]+(P[k][0]-P[k-1][0])*t)*d[0]+(P[k-1][1]+(P[k][1]-P[k-1][1])*t)*d[1])
                if al and max(al)>1e-4 and min(al)<L-1e-4: geom.add(f)
            if geom:
                g=list(geom)+list({e for f in geom for e in f.edges})+list({q for f in geom for q in f.verts}); bmesh.ops.bisect_plane(bm,geom=g,dist=1e-5,plane_co=co,plane_no=no)
    def drop(s,ok):
        """Takes away what nobody sees: the bottom, the inside."""
        bmesh.ops.delete(s.bm,geom=[f for f in s.bm.faces if ok(f.calc_center_median(),f.normal)],context='FACES')
    def on(s,p,d):
        """Where a ray meets the smooth surface: point and normal."""
        h=s.tree.ray_cast(Vector(p),Vector(d).normalized()); return h[0],h[1]

class Part:
    """All pieces of one car, collected as triangles with normals."""
    def __init__(s): s.P=[]; s.N=[]; s.M=[]
    def tri(s,p,n,m): s.P+=[tuple(q) for q in p]; s.N+=[tuple(q) for q in n]; s.M.append(ID[m] if isinstance(m,str) else m)
    def shell(s,sh,simple=1.7):
        bm=sh.bm; simple=5 if FAR else simple; bmesh.ops.dissolve_limit(bm,angle_limit=math.radians(simple),use_dissolve_boundaries=False,verts=bm.verts[:],edges=[e for e in bm.edges if len(e.link_faces)<2 or e.link_faces[0][sh.mat]==e.link_faces[1][sh.mat]],delimit={'NORMAL'})
        bmesh.ops.triangulate(bm,faces=bm.faces[:],quad_method='BEAUTY',ngon_method='BEAUTY'); R=sh.ref
        for f in bm.faces:
            ns=[]
            for v in f.verts:
                co,no,i,_=sh.tree.find_nearest(v.co*.999+f.calc_center_median()*.001); g=R.faces[i]; a,b,c=[q.co for q in g.verts]; e0,e1,e2=b-a,c-a,co-a; d00,d01,d11,d20,d21=e0.dot(e0),e0.dot(e1),e1.dot(e1),e2.dot(e0),e2.dot(e1); D=d00*d11-d01*d01 or 1; t=(d11*d20-d01*d21)/D; w=(d00*d21-d01*d20)/D
                nn=(g.verts[0].normal*(1-t-w)+g.verts[1].normal*t+g.verts[2].normal*w); ns.append(nn.normalized() if nn.length>1e-6 else g.normal)
            s.tri([v.co for v in f.verts],ns,f[sh.mat])
    def quad(s,p,m,n=None):
        p=[Vector(q) for q in p]; n=n or (p[1]-p[0]).cross(p[2]-p[0]).normalized(); s.tri((p[0],p[1],p[2]),(n,n,n),m); s.tri((p[0],p[2],p[3]),(n,n,n),m)
    def box(s,c,size,m,turn=0,skew=0,round_=0):
        """A box; skew leans it back, turn is around z (degrees)."""
        c=Vector(c); hx,hy,hz=[v/2 for v in size]; ca,sa=math.cos(math.radians(turn)),math.sin(math.radians(turn))
        def at(x,y,z): x+=skew*z; return c+Vector((x*ca-y*sa,x*sa+y*ca,z))
        V=[at(x*hx,y*hy,z*hz) for x in(-1,1) for y in(-1,1) for z in(-1,1)]
        for q in((4,6,7,5),(0,1,3,2),(2,3,7,6),(0,4,5,1),(1,5,7,3),(0,2,6,4)): s.quad([V[i] for i in q],m)
    def blob(s,c,size,m,power=2.6,u=10,v=6,lean=0):
        """A rounded lump: mirrors, handles."""
        if FAR: u,v=6,3
        c=Vector(c); g=lambda a:math.copysign(abs(a)**(2/power),a); rows=[]
        for i in range(v+1):
            t=-math.pi/2+math.pi*i/v; row=[]
            for j in range(u):
                p=2*math.pi*j/u; d=Vector((g(math.cos(t))*g(math.cos(p)),g(math.cos(t))*g(math.sin(p)),g(math.sin(t)))); q=Vector((d.x*size[0]/2+lean*d.z*size[2]/2,d.y*size[1]/2,d.z*size[2]/2)); nn=Vector((math.cos(t)*math.cos(p)/size[0],math.cos(t)*math.sin(p)/size[1],math.sin(t)/size[2])).normalized(); row.append((c+q,nn))
            rows.append(row)
        for a,b in zip(rows,rows[1:]):
            for j in range(u):
                k=(j+1)%u; q=[a[j],a[k],b[k],b[j]]
                for tri in((0,1,2),(0,2,3)):
                    p=[q[i][0] for i in tri]
                    if (p[1]-p[0]).cross(p[2]-p[0]).length>1e-9: s.tri(p,[q[i][1] for i in tri],m)
    def ribbon(s,pts,sh,view,side,wide,m,lift=.0035,step_=.08):
        """A thin line laid on the shell: door gaps, strips of chrome. pts lie in the view plane, side is the axis they are thrown along."""
        if FAR: return
        out=[]; d=Vector(side).normalized(); u,v=Shell.AX[view]
        P=[np.array(p,float) for p in pts]; dense=[P[0]]
        for a,b in zip(P,P[1:]):
            n=max(1,int(np.hypot(*(b-a))/step_)); dense+=[a+(b-a)*(i+1)/n for i in range(n)]
        for i,p in enumerate(dense):
            a,b=dense[max(0,i-1)],dense[min(len(dense)-1,i+1)]; t=(b-a)/max(1e-6,np.hypot(*(b-a))); q=np.array((-t[1],t[0]))*wide/2; pair=[]
            for k in(1,-1):
                o=Vector((0,0,0)); o[u],o[v]=p+q*k; o-=d*5; h=sh.on(o,d); pair.append(h)
            out.append(pair)
        for a,b in zip(out,out[1:]):
            if any(h[0] is None for h in a+b): continue
            q=[h[0]+h[1]*lift for h in(a[0],b[0],b[1],a[1])]; ns=[h[1] for h in(a[0],b[0],b[1],a[1])]
            if (q[1]-q[0]).cross(q[2]-q[0]).dot(ns[0])<0: q.reverse(); ns.reverse()
            s.tri(q[:3],ns[:3],m); s.tri((q[0],q[2],q[3]),(ns[0],ns[2],ns[3]),m)
    def lathe(s,c,prof,m,side=1,seg=26):
        """Turned around the axle: prof is a list of (radius, distance outwards) with the finish of each step."""
        c=Vector(c); R=[(math.cos(2*math.pi*i/seg),math.sin(2*math.pi*i/seg)) for i in range(seg)]
        for k,((r0,d0),(r1,d1)) in enumerate(zip(prof,prof[1:])):
            fin=m[k] if isinstance(m,(list,tuple)) else m; t=Vector((r1-r0,d1-d0,0)); nr,nd=-t.y,t.x; l=math.hypot(nr,nd) or 1; nr/=l; nd/=l
            for i in range(seg):
                a,b=R[i],R[(i+1)%seg]; at=lambda q,r,d:c+Vector((q[0]*r,side*d,q[1]*r)); p=[at(a,r0,d0),at(b,r0,d0),at(b,r1,d1),at(a,r1,d1)]; n=[Vector((q[0]*nr,side*nd,q[1]*nr)) for q in(a,b,b,a)]
                if (p[1]-p[0]).cross(p[2]-p[0]).dot(n[0])<-1e-12 or (p[2]-p[0]).cross(p[3]-p[0]).dot(n[2])<-1e-12: p.reverse(); n.reverse()
                for tri in((0,1,2),(0,2,3)):
                    q=[p[j] for j in tri]
                    if (q[1]-q[0]).cross(q[2]-q[0]).length>1e-9: s.tri(q,[n[j] for j in tri],fin)
    def wheel(s,c,R,side,wide=.21,rim=.7,spokes=5,twin=True):
        r=R*rim; h=wide/2
        if FAR:
            s.lathe(c,[(r,h*.95),(R*.97,h*.9),(R,-h*.6)],'tyre',side,12); s.lathe(c,[(.001,h*.4),(r*.45,h*.55),(r,h*.9)],['rim','gap'],side,12); return
        s.lathe(c,[(r*.98,h*.72),(r*1.04,h*.98),(R*.93,h*.98),(R*.99,h*.7),(R,-h*.6)],'tyre',side,22)
        s.lathe(c,[(r*.86,h*.5),(r*.95,h*.86),(r*1.0,h*.74)],'rim',side,22)
        s.lathe(c,[(.001,h*.1),(r*.9,h*.1),(r*.9,h*.55)],'gap',side,22)
        for i in range(spokes):
            for o in((-.17,.17) if twin else (0,)):
                a0=2*math.pi*(i+.25)/spokes; w0,w1=(.034,.026) if twin else (.06,.05); ri,ro=R*.1,r*.93
                def at(rad,off,d): q=a0+o*(rad/ro)*1.05; return Vector(c)+Vector((math.cos(q)*rad-math.sin(q)*off,side*d,math.sin(q)*rad+math.cos(q)*off))
                top=[at(ri,-w0,h*.62),at(ro,-w1,h*.8),at(ro,w1,h*.8),at(ri,w0,h*.62)]; low=[at(ri,-w0*1.2,h*.12),at(ro,-w1*1.2,h*.12),at(ro,w1*1.2,h*.12),at(ri,w0*1.2,h*.12)]
                for q in(top,[low[0],low[1],top[1],top[0]],[top[3],top[2],low[2],low[3]]):
                    if side<0: q=q[::-1]
                    s.quad(q[::-1],'rim')
        s.lathe(c,[(.001,h*.72),(R*.12,h*.7),(R*.17,h*.55)],'rim',side,10)
    def mesh(s,name):
        # corners at one place that look the same way become one point, which packs far better
        at={}; V=[]; Q=[]; idx=[]
        for q,m_ in zip(zip(s.P,s.N),np.repeat(s.M,3)):
            v,k=Vector(q[0]),Vector(q[1]); near=at.setdefault((round(v.x,4),round(v.y,4),round(v.z,4),int(m_)),[])
            for i in near:
                if Q[i].normalized().dot(k)>.94: Q[i]+=k; idx.append(i); break
            else: near.append(len(V)); idx.append(len(V)); V.append(v); Q.append(k.copy())
        T=[(t,m_) for t,m_ in zip(zip(idx[::3],idx[1::3],idx[2::3]),s.M) if len(set(t))==3]; idx=[i for t,_ in T for i in t]; s.M=[m_ for _,m_ in T]
        me=bpy.data.meshes.new(name); n=len(idx); me.vertices.add(len(V)); me.vertices.foreach_set('co',np.array(V,np.float32).ravel()); me.loops.add(n); me.loops.foreach_set('vertex_index',np.array(idx,np.int32)); me.polygons.add(n//3); me.polygons.foreach_set('loop_start',np.arange(0,n,3)); me.update()
        used=sorted(set(s.M)); back={m:i for i,m in enumerate(used)}
        for m in used: me.materials.append(MATS[ORDER[m]])
        me.polygons.foreach_set('material_index',np.array([back[m] for m in s.M],np.int32)); me.polygons.foreach_set('use_smooth',np.ones(n//3,bool)); me.update(); me.normals_split_custom_set([tuple(Q[i].normalized()) for i in idx])
        o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o); print('##',name,n//3,'tris',len(V),'points',{ORDER[m]:s.M.count(m) for m in used},flush=True); return o

def car(name,d):
    F,B,ax,bx,R=d['front'],d['back'],d['ax'],d['bx'],d['R']; W,Z1,Z0=curve(d['w']),curve(d['top']),curve(d['floor']); mid=d.get('mid',.5)
    ends=np.array([0,.012,.03,.06,.1,.15,.22,.32]); xs=sorted({round(v,4) for v in [*(F-ends*1.0),*(B+ends*1.0),*np.arange(B+.42,F-.4,.105)]},reverse=True)
    line=d.get('line',Z1(0)-.2)
    def bend(x,y,z):
        # the nose and the tail are bowed in plan and lean a little; the flanks have a crease and flared arches
        w=max(W(x),.3); k=(y/w)**2
        x-=d.get('bow',.1)*k*step(F-.6,F,x)+d.get('nose',.09)*step(d.get('lip',.5),Z1(F-.4),z)*step(F-.5,F,x)
        x+=.07*k*step(B+.6,B,x)+d.get('stern',.05)*step(.55,1,z)*step(B+.5,B,x)
        if abs(y)>w*.72:
            s=math.copysign(1,y); near=step(F-.25,F-.7,x)*step(B+.2,B+.6,x)
            y+=s*near*(.013*math.exp(-((z-line)/.045)**2)-.016*math.exp(-((z-line+.17)/.09)**2)+.008*math.exp(-((z-Z0(x)-.09)/.05)**2))
            for q in(ax,bx): r=math.hypot(x-q,z-R); y+=s*.02*math.exp(-((r-R-.075)/.05)**2)*step(R*.5,R,z)
        return x,y,z
    low=Shell(xs,lambda x,n:section(W(x),Z0(x),Z0(x)+(Z1(x)-Z0(x))*mid,Z1(x),7,d.get('n',5),1,n),bend=bend)
    cF,cB=d['cabin']; T,CW=curve(d['roof']),curve(d['cw']); base=min(Z1(x) for x in np.linspace(cB,cF,9))-.12; tap=d.get('taper',.76)
    cs=sorted({round(v,4) for v in [*np.linspace(cB,cF,34),cF-.015,cF-.05,cB+.015,cB+.05]},reverse=True)
    def lean(x,y,z):
        k=(y/.75)**2; hi=step(base+.1,base+.3,z); return x-.11*k*step(-.1,.45,x)*hi+.09*k*step(cB+.85,cB+.35,x)*hi,y,z
    top=Shell(cs,lambda x,n:section(CW(x),base,base+.1,max(T(x),base+.13),8,d.get('cn',4.2),tap,n),bend=lean)
    p=Part(); belt=lambda x:Z1(x)+d.get('belt',.022)
    # --- side windows: between the belt and the roof line, parted by the pillars
    for s in(1,-1):
        ok=lambda f,s=s:f.normal.y*s>.3
        def pane(a,b,drop,rise):
            X=np.linspace(a,b,15); up=[(x,T(x)-drop) for x in X if T(x)-drop>belt(x)+rise+.012]
            if len(up)<2: return None
            return [(up[0][0],belt(up[0][0])+rise),*up,(up[-1][0],belt(up[-1][0])+rise)]
        whole=pane(d['glass'][0]-.02,d['glass'][1]+.02,.078,-.004)
        if whole: top.cut(whole,'xz',ok,'trim')
        for a,b in d['panes']:
            q=pane(a,b,.092,.012)
            if q: top.cut(q,'xz',ok,'glass')
    # --- windscreen and rear window, seen from above or from behind
    def screen(x0,x1,y0,y1,name,sgn,curveK):
        Y=np.linspace(-1,1,11); return [(x0-sgn*curveK*(k*y0/.75)**2,k*y0) for k in Y]+[(x1-sgn*curveK*(k*y1/.75)**2,k*y1) for k in Y[::-1]]
    a,b,ya,yb=d['wind']; ok=lambda f:f.normal.z>.12 and f.calc_center_median().x>b-.2
    top.cut(screen(a+.05,b-.03,ya-.005,yb-.008,'trim',1,.11),'xy',ok,'trim'); top.cut(screen(a,b,ya-.03,yb-.03,'glass',1,.11),'xy',ok,'glass')
    if 'rear' in d:
        a,b,ya,yb=d['rear']; ok=lambda f:f.normal.z>.12 and f.calc_center_median().x<b+.2; top.cut(screen(a-.03,b+.03,ya+.03,yb+.03,'trim',-1,.09),'xy',ok,'trim'); top.cut(screen(a,b,ya,yb,'glass',-1,.09),'xy',ok,'glass')
    else:
        z0,z1,ya,yb=d['hatch']; ok=lambda f:f.normal.x<-.3; out=lambda g:[(-ya-g,z0-g),(-ya-g+.03,z0-g-.012),(ya+g-.03,z0-g-.012),(ya+g,z0-g),(yb+g,z1+g),(0,z1+g+.02),(-yb-g,z1+g)]; top.cut(out(.028),'yz',ok,'trim'); top.cut(out(0),'yz',ok,'glass')
    # --- lamps, grille, plates
    nose=lambda f:f.normal.x>.12 and f.calc_center_median().x>F-1.0; tail=lambda f:f.normal.x<-.1 and f.calc_center_median().x<B+.9
    flip=lambda o:[(-y,z) for y,z in o]
    for o,n in d['face']:
        low.cut(o,'yz',nose,n)
        if min(y for y,_ in o)>0: low.cut(flip(o),'yz',nose,n)
    for o,n in d['stern_']:
        low.cut(o,'yz',tail,n)
        if min(y for y,_ in o)>0: low.cut(flip(o),'yz',tail,n)
    for key,out_,n in(('head','headside','lamp'),('back_','backside','tail')):
        for sh in((low,) if key=='head' else (low,top)):
            for s in(1,-1):
                near=lambda f,s=s:f.calc_center_median().y*s>.2 and (f.calc_center_median().x>F-1.1 if key=='head' else f.calc_center_median().x<B+1)
                sh.cut([(y*s,z) for y,z in d[key]],'yz',near,n,(d[out_],'xz'))
                if key=='head':
                    for y,z,r in d['lens']: sh.cut([(s*(y+r*1.25*math.cos(t)),z+r*math.sin(t)) for t in np.linspace(0,2*math.pi,10,endpoint=False)],'yz',lambda f,s=s:near(f) and f[sh.mat]==ID['lamp'],'lens')
    # --- the lower edge of the body is black plastic
    clad=d.get('clad',0)
    skirt=[(F+.2,-.2),(F+.2,Z0(F-.3)+.045+clad),(ax,Z0(ax)+.045+clad),(bx,Z0(bx)+.045+clad),(B-.2,Z0(B+.3)+.09+clad),(B-.2,-.2)]; low.cut(skirt,'xz',lambda f:True,'trim')
    # --- wheel arches: open below, dark inside
    for q in(ax,bx):
        def arch(r): return [(q+r,-.3)]+[(q+r*math.cos(t),R+r*math.sin(t)) for t in np.linspace(-.12,math.pi+.12,9 if FAR else 17)]+[(q-r,-.3)]
        side=lambda f:abs(f.calc_center_median().y)>.42
        if clad: low.cut(arch(R+.12),'xz',side,'trim')
        r=R+.062; low.cut(arch(r),'xz',side,None)
        for s in(1,-1):
            A_=arch(r)[1:-1]; yo=W(q)-.012
            for u,v in zip(A_,A_[1:]): p.quad([(u[0],s*yo,u[1]),(v[0],s*yo,v[1]),(v[0],s*.45,v[1]),(u[0],s*.45,u[1])][::-s],'gap')
            c=(q,s*.45,R)
            for u,v in zip(A_,A_[1:]): p.tri([Vector(c),Vector((u[0],s*.45,u[1])),Vector((v[0],s*.45,v[1]))][::s],[(0,s,0)]*3,'gap')
            p.wheel((q,s*(W(q)-.122),R),R,s,spokes=d.get('spokes',5),twin=d.get('twin',True),rim=d.get('rim',.7))
    # --- doors, bonnet, boot: thin dark lines; handles, mirrors
    G=.013
    for s in(1,-1):
        for path in d['doors']: p.ribbon(path,low,'xz',(0,-s,0),G,'gap')
        for path in d.get('lid',()): p.ribbon([(x,y*s) for x,y in path],low,'xy',(0,0,-1),G,'gap')
        for path in d.get('seams',()): p.ribbon([(y*s,z) for y,z in path],low,'yz',(1,0,0),G,'gap')
        for x,z in d['handles']:
            h,n=low.on((x,s*3,z),(0,-s,0)); p.blob(h+Vector((0,s*.012,0)),(.2,.036,.034),'paint',3,8,4)
        x,y,z=d['mirror']; p.blob((x,s*(y+.1),z),(.15,.21,.135),'paint',3.2,10,6,lean=-.15); p.blob((x-.035,s*(y+.1),z),(.1,.18,.108),'gap',3.4,10,4); p.box((x+.02,s*(y-.005),z-.055),(.075,.12,.03),'trim')
        for path,m,w in d.get('strips',()): p.ribbon(path,low,'xz',(0,-s,0),w,m,.004)
        if d.get('rails'):
            a,b=d['rails']; X=np.linspace(a,b,12); y=CW(-.5)*tap*.86
            for u,v in zip(X,X[1:]):
                h=lambda x:top.on((x,s*y,3),(0,0,-1))[0].z+.05*min(1,step(a,a-.18,x),step(b,b+.18,x))-.002
                P=[Vector((x,s*y+o,h(x)+k)) for x in(u,v) for o in(-.017,.017) for k in(0,.026)]
                p.quad([P[1],P[5],P[7],P[3]] if (P[5]-P[1]).cross(P[7]-P[1]).z>0 else [P[3],P[7],P[5],P[1]],'chrome'); p.quad([P[0],P[4],P[5],P[1]],'chrome'); p.quad([P[3],P[7],P[6],P[2]],'chrome')
    for path,m,w in d.get('front_strips',()): p.ribbon(path,low,'yz',(-1,0,0),w,m,.005)
    for z,sg in((d['plates'][0],1),(d['plates'][1],-1)):
        h,n=low.on((sg*5,0,z),(-sg,0,0)); p.box(h+Vector((sg*.012,0,0)),(.014,.52,.112),'plate',skew=0)
    low.drop(lambda c,n:(n.z<-.85 and c.z<.5) or (cB+.12<c.x<cF-.14 and abs(c.y)<CW(c.x)-.07 and n.z>.5)); top.drop(lambda c,n:c.z<min(Z1(c.x),Z1(cF))-.05)
    p.shell(low); p.shell(top); o=p.mesh(name); o['lamps']=[float(v) for v in d['glow']]; return o

sedan=dict(front=2.40,back=-2.40,ax=1.46,bx=-1.33,R=.335,line=.79,
 w=[(2.40,.60),(2.385,.68),(2.34,.765),(2.24,.835),(2.05,.88),(1.6,.905),(0,.912),(-1.5,.908),(-2.05,.88),(-2.26,.825),(-2.36,.745),(-2.40,.63)],
 top=[(2.40,.60),(2.38,.655),(2.31,.71),(2.15,.76),(1.75,.835),(1.3,.895),(1.05,.925),(.5,.94),(-.5,.955),(-1.3,.98),(-1.85,1.02),(-2.2,1.03),(-2.34,1.0),(-2.385,.94),(-2.40,.86)],
 floor=[(2.40,.33),(2.3,.24),(2.0,.2),(0,.185),(-2.0,.215),(-2.3,.29),(-2.40,.4)],
 cabin=(1.12,-1.98),roof=[(1.12,.93),(.9,1.045),(.6,1.195),(.3,1.325),(.05,1.4),(-.3,1.45),(-.75,1.448),(-1.1,1.395),(-1.45,1.275),(-1.75,1.125),(-1.98,1.0)],
 cw=[(1.12,.74),(.7,.80),(.2,.835),(-.4,.845),(-1.1,.825),(-1.6,.775),(-1.98,.70)],
 glass=(.86,-1.55),panes=[(.80,-.085),(-.165,-1.02),(-1.075,-1.42)],wind=(1.03,.235,.66,.575),rear=(-1.80,-1.10,.63,.56),
 head=[(.47,.612),(.60,.60),(1,.655),(1,.79),(.62,.722),(.49,.69)],headside=[(2.6,.5),(2.6,.8),(1.80,.80),(2.02,.66),(2.2,.5)],lens=[(.60,.662,.04),(.735,.69,.036)],back_=[(.40,.80),(1,.785),(1,.945),(.42,.915)],backside=[(-2.6,.7),(-2.6,1.0),(-1.98,1.0),(-2.14,.86),(-2.2,.7)],
 face=[([(-.44,.6),(.44,.6),(.40,.685),(-.40,.685)],'trim'),([(-.56,.27),(.56,.27),(.50,.43),(-.50,.43)],'trim'),([(.60,.33),(.76,.35),(.76,.43),(.60,.42)],'trim')],
 stern_=[([(-.62,.3),(.62,.3),(.55,.42),(-.55,.42)],'trim')],
 doors=[[(.93,.885),(.95,.7),(.90,.36),(.80,.285),(-.06,.28),(-.125,.33),(-.125,.93)],[(-.125,.3),(-.75,.29),(-.87,.4),(-1.02,.66),(-1.06,.93)],[(2.16,.52),(1.86,.5)],[(-2.12,.62),(-1.72,.6)]],
 lid=[[(2.18,.56),(1.7,.665),(1.2,.71),(1.0,.72)],[(2.18,.56),(2.21,.3),(2.215,0)],[(-1.93,.66),(-2.3,.63)]],seams=[[(.0,.655),(.6,.66),(.66,.79)]],
 handles=[(.06,.845),(-.93,.86)],mirror=(.70,.845,.985),strips=[([(.86,.935),(-1.5,.972)],'chrome',.014)],front_strips=[([(-.43,.69),(.43,.69)],'chrome',.02),([(-.43,.643),(.43,.643)],'chrome',.012)],plates=(.5,.72),glow=(2.2,.70,.685,-2.3,.72,.86))

hatch=dict(front=2.10,back=-2.14,ax=1.22,bx=-1.39,R=.315,line=.80,bow=.13,
 w=[(2.10,.56),(2.085,.65),(2.04,.735),(1.94,.805),(1.76,.85),(1.35,.878),(0,.885),(-1.4,.882),(-1.85,.86),(-2.03,.81),(-2.11,.74),(-2.14,.65)],
 top=[(2.10,.62),(2.08,.675),(2.0,.735),(1.84,.79),(1.45,.87),(1.12,.92),(.4,.945),(-.6,.965),(-1.5,.99),(-1.95,1.0),(-2.08,.975),(-2.125,.91),(-2.14,.82)],
 floor=[(2.10,.33),(2.0,.24),(1.7,.195),(0,.18),(-1.8,.21),(-2.05,.29),(-2.14,.4)],
 cabin=(1.2,-2.09),roof=[(1.2,.92),(.95,1.055),(.65,1.205),(.35,1.335),(.08,1.415),(-.3,1.465),(-.9,1.468),(-1.4,1.43),(-1.72,1.375),(-1.88,1.29),(-2.0,1.13),(-2.09,.95)],
 cw=[(1.2,.71),(.7,.775),(.1,.81),(-.9,.81),(-1.6,.78),(-1.9,.745),(-2.09,.70)],
 glass=(.92,-1.72),panes=[(.86,-.105),(-.18,-1.02),(-1.075,-1.62)],wind=(1.1,.29,.635,.555),hatch=(1.03,1.315,.60,.50),
 head=[(.40,.64),(.56,.61),(1,.70),(1,.86),(.60,.765),(.44,.715)],headside=[(2.4,.5),(2.4,.9),(1.52,.87),(1.76,.70),(1.9,.5)],lens=[(.55,.685,.042),(.68,.725,.034)],back_=[(.58,.76),(1,.74),(1,1.2),(.70,1.2),(.66,1.0),(.60,.9)],backside=[(-2.4,.7),(-2.4,1.25),(-1.9,1.25),(-1.74,.97),(-1.96,.84),(-2.04,.7)],
 face=[([(-.36,.625),(.36,.625),(.31,.70),(-.31,.70)],'trim'),([(-.50,.28),(.50,.28),(.44,.45),(-.44,.45)],'trim'),([(.57,.34),(.70,.36),(.70,.43),(.57,.42)],'trim')],
 stern_=[([(-.58,.3),(.58,.3),(.5,.42),(-.5,.42)],'trim')],
 doors=[[(.93,.88),(.93,.7),(.86,.36),(.77,.28),(-.07,.275),(-.14,.33),(-.14,.93)],[(-.14,.295),(-.72,.285),(-.86,.4),(-1.0,.64),(-1.05,.94)],[(1.9,.52),(1.6,.5)],[(-1.86,.6),(-1.7,.58)]],
 lid=[[(1.88,.55),(1.5,.65),(1.1,.70)],[(1.88,.55),(1.92,.3),(1.925,0)]],seams=[[(0,.6),(.62,.61),(.68,.76)]],
 handles=[(.05,.845),(-.92,.86)],mirror=(.76,.82,.985),front_strips=[([(-.34,.705),(.34,.705)],'chrome',.018)],plates=(.52,.72),glow=(1.94,.66,.71,-2.05,.76,.88),spokes=6,twin=False)

cross=dict(front=2.28,back=-2.34,ax=1.36,bx=-1.33,R=.37,line=.97,bow=.09,nose=.07,lip=.62,clad=.075,mid=.52,n=5.5,
 w=[(2.28,.64),(2.265,.73),(2.22,.81),(2.12,.87),(1.94,.905),(1.5,.928),(0,.932),(-1.5,.93),(-2.0,.905),(-2.2,.86),(-2.3,.79),(-2.34,.70)],
 top=[(2.28,.78),(2.26,.85),(2.19,.915),(2.03,.965),(1.6,1.035),(1.2,1.075),(.4,1.095),(-.8,1.12),(-1.8,1.145),(-2.16,1.135),(-2.28,1.08),(-2.34,.96)],
 floor=[(2.28,.42),(2.18,.32),(1.9,.27),(0,.25),(-1.9,.29),(-2.2,.37),(-2.34,.48)],
 cabin=(1.3,-2.27),roof=[(1.3,1.08),(1.05,1.21),(.76,1.365),(.48,1.495),(.2,1.595),(-.15,1.66),(-.8,1.685),(-1.5,1.655),(-1.86,1.595),(-2.03,1.48),(-2.17,1.28),(-2.27,1.08)],
 cw=[(1.3,.76),(.8,.82),(.2,.855),(-.9,.86),(-1.7,.83),(-2.05,.79),(-2.27,.74)],
 glass=(1.0,-1.9),panes=[(.93,-.085),(-.165,-1.05),(-1.11,-1.8)],wind=(1.2,.41,.68,.60),hatch=(1.19,1.505,.64,.545),
 head=[(.46,.825),(.62,.80),(1,.86),(1,1.02),(.64,.94),(.48,.905)],headside=[(2.6,.7),(2.6,1.05),(1.70,1.03),(1.94,.87),(2.08,.7)],lens=[(.61,.872,.044),(.75,.90,.036)],back_=[(.52,.93),(1,.905),(1,1.3),(.72,1.3),(.66,1.12),(.54,1.06)],backside=[(-2.6,.8),(-2.6,1.35),(-2.12,1.35),(-1.9,1.1),(-2.1,.98),(-2.2,.8)],
 face=[([(-.43,.70),(.43,.70),(.40,.89),(-.40,.89)],'trim'),([(-.62,.36),(.62,.36),(.55,.54),(-.55,.54)],'trim'),([(.66,.47),(.80,.49),(.80,.59),(.66,.58)],'trim')],
 stern_=[([(-.7,.38),(.7,.38),(.64,.55),(-.64,.55)],'trim')],
 doors=[[(1.0,1.03),(1.0,.8),(.93,.46),(.84,.38),(-.06,.375),(-.125,.43),(-.125,1.08)],[(-.125,.39),(-.68,.385),(-.82,.5),(-.98,.78),(-1.07,1.09)],[(2.06,.66),(1.82,.64)]],
 lid=[[(2.08,.60),(1.6,.71),(1.15,.76)],[(2.08,.60),(2.12,.3),(2.13,0)]],seams=[[(0,.72),(.60,.73),(.70,.9)]],
 handles=[(.06,.99),(-.95,1.005)],mirror=(.86,.87,1.15),rails=(.05,-1.75),front_strips=[([(-.41,.845),(.41,.845)],'chrome',.02),([(-.41,.775),(.41,.775)],'chrome',.014)],plates=(.6,.8),glow=(2.12,.72,.88,-2.24,.80,1.02))

van=dict(front=2.35,back=-2.40,ax=1.42,bx=-1.42,R=.33,line=.86,bow=.13,nose=.13,
 w=[(2.35,.60),(2.335,.69),(2.29,.775),(2.19,.845),(2.0,.89),(1.5,.918),(0,.925),(-1.6,.922),(-2.08,.90),(-2.28,.85),(-2.37,.78),(-2.40,.70)],
 top=[(2.35,.66),(2.33,.725),(2.25,.79),(2.08,.86),(1.75,.945),(1.45,1.0),(.4,1.03),(-1.0,1.05),(-2.0,1.06),(-2.28,1.05),(-2.38,.98),(-2.40,.88)],
 floor=[(2.35,.34),(2.25,.24),(1.95,.2),(0,.185),(-2.0,.21),(-2.28,.29),(-2.40,.4)],
 cabin=(1.62,-2.35),roof=[(1.62,.985),(1.35,1.12),(1.05,1.275),(.75,1.42),(.45,1.545),(.12,1.64),(-.3,1.70),(-.9,1.725),(-1.6,1.71),(-2.02,1.655),(-2.17,1.54),(-2.27,1.32),(-2.35,1.03)],
 cw=[(1.62,.73),(1.1,.80),(.4,.85),(-.8,.865),(-1.7,.85),(-2.1,.82),(-2.35,.77)],taper=.8,cn=4.8,
 glass=(1.3,-2.05),panes=[(1.24,.83),(.77,-.17),(-.25,-1.2),(-1.27,-1.96)],wind=(1.5,.54,.68,.62),hatch=(1.13,1.57,.68,.60),
 head=[(.44,.70),(.60,.66),(1,.76),(1,.98),(.68,.86),(.50,.79)],headside=[(2.6,.6),(2.6,1.0),(1.72,.96),(1.98,.79),(2.12,.6)],lens=[(.60,.745,.046),(.745,.795,.038)],back_=[(.70,.78),(1,.77),(1,1.42),(.80,1.42),(.76,1.05)],backside=[(-2.7,.7),(-2.7,1.5),(-2.2,1.5),(-2.12,1.1),(-2.24,.95),(-2.24,.7)],
 face=[([(-.40,.66),(.40,.66),(.36,.745),(-.36,.745)],'trim'),([(-.58,.28),(.58,.28),(.52,.47),(-.52,.47)],'trim'),([(.64,.35),(.78,.37),(.78,.45),(.64,.44)],'trim')],
 stern_=[([(-.66,.3),(.66,.3),(.6,.43),(-.6,.43)],'trim')],
 doors=[[(.98,.97),(.97,.75),(.88,.38),(.79,.285),(-.14,.28),(-.21,.33),(-.21,1.02)],[(-.21,.3),(-.78,.29),(-.92,.4),(-1.12,.7),(-1.23,1.03)],[(2.12,.54),(1.82,.52)],[(-.25,.93),(-2.2,.945)]],
 lid=[[(2.12,.58),(1.75,.68),(1.5,.72)],[(2.12,.58),(2.16,.3),(2.17,0)]],seams=[[(0,.62),(.68,.63),(.74,.78)]],
 handles=[(-.03,.9),(-.36,.905)],mirror=(1.0,.86,1.07),rails=(.1,-1.85),front_strips=[([(-.38,.75),(.38,.75)],'chrome',.018)],plates=(.53,.76),glow=(2.15,.72,.775,-2.3,.86,.98),spokes=7,twin=False)

def bus(name):
    F,B,W,Z0,Z1=5.95,-5.95,1.26,.32,3.0; p=Part()
    ends=np.array([0,.02,.06,.12,.2,.32]); xs=sorted({round(v,3) for v in[*(F-ends),*(B+ends),*np.arange(B+.7,F-.6,.62)]},reverse=True)
    w=curve([(F,W-.26),(F-.02,W-.17),(F-.06,W-.1),(F-.12,W-.05),(F-.2,W-.018),(F-.32,W),(B+.32,W),(B+.2,W-.015),(B+.12,W-.04),(B+.06,W-.08),(B+.02,W-.13),(B,W-.2)]); t=curve([(F,Z1-.2),(F-.06,Z1-.11),(F-.2,Z1-.03),(F-.4,Z1),(B+.3,Z1),(B+.1,Z1-.05),(B,Z1-.14)])
    def bend(x,y,z): k=(y/W)**2; return x-(.16*k+.13*step(1.1,3,z))*step(F-.9,F,x)+.05*k*step(B+.7,B,x),y,z
    sh=Shell(xs,lambda x,n:section(w(x),Z0,Z0+1.2,t(x),16,13,.965,n),bend=bend)
    side=lambda s:(lambda f:f.normal.y*s>.4)
    ax,bx,R=3.25,-2.72,.48
    for s in(1,-1):
        sh.cut([(F-.5,1.22),(F-.5,2.56),(B+.35,2.56),(B+.35,1.36),(1.9,1.36),(1.9,1.22)],'xz',side(s),'trim')
        # panes; on the right side doors take three of them (one drives on the right here)
        edges=[F-.55,4.6,3.3,1.95,.6,-.75,-2.1,-3.45,-4.7,B+.42]; doors=[] if s>0 else [(F-.62,4.25),(.95,-.4),(-3.6,-4.85)]
        for a,b in zip(edges,edges[1:]):
            if any(a>q and b<p_ for p_,q in doors): continue
            sh.cut([(a-.022,1.30 if a>1.9 else 1.42),(a-.022,2.5),(b+.022,2.5),(b+.022,1.30 if a>1.9 else 1.42)],'xz',side(s),'glass')
        for a,b in doors:
            sh.cut([(a,.42),(a,2.6),(b,2.6),(b,.42)],'xz',side(s),'trim'); m=(a+b)/2
            for u,v in((a-.05,m+.03),(m-.03,b+.05)): sh.cut([(u,.52),(u,2.5),(v,2.5),(v,.52)],'xz',side(s),'glass')
        sh.cut([(F-.3,.86),(F-.3,1.02),(B+.2,1.02),(B+.2,.86)],'xz',lambda f,s=s:f.normal.y*s>.4 and f[sh.mat]==0,'band')
        sh.cut([(F+.1,.2),(F+.1,.44),(B-.1,.44),(B-.1,.2)],'xz',side(s),'trim')
        for x in(2.55,.0,-1.45,-3.35,-4.95): p.ribbon([(x,.46),(x,.85)],sh,'xz',(0,-s,0),.014,'gap')
        for q in(ax,bx):
            r=R+.09; arch=[(q+r,-.2)]+[(q+r*math.cos(t_),R+r*math.sin(t_)) for t_ in np.linspace(-.1,math.pi+.1,17)]+[(q-r,-.2)]; sh.cut(arch,'xz',lambda f,s=s:f.calc_center_median().y*s>.6,None); A_=arch[1:-1]
            for u,v in zip(A_,A_[1:]): p.quad([(u[0],s*(W-.01),u[1]),(v[0],s*(W-.01),v[1]),(v[0],s*.75,v[1]),(u[0],s*.75,u[1])][::-s],'gap'); p.tri([Vector((q,s*.75,R)),Vector((u[0],s*.75,u[1])),Vector((v[0],s*.75,v[1]))][::s],[(0,s,0)]*3,'gap')
            p.wheel((q,s*(W-.17),R),R,s,wide=.29,rim=.6,spokes=8,twin=False)
        p.box((F+.08,s*(W+.07),2.12),(.1,.17,.42),'trim'); p.box((F-.06,s*(W-.02),2.36),(.3,.05,.05),'trim')
    nose=lambda f:f.normal.x>.25; tail=lambda f:f.normal.x<-.3
    sh.cut([(-1.14,1.05),(1.14,1.05),(1.12,2.78),(-1.12,2.78)],'yz',nose,'trim'); sh.cut([(-1.10,1.12),(1.10,1.12),(1.08,2.42),(-1.08,2.42)],'yz',nose,'glass'); sh.cut([(-.8,2.48),(.8,2.48),(.78,2.72),(-.78,2.72)],'yz',nose,'gap')
    for s in(1,-1):
        sh.cut([(s*.66,.62),(s*1.12,.64),(s*1.12,.84),(s*.70,.80)],'yz',nose,'lamp')
        for y,r in((.80,.065),(.98,.065)): sh.cut([(s*(y+r*math.cos(t)),.73+r*math.sin(t)) for t in np.linspace(0,2*math.pi,10,endpoint=False)],'yz',nose,'lens')
        sh.cut([(s*.98,.75),(s*1.16,.75),(s*1.16,1.3),(s*.98,1.3)],'yz',tail,'tail')
    sh.cut([(-.9,.33),(.9,.33),(.86,.5),(-.86,.5)],'yz',nose,'trim'); sh.cut([(-.98,1.55),(.98,1.55),(.95,2.5),(-.95,2.5)],'yz',tail,'trim'); sh.cut([(-.93,1.6),(.93,1.6),(.9,2.45),(-.9,2.45)],'yz',tail,'glass'); sh.cut([(-.8,.6),(.8,.6),(.8,1.3),(-.8,1.3)],'yz',tail,'trim')
    for z,g in((.56,1),(.5,-1)): h,_=sh.on((g*9,0,z),(-g,0,0)); p.box(h+Vector((g*.015,0,0)),(.016,.52,.112),'plate')
    # cooling units and hatches on the roof
    for x,l,h in((1.6,2.5,.2),(-2.6,1.9,.16)): p.box((x,0,Z1+h/2-.02),(l,1.65,h),'paint'); p.box((x,0,Z1+h-.015),(l*.8,1.2,.03),'trim')
    sh.drop(lambda c,n:n.z<-.85 and c.z<.6); p.shell(sh,.6); o=p.mesh(name); o['lamps']=[5.75,.9,.73,-5.95,1.06,1.0]; return o

KINDS={'sedan':sedan,'hatch':hatch,'cross':cross,'van':van}
made=[car(k,d) for k,d in KINDS.items()]+[bus('bus')]
FAR=True; made+=[car(k+'_far',d) for k,d in KINDS.items()]+[bus('bus_far')]
out=A[0] if A else os.path.join(HERE,'out','cars.glb')
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=out,export_format='GLB',use_selection=True,export_extras=True,export_yup=True,export_apply=False,export_texcoords=False,export_draco_mesh_compression_enable=True,export_draco_position_quantization=12,export_draco_normal_quantization=9)
print('## cars',os.path.getsize(out)//1024,'KB',flush=True)
if len(A)>1:
    # a look at them: soft sky, paint in several colours
    s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.samples=24; s.cycles.use_denoising=True; s.render.threads_mode='FIXED'; s.render.threads=4; s.view_settings.view_transform='AgX'
    w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; nt=w.node_tree; sky=nt.nodes.new('ShaderNodeTexSky'); sky.sky_type='HOSEK_WILKIE' if 'HOSEK_WILKIE' in {i.identifier for i in sky.bl_rna.properties['sky_type'].enum_items} else sky.sky_type; nt.links.new(sky.outputs[0],nt.nodes['Background'].inputs[0]); nt.nodes['Background'].inputs[1].default_value=.8
    sun=bpy.data.objects.new('sun',bpy.data.lights.new('sun','SUN')); sun.data.energy=3; sun.data.angle=.02; sun.rotation_euler=(math.radians(40),0,math.radians(35)); s.collection.objects.link(sun)
    g=bpy.data.meshes.new('g'); g.from_pydata([(-60,-60,0),(60,-60,0),(60,60,0),(-60,60,0)],[],[(0,1,2,3)]); go=bpy.data.objects.new('g',g); s.collection.objects.link(go); gm=bpy.data.materials.new('g'); gm.use_nodes=True; gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.12,.12,.12,1); gm.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value=.9; g.materials.append(gm)
    cam=bpy.data.objects.new('c',bpy.data.cameras.new('c')); s.collection.objects.link(cam); s.camera=cam; cam.data.lens=60
    paint={'sedan':(.75,.76,.77),'hatch':(.35,.04,.05),'cross':(.06,.07,.08),'van':(.45,.47,.5),'bus':(.82,.83,.82)}
    for o in made:
        for i,m in enumerate(o.data.materials):
            if m.name=='paint' and o.name in paint: n=m.copy(); n.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(*paint[o.name],1); o.data.materials[i]=n
        o.hide_render=True
    made=[o for o in made if not o.name.endswith('_far')]
    s.render.resolution_x,s.render.resolution_y=760,430
    for o in made:
        if len(A)>2 and o.name not in A[2].split(','): continue
        o.hide_render=False; big=2.45 if o.name=='bus' else 1
        for k,(az,el,ds) in enumerate(((38,12,11),(142,16,11),(90,4,11.5))):
            a,e=math.radians(az),math.radians(el); c=Vector((0,0,.7*(1.9 if big>1 else 1))); cam.location=c+Vector((math.cos(a)*math.cos(e),-math.sin(a)*math.cos(e),math.sin(e)))*ds*big; cam.rotation_euler=(c-cam.location).to_track_quat('-Z','Y').to_euler(); s.render.filepath=f'{A[1]}-{o.name}-{k}.png'; bpy.ops.render.render(write_still=True)
        o.hide_render=True
    print('## previews',flush=True)
