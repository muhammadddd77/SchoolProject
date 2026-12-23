# bakes the direct or the bounced light (no colour) into one sheet. args: scene mode direct|indirect size samples out threads seed
# scene: hall (light of common.py) or school (light of outside.py)
import sys,os,time; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
HERE=os.path.dirname(os.path.abspath(__file__)); a=sys.argv[sys.argv.index('--')+1:]
scene=a.pop(0); mode,kind,size,spp,out=a[0],a[1],int(a[2]),int(a[3]),a[4]; threads=int(a[5]); seed=int(a[6])
bpy.ops.wm.open_mainfile(filepath=os.path.join(HERE,'out','scene.blend' if scene=='hall' else 'school.blend')); s=bpy.context.scene
s.render.threads=threads
if scene=='school': import outside; bounce=lambda: outside.lights(mode,kind)
else: bounce=lambda: lights(mode)
s.cycles.samples=spp; s.cycles.seed=seed; s.cycles.use_denoising=False; s.cycles.use_adaptive_sampling=False
s.cycles.sample_clamp_indirect=3; s.cycles.sample_clamp_direct=0; s.cycles.max_bounces=6; s.cycles.diffuse_bounces=6; bounce()
im=bpy.data.images.new('LMBAKE',size,size,alpha=True,float_buffer=True); im.colorspace_settings.name='Non-Color'; im.generated_color=(0,0,0,0)
obs=[o for o in s.objects if o.type=='MESH' and 'LM' in o.data.uv_layers]
# plain diffuse stand-ins: the light only needs the average colour of a surface.
# Lamps are area lights already, so their glowing meshes stay dark here; glass lets light through.
import numpy as np
def average(m):
    b=m.node_tree.nodes.get('Principled BSDF'); i=b.inputs['Base Color'] if b else None
    if i is None: return (.7,.7,.7)
    if i.is_linked:
        im_=i.links[0].from_node.image; px=np.empty(len(im_.pixels),np.float32); im_.pixels.foreach_get(px); c=px.reshape(-1,im_.channels)[::37,:3]
        if im_.colorspace_settings.name=='sRGB' and not im_.is_float: c=np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
        return tuple(float(v) for v in c.mean(0))
    return tuple(i.default_value[:3])
for m in bpy.data.materials:
    if not m.node_tree or m.name=='glass': continue
    c=(.8,.79,.75) if m.name in('led','lamp','pane','digit') else average(m)
    if m.name in('gold','steel'): c=(.5,.5,.5)
    nt=m.node_tree; nt.nodes.clear(); o_=nt.nodes.new('ShaderNodeOutputMaterial'); d_=nt.nodes.new('ShaderNodeBsdfDiffuse'); d_.inputs['Color'].default_value=(*c,1); nt.links.new(d_.outputs[0],o_.inputs[0])
    m.use_backface_culling=False
for o in s.objects:
    if o.type=='MESH' and o.name.endswith('glass'): o.hide_render=True
bpy.ops.object.select_all(action='DESELECT')
done=set()
for o in obs:
    o.select_set(True); o.data.uv_layers.active=o.data.uv_layers['LM']
    for m in o.data.materials:
        if m.name in done: continue
        done.add(m.name); n=m.node_tree.nodes.new('ShaderNodeTexImage'); n.image=im
        for x in m.node_tree.nodes: x.select=False
        n.select=True; m.node_tree.nodes.active=n
bpy.context.view_layer.objects.active=obs[0]
bpy.ops.object.join(); o=bpy.context.view_layer.objects.active; o.data.uv_layers.active=o.data.uv_layers['LM']; o.data.uv_layers['UVMap'].active_render=True
print('## joined',[u.name for u in o.data.uv_layers],len(o.data.materials),'materials',len(o.data.polygons),'faces',flush=True)
b=s.render.bake; b.use_pass_direct=kind=='direct'; b.use_pass_indirect=kind=='indirect'; b.use_pass_color=False; b.margin=0; b.use_clear=True
t=time.time(); bpy.ops.object.bake(type='DIFFUSE',pass_filter={kind.upper()},use_clear=True,margin=0)
import numpy as np
p=np.empty(size*size*4,np.float32); im.pixels.foreach_get(p); np.save(out,p.reshape(size,size,4).astype(np.float16))
q=p.reshape(-1,4); m=q[:,3]>0
print('## baked',scene,mode,kind,round(time.time()-t),'s cover %.2f mean %.3f p50 %.3f p99 %.3f max %.2f'%(m.mean(),q[m,:3].mean(),*np.percentile(q[m,:3].max(1),[50,99]),q[m,:3].max()),flush=True)
