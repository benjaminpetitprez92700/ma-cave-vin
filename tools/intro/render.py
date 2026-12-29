import bpy,sys,os,numpy as np,math,time; from mathutils import Vector,noise; sys.path.insert(0,'.')
from prof import smooth
D,frames,res,spp,out=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]),sys.argv[5]; CM=.01; NF=110
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; os.makedirs(out,exist_ok=True)
S.render.engine='CYCLES'; C=S.cycles; C.device='CPU'; C.samples=spp; C.use_adaptive_sampling=True; C.adaptive_threshold=.04; C.use_denoising=True; C.denoiser='OPENIMAGEDENOISE'
C.max_bounces=14; C.transmission_bounces=14; C.glossy_bounces=5; C.diffuse_bounces=3; C.volume_bounces=0; C.transparent_max_bounces=12; C.caustics_reflective=False; C.caustics_refractive=True; C.blur_glossy=.6; C.sample_clamp_indirect=4; C.sample_clamp_direct=20
S.render.resolution_x=720; S.render.resolution_y=1280; S.render.resolution_percentage=res; S.render.threads_mode='FIXED'; S.render.threads=4; S.render.use_persistent_data=True
S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - Medium High Contrast'; S.view_settings.exposure=.5
def mat(name,**k):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    for a,v in k.items(): b.inputs[a.replace('_',' ')].default_value=v
    return m,b
glass,_=mat('verre',Base_Color=(1,1,1,1),Roughness=0,IOR=1.5,**{'Transmission Weight':1})
wine,wb=mat('vin',Base_Color=(1,1,1,1),Roughness=0,IOR=1.345,**{'Transmission Weight':1})
nt=wine.node_tree; ab=nt.nodes.new('ShaderNodeVolumeAbsorption'); ab.inputs['Color'].default_value=(.80,.030,.055,1); ab.inputs['Density'].default_value=150; nt.links.new(ab.outputs[0],next(n for n in nt.nodes if n.type=='OUTPUT_MATERIAL').inputs['Volume'])
dark,_=mat('bouteille',Base_Color=(.012,.028,.012,1),Roughness=.04,IOR=1.5,**{'Coat Weight':1.,'Coat Roughness':.02})
foil,_=mat('capsule',Base_Color=(.16,.012,.03,1),Roughness=.32,Metallic=.75)
def lathe(name,prof,m,seg=160,smoothit=True):
    n=len(prof); v=[(r*math.cos(2*math.pi*i/seg)*CM,r*math.sin(2*math.pi*i/seg)*CM,z*CM) for i in range(seg) for r,z in prof]
    f=[(i*n+j,((i+1)%seg)*n+j,((i+1)%seg)*n+j+1,i*n+j+1) for i in range(seg) for j in range(n-1)]
    me=bpy.data.meshes.new(name); me.from_pydata(v,[],f); me.update(); ob=bpy.data.objects.new(name,me); S.collection.objects.link(ob); ob.data.materials.append(m)
    bpy.context.view_layer.objects.active=ob; ob.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=1e-6); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT'); ob.select_set(False)
    if smoothit: me.shade_smooth()
    return ob
# verre : intérieur (monte), bord arrondi, extérieur (descend), jambe, pied
P=smooth(130); P[0]=[0,9.3]; inn=[tuple(x) for x in P]; d=np.gradient(P,axis=0); nn=np.stack([d[:,1],-d[:,0]],1); nn/=np.linalg.norm(nn,axis=1,keepdims=True); th=np.interp(P[:,1],[9.3,11,20],[.30,.13,.09])
o_=[(float(a),float(b)) for a,b in (P+nn*th[:,None])[::-1] if a>.42 and b>8.9]; rim=[(3.27+.045+.05*math.cos(t),20+.05*math.sin(t)) for t in np.linspace(math.pi*.9,.1,7)]
stem=[(.40,8.75),(.36,8.2),(.34,7),(.33,5),(.34,3),(.38,1.7),(.55,1.05),(1.0,.68),(1.8,.42),(2.8,.26),(3.55,.2),(3.68,.14),(3.66,.06),(3.5,.03),(0,.03)]
lathe('verre',inn+rim+o_+stem,glass)
# bouteille qui verse
bp=[(0,0),(3.4,0),(3.7,.3),(3.75,1),(3.75,18.5),(3.6,19.6),(3.0,20.8),(2.1,22),(1.6,23),(1.45,24.5),(1.42,29.0),(1.52,29.05),(1.55,29.7),(1.42,29.9),(1.0,29.95),(.92,29.6),(.9,27)]
bot=lathe('versee',bp,dark); cap=lathe('caps',[(1.47,24.6),(1.47,28.9)],foil); cap.parent=bot
lab,_=mat('etiq',Base_Color=(.78,.72,.6,1),Roughness=.7); la=lathe('et',[(3.77,6),(3.77,15)],lab); la.parent=bot
# décor
def load(a,names):
    with bpy.data.libraries.load(f'assets/{a}/{a}.blend') as (f,t): t.objects=[x for x in f.objects if x in names]
    for ob in t.objects: S.collection.objects.link(ob)
    return t.objects
