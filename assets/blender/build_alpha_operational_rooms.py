"""Versioned interiors for existing Academy/Workshop shells, front +Z.
Blender -> GLB, metres, y=.35 finished floor. Static visual props only.
"""
import ast, pathlib, sys, json, math, bpy, shutil
from mathutils import Matrix
ROOT=pathlib.Path(__file__).resolve().parents[2]
source=ROOT/'assets/blender/build_arcadia_assets.py';library=[]
for node in ast.parse(source.read_text(encoding='utf-8-sig')).body:
    if isinstance(node,ast.Expr) and isinstance(node.value,ast.Call) and ast.unparse(node.value.func)=='sys.path.insert':break
    library.append(node)
api={'__file__':str(source),'__name__':'operational_room_helpers'}
exec(compile(ast.Module(body=library,type_ignores=[]),str(source),'exec'),api)
stage=ROOT/'review/alpha-consolidation/staging-rooms';stage.mkdir(parents=True,exist_ok=True)
api.update(OUT=stage,SRC=stage);sys.path.insert(0,str(ROOT/'assets/blender'))
import integrated_habitat as kit
kit.install(api)
globals().update({k:api[k] for k in ('reset','empty','mat','cube','tube','torus','cylinder','lathe','sphere','export')})

def palette(accent):
    return {'shell':mat('RoomCeramic','#c8d1d5',.36,.025),
      'panel':mat('RoomPanelSatin','#d6dcdd',.49,.015),
      'metal':mat('RoomTitanium','#526571',.35,.76),
      'trim':mat('RoomBrushed','#a9bac2',.29,.82),
      'dark':mat('RoomGasket','#1f303a',.87,.02),
      'accent':mat('OperationalAccentLED',accent,.37,0,1.12),
      'screen':mat('OperationalScreenGlass','#081e2b',.24,.05,.10),
      'glass':mat('OperationalScannerGlass','#9bd7eb',.16,.015,0,.09),
      'rubber':kit.textured('OperationalWorkMat','mineral','#283844',.83,0)}

def export_room(name):
    bpy.context.view_layer.update()
    for obj in list(bpy.context.scene.objects):
        if obj.type!='MESH':continue
        root=obj.parent
        while root and root.parent:root=root.parent
        transform=obj.matrix_world.copy();obj.parent=None
        obj.data.transform(transform);obj.matrix_world=Matrix.Identity(4);obj.parent=root
    export(name,'ARCADIA_UI_HANDOFF_v0.2/ARCADIA_UI_HANDOFF_v0.2/04_NAVE_PRODUCTION/'+('04_academy.png' if 'academy' in name else '03_workshop.png'))
    shutil.copy2(stage/(name+'.glb'),ROOT/'public/assets/arcadia'/(name+'.glb'))
    shutil.copy2(stage/(name+'.blend'),ROOT/'assets/blender'/(name+'.blend'))

def display(m,root,x,y,z,w,h):
    cube('Soft display bezel',(x,y,z),(w+.09,h+.09,.078),m['metal'],root,.04)
    cube('Screen inset glass',(x,y,z+.044),(w,h,.012),m['screen'],root,.012)
    cube('Display lower status LED',(x,y-h/2-.017,z+.047),(w*.72,.011,.009),m['accent'],root,.003)

reset();bpy.data.orphans_purge(do_local_ids=True,do_linked_ids=False,do_recursive=True)
m=palette('#ec5d74');root=empty('Academy existing room interior')
root['visualOnly']=True;root['floor_y']=.35;root['entry_clear_width_m']=1.45
# Low arena platform retains the full clean central simulation area.
lathe('Arena machined perimeter',[(.354,1.47),(.378,1.53),(.412,1.51),(.427,1.46)],m['metal'],root,96)
kit.annulus('Simulation non-slip deck',0,1.45,.429,0,math.tau,m['rubber'],root,96)
for r in (1.38,1.48):kit.inset_arc('Recessed arena perimeter LED',r,.432,0,math.tau,m['accent'],.007,root)
for i in range(12):
    a=i*math.tau/12
    strip=cube('Arena inset radial calibration',(math.sin(a)*1.29,.434,math.cos(a)*1.29),(.007,.003,.11),m['trim'],root,0)
    strip.rotation_euler.z=-a
# Equipment stays at the rear perimeter; no obstacles across the entry lane.
for s in (-1,1):
    x,z=s*1.84,-.58
    obj=lathe('Simulation emitter footing',[(.35,.25),(.39,.27),(.46,.25),(.50,.20)],m['metal'],root,40)
    # Footings authored at local origin then translated before flattening.
    obj.location=api['xyz']((x,0,z))
    cube('Simulation emitter chassis',(x,1.0,z),(.30,1.04,.31),m['shell'],root,.072)
    cube('Emitter optical face',(x,1.04,z+.161),(.222,.79,.019),m['screen'],root,.022)
    for j in range(3):
        torus('Emitter target aperture',(x,.79+j*.22,z+.174),.064,.008,m['accent'],root,True)
    cube('Emitter top hood',(x,1.54,z),(.35,.12,.35),m['metal'],root,.034)
display(m,root,0,1.67,-2.018,1.95,.88)
# Two slim curved-wall consoles: tiered shells with visible service reveals.
for s in (-1,1):
    x,z=s*1.30,-1.51
    cube('Evaluation console housing',(x,.77,z),(.63,.81,.46),m['shell'],root,.065)
    cube('Console service inset',(x,.68,z+.239),(.48,.49,.023),m['dark'],root,.016)
    cube('Console floating top',(x,1.215,z),(.70,.08,.52),m['metal'],root,.035)
    cube('Flush console touch panel',(x,1.26,z+.01),(.50,.014,.36),m['screen'],root,.011)
    for j in range(3):cube('Console status trace',(x-.19+j*.17,1.268,z+.12),(.062,.005,.011),m['accent'],root,.003)
