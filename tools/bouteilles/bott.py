# Bouteilles debout, vue de face sans perspective : l'image sert de « peau » aux bouteilles 3D de l'appli.
import bpy,sys,os,math,time,json
import numpy as np
from mathutils import Vector
VIDE=bool(os.environ.get('VIDE')) # bouteilles bues : ni vin, ni bouchon, capsule coupée
out,res,spp=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); want=sys.argv[4:]; os.makedirs(out,exist_ok=True)
SH=json.load(open('vides.json' if VIDE else 'shapes.json'))  # profils extérieurs (rayon, hauteur), 1 = 10 cm
KINDS={ # forme, teinte du verre (transmise sur 1 cm), vin (couleur, densité), capsule, métal
 'rouge-bordeaux':('bordeaux',(.10,.34,.10),((.70,.014,.035),10),(.20,.010,.030),.6),
 'rouge-bourgogne':('bourgogne',(.17,.30,.06),((.66,.015,.03),10),(.16,.012,.02),.6),
 'blanc-bordeaux':('bordeaux',(.55,.74,.38),((.95,.86,.42),1.1),(.60,.44,.15),.85),
 'blanc-bourgogne':('bourgogne',(.52,.62,.20),((.95,.85,.40),1.1),(.62,.50,.22),.85),
 'blanc-flute':('flute',(.22,.60,.28),((.95,.88,.45),1.0),(.10,.22,.10),.6),
 'rose-bordeaux':('bordeaux',(.97,.98,.96),((.98,.52,.44),2.2),(.75,.50,.44),.7),
 'bulles-champenoise':('champenoise',(.10,.27,.08),((.95,.85,.45),1.0),(.75,.50,.16),.95),
 'moelleux-bordeaux':('bordeaux',(.96,.97,.93),((.98,.62,.10),2.4),(.72,.50,.18),.9),
 'autre-bourgogne':('bourgogne',(.10,.10,.10),((.6,.3,.1),6),(.03,.03,.035),.5)}
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene
S.render.engine='CYCLES'; C=S.cycles; C.device='CPU'; C.samples=spp; C.use_adaptive_sampling=True; C.adaptive_threshold=.02; C.use_denoising=True; C.denoiser='OPENIMAGEDENOISE'
C.max_bounces=24; C.transmission_bounces=24; C.glossy_bounces=8; C.caustics_refractive=True; C.caustics_reflective=False; C.blur_glossy=.3; C.sample_clamp_indirect=6
S.render.resolution_x=res; S.render.resolution_y=res*4; S.render.threads_mode='FIXED'; S.render.threads=4; S.view_settings.view_transform='Standard'
def lathe(name,prof,m,seg=128):
    n=len(prof); v=[(r*math.cos(2*math.pi*i/seg),r*math.sin(2*math.pi*i/seg),z) for i in range(seg) for r,z in prof]
    f=[(i*n+j,((i+1)%seg)*n+j,((i+1)%seg)*n+j+1,i*n+j+1) for i in range(seg) for j in range(n-1)]
    me=bpy.data.meshes.new(name); me.from_pydata(v,[],f); me.update(); ob=bpy.data.objects.new(name,me); S.collection.objects.link(ob); me.materials.append(m)
    bpy.context.view_layer.objects.active=ob; ob.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=1e-5); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT'); ob.select_set(False)
    me.shade_smooth(); return ob
def mat(name,rough,ior,trans=1.,col=(1,1,1),metal=0.,vol=None,bump=0.):
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; b=next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED'); o=next(n for n in nt.nodes if n.type=='OUTPUT_MATERIAL')
    for k,v in {'Base Color':(*col,1),'Roughness':rough,'IOR':ior,'Transmission Weight':trans,'Metallic':metal}.items(): b.inputs[k].default_value=v
    if vol: a=nt.nodes.new('ShaderNodeVolumeAbsorption'); a.inputs['Color'].default_value=(*vol[0],1); a.inputs['Density'].default_value=vol[1]; nt.links.new(a.outputs[0],o.inputs['Volume'])
    if bump:
        t=nt.nodes.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=2.6 if trans else 9; t.inputs['Detail'].default_value=2; tc=nt.nodes.new('ShaderNodeTexCoord'); nt.links.new(tc.outputs['Object'],t.inputs['Vector'])
        bn=nt.nodes.new('ShaderNodeBump'); bn.inputs['Strength'].default_value=1; bn.inputs['Distance'].default_value=bump; nt.links.new(t.outputs[0],bn.inputs['Height']); nt.links.new(bn.outputs[0],b.inputs['Normal'])
    return m
