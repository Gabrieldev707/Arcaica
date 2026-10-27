"""Four human-approved support silhouettes. Local PBR + semantic pivots.
The regular canonical Agent is an input for helpers only, never modified.
"""
import sys
sys.dont_write_bytecode=True
import ast,pathlib,json,math,bpy,hashlib
ROOT=pathlib.Path(__file__).resolve().parents[2];OUT=ROOT/'review/support-bots';OUT.mkdir(parents=True,exist_ok=True)
source=ROOT/'assets/blender/build_arcadia_assets.py';lib=[]
for n in ast.parse(source.read_text(encoding='utf-8-sig')).body:
    if isinstance(n,ast.Expr) and isinstance(n.value,ast.Call) and ast.unparse(n.value.func)=='sys.path.insert':break
    lib.append(n)
api={'__file__':str(source),'__name__':'support_helpers'};exec(compile(ast.Module(body=lib,type_ignores=[]),str(source),'exec'),api)
reset=api['reset'];empty=api['empty'];sphere=api['sphere'];cube=api['cube'];lathe=api['lathe'];tube=api['tube'];cylinder=api['cylinder'];xyz=api['xyz'];mat=api['mat']
def reset():
    api['reset']();bpy.data.orphans_purge(do_local_ids=True,do_linked_ids=False,do_recursive=True)
STATES=('OFFLINE','IDLE','THINKING','WORKING','WAITING','BLOCKED','ALERT','SUCCESS','EXHAUSTED')
def torus(name,p,r,t,m,parent,axis='Y'):
    rot={'Y':(0,0,0),'Z':(math.pi/2,0,0),'X':(0,math.pi/2,0)}[axis]
    bpy.ops.mesh.primitive_torus_add(major_radius=r,minor_radius=t,major_segments=40,minor_segments=6,location=xyz(p),rotation=rot)
    return api['smooth'](api['parent'](bpy.context.object,name,m,parent))
def palette():
    m={'shell':mat('SupportCeramic','#e5edf3',.25,.025),'face':mat('SupportFaceGlass','#020913',.10,.035),'metal':mat('SupportMachined','#768a9b',.26,.78),'dark':mat('SupportElastomer','#101c27',.43,.08),'led':mat('PresenceLED','#23bcff',.23,0,.65),'eye':mat('PresenceLEDOptical','#21b9ff',.25,0,.80),'blue':mat('SupportOpticGlass','#084067',.17,.24),'warm':mat('SupportServiceAmber','#d6953c',.35,.35)}
    for role,coat,rough in (('shell',.28,.22),('face',.67,.16),('metal',.12,.24)):
        p=m[role].node_tree.nodes.get('Principled BSDF');p.inputs['Coat Weight'].default_value=coat;p.inputs['Coat Roughness'].default_value=rough
    return m