export_room('alpha-consolidation-academy')

reset();bpy.data.orphans_purge(do_local_ids=True,do_linked_ids=False,do_recursive=True)
m=palette('#eca759');root=empty('Workshop existing room interior')
root['visualOnly']=True;root['floor_y']=.35;root['entry_clear_width_m']=1.45
# Short central workbench with storage feet leaves the entire +Z apron open.
for x in (-.66,.66):
    cube('Workbench modular drawer foot',(x,.69,-.31),(.47,.67,.72),m['shell'],root,.065)
    for j in range(3):
        cube('Drawer front',(x,.49+j*.195,.063),(.385,.154,.02),m['panel'],root,.012)
        cube('Drawer recessed handle',(x,.522+j*.195,.079),(.14,.018,.012),m['dark'],root,.005)
cube('Workbench brushed frame',(0,1.073,-.31),(1.90,.11,.88),m['metal'],root,.04)
cube('Workbench ceramic work surface',(0,1.137,-.31),(1.85,.035,.84),m['shell'],root,.018)
cube('Work surface controlled component mat',(-.10,1.16,-.32),(1.12,.012,.56),m['rubber'],root,.025)
for s in (-1,1):cube('Workbench inset luminous locator',(s*.75,1.164,-.31),(.018,.007,.54),m['accent'],root,.003)
# One inspection assembly, no clutter or arbitrary hand-tools.
for j in range(3):
    x=-.37+j*.25
    cylinder('Secured component pedestal',(x,1.185,-.33),.072,.036,m['trim'],root,vertices=24)
    cube('Prototype component',(x,1.245,-.33),(.105,.086,.12),m['metal'],root,.016)
    cube('Component optical contact',(x,1.29,-.30),(.045,.005,.031),m['accent'],root,.004)
# Fabricator at rear-right: visible frame, chamber, carriage and base vents.
g=empty('Compact precision fabricator',root,(1.47,0,-1.03))
cube('Fabricator base',(0,.59,0),(.72,.47,.66),m['shell'],g,.065)
cube('Fabricator service hatch',(0,.56,.336),(.54,.28,.018),m['metal'],g,.02)
for j in range(5):cube('Fabricator lower cooling vent',(-.21+j*.105,.54,.35),(.014,.19,.015),m['dark'],g,.003)
for s in (-1,1):
    cube('Fabricator side frame',(s*.31,1.12,0),(.073,.75,.60),m['shell'],g,.027)
    cube('Fabricator front jamb',(s*.25,1.12,.31),(.034,.62,.035),m['metal'],g,.010)
cube('Fabricator upper enclosure',(0,1.54,0),(.75,.13,.70),m['shell'],g,.045)
cube('Fabricator chamber bed',(0,.875,0),(.54,.025,.49),m['metal'],g,.015)
cube('Fabricator chamber rear',(0,1.15,-.30),(.57,.55,.035),m['dark'],g,.014)
cube('Fabricator chamber inspection glass',(0,1.19,.321),(.47,.55,.012),m['glass'],g,.006)
cube('Fabricator gantry',(0,1.36,.015),(.48,.038,.038),m['trim'],g,.012)
cube('Fabricator print head',(.02,1.27,.015),(.09,.16,.10),m['metal'],g,.02)
for s in (-1,1):cube('Fabricator chamber light',(s*.273,1.19,.33),(.010,.54,.010),m['accent'],g,.002)
sphere('Fabricated prototype',(0,.96,0),(.11,.073,.11),m['shell'],g,24,16)
# Smart storage rack left rear, low-profile perimeter placement.
g=empty('Organised component storage',root,(-1.48,0,-1.14))
for s in (-1,1):cube('Storage modular upright',(s*.34,1.105,0),(.055,1.51,.40),m['metal'],g,.015)
for j in range(4):
    y=.42+j*.375
    cube('Storage fitted shelf',(0,y,0),(.71,.035,.47),m['trim'],g,.014)
    for s in (-1,1):
        cube('Reusable component cassette',(s*.169,y+.139,.015),(.279,.234,.31),m['panel'],g,.024)
        cube('Cassette front reveal',(s*.169,y+.139,.178),(.216,.17,.014),m['dark'],g,.014)
        cube('Cassette ID optical tab',(s*.169,y+.20,.188),(.094,.014,.007),m['accent'],g,.003)
# Scanner at left wall, outside front Agent footprint.
g=empty('Agent maintenance scanner',root,(-1.71,0,.19))
cylinder('Scanner pedestal',(0,.39,0),.29,.08,m['metal'],g,vertices=48)
cube('Scanner support spine',(0,.925,-.14),(.11,1.04,.12),m['metal'],g,.035)
cube('Scanner optical head',(0,1.45,-.055),(.52,.17,.29),m['shell'],g,.047)
cube('Scanner underside emission',(0,1.36,.024),(.34,.012,.15),m['accent'],g,.01)
kit.inset_arc('Scanner base alignment LED',.25,.439,0,math.tau,m['accent'],.009,g)
display(m,root,0,1.65,-2.018,1.77,.80)
# Flush diagnostic bench under rear display.
cube('Rear diagnostic slim shelf',(0,1.055,-1.78),(1.20,.076,.44),m['shell'],root,.028)
for s in (-1,1):cube('Diagnostic floating shelf anchor',(s*.42,.93,-1.91),(.072,.28,.17),m['metal'],root,.022)
export_room('alpha-consolidation-workshop')
(stage/'metadata.json').write_text(json.dumps(api['META'],indent=2),encoding='utf-8')
print('OPERATIONAL_ROOMS_EXPORTED',json.dumps(api['META']),flush=True)
