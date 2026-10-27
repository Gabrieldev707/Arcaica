"""Additive Room decoration continuation. Only new decor-* assets are saved.
Existing polished Blender sources, Core data and world topology stay untouched.
Coordinates supplied to the inherited kit are glTF Y-up metres.
"""
import ast, sys, math, json, pathlib, bpy
from mathutils import Matrix, Vector
sys.dont_write_bytecode = True
ROOT = pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'assets/blender'))
source = ROOT / 'assets/blender/build_arcadia_assets.py'
tree = ast.parse(source.read_text(encoding='utf-8-sig'))
stop = next(i for i,n in enumerate(tree.body) if isinstance(n,ast.Expr) and isinstance(n.value,ast.Call) and ast.unparse(n.value.func)=='sys.path.insert')
api = {'__file__':str(source),'__name__':'decoration_kit'}
exec(compile(ast.Module(body=tree.body[:stop],type_ignores=[]),str(source),'exec'),api)
globals().update({k:api[k] for k in ('reset','empty','mat','cube','cylinder','sphere','torus','tube','lathe')})
import finish_habitat as kit
records=[]

def palette():
    m={'shell':mat('DecorPorcelain','#c5cdd0',.42,.02),
       'dark':mat('DecorRubber','#172830',.76,.02),
       'metal':mat('DecorAnodized','#344b56',.39,.73),
       'trim':mat('DecorMachined','#a4b6bd',.30,.8),
       'wood':mat('DecorTimber','#9b7150',.71,.0),
       'clay':mat('DecorClay','#bc9d83',.86,.0),
       'canvas':mat('DecorCanvas','#ddd1b5',.87,.0),
       'coral':mat('DecorCoral','#b96e64',.54,.03),
       'teal':mat('DecorTeal','#487f80',.58,.03),
       'warm':mat('DecorTaskLight','#f0cca5',.45,0,.55),
       'cyan':mat('DecorInstrumentLED','#42b5d3',.4,0,.6),
       'green':mat('DecorLivingLeaf','#416b43',.77),
       'leaf2':mat('DecorLeafLight','#739158',.73),
       'leaf3':mat('DecorLeafDark','#284f3d',.76),
       'soil':mat('DecorSoil','#302b23',.93)}
    for k in ('green','leaf2','leaf3'):m[k].use_backface_culling=False
    return m

def export(name):
    bpy.context.scene.frame_set(1);bpy.context.view_layer.update()
    batches={}
    # Preserve animation pivots and relative mesh transforms. All decoration
    # is static, bounded set dressing batched by material with shared buffers.
    for o in list(bpy.context.scene.objects):
        if o.type!='MESH':continue
        for mod in list(o.modifiers):
            bpy.context.view_layer.objects.active=o;bpy.ops.object.modifier_apply(modifier=mod.name)
        par=o.parent
        if not par or not par.name.startswith('Repair'):
            matrix=o.matrix_world.copy();o.parent=None;o.data.transform(matrix);o.matrix_world=Matrix.Identity(4)
        if len(o.data.materials)==1:batches.setdefault((o.data.materials[0].name,o.parent.name if o.parent else ''),[]).append(o)
    for (material,parent),objects in batches.items():
        if len(objects)<2:continue
        bpy.ops.object.select_all(action='DESELECT')
        for o in objects:o.select_set(True)
        bpy.context.view_layer.objects.active=objects[0];bpy.ops.object.join();bpy.context.object.name='DecorBatch_'+material+'_'+parent
    bpy.context.preferences.filepaths.save_version=0
    blend=ROOT/'assets/blender'/f'decor-{name}.blend'
    glb=ROOT/'public/assets/arcadia'/f'decor-{name}.glb'
    assert not blend.exists() and not glb.exists(), 'Preserve earlier iterations; rename output before rerunning'
    bpy.ops.wm.save_as_mainfile(filepath=str(blend))
    bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',export_yup=True,export_apply=True,export_extras=True,export_animations=False,export_cameras=False,export_lights=False)
    records.append({'asset':f'decor-{name}','file':f'/assets/arcadia/decor-{name}.glb','source':str(blend.relative_to(ROOT)).replace('\\','/'),'bytes':glb.stat().st_size})
    print('DECORATION_EXPORT',name,flush=True)