bar=load('wine_barrel_01',['wine_barrel_01','wine_barrel_01_Lid','wine_barrel_01_base','wine_barrel_01_bung'])
root=bpy.data.objects.new('t',None); S.collection.objects.link(root)
for ob in bar: ob.parent=root
bpy.context.view_layer.update(); top=max((ob.matrix_world@Vector(c)).z for ob in bar for c in ob.bound_box); lid=[ob for ob in bar if 'Lid' in ob.name][0]; lz=max((lid.matrix_world@v.co).z for v in lid.data.vertices)
print('top',top,'lid',lz); root.location=(.02,.10,-lz)
for i,(x,y,z,rz) in enumerate([(-.78,1.75,-.45,.12),(.12,1.9,-.45,-.05),(1.0,1.7,-.45,.1),(-.33,1.85,.22,.04),(.6,1.85,.22,-.1)]):
    e=bpy.data.objects.new('e',None); S.collection.objects.link(e); e.location=(x,y,z); e.rotation_euler=(math.pi/2,0,rz)
    for ob in bar: c=ob.copy(); c.parent=e; S.collection.objects.link(c)
can=load('brass_candleholders',['brass_candleholder_02','brass_candleholder_01']); 
c2=[o for o in can if o.name.endswith('02')][0]; c1=[o for o in can if o.name.endswith('01')][0]; c2.location=(-.125,.20,0); c2.rotation_euler=(0,0,.35); c1.location=(.17,.33,0)
wb_=load('wine_bottles_01',['wine_bottles_01_bordeaux'])[0]; wb_.location=(.105,.17,0); wb_.rotation_euler=(0,0,-1.0)
flames=[]
for ob in (c1,c2):
    i=[k for k,m in enumerate(ob.data.materials) if 'flame' in m.name]
    vs=[ob.data.vertices[v].co.copy() for p in ob.data.polygons if p.material_index in i for v in p.vertices]
    bpy.context.view_layer.update(); gs=[]
    for v in vs:
        w=ob.matrix_world@v
        for g in gs:
            if (Vector((g[0].x,g[0].y,0))-Vector((w.x,w.y,0))).length<.025: g.append(w); break
        else: gs.append([w])
    for g in gs: c=sum(g,Vector())/len(g); flames.append(c)
print('flammes',[tuple(round(x,3) for x in f) for f in flames])
for m in bpy.data.materials:
    if 'flame' in m.name and m.use_nodes:
        for n in m.node_tree.nodes:
            if n.type=='EMISSION': n.inputs['Strength'].default_value=40
            if n.type=='BSDF_PRINCIPLED': n.inputs['Emission Strength'].default_value=max(12,n.inputs['Emission Strength'].default_value)
L=[]
for f in flames:
    l=bpy.data.lights.new('f','POINT'); l.color=(1,.50,.20); l.shadow_soft_size=.012; ob=bpy.data.objects.new('f',l); ob.location=f; S.collection.objects.link(ob); L.append(l); ob.visible_camera=False
def area(loc,tgt,size,pw,col):
    l=bpy.data.lights.new('a','AREA'); l.size=size; l.energy=pw; l.color=col; ob=bpy.data.objects.new('a',l); ob.location=loc; ob.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); S.collection.objects.link(ob); ob.visible_camera=False; return ob
