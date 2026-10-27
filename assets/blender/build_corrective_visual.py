"""Additive visual-only derivatives. Approved assets and functional topology untouched."""
import ast, pathlib, sys, math, json, bpy
from mathutils import Matrix
sys.dont_write_bytecode = True
ROOT=pathlib.Path(__file__).resolve().parents[2]
source=ROOT/'assets/blender/build_arcadia_assets.py'
nodes=[]
for n in ast.parse(source.read_text(encoding='utf-8-sig')).body:
    if isinstance(n,ast.Expr) and isinstance(n.value,ast.Call) and ast.unparse(n.value.func)=='sys.path.insert': break
    nodes.append(n)
api={'__file__':str(source),'__name__':'corrective_helpers'}
exec(compile(ast.Module(body=nodes,type_ignores=[]),str(source),'exec'),api)
globals().update({k:api[k] for k in ('reset','empty','mat','cube','tube','cylinder','torus','lathe')})
stage=ROOT/'review/corrective-visual/assets';stage.mkdir(parents=True,exist_ok=True)
api.update(OUT=stage,SRC=stage)
records=[]
def finish(name,animated=False):
    bpy.context.scene.frame_set(1);bpy.context.view_layer.update()
    # Batch additions by material AND semantic parent, preserving articulated rigs.
    batches={}
    for o in bpy.context.scene.objects:
        if o.type=='MESH' and o.name.startswith('Corrective_'):
            for modifier in list(o.modifiers):
                bpy.context.view_layer.objects.active=o
                bpy.ops.object.modifier_apply(modifier=modifier.name)
            batches.setdefault((o.data.materials[0].name,o.parent.name if o.parent else ''),[]).append(o)
    for objects in batches.values():
        if len(objects)<2:continue
        bpy.ops.object.select_all(action='DESELECT')
        for o in objects:o.select_set(True)
        bpy.context.view_layer.objects.active=objects[0];bpy.ops.object.join()
    bpy.context.preferences.filepaths.save_version=0
    blend=ROOT/'assets/blender'/('corrective-'+name+'.blend')
    glb=ROOT/'public/assets/arcadia'/('corrective-'+name+'.glb')
    bpy.ops.wm.save_as_mainfile(filepath=str(blend))
    bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',export_yup=True,export_apply=True,export_extras=True,export_animations=animated,export_animation_mode='SCENE',export_force_sampling=True,export_cameras=False,export_lights=False)
    records.append({'asset':'corrective-'+name,'bytes':glb.stat().st_size})

# Regenerate the approved Command kit, retaining two strategy seats and side
# operator seats. The entry and east/west circulation open up around the table.
sys.path.insert(0,str(ROOT/'assets/blender'))
import finish_habitat
original_chair=finish_habitat.chair
original_export=api['export']
retained=[]
def spaced_chair(name,x,z,a,m,par):
    if name.startswith('Strategy chair') and name not in ('Strategy chair 2','Strategy chair 5'):return
    if name=='Front operator chair':return
    retained.append(name)
    return original_chair(name,x,z,a,m,par)
def command_export(name,reference):
    assert name=='room-command'
    original_export(name,reference)
    for ext in ('blend','glb'):
        old=stage/(name+'.'+ext)
        target=ROOT/('assets/blender' if ext=='blend' else 'public/assets/arcadia')/('corrective-command.'+ext)
        import shutil
        shutil.copy2(old,target)
    records.append({'asset':'corrective-command','chairs':retained,'bytes':(ROOT/'public/assets/arcadia/corrective-command.glb').stat().st_size})
finish_habitat.chair=spaced_chair;api['export']=command_export
finish_habitat.build_command(api)
finish_habitat.chair=original_chair

