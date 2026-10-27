"""Corrective Pass 2. Reproducible additive industrial finish; no historical writes."""
import ast, pathlib, sys, math, json, bpy
from mathutils import Matrix
if '--resume' in sys.argv:
    sys.argv.remove('--resume')
    text=pathlib.Path(__file__).read_text(encoding='utf8')
    exec(compile(text[:text.index('\n# Command:')]+text[text.index('\n# Reconstruct operational'):],__file__,'exec'),globals())
    raise SystemExit(0)
if '--models' in sys.argv:
    sys.argv.remove('--models')
    text=pathlib.Path(__file__).read_text(encoding='utf8')
    exec(compile(text[:text.index('\n# Command:')]+text[text.index('\n# Fine Agent'):],__file__,'exec'),globals())
    raise SystemExit(0)
sys.dont_write_bytecode=True
ROOT=pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'assets/blender'))
source=ROOT/'assets/blender/build_arcadia_assets.py'
tree=ast.parse(source.read_text(encoding='utf-8-sig'))
stop=next(i for i,n in enumerate(tree.body) if isinstance(n,ast.Expr) and isinstance(n.value,ast.Call) and ast.unparse(n.value.func)=='sys.path.insert')
api={'__file__':str(source),'__name__':'polish_helpers'}
exec(compile(ast.Module(body=tree.body[:stop],type_ignores=[]),str(source),'exec'),api)
globals().update({k:api[k] for k in ('reset','empty','mat','cube','cylinder','sphere','torus','tube','lathe')})
records=[]
def export(name,rig=False):
    bpy.context.scene.frame_set(1);bpy.context.view_layer.update()
    batches={}
    for o in list(bpy.context.scene.objects):
        if o.type!='MESH':continue
        for mod in list(o.modifiers):
            bpy.context.view_layer.objects.active=o
            bpy.ops.object.modifier_apply(modifier=mod.name)
        if not rig:
            # Keep arm pivot-relative geometry, flatten other static subassemblies.
            par=o.parent
            if not par or not par.name.startswith('Repair'):
                matrix=o.matrix_world.copy();o.parent=None;o.data.transform(matrix);o.matrix_world=Matrix.Identity(4)
        if len(o.data.materials)==1:
            batches.setdefault((o.data.materials[0].name,o.parent.name if o.parent else ''),[]).append(o)
    for (m,p),objects in batches.items():
        if len(objects)<2:continue
        bpy.ops.object.select_all(action='DESELECT')
        for o in objects:o.select_set(True)
        bpy.context.view_layer.objects.active=objects[0];bpy.ops.object.join();bpy.context.object.name='Polish2Batch_'+m+'_'+p
    bpy.context.preferences.filepaths.save_version=0
    blend=ROOT/'assets/blender'/f'polish2-{name}.blend';glb=ROOT/'public/assets/arcadia'/f'polish2-{name}.glb'
    bpy.ops.wm.save_as_mainfile(filepath=str(blend))
    bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',export_yup=True,export_apply=True,export_extras=True,export_animations=rig,export_animation_mode='SCENE',export_force_sampling=True,export_cameras=False,export_lights=False)
    records.append({'asset':f'polish2-{name}','bytes':glb.stat().st_size})
    print('POLISH_EXPORT',name,flush=True)

def finish_palette():
    return {'shell':mat('PolishSatinCeramic','#c4d0d1',.36,.035),'metal':mat('PolishBrushedMetal','#516d7b',.36,.80),'trim':mat('PolishMachinedRim','#a3b5bc',.26,.83),'dark':mat('PolishGraphite','#172e3b',.52,.12),'rubber':mat('PolishRubber','#17252b',.82),'cyan':mat('PolishOpticCyan','#36b6dc',.3,0,.85),'warm':mat('PolishTaskWarm','#edcba7',.4,0,.8),'red':mat('PolishTacticalCoral','#da6678',.4,0,.7),'wood':mat('PolishAtelierTimber','#9d7660',.67)}

# Command: two staggered strategy seats plus a single operator seat. Side
# approaches stay open; preserved table/hologram/curved panel define hierarchy.
import finish_habitat
old_chair=finish_habitat.chair
def command_chair(name,x,z,a,m,par):
    if name.startswith('Strategy chair'):
        if name=='Strategy chair 2':return old_chair(name,-.88,1.13,.28,m,par)
        if name=='Strategy chair 5':return old_chair(name,1.17,-.45,-.82,m,par)
        return
    if name in ('Front operator chair','Left operator chair'):return
    return old_chair(name,x,z,a,m,par)
api['export']=lambda *_:export('command')
finish_habitat.chair=command_chair
finish_habitat.build_command(api)
finish_habitat.chair=old_chair