area((.55,.45,.55),(0,0,.12),.28,5.5,(1,.80,.60)); area((-.7,-.25,.5),(0,0,.12),.5,2.2,(1,.72,.5)); area((0,1.0,1.1),(0,1.8,.0),.8,14,(1,.62,.34))
W=bpy.data.worlds.new('w'); S.world=W; W.use_nodes=True; n=W.node_tree; env=n.nodes.new('ShaderNodeTexEnvironment'); env.image=bpy.data.images.load(os.path.abspath('assets/castle_zavelstein_cellar.hdr')); mp=n.nodes.new('ShaderNodeMapping'); tc=n.nodes.new('ShaderNodeTexCoord'); n.links.new(tc.outputs['Generated'],mp.inputs[0]); n.links.new(mp.outputs[0],env.inputs[0]); mp.inputs['Rotation'].default_value=(0,0,math.radians(float(os.environ.get('ROT','0')))); bg=n.nodes['Background']; n.links.new(env.outputs[0],bg.inputs[0]); bg.inputs[1].default_value=.22
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); S.collection.objects.link(co); S.camera=co; cam.sensor_fit='VERTICAL'; cam.sensor_height=36; cam.lens=52; cam.dof.use_dof=True; cam.dof.aperture_fstop=3.2; cam.dof.aperture_blades=0
ez=lambda t: t*t*t*(t*(6*t-15)+10)
liq=None; dep=None
for f in ([int(x) for x in frames.split(',')] if ',' in frames or '-' not in frames else range(*[int(a)+i for i,a in enumerate(frames.split('-'))])):
    fn=f'{out}/{f:03d}.png'
    if os.path.exists(fn): continue
    t0=time.time(); z=np.load(f'{D}/s/{f:03d}.npz'); v=z['v']*CM; t=z['t']; me=bpy.data.meshes.new('vin'); me.vertices.add(len(v)); me.vertices.foreach_set('co',v.ravel()); me.loops.add(len(t)*3); me.loops.foreach_set('vertex_index',t.ravel()); me.polygons.add(len(t)); me.polygons.foreach_set('loop_start',np.arange(0,len(t)*3,3,dtype='i')); me.update(calc_edges=True); me.shade_smooth(); me.materials.append(wine)
    if liq: old=liq.data; liq.data=me; bpy.data.meshes.remove(old)
    else: liq=bpy.data.objects.new('vin',me); S.collection.objects.link(liq)
    # bouteille : goulot au-dessus du verre, puis elle se relève et sort
    u=ez(min(1,max(0,(f-56)/34))); tilt=math.radians(112-46*u); mouth=Vector((2.15+9*u,0,26.1+14*u))*CM; bot.rotation_euler=(0,-tilt,0); ax=bot.rotation_euler.to_matrix()@Vector((0,0,29.8*CM)); bot.location=mouth-ax
    for i,l in enumerate(L): l.energy=.95*(1+.16*noise.noise(Vector((f*.13,i*7.3,0)))+.07*noise.noise(Vector((f*.47,i*3.1,5))))
    k=ez((f-1)/(NF-1)); dist=.40+.36*k; az=math.radians(-13+13*k); h=.155+.075*k; tgt=Vector((0,0,.148+.012*k)); co.location=tgt+Vector((math.sin(az)*dist,-math.cos(az)*dist,h-tgt.z)); co.rotation_euler=(tgt-co.location).to_track_quat('-Z','Y').to_euler(); cam.dof.focus_distance=(Vector((0,-.025,.13))-co.location).length
    if os.environ.get('PATCH'):
        from bpy_extras.object_utils import world_to_camera_view as wc
        bpy.context.view_layer.update(); lip=mouth+Vector((.002,0,-.008)); ax2=bot.rotation_euler.to_matrix()@Vector((0,0,1)); q=[wc(S,co,lip+Vector(o)) for o in ((-.017,0,-.024),(.012,0,.018),(-.017,0,.02),(.012,0,-.024))]
        x0,x1=[max(0,min(1,g(p.x for p in q))) for g in (min,max)]; y0,y1=[max(0,min(1,g(p.y for p in q))) for g in (min,max)]; S.render.use_border=True; S.render.use_crop_to_border=False; S.render.film_transparent=False
        S.render.border_min_x,S.render.border_max_x,S.render.border_min_y,S.render.border_max_y=x0,x1,y0,y1; open(f'{out}/{f:03d}.txt','w').write(f'{x0} {x1} {y0} {y1}'); S.render.image_settings.color_mode='RGBA'
        if x1-x0<.01 or y1-y0<.01: continue
    S.render.filepath=os.path.abspath(fn); bpy.ops.render.render(write_still=True); print('IMG',f,round(time.time()-t0,1),flush=True)