def cluster(name,root,pos=(0,0,0)):
    g=empty(name,root,pos);g['visualOnly']=True;return g

def rack(name,x,z,m,root,rows=3):
    g=cluster(name,root,(x,0,z))
    for xx in (-.30,.30):cube('Slender storage upright',(xx,.94,0),(.028,1.20,.31),m['metal'],g,.008)
    for j in range(rows):cube('Crafted storage shelf',(0,.51+j*.34,0),(.68,.035,.34),m['wood'],g,.01)
    return g

def vial(name,p,m,root,r=.045,h=.15):
    cylinder(name,p,r,h,m['shell'],root,vertices=20)
    cylinder('Indexed vial lid',(p[0],p[1]+h*.52,p[2]),r*.91,.018,m['teal'],root,vertices=20)

def mechanical_module(name,pos,m,root):
    g=cluster(name,root,pos)
    cylinder('Actuator machined casing',(0,.08,0),.11,.16,m['metal'],g,vertices=32)
    torus('Actuator bearing seat',(0,.167,0),.075,.010,m['trim'],g)
    cylinder('Retained motor shaft',(0,.20,0),.018,.08,m['trim'],g,vertices=16)
    for i in range(6):
        a=i*math.tau/6;cylinder('Captive retaining screw',(math.sin(a)*.087,.17,math.cos(a)*.087),.006,.008,m['dark'],g,vertices=8)
    return g

# Command is rebuilt from its immutable approved builder so individual
# chairs/stations can be repositioned before material batching, not cut out
# approximately from an already merged mesh. No historical source is saved.
old_chair,old_station=kit.chair,kit.station
def command_chair(name,x,z,a,m,par):
    if name.startswith('Strategy chair'):
        if name=='Strategy chair 2':return old_chair(name,-.83,-1.35,.35,m,par)
        if name=='Strategy chair 5':return old_chair(name,.83,-1.35,-.35,m,par)
    return None
def command_station(name,x,z,a,m,par):
    if name=='Front operator station':return None
    return old_station(name,x,z,a,m,par)
def command_export(*_):
    m=palette();g=empty('Decoration_command');g['visualOnly']=True;g['clusters']=3;g['chairs']=2;g['frontStationRemoved']=True
    for x in (-2.45,2.45):
        # Accessories sit on the established station surfaces, never on aisle.
        cube('Operator reference folio',(x,.98,-.60),(.25,.025,.15),m['dark'],g,.01)
        cube('Console calibration inset',(x,1.00,-.60),(.18,.008,.10),m['teal'],g,.008)
        tube('Organized console power feed',[(x,.43,-.64),(x,.71,-.64),(x,.88,-.56)],.009,m['dark'],g)
    cube('Wall integrated briefing shelf',(-1.05,.75,-2.47),(.50,.04,.27),m['metal'],g,.018)
    for i in range(3):cube('Briefing folio',(-1.20+i*.105,.79,-2.45),(.09,.04,.16),m['canvas' if i%2 else 'teal'],g,.008)
    export('command')
api['export']=command_export;kit.chair=command_chair;kit.station=command_station
kit.build_command(api)
kit.chair,kit.station=old_chair,old_station