def area(loc,tgt,w,h,pw,col):
    l=bpy.data.lights.new('a','AREA'); l.shape='RECTANGLE'; l.size=w; l.size_y=h; l.energy=pw; l.color=col; ob=bpy.data.objects.new('a',l); ob.location=loc; ob.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); S.collection.objects.link(ob)
c=(0,0,1.5)
area((-3.0,-3.4,2.0),c,.9,4.6,95,(1,.93,.84))      # grande fenêtre à gauche
area((3.6,-1.6,1.7),c,.35,4.2,75,(1,.80,.60))        # filet chaud à droite
# fond de cave flou derrière : une lueur chaude décentrée, le vin s'allume sans brûler
gm=bpy.data.materials.new('fond'); gm.use_nodes=True; nt=gm.node_tree; nt.nodes.clear(); o=nt.nodes.new('ShaderNodeOutputMaterial'); em=nt.nodes.new('ShaderNodeEmission'); gr=nt.nodes.new('ShaderNodeTexGradient'); gr.gradient_type='QUADRATIC_SPHERE'; mp=nt.nodes.new('ShaderNodeMapping'); tc=nt.nodes.new('ShaderNodeTexCoord')
mp.inputs['Location'].default_value=(.12,-.06,0); mp.inputs['Scale'].default_value=(.42,.30,.3); nt.links.new(tc.outputs['Object'],mp.inputs[0]); nt.links.new(mp.outputs[0],gr.inputs[0]); mu=nt.nodes.new('ShaderNodeMath'); mu.operation='MULTIPLY_ADD'; mu.inputs[1].default_value=1.15; mu.inputs[2].default_value=.05; nt.links.new(gr.outputs[1],mu.inputs[0]); nt.links.new(mu.outputs[0],em.inputs[1]); em.inputs[0].default_value=(1,.74,.46,1); nt.links.new(em.outputs[0],o.inputs[0])
bpy.ops.mesh.primitive_plane_add(size=9,location=(0,3.4,1.6),rotation=(math.pi/2,0,0)); bpy.context.object.data.materials.append(gm)
area((0,-.6,6.5),c,2,2,60,(1,.85,.7))
W=bpy.data.worlds.new('w'); S.world=W; W.use_nodes=True; n=W.node_tree; env=n.nodes.new('ShaderNodeTexEnvironment'); env.image=bpy.data.images.load(os.path.abspath('assets/drachenfels_cellar.hdr')); bg=next(x for x in n.nodes if x.type=='BACKGROUND'); n.links.new(env.outputs[0],bg.inputs[0]); bg.inputs[1].default_value=.35
tb=mat('table',.45,1.5,0,(.10,.045,.02)); bpy.ops.mesh.primitive_plane_add(size=30,location=(0,0,-.001)); bpy.context.object.data.materials.append(tb)
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); S.collection.objects.link(co); S.camera=co; cam.type='ORTHO'; cam.ortho_scale=3.2; cam.sensor_fit='VERTICAL'; co.location=(0,-20,1.6); co.rotation_euler=(math.pi/2,0,0); cam.clip_end=100
for k,(sh,tint,(wc,wd),fo,me) in KINDS.items():
    if want and k not in want: continue
    t0=time.time(); P=SH[sh]; ext=[tuple(p) for p in P['glass']]; A=np.array(ext)
    d=np.gradient(A,axis=0); nn=np.stack([-d[:,1],d[:,0]],1); nn/=np.linalg.norm(nn,axis=1,keepdims=True)+1e-9
    inn=[(max(0,a-.032),b) for a,b in ext if b>.3]; bottom=[(0,.30),(.12,.27),(.22,.17),(.29,.09),(.325,.10),(.342,.17)]
    g=mat('verre',.0,1.5,vol=(tint,9),bump=.0016); full=2.52
    ob=lathe('b',ext+[(inn[-1][0],ext[-1][1])]+inn[::-1]+bottom[::-1],g)
    lv=[(a+.004,b) for a,b in inn if b<full]; w=mat('vin',0,1.345,vol=(wc,wd)); wi=lathe('v',[(0,.296),(.12,.266),(.22,.166),(.29,.086),(.329,.096),(.346,.17)]+lv+[(0,lv[-1][1])],w)
    if VIDE: wi.hide_render=True
    champ=sh=='champenoise'; f=mat('capsule',.30 if champ else .36,1.5,0,fo,me); nt=f.node_tree; bs=next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED')
    tc=nt.nodes.new('ShaderNodeTexCoord'); prev=None
    # plis : fins et verticaux sur l'étain, froissés sur le papier du champagne ; puis un grain satiné
    for sc,scale,dist in ([((1,1,.75),7,.030),((1,1,1.4),19,.010)] if champ else [((1,1,.05),30,.0022),((1,1,.35),11,.0035)]):
        mp=nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=sc; nt.links.new(tc.outputs['Object'],mp.inputs[0]); t=nt.nodes.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=scale; t.inputs['Detail'].default_value=3; nt.links.new(mp.outputs[0],t.inputs['Vector'])
        bn=nt.nodes.new('ShaderNodeBump'); bn.inputs['Distance'].default_value=dist; nt.links.new(t.outputs[0],bn.inputs['Height']); 
        if prev: nt.links.new(prev.outputs[0],bn.inputs['Normal'])
        prev=bn
    nt.links.new(prev.outputs[0],bs.inputs['Normal'])
    r2=nt.nodes.new('ShaderNodeTexNoise'); r2.inputs['Scale'].default_value=60; mr=nt.nodes.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value=.24; mr.inputs['To Max'].default_value=.46; nt.links.new(tc.outputs['Object'],r2.inputs['Vector']); nt.links.new(r2.outputs[0],mr.inputs[0]); nt.links.new(mr.outputs[0],bs.inputs['Roughness'])
    ca=lathe('c',[tuple(p) for p in P['foil']],f,256); F=np.array(P['foil']); ra=lambda z:float(np.interp(z,F[:,1],F[:,0])); extra=[]
    gold=mat('filet',.22,1.5,0,(.86,.60,.24) if k!='bulles-champenoise' else (.30,.02,.05),1. if not champ else .5)
    for z0,z1,e in ([(2.10,2.36,.004)] if champ else [(2.345,2.362,.0022),(2.375,2.381,.0022),(2.845,2.853,.0022)]):
        if VIDE and z1>F[-1][1]-.01: continue
        extra.append(lathe('f',[(ra(z0)+.0002,z0-.001)]+[(ra(z)+e,z) for z in np.linspace(z0,z1,8)]+[(ra(z1)+.0002,z1+.001)],gold))
    if champ: # collerette : liserés dorés
        g2=mat('or',.2,1.5,0,(.9,.64,.26),1.)
        for z in (2.115,2.335): extra.append(lathe('f',[(ra(z)+.005,z-.005),(ra(z)+.0065,z),(ra(z+.006)+.005,z+.006)],g2))
    elif not VIDE: extra.append(lathe('f',[(.1712,2.927),(.1722,2.930),(.1712,2.933)],mat('coupe',.5,1.5,0,tuple(.35*c for c in fo),me))) # ligne de découpe
    S.render.filepath=os.path.abspath(f'{out}/{k}.png'); bpy.ops.render.render(write_still=True); print('IMG',k,round(time.time()-t0,1),flush=True)
    for o in (ob,wi,ca,*extra): bpy.data.objects.remove(o)
