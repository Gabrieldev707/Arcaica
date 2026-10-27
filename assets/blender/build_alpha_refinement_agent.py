"""Canonical Agent detailing; meshes/rig retained. CPU export only."""
import sys
sys.dont_write_bytecode=True
import ast,pathlib,hashlib,json,math,bpy
ROOT=pathlib.Path(__file__).resolve().parents[2]
OUT=ROOT/'review/alpha-refinement/agents';OUT.mkdir(parents=True,exist_ok=True)
source=ROOT/'assets/blender/build_arcadia_assets.py';library=[]
for node in ast.parse(source.read_text(encoding='utf-8-sig')).body:
    if isinstance(node,ast.Expr) and isinstance(node.value,ast.Call) and ast.unparse(node.value.func)=='sys.path.insert':break
    library.append(node)
api={'__file__':str(source),'__name__':'canonical_detail_helpers'}
exec(compile(ast.Module(body=library,type_ignores=[]),str(source),'exec'),api)
base=ROOT/'assets/blender/agent-canonical.blend';glb=ROOT/'public/assets/arcadia/agent-canonical.glb'
hashes={str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in (base,glb)}
bpy.ops.wm.open_mainfile(filepath=str(base));bpy.context.scene.frame_set(1)
root=bpy.data.objects['AgentRoot'];head=bpy.data.objects['HeadPivot'];originals=set(bpy.data.objects)
mat=api['mat'];torus=api['torus'];tube=api['tube'];lathe=api['lathe'];cube=api['cube'];cylinder=api['cylinder']
# Source-metre details are only millimetres across. Keep smooth normals while
# avoiding original helper's 64x8 subdivisions on every tiny trim.
def torus(name,pos,radius,thickness,material,parent,vertical=False):
    bpy.ops.mesh.primitive_torus_add(major_radius=radius,minor_radius=thickness,major_segments=32,minor_segments=6,location=api['xyz'](pos),rotation=(math.pi/2,0,0) if vertical else (0,0,0))
    return api['smooth'](api['parent'](bpy.context.object,name,material,parent))
metal=mat('AgentMachined','#647887',.27,.78);p=metal.node_tree.nodes.get('Principled BSDF');p.inputs['Coat Weight'].default_value=.10;p.inputs['Coat Roughness'].default_value=.22
graphite=mat('AgentGasket','#09121b',.40,.04);polished=mat('AgentOpticalRim','#29485d',.19,.70)
shell=bpy.data.materials['Shell'];led=bpy.data.materials['PresenceLED']
shell.node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value=.26
# Compact layered mechanical underside, within the original footprint.
lathe('Nozzle lower housing',[(-.002,0),(-.002,.013),(-.001,.018),(.002,.022),(.006,.024),(.009,.023),(.011,.019),(.011,0)],metal,root,48)
lathe('Nozzle dark throat',[(-.0026,.003),(-.0026,.012),(-.0017,.014),(.001,.014),(.002,.011)],graphite,root,40)
torus('Nozzle controlled optical lip',(0,-.0022,0),.013,.0014,led,root)
torus('Lowerbody machined service reveal',(0,.021,0),.028,.0014,metal,root)
torus('Lowerbody recessed gasket',(0,.014,0),.027,.0010,graphite,root)
for i in range(8):
    a=i*math.tau/8
    obj=cube('Nozzle radial service relief',(math.sin(a)*.020,.004,math.cos(a)*.020),(.0028,.004,.004),graphite,root,.0007);obj.rotation_euler.z=-a
for y,r in ((.105,.027),(.111,.025)):torus('Neck machined collar',(0,y,0),r,.0013,metal,root)
torus('Neck elastomer isolation',(0,.108,0),.026,.0010,graphite,root)
for sign,label in ((-1,'Left'),(1,'Right')):
    pivot=bpy.data.objects['Flipper'+label];o=torus('Flipper service bearing',(0,0,0),.0135,.0012,metal,pivot,True)
    o.rotation_euler=(0,math.pi/2,0);o.location=api['xyz']((sign*.010,0,0))
# Conforming split outer visor trim, no interference with controlled eyes.
def visor(x,y):return math.sqrt(max(0,1-(x/.096)**2-((y-.195)/.085)**2))*.079+.002
for start,end in ((.07,math.pi-.07),(math.pi+.07,math.tau-.07)):
    points=[]
    for i in range(49):
        a=start+(end-start)*i/48;x=math.cos(a)*.0785;y=.194+math.sin(a)*.0608;points.append((x,y,visor(x,y)+.0006))
    tube('Visor stepped optical rim',points,.0011,polished,head)
for sign in (-1,1):
    o=torus('Lateral status bezel',(sign*.102,.193,0),.0172,.00125,metal,head,True);o.rotation_euler=(0,math.pi/2,0)
cube('Rear head service clasp',(0,.178,-.080),(.014,.013,.003),graphite,head,.002)
for x in (-.0045,.0045):
    o=cylinder('Rear captive fastener',(x,.178,-.082),.0011,.0011,metal,head,vertices=12);o.rotation_euler.x=math.pi/2
added=[o for o in bpy.data.objects if o not in originals and o.type=='MESH'];batches={}
for o in added:batches.setdefault((o.data.materials[0].name,o.parent.name),[]).append(o)
for (name,parent),objects in batches.items():
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:o.select_set(True)
    bpy.context.view_layer.objects.active=objects[0];bpy.ops.object.join();bpy.context.object.name='Refined_'+name+'_'+parent
root['refinement']='alpha-refinement-agent';root['visualOnly']=True
bpy.context.scene.frame_set(1);bpy.context.view_layer.update();bpy.context.preferences.filepaths.save_version=0
target_blend=ROOT/'assets/blender/alpha-refinement-agent.blend';bpy.ops.wm.save_as_mainfile(filepath=str(target_blend))
target=ROOT/'public/assets/arcadia/alpha-refinement-agent.glb'
bpy.ops.export_scene.gltf(filepath=str(target),export_format='GLB',export_yup=True,export_animations=True,export_animation_mode='SCENE',export_apply=True,export_extras=True,export_cameras=False,export_lights=False,export_force_sampling=True)
assert all(hashlib.sha256((ROOT/path).read_bytes()).hexdigest()==h for path,h in hashes.items())
metadata={'asset':'alpha-refinement-agent','source':str(target_blend.relative_to(ROOT)),'glb':str(target.relative_to(ROOT)),'sourceHashes':hashes,'baseObjectsPreserved':len(originals),'detailBatches':len(batches),'bytes':target.stat().st_size,'pivots':[root.name,head.name,'FlipperLeft','FlipperRight'],'faces':[o.name for o in bpy.data.objects if o.name.startswith('Face_')],'actions':[a.name for a in bpy.data.actions]}
(OUT/'asset-export.json').write_text(json.dumps(metadata,indent=2),encoding='utf-8');print('REFINED_AGENT_EXPORT',json.dumps(metadata),flush=True)
