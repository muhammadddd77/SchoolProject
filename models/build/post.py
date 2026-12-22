# raw bakes -> gaps filled -> denoised -> sRGB webp
# args: folder mode out.webp [cap]   reads <mode>-direct-*.npy and <mode>-indirect-*.npy
# The bounced light is soft, so it is baked at half size with many samples and cleaned on its own;
# the direct light keeps its sharp edges.
import bpy,sys,os,glob,json,math,numpy as np,time
a=sys.argv[sys.argv.index('--')+1:]; folder,mode,out=a[:3]; cap=float(a[3]) if len(a)>3 else 1e9
t0=time.time(); log=lambda *x: print('##',*x,round(time.time()-t0,1),flush=True)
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
def denoise(full):
    n=full.shape[0]
    bpy.ops.wm.read_factory_settings(use_empty=True); s=bpy.context.scene
    im=bpy.data.images.new('raw',n,n,alpha=True,float_buffer=True); im.colorspace_settings.name='Linear Rec.709'
    im.pixels.foreach_set(np.concatenate([full,np.ones((n,n,1),np.float32)],-1).astype(np.float32).ravel()); im.update()
    s.render.resolution_x=n; s.render.resolution_y=n; s.render.resolution_percentage=100
    g=bpy.data.node_groups.new('dn','CompositorNodeTree'); s.compositing_node_group=g; s.render.use_compositing=True
    g.interface.new_socket(name='Image',in_out='OUTPUT',socket_type='NodeSocketColor')
    i=g.nodes.new('CompositorNodeImage'); i.image=im; d=g.nodes.new('CompositorNodeDenoise'); o=g.nodes.new('NodeGroupOutput')
    g.links.new(i.outputs[0],d.inputs[0]); g.links.new(d.outputs[0],o.inputs[0])
    cam=bpy.data.objects.new('c',bpy.data.cameras.new('c')); s.collection.objects.link(cam); s.camera=cam; s.render.engine='BLENDER_WORKBENCH'
    s.render.image_settings.file_format='OPEN_EXR'; s.render.image_settings.color_depth='32'; tmp=out+'.exr'; s.render.filepath=tmp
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
pieces=json.load(open(os.path.join(folder,'pieces.json')))
strips=[p for p in pieces if min(p[2]-p[0],p[3]-p[1])*2048<14]
def even(v,m,sig,tol):
    # evens out the faint blotches the denoiser leaves: averages neighbours of the same piece whose
    # light differs by a few percent only, so shadows and corners stay
    n=m.shape[0]; ids=np.zeros((n,n),np.int32)
    for i,(x0,y0,x1,y1) in enumerate(pieces): ids[int(round(y0*n)):int(math.ceil(y1*n))+1,int(round(x0*n)):int(math.ceil(x1*n))+1]=i+1
    ids[m<=0]=0; g=np.log(v.mean(-1)+.004); r=int(sig*2)
    for step in(1,2):
        s=v.copy(); w=np.ones((n,n),np.float32)
        for dy in range(-r,r+1):
            for dx in range(-r,r+1):
                if (dy==0 and dx==0) or dy*dy+dx*dx>r*r: continue
                sh=(dy*step,dx*step); k=(np.roll(ids,sh,(0,1))==ids)*np.exp(-.5*((np.roll(g,sh,(0,1))-g)/tol)**2)*math.exp(-.5*(dy*dy+dx*dx)/sig**2)
                s+=np.roll(v,sh,(0,1))*k[...,None]; w+=k
        v=(s/w[...,None]).astype(np.float32); g=np.log(v.mean(-1)+.004)
    return v
def clean(kind):
    files=sorted(glob.glob(os.path.join(folder,f'{mode}-{kind}-*.npy'))); A=[np.load(f).astype(np.float32) for f in files]
    m=(A[0][...,3]>0).astype(np.float32); rgb=np.nan_to_num(np.mean([x[...,:3] for x in A],0),posinf=0,neginf=0); n=m.shape[0]
    if kind=='indirect': rgb=np.minimum(rgb,np.percentile(rgb[m>0],99.9)*1.5)
    r2,m2=dilate(rgb*m[...,None],m,6); full=fill(r2,m2); den=denoise(full)
    log(kind,n,len(files),'files, change %.3f of %.3f'%(np.abs(den-full)[m>0].mean(),full[m>0].mean()))
    den=even(np.maximum(den,0),m,*((2.2,.05) if kind=='direct' else (3,.09))); log(kind,'evened')
    # narrow strips are too small for the denoiser: smooth each along its own length
    for x0,y0,x1,y1 in strips:
        a0,b0,a1,b1=int(x0*n),int(y0*n),int(math.ceil(x1*n))+1,int(math.ceil(y1*n))+1
        w=m[b0:b1,a0:a1]; v=full[b0:b1,a0:a1]
        if w.sum()<1: continue
        h_,w_=w.shape; long=1 if w_>=h_ else 0; sl=min(max(h_,w_)/5,(7 if kind=='direct' else 20)*n/2048); ss=1.6*n/2048+.4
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
D,m=clean('direct'); I,_=clean('indirect')
while I.shape[0]<D.shape[0]: I=double(I)
v=np.maximum(D,0)+np.maximum(I,0); size=v.shape[0]
L=min(cap,float(np.percentile(v[m>0].max(1),99.8))); v=np.clip(v/L,0,1); v=np.where(v<=.0031308,v*12.92,1.055*np.power(np.maximum(v,1e-9),1/2.4)-.055)
v=np.clip(v+(np.random.default_rng(1).random(v.shape)-.5)/255,0,1)
b=bpy.data.images.new('out',size,size,alpha=False); b.colorspace_settings.name='sRGB'; b.pixels.foreach_set(np.concatenate([v,np.ones((size,size,1))],-1).astype(np.float32).ravel()); b.update()
b.file_format='WEBP'; b.filepath_raw=out; b.save(quality=94)
log('saved',os.path.basename(out),'scale L=%.4f'%L,os.path.getsize(out)//1024,'KB')