# All other polished scenes retain their complete existing equipment/rig.
for name in ('lab','workshop','academy','atelier'):
    bpy.ops.wm.open_mainfile(filepath=str(ROOT/'assets/blender'/f'polish2-{name}.blend'))
    m=palette();root=empty('Decoration_'+name);root['visualOnly']=True;root['clusters']=3
    if name=='lab':
        # Chemistry/analysis tools arranged on the current bench and wall,
        # opaque sample cells instead of expensive extra transmission passes.
        g=cluster('Specimen preparation',root,(-.50,0,-.35))
        cube('Sample preparation recessed tray',(0,.855,0),(.34,.03,.22),m['metal'],g,.02)
        for j in range(4):vial('Sample ampoule',(-.11+j*.075,.945,0),m,g,.022,.13)
        g=cluster('Microscopy instrument',root,(-.66,0,-.42))
        cube('Microscope stabilised footing',(0,.89,0),(.19,.04,.16),m['dark'],g,.018)
        tube('Microscope cantilever',[(.035,.91,-.03),(.035,1.10,-.03),(0,1.15,.01)],.019,m['metal'],g)
        cylinder('Microscope objective',(0,1.10,.015),.038,.13,m['shell'],g,vertices=28)
        torus('Microscope optics',(0,1.031,.015),.024,.005,m['cyan'],g)
        g=rack('Lab clean preparation alcove',-1.48,-1.47,m,root)
        for j in range(3):
            cube('Sealed sample storage',(0,.59+j*.34,0),(.40,.12,.22),m['shell'],g,.025)
            cube('Specimen index strip',(0,.60+j*.34,.116),(.23,.025,.005),m['teal'],g,.003)
        tube('Recessed lab task light',[(-1.89,1.86,-1.39),(-1.48,1.86,-1.39),(-1.08,1.86,-1.39)],.013,m['warm'],root)
        kit.foliage('Lab controlled green',-1.98,-.77,.35,m,.43,root,'broad')
    elif name=='workshop':
        # Recognisable repair hardware: actuators, inactive shell in cradle,
        # calipers, coil and organized tools. Repair pivots are untouched.
        g=cluster('Robot repair preparation',root,(.50,0,-.34))
        cube('Insulated component cradle',(0,.927,0),(.37,.04,.26),m['dark'],g,.025)
        sphere('Unpowered replacement shell',(0,1.02,0),(.13,.09,.11),m['shell'],g,28,18)
        torus('Shell optical retaining collar',(0,1.025,.091),.060,.010,m['metal'],g,True)
        mechanical_module('Service actuator',(.08,.93,-.39),m,root)
        for j in range(4):
            tube('Precision driver',[(.40+j*.095,.932,.0),(.40+j*.095,.932,.18)],.009,m['trim'],root)
            cube('Driver insulated grip',(.40+j*.095,.936,.19),(.032,.025,.08),m['teal'],root,.008)
        g=cluster('Workshop power shelf',root,(1.80,0,-1.21))
        for j in range(3):mechanical_module('Replacement motor',(0,.60+j*.23,0),m,g)
        # Cable reel mounted at the rear; no dangling geometry in passage.
        for r in (.14,.15,.16):torus('Retained cable coil',(-1.79,1.46,-1.22),r,.015,m['dark'],root,True)
        cube('Coil wall mount',(-1.79,1.46,-1.29),(.37,.05,.035),m['metal'],root,.008)
        kit.foliage('Workshop living edge',2.03,.35,.35,m,.40,root,'broad')
    elif name=='academy':
        # Robotic resistance/Red Team apparatus: distinct functional zones,
        # curved targets and weights proportioned to Agents, not human gym.
        g=cluster('Resistance cassette bank',root,(-1.20,0,-1.79))
        cube('Indexed resistance carriage',(0,.50,0),(.48,.14,.28),m['metal'],g,.035)
        for j in range(4):
            cube('Resistance load cassette',(-.16+j*.11,.64,0),(.082,.18,.20),m['dark'],g,.018)
            cube('Load retaining latch',(-.16+j*.11,.748,.11),(.033,.028,.03),m['trim'],g,.006)
        g=cluster('Robot calibrated weights',root,(-1.78,0,.48))
        cube('Weights recessed holder',(0,.43,0),(.33,.10,.38),m['metal'],g,.028)
        for j in range(2):
            bar=tube('Robot weight handle',[(-.075,.56,.10-j*.20),(.075,.56,.10-j*.20)],.015,m['trim'],g)
            for x in (-.10,.10):sphere('Contoured robotic weight',(x,.56,.10-j*.20),(.055,.06,.052),m['dark'],g,20,12)
        # Directional targets gain a manufactured frame, radial fasteners,
        # differentiated inserts and connection feeds without enlarging arena.
        for side in (-1,1):
            x=side*1.84
            for a in [i*math.tau/8 for i in range(8)]:
                sphere('Target recessed fixing',(x+math.sin(a)*.25,1.19+math.cos(a)*.25,-.45),(.009,.009,.006),m['trim'],root,12,8)
            tube('Tactical equipment loom',[(x,.46,-.65),(x,.60,-1.12),(side*1.30,.61,-1.46)],.012,m['dark'],root)
        cube('Tactical service shelf',(.0,.63,-1.87),(.72,.05,.26),m['metal'],root,.022)
        for x in (-.23,.23):cube('Optical calibration case',(x,.72,-1.88),(.30,.12,.19),m['shell'],root,.025)
        kit.foliage('Academy recovery green',-2.05,-.48,.35,m,.39,root,'broad')
    else:
        # Atelier tells the process: pigments, sketch/maquette, sculptural
        # studies, paper storage and tool wall. Approved paintings remain.
        g=cluster('Artist pigment bench',root,(-.25,0,.20))
        cube('Pigment mixing palette',(0,.787,0),(.25,.022,.18),m['wood'],g,.02)
        for i in range(5):
            cylinder('Mixed pigment well',(-.075+i*.038,.804,0),.013,.009,m[['teal','coral','canvas'][i%3]],g,vertices=16)
        for i in range(3):
            tube('Artist brush',[(.10,.794,-.035+i*.035),(.31,.794,-.035+i*.035)],.004,m['wood'],g)
            cube('Brush ferrule',(.28,.795,-.035+i*.035),(.023,.007,.009),m['trim'],g,.002)
        cube('Open composition sketch',(.51,.782,.08),(.37,.010,.27),m['canvas'],root,.008)
        for j in range(3):tube('Sketch construction stroke',[(.39,.790,-.015+j*.046),(.52,.790,.025+j*.046),(.62,.790,-.01+j*.046)],.0015,m['teal'],root)
        g=rack('Atelier maquette and material library',-1.42,-1.59,m,root)
        for j in range(3):
            for i in range(4):cube('Bound reference volume',(-.25+i*.07,.61+j*.34,.0),(.045,.15,.20),m['coral' if i%2 else 'canvas'],g,.005)
        # Abstract clay study with a deliberate curved silhouette.
        cylinder('Sculptural study plinth',(-.75,.51,-1.54),.16,.30,m['wood'],root,vertices=28)
        for j in range(3):
            o=torus('Clay ribbon study',(-.75,.78+j*.105,-1.54),.075+j*.01,.020,m['clay'],root,True);o.rotation_euler.z=j*.48
        for j in range(3):
            cube('Mounted process reference',(-.88+j*.23,1.05,-1.94),(.17,.22,.008),m['canvas'],root,.005)
            sphere('Reference brass tack',(-.88+j*.23,1.145,-1.928),(.006,.006,.004),m['trim'],root,12,8)
        # Stored canvas rolls lean in the left rear, clear of the observer.
        for i in range(3):
            o=cylinder('Stored canvas roll',(-1.87+i*.075,.65,-.85),.026,.53,m['canvas'],root,vertices=20);o.rotation_euler.y=.08+i*.018
        kit.foliage('Atelier living leaf',-1.97,-.20,.35,m,.42,root,'broad')
    export(name)

(ROOT/'review/room-decoration-2026-10-06/assets/export.json').write_text(json.dumps(records,indent=2),encoding='utf8')
print('DECORATION_ALL_EXPORTED',flush=True)