# Instrument-focused Lab keeps existing floor/bench/display coordinates.
bpy.ops.wm.open_mainfile(filepath=str(ROOT/'assets/blender/room-final-lab.blend'))
m=finish_palette();g=empty('Polish2_LabAnalysisRail')
tube('Lab instrument service rail',[(-2.13,.15,.60),(-2.13,1.75,.60),(-2.13,2.06,-.74),(-1.87,2.16,-1.52)],.032,m['metal'],g)
for x in (-1.76,-1.20):
    tube('Analyzer cantilever support',[(x,.30,.22),(x,1.18,.22),(x,1.36,.52)],.028,m['metal'],g)
    cube('Analyzer cove light',(x,1.34,.48),(.025,.018,.30),m['cyan'],g,.006)
cube('Scanner anodized upper hood',(-1.46,1.31,.36),(.70,.10,.38),m['dark'],g,.038)
cube('Scanner optical service cassette',(-1.46,1.25,.34),(.48,.035,.25),m['trim'],g,.014)
for j in range(5):cube('Analyzer cooling reveal',(-1.79,.71+j*.054,.30),(.014,.018,.18),m['dark'],g,.005)
for y in (.55,.83,1.11):
    cube('Instrument rack service spine',(1.95,y,-1.19),(.038,.16,.35),m['dark'],g,.012)
    cube('Sample rack indexed latch',(1.61,y,-.963),(.16,.021,.032),m['trim'],g,.005)
tube('Bench organized service cable',[(-.65,.20,-.67),(-.65,.65,-.67),(-.97,.67,-.67),(-1.26,.67,-.15)],.015,m['rubber'],g)
export('lab')

# Reconstruct operational interiors from their immutable source builder before
# batching, so the arm can retain real hierarchical joints in the GLB.
source=ROOT/'assets/blender/build_alpha_refinement_rooms.py';tree=ast.parse(source.read_text(encoding='utf-8-sig'))
stop=next(i for i,n in enumerate(tree.body) if isinstance(n,ast.Assign) and ast.unparse(n.targets[0])=="ns['export_room']")
ctx={'__file__':str(source),'__name__':'polish_operational'}
exec(compile(ast.Module(body=tree.body[:stop],type_ignores=[]),str(source),'exec'),ctx)
ns=ctx['ns']
polish_stage=ROOT/'review/final-alpha-polish/assets/staging'
polish_stage.mkdir(parents=True,exist_ok=True)
ns['stage']=polish_stage;ns['api'].update(OUT=polish_stage,SRC=polish_stage)
def articulated_arm(m,root):
    base=empty('RepairBase',root,(-1.70,0,.18))
    cylinder('Repair pedestal',(0,.42,0),.285,.13,m['metal'],base,vertices=48)
    torus('Repair anchored amber reveal',(0,.489,0),.244,.008,m['accent'],base)
    cylinder('Repair yaw housing',(0,.57,0),.165,.17,m['shell'],base)
    yaw=empty('RepairYaw',base,(0,.66,0))
    cylinder('Repair yaw bearing',(0,0,0),.123,.075,m['dark'],yaw)
    shoulder=empty('RepairShoulder',yaw,(0,.078,0))
    for p in (shoulder,):
        b=cylinder('Shoulder circular drive',(0,0,0),.103,.15,m['metal'],p,vertices=32);b.rotation_euler.x=math.pi/2
        torus('Shoulder cap',(0,0,.081),.076,.009,m['trim'],p,True)
    tube('Repair structural upper link',[(0,0,0),(0,.52,0)],.069,m['shell'],shoulder)
    tube('Upper link service cable',[(-.075,.045,-.035),(-.075,.45,-.035)],.012,m['dark'],shoulder)
    elbow=empty('RepairElbow',shoulder,(0,.52,0))
    b=cylinder('Repair elbow drive',(0,0,0),.085,.13,m['metal'],elbow,vertices=32);b.rotation_euler.x=math.pi/2
    torus('Elbow cap',(0,0,.073),.063,.007,m['trim'],elbow,True)
    tube('Repair lower structural link',[(0,0,0),(.43,0,0)],.051,m['shell'],elbow)
    tube('Forearm service cable',[(.06,.054,-.035),(.38,.054,-.035)],.009,m['dark'],elbow)
    wrist=empty('RepairWrist',elbow,(.43,0,0))
    b=cylinder('Repair wrist drive',(0,0,0),.061,.105,m['metal'],wrist,vertices=28);b.rotation_euler.x=math.pi/2
    grip=empty('RepairGripper',wrist,(.11,-.10,0))
    cube('Inspection gripper ceramic hood',(0,0,0),(.10,.11,.085),m['shell'],grip,.019)
    for s in (-1,1):cube('Precision insulated jaw',(s*.043,-.09,0),(.018,.11,.043),m['trim'],grip,.008)
    cube('Optical gripper feedback',(0,-.012,.046),(.043,.026,.006),m['accent'],grip,.004)
    part=empty('RepairPart',root,(-1.10,.95,.18))
    cylinder('Service component',(0,0,0),.054,.05,m['metal'],part,vertices=28)
    torus('Service component retaining ring',(0,.028,0),.039,.005,m['copper'],part)
    # The pickup tray lies left of the bench, with a matching inspection cradle
    # behind it. The arm stays within this small fenced service cell.
    for z in (.18,-.48):
        cube('Arm workcell tray',(-1.10,.88,z),(.28,.08,.27),m['metal'],root,.026)
        cube('Arm workcell carrier',(-1.10,.931,z),(.16,.014,.16),m['rubber'],root,.012)
    tube('Workcell power feed',[(-1.90,.373,.18),(-1.96,.373,-.65),(-1.85,.61,-.94)],.014,m['dark'],root)