def head(parent,y,m,r=(.088,.077,.074),kind='GIT'):
    h=empty('HeadPivot',parent,(0,y,0));h['pivot_role']='gaze';sphere('Ceramic head shell',(0,0,0),r,m['shell'],h,48,28)
    # True conforming visor on the orb, not a protruding black second sphere.
    rx,ry,rz=r;w=rx*.80;v=ry*.70;verts=[xyz((0,0,rz+.0016))];faces=[]
    def zfront(x,y):return math.sqrt(max(0,1-(x/rx)**2-(y/ry)**2))*rz+.0016
    for j in range(1,11):
        q=j/10
        for i in range(48):
            a=i*math.tau/48;x=math.cos(a)*w*q;y=math.sin(a)*v*q;verts.append(xyz((x,y,zfront(x,y))))
    for i in range(48):faces.append((0,1+i,1+(i+1)%48))
    for j in range(9):
        for i in range(48):k=1+j*48+i;n=1+j*48+(i+1)%48;faces.append((k,k+48,n+48,n))
    mesh=bpy.data.meshes.new('Conforming support visor');mesh.from_pydata(verts,[],faces);mesh.update();obj=bpy.data.objects.new('Support facial optical glass',mesh);bpy.context.collection.objects.link(obj);api['smooth'](api['parent'](obj,obj.name,m['face'],h))
    points=[]
    for i in range(65):a=i*math.tau/64;x=math.cos(a)*w;y=math.sin(a)*v;points.append((x,y,zfront(x,y)))
    tube('Optical machined visor rim',points,.0013,m['metal'],h)
    for sign in (-1,1):
        sphere('Side status lens',(sign*rx*.97,0,0),(.005,.019,.017),m['shell'],h,24,16)
        torus('Status inset optical rim',(sign*(rx+.002),0,0),.017,.0013,m['led'],h,'X')
    tube('Rear shell service seam',[(0,ry*u,-rz*math.sqrt(1-u*u)-.0005) for u in (.91,.66,0,-.55)],.0007,m['dark'],h)
    # Nine exact state nodes. Expressions are screen geometry, not new state.
    for state in STATES:
        f=empty('Face_'+state,h);f['presence']=state
        f['expression']='NEUTRAL'
        def glyph(name,points,width=.0018):
            tube(name,[(x,y,zfront(x,y)+.0009) for x,y in points],width,m['eye'],f)
        if kind=='GIT' and state=='SUCCESS':
            f['expression']='CONFIRMING_CHECK'
            glyph('Repository confirmed check',[(-.021,.001),(-.006,-.013),(.024,.018)],.0027)
            continue
        if kind=='MAINTENANCE' and state=='ALERT':
            f['expression']='SERVICE_ALERT_TRIANGLE'
            glyph('Service attention triangle',[(-.025,-.018),(.025,-.018),(0,.024),(-.025,-.018)],.0018)
            glyph('Service attention stroke',[(0,-.002),(0,.012)],.0019)
            sphere('Service attention dot',(0,-.010,rz+.003),(.002,.002,.001),m['eye'],f,16,8)
            continue
        if kind=='DRONE' and state=='THINKING':
            f['expression']='OBSERVING_RETICLE'
            torus('Telemetry observing reticle',(0,0,rz+.0035),.022,.0013,m['eye'],f,'Z')
            for s in (-1,1):
                glyph('Telemetry horizontal scan',[(s*.014,0),(s*.031,0)],.001)
                glyph('Telemetry vertical scan',[(0,s*.014),(0,s*.028)],.001)
            continue
        if kind=='MAINTENANCE' and state=='THINKING':
            f['expression']='DIAGNOSTIC_RETICLE'
            torus('Diagnostic central reticle',(0,0,rz+.0035),.017,.0011,m['eye'],f,'Z')
        if kind=='MASCOT' and state=='WAITING':f['expression']='WINK'
        if kind=='MASCOT' and state in ('WORKING','SUCCESS'):f['expression']='HAPPY'
        if kind=='MASCOT' and state=='THINKING':f['expression']='CURIOUS'
        if kind=='DRONE' and state=='WORKING':f['expression']='FOCUSED'
        for sign in (-1,1):
            x=sign*.026;z=math.sqrt(max(0,1-(x/rx)**2))*rz+.0024
            if state=='BLOCKED':
                for k in (-1,1):tube('Error LED',[(x-.009,-k*.008,z),(x+.009,k*.008,z)],.0017,m['eye'],f)
            elif state=='SUCCESS' or kind=='MASCOT' and state=='WORKING':
                tube('Confirm LED',[(x+math.cos(a)*.0095,-.003+math.sin(a)*.007,z) for a in [i*math.pi/16 for i in range(17)]],.0018,m['eye'],f)
            elif kind=='MASCOT' and state=='WAITING' and sign==-1:
                glyph('Companion winking LED',[(x-.010,0),(x+.010,0)])
            elif kind=='DRONE' and state=='WORKING':
                glyph('Focused angled optical LED',[(x-sign*.009,.007),(x,0),(x+sign*.009,.003)],.0025)
            elif kind=='MASCOT' and state=='THINKING' or kind=='GIT' and state=='THINKING':
                torus('Curious optical ring',(x,0,z),.010,.0015,m['eye'],f,'Z')
            else:
                hy=.0016 if state in ('OFFLINE','EXHAUSTED') else .004 if state=='WAITING' and kind!='MASCOT' else .015 if state=='ALERT' else .011
                sphere('Screen optical eye',(x,0,z),(.010,hy,.0012),m['eye'],f,24,12)
        if state=='THINKING' and kind=='GIT':torus('Screen focus reticle',(.026,0,math.sqrt(1-(.026/rx)**2)*rz+.004),.015,.0008,m['eye'],f,'Z')
    return h