# Technical bay keeps its metre envelope. Deep recesses, structural crossmembers
# and service modules replace an undifferentiated wall of white lockers.
reset();m={'shell':mat('BaySatinShell','#829ba9',.43,.03),'metal':mat('BayMachinedMetal','#506978',.30,.76),'dark':mat('BayGraphite','#13232d',.63,.10),'floor':mat('BayTechnicalFloor','#3a505b',.52,.15),'led':mat('AlphaFinishBayCyan','#259fc8',.27,0,.8),'warm':mat('AlphaFinishBayWarm','#d9b487',.4,0,.65),'rubber':mat('BayCableGasket','#10191d',.82,0)}
root=empty('Corrective_BayArchitecture')
cylinder('Corrective_Continuous deck',(0,-.04,0),6.8,.08,m['floor'],root,vertices=96)
for r in (1.38,3.75,5.8):torus('Corrective_Deck seam',(0,.002,0),r,.007,m['metal'],root)
for i in range(16):
    a=i*math.tau/16
    tube('Corrective_Deck joint',[(math.sin(a)*1.38,.003,math.cos(a)*1.38),(math.sin(a)*6.5,.003,math.cos(a)*6.5)],.005,m['rubber'],root)
for x in (-3.65,-1.86,0,1.86,3.65):
    z=-3.7+abs(x)*.16
    g=empty('Corrective_ServiceAlcove',root,(x,0,z))
    cube('Corrective_Bulkhead',(0,1.9,-.18),(1.70,3.8,.24),m['dark'],g,.08)
    for s in (-1,1):
        cube('Corrective_Alcove pier',(s*.79,1.72,.015),(.115,3.32,.27),m['shell'],g,.045)
        cube('Corrective_Pier warm slot',(s*.73,2.36,.16),(.015,1.16,.012),m['warm'],g,.004)
    cube('Corrective_Alcove lintel',(0,3.35,.06),(1.66,.15,.28),m['shell'],g,.045)
    cube('Corrective_Alcove diagnostic housing',(0,2.20,.04),(1.32,.56,.12),m['metal'],g,.055)
    cube('Corrective_Alcove optical glass',(0,2.20,.108),(1.19,.44,.016),m['dark'],g,.035)
    cube('Corrective_Secondary service plinth',(0,.29,.27),(1.27,.48,.73),m['metal'],g,.08)
    cube('Corrective_Service grip',(0,.54,.34),(1.12,.04,.58),m['rubber'],g,.02)
    for j in range(3):
        cube('Corrective_Modular service cell',(-.42+j*.42,1.07,.03),(.33,.67,.22),m['shell'],g,.055)
        cube('Corrective_Cell status',(-.42+j*.42,1.22,.151),(.17,.015,.008),m['led'],g,.003)
    tube('Corrective_Service conduit',[(-.59,.67,.16),(-.59,1.46,.16),(-.33,1.65,.16),(.58,1.65,.16)],.018,m['rubber'],g)
for sign in (-1,1):
    x=sign*2.55
    cube('Corrective_Service pier',(x,1.55,-.95),(.22,3.1,.28),m['metal'],root,.055)
    tube('Corrective_Service boom',[(x,2.8,-.95),(sign*1.92,3.06,-.95),(sign*1.35,3.06,-.95)],.043,m['shell'],root)
    cube('Corrective_Boom luminaire',(sign*1.62,3.02,-.95),(.52,.022,.05),m['warm'],root,.006)
    cube('Corrective_Local equipment desk',(x,.86,-.29),(.73,.14,.57),m['shell'],root,.05)
    cube('Corrective_Recessed terminal',(x,1.12,-.48),(.61,.31,.08),m['dark'],root,.028)
cube('Corrective_Rear overhead service rail',(0,3.71,-3.60),(8.24,.15,.33),m['metal'],root,.05)
cube('Corrective_Cove task light',(0,3.63,-3.47),(7.7,.018,.03),m['led'],root,.006)
finish('agent-bay')

