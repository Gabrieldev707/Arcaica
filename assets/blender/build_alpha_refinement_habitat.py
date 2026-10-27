"""Versioned technical bay and enlarged energy frame; source assets read-only.
Metres; local Blender geometry, glTF Y-up. No concept art or external service.
"""
import ast, pathlib, sys, math, json, bpy
from mathutils import Matrix
sys.dont_write_bytecode=True
ROOT=pathlib.Path(__file__).resolve().parents[2]
source=ROOT/'assets/blender/build_arcadia_assets.py'
tree=ast.parse(source.read_text(encoding='utf-8-sig'));nodes=[]
for node in tree.body:
    if isinstance(node,ast.Expr) and isinstance(node.value,ast.Call) and ast.unparse(node.value.func)=='sys.path.insert':break
    nodes.append(node)
api={'__file__':str(source),'__name__':'refinement_helpers'}
exec(compile(ast.Module(body=nodes,type_ignores=[]),str(source),'exec'),api)
globals().update({k:api[k] for k in ('reset','empty','mat','cube','tube','cylinder','torus','lathe','curved_band')})
OUT=ROOT/'public/assets/arcadia';SRC=ROOT/'assets/blender';REPORT=ROOT/'review/alpha-refinement/architecture';REPORT.mkdir(parents=True,exist_ok=True)
records=[]
def finish(name):
    bpy.context.view_layer.update()
    groups={}
    for o in list(bpy.context.scene.objects):
        if o.type!='MESH':continue
        transform=o.matrix_world.copy();o.parent=None;o.data.transform(transform);o.matrix_world=Matrix.Identity(4)
        # Imported material arrays remain valid; new props batch by one material.
        if len(o.data.materials)==1:groups.setdefault(o.data.materials[0].name,[]).append(o)
    for objects in groups.values():
        if len(objects)<2:continue
        bpy.ops.object.select_all(action='DESELECT')
        for o in objects:o.select_set(True)
        bpy.context.view_layer.objects.active=objects[0];bpy.ops.object.join()
    bpy.ops.wm.save_as_mainfile(filepath=str(SRC/(name+'.blend')))
    bpy.ops.export_scene.gltf(filepath=str(OUT/(name+'.glb')),export_format='GLB',export_yup=True,export_animations=False)
    records.append({'name':name,'sourceMetres':True,'meshObjects':len([o for o in bpy.context.scene.objects if o.type=='MESH']),'materials':len([m for m in bpy.data.materials if m.users]),'bytes':(OUT/(name+'.glb')).stat().st_size})
def palette():
    return {'shell':mat('BaySatinShell','#bac9d1',.35,.02),'metal':mat('BayMachinedMetal','#697e8b',.27,.78),'dark':mat('BayGraphite','#10232e',.60,.18),'floor':mat('BayTechnicalFloor','#263e4a',.48,.22),'led':mat('AlphaFinishBayCyan','#159bea',.25,0,1.2),'warm':mat('AlphaFinishBayWarm','#e9bf94',.37,0,.7),'rubber':mat('BayCableGasket','#10191e',.86,0)}

reset();m=palette();root=empty('Agent Technical Bay')
# Background wraps the preview without obstructing a full orbit.
cylinder('Technical bay continuous floor',(0,-.035,0),6.8,.065,m['floor'],root,vertices=96)
for a in [i*math.tau/12 for i in range(12)]:
    tube('Flush radial deck seam',[(math.sin(a)*1.36,.003,math.cos(a)*1.36),(math.sin(a)*6.0,.003,math.cos(a)*6.0)],.006,m['rubber'],root)
for r in (1.38,3.75,5.8):torus('Recessed deck guide',(0,.004,0),r,.009,m['led'] if r==1.38 else m['metal'],root)
curved_band('Enclosing technical bulkhead',5.6,.05,3.85,m['dark'],root)
for a in (-1.18,-.66,0,.66,1.18):
    x,z=math.sin(a)*5.15,-math.cos(a)*5.15
    g=empty('Equipment wall segment',root,(x,0,z));g.rotation_euler.z=-a
    cube('Chamfered bulkhead liner',(0,1.92,0),(2.10,3.70,.16),m['shell'],g,.10)
    cube('Inset inactive service bay',(0,1.72,.13),(1.38,2.63,.065),m['dark'],g,.12)
    for side in (-1,1):
        cube('Machined vertical rail',(side*.83,1.75,.17),(.10,2.84,.095),m['metal'],g,.025)
        cube('Service light strip',(side*.775,1.75,.225),(.021,2.65,.012),m['led'],g,.005)
    cube('Service bay shelf',(0,.54,.40),(1.40,.12,.62),m['metal'],g,.05)
    for y in (.95,1.2,2.55):cube('Service bay diagnostic reveal',(0,y,.18),(.93,.035,.025),m['metal'],g,.005)
    tube('Insulated upper service loop',[(-.63,3.24,.16),(-.43,3.46,.23),(.43,3.46,.23),(.63,3.24,.16)],.027,m['rubber'],g)
# Two flanking service gantries, behind the hero silhouette.
for sign in (-1,1):
    x=sign*2.35
    cube('Rounded maintenance pier',(x,1.62,-1.15),(.34,3.15,.42),m['shell'],root,.12)
    tube('Polished structural coolant feed',[(x,.20,-.90),(x,2.65,-.90),(sign*1.68,3.0,-.9)],.047,m['metal'],root)
    cube('Gantry integrated luminaire',(x,2.67,-.88),(.032,.73,.015),m['warm'],root,.005)
    cube('Maintenance diagnostic workstation',(x,.93,.12),(.83,.17,.57),m['metal'],root,.065)
    cube('Inset diagnostics glass',(x,1.16,-.04),(.65,.28,.05),m['dark'],root,.03)
    for i in range(4):cube('Diagnostic status ticks',(x-.21+i*.14,1.16,0),(.045,.12+(i%2)*.04,.01),m['led'],root,.003)
finish('alpha-refinement-agent-bay')

reset();bpy.ops.import_scene.gltf(filepath=str(OUT/'alpha-final-nucleus-frame.glb'))
bpy.context.view_layer.update()
# Bake a deliberate 1.16 radial / 1.24 vertical enlargement into a derivative.
for o in list(bpy.context.scene.objects):
    if o.type!='MESH':continue
    transform=Matrix.Diagonal((1.16,1.16,1.24,1.0))@o.matrix_world.copy()
    o.parent=None;o.data.transform(transform);o.matrix_world=Matrix.Identity(4)
m=palette();root=empty('Nucleus reinforcement')
lathe('Deep machined reactor foot',[(.07,1.92),(.12,1.95),(.23,1.92),(.31,1.71),(.39,1.62)],m['metal'],root,64)
for a in [i*math.tau/6 for i in range(6)]:
    g=empty('Radial reactor support',root);g.rotation_euler.z=a
    tube('Base energy coupling',[(0,.17,1.87),(0,.35,1.46),(0,.50,1.05)],.055,m['shell'],g)
    cube('Integrated service socket',(0,.20,1.82),(.24,.12,.10),m['dark'],g,.025)
    cube('Coupling live optical slot',(0,.24,1.885),(.15,.024,.012),m['led'],g,.005)
for y,r in ((.39,1.63),(4.31,1.18)):torus('Reactor collar fine reveal',(0,y,0),r,.018,m['metal'],root)
finish('alpha-refinement-nucleus-frame')
(REPORT/'assets.json').write_text(json.dumps(records,indent=2))