def wheel(parent,sign,x=.069,z=0,r=.036):
    pivot=empty('WheelLeft' if sign==-1 else 'WheelRight',parent,(sign*x,r,z));pivot['pivot_role']='wheel_x'
    o=cylinder('Elastomer wheel tread',(0,0,0),r,.029,M['dark'],pivot,vertices=40);o.rotation_euler.y=math.pi/2
    o=cylinder('Ceramic wheel hub',(sign*.015,0,0),r*.78,.003,M['shell'],pivot,vertices=40);o.rotation_euler.y=math.pi/2
    o=cylinder('Wheel recessed bearing',(sign*.017,0,0),r*.43,.003,M['metal'],pivot,vertices=32);o.rotation_euler.y=math.pi/2
    torus('Wheel optical service ring',(sign*.020,0,0),r*.57,.0013,M['led'],pivot,'X')
    for i in range(16):
        a=i*math.tau/16;obj=cube('Wheel traction groove',(0,math.sin(a)*r,math.cos(a)*r),(.026,.0018,.003),M['dark'],pivot,.0004);obj.rotation_euler.x=-a
    return pivot
def chassis(parent,m,maintenance=False):
    b=empty('BodyPivot',parent);b['pivot_role']='body';top=.159 if maintenance else .144
    lathe('Ceramic pear service chassis',[(.034,0),(.040,.029),(.060,.044),(.093,.054),(top-.027,.057),(top-.006,.049),(top,.032),(top,0)],m['shell'],b,48)
    lathe('Recessed lower mechanical casing',[(.029,0),(.029,.024),(.035,.031),(.056,.039),(.060,.036)],m['dark'],b,40)
    torus('Lowerbody optical seal',(0,.044,0),.031,.0017,m['led'],b)
    neck=.166 if maintenance else .153
    cylinder('Neck isolation collar',(0,neck,0),.026,.018,m['dark'],b,vertices=40);torus('Neck machined reveal',(0,neck,0),.027,.0014,m['metal'],b)
    for sign in (-1,1):
        arm=empty('ArmLeft' if sign==-1 else 'ArmRight',b,(sign*.055,.137,0));arm['pivot_role']='arm_z'
        sphere('Arm articulated shoulder',(0,0,0),(.015,.018,.019),m['dark'],arm,24,16)
        torus('Arm bearing edge',(sign*.008,0,0),.014,.0011,m['metal'],arm,'X')
        if not maintenance:
            wing=sphere('Rounded presenting flipper',(sign*.014,-.030,.009),(.017,.044,.012),m['shell'],arm,28,18);wing.rotation_euler.y=-sign*.17
        else:
            sphere('Upper articulated arm',(sign*.018,-.021,0),(.016,.030,.018),m['shell'],arm,28,18)
            elbow=empty('ElbowLeft' if sign==-1 else 'ElbowRight',arm,(sign*.025,-.044,0));elbow['pivot_role']='elbow_z'
            sphere('Elbow machined joint',(0,0,0),(.014,.014,.014),m['metal'],elbow,24,16)
            sphere('Lower articulated arm',(0,-.022,.006),(.015,.026,.017),m['shell'],elbow,24,16)
            sphere('Service gripper palm',(0,-.042,.013),(.016,.014,.016),m['shell'],elbow,24,16)
            for dx in (-.008,.008):sphere('Gripper rounded finger',(dx,-.043,.027),(.005,.011,.007),m['dark'],elbow,16,10)
    return b
def branch(parent):
    z=.057
    for x,y in ((-.010,.091),(-.010,.125),(.010,.125)):torus('Repository branch node',(x,y,z),.005,.0015,M['blue'],parent,'Z')
    tube('Repository branch spine',[(-.010,.095,z),(-.010,.121,z)],.0017,M['blue'],parent)
    tube('Repository branch fork',[(-.010,.109,z),(.010,.119,z),(.010,.121,z)],.0017,M['blue'],parent)
def wrench(parent,name,pos,size=.035):
    g=empty(name,parent,pos)
    cube('Tool ergonomic shaft',(0,-size*.65,0),(size*.24,size*1.40,size*.19),M['metal'],g,size*.08)
    torus('Tool lanyard socket',(0,-size*1.31,0),size*.20,size*.06,M['blue'],g,'Z')
    # Open U-jaw follows the approved spanner shape.
    points=[(-size*.36,size*.22,0),(-size*.38,-size*.02,0),(-size*.24,-size*.24,0),(0,-size*.32,0),(size*.24,-size*.24,0),(size*.38,-size*.02,0),(size*.36,size*.22,0)]
    tube('Wrench open service jaw',points,size*.09,M['metal'],g)
    return g