ctx['robotic_arm']=articulated_arm
def operational_export(name):
    m,root=ns['m'],ns['root']
    ctx['ctx']['academy_finish' if name.endswith('academy') else 'workshop_finish'](m,root)
    if name.endswith('workshop'):
        ctx['workshop_identity'](m,root)
        g=empty('Polish2_WorkcellFinish',root)
        cube('Workcell service guard',(-2.04,.78,-.19),(.042,.69,.79),m['dark'],g,.015)
        for j in range(5):cube('Retained precision socket',(-2.013,1.02,-.51+j*.135),(.051,.22,.042),m['trim'],g,.012)
        for j in range(3):
            cube('Power cassette',(1.90,.46+j*.16,-1.16),(.23,.115,.30),m['metal'],g,.025)
            cube('Power cassette seal',(1.904,.47+j*.16,-.998),(.16,.012,.005),m['accent'],g,.002)
        tube('Fabricator service feed',[(1.86,.373,-.42),(2.08,.373,-.64),(2.08,.70,-1.16)],.016,m['dark'],g)
        export('workshop')
    else:
        ctx['academy_identity'](m,root)
        for o in list(bpy.context.scene.objects):
            if o.type=='MESH' and o.name.startswith(('Evaluation console housing','Console service inset','Console floating top','Flush console touch panel','Console status trace')):
                bpy.data.objects.remove(o,do_unlink=True)
        g=empty('Polish2_AcademyIndustrialRoot',root)
        # Fairings and angled supports break the rectilinear kit silhouette,
        # while the center remains an unobstructed training arena.
        for sign in (-1,1):
            for yy in (.67,1.46):
                tube('Angled tactical brace',[(sign*2.09,.42,-1.12),(sign*1.89,yy,-1.12),(sign*1.65,1.95,-1.12)],.047,m['metal'],g)
            o=cube('Angled simulator fairing',(sign*1.30,1.08,-1.56),(.71,.73,.26),m['shell'],g,.095);o.rotation_euler.x=.15
            cube('Simulator recessed impact shield',(sign*1.30,1.08,-1.387),(.58,.46,.028),m['dark'],g,.035)
            for j in range(4):cube('Impact shield rib',(sign*1.30+(j-1.5)*.11,1.06,-1.366),(.034,.32,.018),m['metal'],g,.008)
            r=empty('Polish2_ResistanceWinch',g,(sign*2.09,0,.23))
            cylinder('Resistance mechanical footing',(0,.40,0),.21,.09,m['dark'],r,vertices=32)
            lathe('Resistance tapered housing',[(.43,.16),(.51,.13),(.95,.11),(1.16,.075)],m['metal'],r,32)
            torus('Resistance flywheel',(0,.59,0),.155,.03,m['trim'],r)
            tube('Retained resistance actuator',[(0,1.17,0),(-sign*.16,1.34,.09),(-sign*.24,1.30,.18)],.015,m['dark'],r)
            sphere('Robot resistance grip',(-sign*.24,1.30,.18),(.09,.043,.043),m['shell'],r,20,12)
            cube('Industrial emitter rail',(sign*1.96,1.78,-.94),(.17,.35,.20),m['dark'],g,.05)
            for j in range(3):torus('Directional emitter optical collar',(sign*1.96,1.66+j*.09,-.824),.035,.006,m['tactical'],g,True)
        for x in (-.68,.68):
            o=cube('Directional overhead projector fairing',(x,2.29,-.91),(.38,.15,.36),m['shell'],g,.061);o.rotation_euler.x=-.19
        export('academy')
ns['export_room']=operational_export
exec(compile(ctx['ctx']['tail'],str(source),'exec'),ns)