# Identity equipment lives at the periphery; central Agent paths stay untouched.
for name in ('workshop','academy'):
    bpy.ops.wm.open_mainfile(filepath=str(ROOT/'assets/blender'/('room-final-'+name+'.blend')))
    m={'metal':bpy.data.materials['MachinedMetal'],'dark':bpy.data.materials['Graphite'],'shell':bpy.data.materials['Ceramic'],'rubber':bpy.data.materials['Rubber'],'led':bpy.data.materials['OperationalAccentLED']}
    root=empty('Corrective_'+name+'Equipment')
    if name=='workshop':
        g=empty('Corrective_Retained precision tools',root,(-2.15,.49,-.55));g.rotation_euler.z=math.pi/2
        cube('Corrective_Tool mounting plate',(0,1.27,0),(.82,.83,.065),m['metal'],g,.032)
        for i in range(5):
            x=-.29+i*.145
            cube('Corrective_Retained socket tool',(x,1.31,.075),(.055,.32+i%2*.10,.042),m['shell'],g,.018)
            cube('Corrective_Insulated grip',(x,1.18,.10),(.071,.10,.047),m['rubber'],g,.018)
        for i in range(4):
            cube('Corrective_Fabricator service rib',(1.86,.74+i*.13,-1.12),(.025,.042,.37),m['metal'],root,.008)
        tube('Corrective_Floor power feed',[(-1.95,.367,-1.6),(-2.08,.367,-1.13),(-2.08,.367,.2)],.009,m['metal'],root)
    else:
        for sign in (-1,1):
            g=empty('Corrective_Robotic resistance station',root,(sign*2.04,0,.30))
            cube('Corrective_Isolated training footing',(0,.42,0),(.43,.13,.57),m['dark'],g,.04)
            cube('Corrective_Resistance housing',(0,.83,-.04),(.24,.72,.22),m['metal'],g,.045)
            cube('Corrective_Actuator ceramic cover',(0,.86,.085),(.18,.55,.04),m['shell'],g,.021)
            for j in range(3):
                o=cylinder('Corrective_Robotic resistance discs',(sign*.15,.52+j*.13,.13),.10,.055,m['rubber'],g,vertices=28)
                torus('Corrective_Machined disc rim',(sign*.15,.55+j*.13,.13),.084,.006,m['metal'],g)
            tube('Corrective_Tension cable',[(0,1.21,-.05),(0,1.34,.12),(-sign*.12,1.34,.22)],.009,m['rubber'],g)
            cube('Corrective_Robot grip',(-sign*.12,1.30,.22),(.10,.11,.06),m['shell'],g,.021)
            cube('Corrective_Station locator',(0,1.05,.11),(.08,.012,.006),m['led'],g,.002)
    finish(name)

# Canonical silhouette/rig retained. Collar and joint overlaps close visible gaps.
bpy.ops.wm.open_mainfile(filepath=str(ROOT/'assets/blender/alpha-refinement-agent.blend'))
root=bpy.data.objects['AgentRoot'];metal=bpy.data.materials['AgentMachined'];dark=bpy.data.materials['AgentGasket']
lathe('Corrective_Neck integrated bearing',[(.100,.025),(.106,.030),(.117,.030),(.122,.024)],dark,root,40)
torus('Corrective_Neck machined shoulder',(0,.113,0),.031,.0015,metal,root)
for side in ('Left','Right'):
    pivot=bpy.data.objects['Flipper'+side]
    for o in pivot.children:
        if o.type=='MESH' and 'Refined_' not in o.name:o.scale.x*=1.04;o.scale.y*=1.04
bpy.data.materials['FaceGlass'].node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value=.15
finish('agent',True)

for kind in ('git','maintenance','drone','almofadas'):
    bpy.ops.wm.open_mainfile(filepath=str(ROOT/'assets/blender'/('support-'+kind+'.blend')))
    for n,rough,metallic in [('SupportCeramic',.31,.025),('SupportFaceGlass',.17,.02),('SupportMachined',.30,.78),('SupportElastomer',.64,.02)]:
        p=bpy.data.materials[n].node_tree.nodes.get('Principled BSDF');p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metallic
    if kind in ('git','maintenance'):
        body=bpy.data.objects['BodyPivot']
        for o in body.children:
            if o.type=='MESH':o.scale.x*=1.035;o.scale.y*=1.035
    root=bpy.data.objects['SupportRoot']
    if kind=='drone':
        torus('Corrective_Optical belly collar',(0,.027,0),.023,.0018,bpy.data.materials['SupportMachined'],root)
    finish(kind)
(stage/'export.json').write_text(json.dumps(records,indent=2),encoding='utf-8')
print('CORRECTIVE_EXPORTS',json.dumps(records),flush=True)