def export(name,root):
    # Batch within each semantic pivot; keep articulation/Face nodes separate.
    bpy.context.view_layer.update()
    for o in list(bpy.data.objects):
        if o.type!='MESH' or not o.parent:continue
        ancestor=o.parent
        while ancestor.parent and not (ancestor.name=='SupportRoot' or ancestor.name.startswith(('BodyPivot','HeadPivot','Face_','Arm','Elbow','Wheel','Rotor','Paw','TailPivot'))):ancestor=ancestor.parent
        if ancestor!=o.parent:
            world=o.matrix_world.copy();o.parent=ancestor;o.matrix_world=world
    bpy.context.view_layer.update()
    batches={}
    for o in list(bpy.data.objects):
        if o.type=='MESH':batches.setdefault((o.data.materials[0].name,o.parent.name),[]).append(o)
    for (material,pivot),objects in batches.items():
        if len(objects)<2:continue
        bpy.ops.object.select_all(action='DESELECT')
        for o in objects:o.select_set(True)
        bpy.context.view_layer.objects.active=objects[0];bpy.ops.object.join();bpy.context.object.name='Batch_'+material+'_'+pivot
    root['supportAsset']=name;root['visualOnly']=True;root['noExternalServices']=True
    bpy.context.scene.frame_set(1);bpy.context.view_layer.update();bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'assets/blender'/(name+'.blend')))
    bpy.ops.export_scene.gltf(filepath=str(ROOT/'public/assets/arcadia'/(name+'.glb')),export_format='GLB',export_yup=True,export_extras=True,export_animations=False,export_apply=True,export_cameras=False,export_lights=False)
    pivots=[o.name for o in bpy.data.objects if o.type=='EMPTY'];metadata.append({'asset':name,'bytes':(ROOT/'public/assets/arcadia'/(name+'.glb')).stat().st_size,'pivots':pivots,'faces':list(STATES),'source':'assets/blender/'+name+'.blend'})

metadata=[];protected={str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in (ROOT/'public/assets/arcadia/agent-canonical.glb',ROOT/'public/assets/arcadia/alpha-refinement-agent.glb')}
reset();M=palette();root=empty('SupportRoot');body=chassis(root,M);head(root,.231,M,(.088,.069,.074))
wheel(body,-1);wheel(body,1);branch(body)
export('support-git',root)

reset();M=palette();root=empty('SupportRoot');body=chassis(root,M,True);maintenanceHead=head(root,.247,M,kind='MAINTENANCE')
wheel(body,-1,x=.073,r=.037);wheel(body,1,x=.073,r=.037)
# Protective chassis boots and backpack with actual bays/rails/status lenses.
for s in (-1,1):
    cube('Ceramic wheel fairing',(s*.065,.045,.025),(.043,.047,.065),M['shell'],body,.012)
cube('Service backpack casing',(0,.129,-.067),(.117,.134,.052),M['dark'],body,.010)
cube('Backpack ceramic service cap',(0,.134,-.095),(.098,.108,.008),M['metal'],body,.009)
for x in (-.041,.041):
    cube('Backpack machined rail',(x,.136,-.102),(.010,.094,.009),M['shell'],body,.003)
    cube('Backpack battery optic',(x,.142,-.108),(.003,.061,.003),M['led'],body,.001)
for x in (-.026,0,.026):
    cylinder('Stored tool cartridge',(x,.204,-.065),.007,.046,M['metal'],body,vertices=20)
    cube('Cartridge safety cap',(x,.230,-.065),(.011,.009,.011),M['warm'],body,.002)
for y in (.090,.176):cube('Backpack safety locator',(0,y,-.103),(.052,.008,.003),M['warm'],body,.002)
wrench(body,'ChestWrenchMark',(0,.128,.059),.018)
held=wrench(bpy.data.objects['ElbowRight'],'HeldWrench',(0,-.026,.036),.033)
held.rotation_euler.y=-math.pi
cube('Top diagnostic camera',(0,.083,-.015),(.024,.014,.018),M['dark'],maintenanceHead,.004)
export('support-maintenance',root)

reset();M=palette();root=empty('SupportRoot');h=head(root,.091,M,(.087,.078,.073),kind='DRONE')
lathe('Orb lower sensor throat',[(.007,.015),(.010,.023),(.018,.028),(.023,.024)],M['dark'],root,40)
torus('Orb hover optic',(0,.010,0),.017,.0013,M['led'],root)
for s,label in ((-1,'Left'),(1,'Right')):
    tube('Rotor structural support',[(s*.065,.138,-.010),(s*.105,.183,-.010),(s*.128,.204,-.010)],.005,M['metal'],root)
    sphere('Rotor hinged shoulder',(s*.065,.139,-.01),(.008,.008,.008),M['dark'],root,20,12)
    hub=empty('Rotor'+label,root,(s*.128,.209,-.010));hub['pivot_role']='fan_y'
    cylinder('Rotor hub',(0,0,0),.012,.021,M['dark'],hub,vertices=24)
    torus('Rotor ceramic duct',(0,.008,0),.037,.004,M['shell'],hub)
    torus('Rotor protected blue rim',(0,.008,0),.039,.0012,M['led'],hub)
    for i in range(3):
        a=i*math.tau/3
        blade=cube('Rotor balanced blade',(math.sin(a)*.016,.008,math.cos(a)*.016),(.009,.002,.025),M['metal'],hub,.001);blade.rotation_euler.z=-a
