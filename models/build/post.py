# Raw bakes -> gaps filled -> denoised -> one light map (sRGB webp).
#   post.py -- clean <folder> <name> <pieces.json>                 <name>-direct-*.npy + <name>-indirect-*.npy -> <name>.npy
#   post.py -- borrow <folder> <name> ...                         strips that lie behind panels but for a finger's breadth take the light of the wall next to them
#   post.py -- mix <folder> <out.webp> <cap> <name>[:r:g:b] ...    adds cleaned parts, each times its gain; prints the scale for the site
# The bounced light is soft, so it is baked at half size with many samples and cleaned on its own;
# the direct light keeps its sharp edges.
import bpy,sys,os,glob,json,math,numpy as np,time
a=sys.argv[sys.argv.index('--')+1:]; job,folder=a[:2]
t0=time.time(); log=lambda *x: print('##',*x,round(time.time()-t0,1),flush=True)
if job=='mix':
    out,cap=a[2],float(a[3]); v=0; m=0
    for part in a[4:]:
        name,*g=part.split(':'); p=np.load(os.path.join(folder,name+'.npy')).astype(np.float32); v=v+p[...,:3]*(np.array(g,np.float32) if g else 1); m=np.maximum(m,p[...,3])
    size=v.shape[0]; L=min(cap,float(np.percentile(v[m>0].max(1),99.8))); v=np.clip(v/L,0,1); v=np.where(v<=.0031308,v*12.92,1.055*np.power(np.maximum(v,1e-9),1/2.4)-.055)
    v=np.clip(v+(np.random.default_rng(1).random(v.shape)-.5)/255,0,1)
    b=bpy.data.images.new('out',size,size,alpha=False); b.colorspace_settings.name='sRGB'; b.pixels.foreach_set(np.concatenate([v,np.ones((size,size,1))],-1).astype(np.float32).ravel()); b.update()
    b.file_format='WEBP'; b.filepath_raw=out; b.save(quality=94)
    log('saved',os.path.basename(out),'scale L=%.4f'%L,os.path.getsize(out)//1024,'KB'); sys.exit()
if job=='borrow':
    from mathutils.kdtree import KDTree
    files=[os.path.join(folder,n+'.npy') for n in a[2:]]; P=[np.load(f).astype(np.float32) for f in files]; m=P[0][...,3]>0; n=m.shape[0]
    ids=np.load(os.path.join(folder,'pieces.npy')).astype(np.int32); k=ids.shape[0]//n; ids=ids[k//2::k,k//2::k]
    # a few lit points in the middle of a covered strip are no measure
    c=sum((np.roll(m,(i,j),(0,1))&(np.roll(ids,(i,j),(0,1))==ids)).astype(np.uint8) for i in range(-3,4) for j in range(-3,4)); m&=(c>12)|(np.bincount(ids[m],minlength=ids.max()+1)[ids]<40)
    bpy.ops.wm.open_mainfile(filepath=os.path.join(folder,'scene.blend')); X=[];N=[];U=[]
    for o in bpy.context.scene.objects:
        if o.type!='MESH' or 'LM' not in o.data.uv_layers: continue
        me=o.data; me.calc_loop_triangles(); c=len(me.loop_triangles); W=np.array(o.matrix_world)
        co=np.empty(len(me.vertices)*3,np.float32); me.vertices.foreach_get('co',co); co=co.reshape(-1,3)@W[:3,:3].T+W[:3,3]
        uv=np.empty(len(me.loops)*2,np.float32); me.uv_layers['LM'].data.foreach_get('uv',uv); uv=uv.reshape(-1,2)
        v=np.empty(c*3,np.int32); me.loop_triangles.foreach_get('vertices',v); l=np.empty(c*3,np.int32); me.loop_triangles.foreach_get('loops',l)
        A=co[v].reshape(-1,3,3); B=uv[l].reshape(-1,3,2); nn=np.cross(A[:,1]-A[:,0],A[:,2]-A[:,0]); nn/=np.maximum(np.linalg.norm(nn,axis=1),1e-9)[:,None]
        # points on every triangle, a hand's breadth apart
        size=np.linalg.norm(A-np.roll(A,1,1),axis=2).max(1); g=np.clip(np.ceil(size/.16).astype(int),1,24)
        for q in np.unique(g):
            t=np.nonzero(g==q)[0]; w=np.array([((i+1/3)/q,(j+1/3)/q) for i in range(q) for j in range(q-i)]); w=np.concatenate([1-w.sum(1)[:,None],w],1)
            X.append(np.einsum('kc,tcx->tkx',w,A[t]).reshape(-1,3)); U.append(np.einsum('kc,tcx->tkx',w,B[t]).reshape(-1,2)); N.append(np.repeat(nn[t],len(w),0))
    X,N,U=map(np.concatenate,(X,N,U)); x=np.clip((U*n).astype(int),0,n-1); own=ids[x[:,1],x[:,0]]; live=m[x[:,1],x[:,0]]&(own>0)
    lit=m.copy() # covered places more than four texels away from the piece's own light
    for _ in range(4):
        for sh in((0,1),(1,0),(0,-1),(-1,0)): lit|=np.roll(lit,sh,(0,1))&(np.roll(ids,sh,(0,1))==ids)
    lost=(ids>0)&~lit; dead=(own>0)&lost[x[:,1],x[:,0]]
    tree=KDTree(int(live.sum())); L=np.nonzero(live)[0]
    for i,j in enumerate(L): tree.insert(X[j],i)
    tree.balance(); got={}
    for j in np.nonzero(dead)[0]:
        f=[(L[i],r) for _,i,r in tree.find_n(X[j],60) if N[L[i]]@N[j]>.9 and r<.9][:6]
        if f: q=[t for t,_ in f]; w=np.array([1/(r+.03)**2 for _,r in f]); got.setdefault(own[j],[]).append((U[j]*n,[(w[:,None]*p[x[q,1],x[q,0],:3]).sum(0)/w.sum() for p in P]))
    for i,l in got.items():
        Y,Z=np.nonzero((ids==i)&lost)
        if not len(Y): continue
        at=np.array([q for q,_ in l]); w=1/(((np.stack([Z,Y],1)[:,None]+.5-at[None])**2).sum(2)+1); w/=w.sum(1)[:,None]
        for p,c in zip(P,np.moveaxis(np.array([c for _,c in l]),1,0)):
            x0,x1,y0,y1=max(0,Z.min()-2),min(n,Z.max()+3),max(0,Y.min()-2),min(n,Y.max()+3); box=p[y0:y1,x0:x1]; free=ids[y0:y1,x0:x1]==0
            box[free&(box[...,3]<=0)]=(*c.mean(0),0); p[Y,Z,:3]=w@c
    for f,p in zip(files,P): np.save(f,p.astype(np.float16))
    log('borrowed for',len(got),'of',len(np.unique(ids[lost])),'pieces'); sys.exit()
mode,pj=a[2:4]
def fill(rgb,m):
    lv=[(rgb*m[...,None],m)]
    while lv[-1][1].shape[0]>1:
        c,w=lv[-1]; h=w.shape[0]//2
        W=w.reshape(h,2,h,2).sum((1,3)); C=c.reshape(h,2,h,2,3).sum((1,3)); k=np.maximum(W,1e-6); n=np.minimum(W,1)
        lv.append((C/k[...,None]*n[...,None],n))
    up=lv[-1][0]
    for c,w in reversed(lv[:-1]):
        u=np.repeat(np.repeat(up,2,0),2,1); u=(np.roll(u,1,0)+np.roll(u,-1,0)+np.roll(u,1,1)+np.roll(u,-1,1)+u*2)/6
        up=c+u*(1-w)[...,None]
    return up
def dilate(rgb,m,n):
    for _ in range(n):
        s=np.zeros_like(rgb); w=np.zeros_like(m)
        for dy,dx in((0,1),(1,0),(0,-1),(-1,0)):
            r=np.roll(m,(dy,dx),(0,1)); s+=np.roll(rgb,(dy,dx),(0,1))*r[...,None]; w+=r
        g=(m<=0)&(w>0); rgb=np.where(g[...,None],s/np.maximum(w,1)[...,None],rgb); m=np.where(g,1,m)
    return rgb,m
def denoise(full,own):
    # every piece of the sheet gets a colour of its own as a guide, so its neighbours do not bleed into it
    n=full.shape[0]; tint=np.random.default_rng(3).uniform(.15,.95,(int(own.max())+1,3)).astype(np.float32); tint[0]=.5
    bpy.ops.wm.read_factory_settings(use_empty=True); s=bpy.context.scene
    im=bpy.data.images.new('raw',n,n,alpha=True,float_buffer=True); im.colorspace_settings.name='Linear Rec.709'
    im.pixels.foreach_set(np.concatenate([full,np.ones((n,n,1),np.float32)],-1).astype(np.float32).ravel()); im.update()
    al=bpy.data.images.new('own',n,n,alpha=True,float_buffer=True); al.colorspace_settings.name='Linear Rec.709'
    al.pixels.foreach_set(np.concatenate([tint[own],np.ones((n,n,1),np.float32)],-1).ravel()); al.update()
    s.view_settings.view_transform='Raw'; s.render.resolution_x=s.render.resolution_y=n; s.render.resolution_percentage=100
    g=bpy.data.node_groups.new('dn','CompositorNodeTree'); s.compositing_node_group=g; s.render.use_compositing=True
    g.interface.new_socket(name='Image',in_out='OUTPUT',socket_type='NodeSocketColor')
    i=g.nodes.new('CompositorNodeImage'); i.image=im; d=g.nodes.new('CompositorNodeDenoise'); o=g.nodes.new('NodeGroupOutput')
    j=g.nodes.new('CompositorNodeImage'); j.image=al; d.inputs['Prefilter'].default_value='None'; g.links.new(j.outputs[0],d.inputs['Albedo']); g.links.new(i.outputs[0],d.inputs[0]); g.links.new(d.outputs[0],o.inputs[0])
    cam=bpy.data.objects.new('c',bpy.data.cameras.new('c')); s.collection.objects.link(cam); s.camera=cam; s.render.engine='BLENDER_WORKBENCH'
    s.render.image_settings.file_format='OPEN_EXR'; s.render.image_settings.color_depth='32'; tmp=os.path.join(folder,mode+'.exr'); s.render.filepath=tmp
    bpy.ops.render.render(write_still=True)
    e=bpy.data.images.load(tmp); q=np.empty(n*n*4,np.float32); e.pixels.foreach_get(q); os.remove(tmp)
    return q.reshape(n,n,4)[...,:3]
def blur(v,w,sig,ax):
    r=max(1,int(sig*2.5)); k=np.exp(-.5*(np.arange(-r,r+1)/sig)**2)
    def conv(z):
        z=np.moveaxis(z,ax,0); p=np.pad(z,[(r,r)]+[(0,0)]*(z.ndim-1)); res=np.zeros_like(z,dtype=np.float64)
        for j,kj in enumerate(k): res+=kj*p[j:j+z.shape[0]]
        return np.moveaxis(res,0,ax)
    return conv(v*w[...,None])/np.maximum(conv(w),1e-6)[...,None]
pieces=json.load(open(os.path.join(folder,pj))); base=os.path.join(folder,pj[:-5])
IDS=np.load(base+'.npy').astype(np.int32) if os.path.exists(base+'.npy') else None
SEAMS=np.load(os.path.join(folder,'seams.npy')) if pj=='pieces.json' else np.zeros((0,14),np.float32)
def numbers(n):
    if IDS is not None: k=IDS.shape[0]//n; return IDS[k//2::k,k//2::k].copy()
    ids=np.zeros((n,n),np.int32)
    for i,(x0,y0,x1,y1) in enumerate(pieces): ids[int(round(y0*n)):int(math.ceil(y1*n))+1,int(round(x0*n)):int(math.ceil(x1*n))+1]=i+1
    return ids
strips=[(i+1,p) for i,p in enumerate(pieces) if min(p[2]-p[0],p[3]-p[1])*2048<14]
def even(v,m,sig,tol):
    # evens out the faint blotches the denoiser leaves: averages neighbours of the same piece whose
    # light differs by a few percent only, so shadows and corners stay
    n=m.shape[0]; ids=numbers(n); ids[m<=0]=0; dark=.004*max(1e-3,float(v[m>0].mean()))/.3; g=np.log(v.mean(-1)+dark); r=int(sig*2)
    for step in(1,2):
        s=v.copy(); w=np.ones((n,n),np.float32)
        for dy in range(-r,r+1):
            for dx in range(-r,r+1):
                if (dy==0 and dx==0) or dy*dy+dx*dx>r*r: continue
                sh=(dy*step,dx*step); k=(np.roll(ids,sh,(0,1))==ids)*np.exp(-.5*((np.roll(g,sh,(0,1))-g)/tol)**2)*math.exp(-.5*(dy*dy+dx*dx)/sig**2)
                s+=np.roll(v,sh,(0,1))*k[...,None]; w+=k
        v=(s/w[...,None]).astype(np.float32); g=np.log(v.mean(-1)+dark)
    return v
def clean(kind):
    files=sorted(glob.glob(os.path.join(folder,f'{mode}-{kind}-*.npy'))); A=[np.load(f).astype(np.float32) for f in files]
    m=(A[0][...,3]>0).astype(np.float32); n=m.shape[0]
    m[np.repeat(np.repeat(hidden,n//hidden.shape[0],0),n//hidden.shape[0],1)]=0
    rgb=np.nan_to_num(np.mean([x[...,:3] for x in A],0),posinf=0,neginf=0)
    if kind=='indirect': rgb=np.minimum(rgb,np.percentile(rgb[m>0],99.9)*1.5)
    r2,m2=dilate(rgb*m[...,None],m,6); full=fill(r2,m2); own=numbers(n); den=denoise(full,own)
    log(mode,kind,n,len(files),'files, change %.3f of %.3f'%(np.abs(den-full)[m>0].mean(),full[m>0].mean()))
    den=even(np.maximum(den,0),m,*((2.2,.05) if kind=='direct' else (3,.09)))
    # narrow strips are too small for the denoiser: smooth each along its own length
    for i,(x0,y0,x1,y1) in strips:
        a0,b0,a1,b1=int(x0*n),int(y0*n),int(math.ceil(x1*n))+1,int(math.ceil(y1*n))+1
        w=m[b0:b1,a0:a1]*(own[b0:b1,a0:a1]==i); v=full[b0:b1,a0:a1]
        if w.sum()<1: continue
        h_,w_=w.shape; long=1 if w_>=h_ else 0; sl=min(max(h_,w_)/5,(9 if kind=='direct' else 24)*n/2048); ss=1.6*n/2048+.4
        if sl>.6: v=blur(v,w,sl,long)
        v=blur(v,w,ss,1-long); den[b0:b1,a0:a1]=np.where((w>0)[...,None],v,den[b0:b1,a0:a1])
    # pieces keep their own light right up to the edge
    den,k=dilate(den*m[...,None],m,4 if kind=='direct' else 3); return np.where((k>0)[...,None],den,full),m
def double(v):
    p=np.pad(v,((1,1),(1,1),(0,0)),mode='edge'); r=np.zeros((v.shape[0]*2,v.shape[1]*2,3),np.float32)
    for oy in(0,1):
        for ox in(0,1):
            sy=-1 if oy==0 else 1; sx=-1 if ox==0 else 1; c=p[1:-1,1:-1]
            y=p[1+sy:p.shape[0]-1+sy,1:-1]; x=p[1:-1,1+sx:p.shape[1]-1+sx]; d=p[1+sy:p.shape[0]-1+sy,1+sx:p.shape[1]-1+sx]
            r[oy::2,ox::2]=c*.5625+y*.1875+x*.1875+d*.0625
    return r
def level(v,m):
    """One flat wall may lie on the sheet in several pieces, each cleaned on its own: brings the two sides of every cut to the same light."""
    n=v.shape[0]; own=numbers(n); fix={}
    for s in SEAMS:
        ends=[]
        for q in(s[:7],s[7:]):
            p0,p1,c=q[1:3]*n,q[3:5]*n,q[5:7]*n; d=p1-p0; L=math.hypot(*d)
            nn=np.array((-d[1],d[0]))/max(L,1e-6); nn=nn if (c-(p0+p1)/2)@nn>0 else -nn; ends.append((int(q[0]),p0,p1,nn,L))
        L=max(ends[0][4],ends[1][4])
        if L<3: continue
        t=(np.arange(max(1,int(L/4)))+.5)/max(1,int(L/4)); S=[]; ok=np.ones(len(t),bool)
        for i,p0,p1,nn,_ in ends:
            z=np.zeros((len(t),3)); w=np.zeros(len(t))
            for far in(1.3,2.3,3.3):
                for along in(-.35,0,.35):
                    q=p0+(p1-p0)*np.clip(t+along/len(t),0,1)[:,None]+nn*far; x=np.clip(q[:,0].astype(int),0,n-1); y=np.clip(q[:,1].astype(int),0,n-1); g=(m[y,x]>0)&(own[y,x]==i); z+=v[y,x]*g[:,None]; w+=g
            ok&=w>2; S.append(z/np.maximum(w,1)[:,None])
        if not ok.any(): continue
        # a real edge of light stays: only small differences are evened
        A,B=S; big=np.abs(A-B).sum(1)/np.maximum((A+B).sum(1),1e-6); ok&=big<.3
        for (i,p0,p1,nn,_),mine,other in((ends[0],A,B),(ends[1],B,A)):
            fix.setdefault(i,[]).append(np.concatenate([(p0+(p1-p0)*t[:,None])[ok],((other-mine)/2)[ok]],1))
    done=0
    for i,l in fix.items():
        q=np.concatenate(l).astype(np.float32)
        if not len(q): continue
        x0,y0,x1,y1=pieces[i-1]; a0,b0,a1,b1=max(0,int(x0*n)-2),max(0,int(y0*n)-2),min(n,int(math.ceil(x1*n))+3),min(n,int(math.ceil(y1*n))+3)
        Y,X=np.nonzero(own[b0:b1,a0:a1]==i); Y+=b0; X+=a0; reach=22.; w0=2/(4*reach**2); C=np.zeros((len(X),3),np.float32)
        for s in range(0,len(X),20000):
            d2=(X[s:s+20000,None]+.5-q[None,:,0])**2+(Y[s:s+20000,None]+.5-q[None,:,1])**2+1; w=d2**-1.5; C[s:s+20000]=(w@q[:,2:])/(w.sum(1)+w0)[:,None]
        v[Y,X]=np.maximum(v[Y,X]+C,0); done+=1
    log('levelled',done,'pieces along',len(SEAMS),'cuts'); return v
# what lies under a picture or a board gets no bounced light at all: it must not darken the wall around it
group=mode if pj!='pieces.json' else mode.split('-')[0]+'-*' # all parts of the hall together: one part alone leaves many places dark
first=[np.load(f) for f in glob.glob(os.path.join(folder,f'{group}-indirect-*.npy'))]; cov=(first[0][...,3]>0).astype(np.float32); nil=cov*(np.max([f[...,:3].max(-1) for f in first],0)<=0)
def box(z,r):
    s=np.zeros_like(z)
    for dy in range(-r,r+1):
        for dx in range(-r,r+1): s+=np.roll(z,(dy,dx),(0,1))
    return s
hidden=(cov>0)&((nil>0)|(box(nil,2)>.4*np.maximum(box(cov,2),1))) if nil.sum()<.5*cov.sum() else np.zeros(cov.shape,bool)
if IDS is not None: # one more row of texels: they are covered in part
    own=numbers(hidden.shape[0]); h=hidden.copy()
    for sh in((0,1),(1,0),(0,-1),(-1,0)): h|=np.roll(hidden,sh,(0,1))&(np.roll(own,sh,(0,1))==own)
    left=np.bincount(own[(cov>0)&~h],minlength=own.max()+1); hidden=np.where(left[own]>3,h,hidden)&(cov>0)
D,m=clean('direct'); I,_=clean('indirect')
while I.shape[0]<D.shape[0]: I=double(I)
v=np.maximum(D,0)+np.maximum(I,0)
if len(SEAMS): v=level(level(v.astype(np.float32),m),m)
np.save(os.path.join(folder,mode+'.npy'),np.concatenate([v,m[...,None]],-1).astype(np.float16)); log('cleaned',mode)