# Atelier: crafted timber/aperture task lights, exhibited works retained in R3F.
bpy.ops.wm.open_mainfile(filepath=str(ROOT/'assets/blender/room-final-atelier.blend'))
m=finish_palette();g=empty('Polish2_AtelierWorkshopWall')
cube('Atelier exhibition backing',(0,1.57,-2.02),(2.61,1.34,.07),m['wood'],g,.03)
cube('Exhibition cove',(0,2.30,-1.94),(2.43,.021,.032),m['warm'],g,.008)
for x in (-1.35,1.42):
    tube('Studio articulated task light',[(x,.82,.34),(x,1.42,.34),(x*.72,1.58,.19)],.018,m['metal'],g)
    cube('Studio diffused luminaire',(x*.72,1.56,.19),(.32,.048,.12),m['shell'],g,.025)
    cube('Studio task aperture',(x*.72,1.53,.19),(.25,.010,.08),m['warm'],g,.004)
for j in range(3):
    cube('Exhibitor floating shelf',(1.57,.60+j*.24,-1.40),(.63,.034,.39),m['wood'],g,.014)
    cube('Retained pigment drawer',(1.57,.69+j*.24,-1.40),(.55,.13,.31),m['shell'],g,.025)
    cube('Drawer satin inset',(1.57,.69+j*.24,-1.235),(.33,.025,.014),m['metal'],g,.007)
cube('Creation table warm timber edge',(.22,.745,.28),(1.77,.028,.94),m['wood'],g,.011)
export('atelier')

# Bay contains only non-operational set dressing, never additional Core Agents.
bpy.ops.wm.open_mainfile(filepath=str(ROOT/'assets/blender/corrective-agent-bay.blend'))
m=finish_palette();g=empty('Polish2_InactiveChassisSetDressing')
for i,x in enumerate((-3.65,-1.86,0,1.86,3.65)):
    z=-3.7+abs(x)*.16+.38
    dock=empty('StorageDock_'+str(i),g,(x,.58,z));dock['setDressing']=True
    cylinder('Dock charging cradle',(0,.09,0),.33,.12,m['metal'],dock,vertices=40)
    torus('Dock charging socket',(0,.159,0),.25,.008,m['cyan'],dock)
    if i==3:
        tube('Empty wing carrier',[(-.19,.12,0),(-.19,.52,0),(.19,.52,0),(.19,.12,0)],.02,m['metal'],dock)
        sphere('Stored inactive wing',(.0,.40,0),(.095,.22,.085),m['shell'],dock)
    elif i!=2:
        body=lathe('Inactive shell chassis',[(.20,.05),(.28,.21),(.52,.24),(.72,.16),(.77,.07)],m['shell'],dock,40)
        cylinder('Inactive shell neck',(0,.80,0),.073,.067,m['dark'],dock,vertices=28)
        if i!=1:
            sphere('Unpowered chassis head',(0,1.04,0),(.29,.25,.23),m['shell'],dock,32,20)
            sphere('Unlit maintenance visor',(0,1.04,.197),(.235,.17,.059),m['dark'],dock,32,16)
        for s in (-1,1):sphere('Stored side shell',(s*.235,.51,0),(.06,.19,.105),m['shell'],dock,24,16)
    tube('Charging insulated feed',[(.25,.06,-.12),(.43,.06,-.12),(.43,.51,-.18),(.48,.66,-.18)],.014,m['rubber'],dock)
export('agent-bay')

# Fine Agent bearing overlaps, identity and nine expressions retained unchanged.
bpy.ops.wm.open_mainfile(filepath=str(ROOT/'assets/blender/corrective-agent.blend'))
root=bpy.data.objects['AgentRoot'];metal=bpy.data.materials['AgentMachined'];dark=bpy.data.materials['AgentGasket']
for side in ('Left','Right'):
    p=bpy.data.objects['Flipper'+side]
    sphere('Polish2_Integrated shoulder bearing',(0,0,0),(.013,.019,.019),dark,p,24,16)
    torus('Polish2_Bearing retaining collar',(0,0,.002),.013,.0012,metal,p,True)
export('agent',True)
bpy.ops.wm.open_mainfile(filepath=str(ROOT/'assets/blender/corrective-git.blend'))
# The expressive face remains clean: optical thinking/success glyphs survive;
# ancillary bitmap information is presented only by the lateral runtime display.
for o in list(bpy.context.scene.objects):
    if o.type=='MESH' and any(t in o.name.lower() for t in ('hud','face information','activity text')):bpy.data.objects.remove(o,do_unlink=True)
export('git',True)
(ROOT/'review/final-alpha-polish/assets/export.json').write_text(json.dumps(records,indent=2),encoding='utf8')
print('POLISH_EXPORTS',json.dumps(records),flush=True)