export('support-drone',root)

reset();M=palette();root=empty('SupportRoot');body=empty('BodyPivot',root)
sphere('Seated ceramic torso',(0,.072,-.010),(.056,.059,.055),M['shell'],body,40,24)
lathe('Mascot neck isolation',[(.119,.024),(.128,.031),(.138,.030)],M['dark'],body,40)
h=head(root,.199,M,(.080,.069,.065),kind='MASCOT')
def ear(sign):
    # Soft bevelled robotic ears: genuine solid geometry with recessed liner.
    verts=[xyz((sign*.037,.046,-.016)),xyz((sign*.065,.044,-.006)),xyz((sign*.067,.079,-.009)),xyz((sign*.037,.046,.010)),xyz((sign*.065,.044,.016)),xyz((sign*.067,.079,.010))]
    faces=[(0,1,2),(3,5,4),(0,3,4,1),(1,4,5,2),(2,5,3,0)];mesh=bpy.data.meshes.new('EarShell');mesh.from_pydata(verts,[],faces);mesh.update();o=bpy.data.objects.new('Ceramic feline ear',mesh);bpy.context.collection.objects.link(o);api['parent'](o,o.name,M['shell'],h)
    bevel=o.modifiers.new('Ear soft ceramic rim','BEVEL');bevel.width=.004;bevel.segments=3;bpy.context.view_layer.objects.active=o;bpy.ops.object.modifier_apply(modifier=bevel.name);api['smooth'](o)
    tube('Ear dark inset',[(sign*.047,.052,.015),(sign*.061,.052,.017),(sign*.064,.079,.015),(sign*.047,.052,.015)],.004,M['dark'],h)
    tube('Ear status highlight',[(sign*.055,.055,.020),(sign*.063,.073,.017)],.0018,M['led'],h)
for s in (-1,1):ear(s)
for s,label in ((-1,'Left'),(1,'Right')):
    for front in (True,False):
        z=.047 if front else -.038;x=s*(.036 if front else .047)
        paw=empty(('PawFront' if front else 'PawRear')+label,body,(x,.025,z));paw['pivot_role']='paw_x'
        sphere('Ceramic articulated paw',(0,0,0),(.019,.025,.024),M['shell'],paw,28,16)
        for dx in (-.007,.007):tube('Paw toe seam',[(dx,-.008,.022),(dx,-.017,.018)],.0006,M['dark'],paw)
        sphere('Recessed paw pad',(0,-.016,0),(.013,.004,.018),M['dark'],paw,20,12)
    sphere('Mascot thigh bearing',(s*.053,.052,-.026),(.008,.021,.023),M['dark'],body,24,16)
    for k in range(3):tube('Feline cheek trace',[(s*.048,-.021-k*.008,.052),(s*.064,-.021-k*.008,.044)],.0007,M['metal'],h)
tail=empty('TailPivot',body,(-.046,.050,-.042));tail['pivot_role']='tail_y'
path=[(0,0,0),(-.031,.004,-.015),(-.044,.032,-.016),(-.044,.068,-.014),(-.054,.095,-.008),(-.071,.112,.007)]
tube('Curved mechanical tail',path,.010,M['dark'],tail)
tube('Tail optical inset',[(p[0]+.003,p[1],p[2]+.007) for p in path[1:]],.0016,M['led'],tail)
sphere('Tail ceramic tip',path[-1],(.011,.012,.011),M['metal'],tail,20,12)
torus('Mascot collar seal',(0,.133,0),.031,.003,M['metal'],body)
sphere('Collar status medallion',(0,.132,.036),(.009,.009,.003),M['led'],body,24,12)
torus('Collar medallion trim',(0,.132,.040),.010,.0012,M['shell'],body,'Z')
export('support-almofadas',root)
assert all(hashlib.sha256((ROOT/p).read_bytes()).hexdigest()==h for p,h in protected.items())
(OUT/'asset-export.json').write_text(json.dumps({'models':metadata,'protectedHashes':protected},indent=2),encoding='utf-8')
print('SUPPORT_BOTS_EXPORTED',json.dumps(metadata),flush=True)
