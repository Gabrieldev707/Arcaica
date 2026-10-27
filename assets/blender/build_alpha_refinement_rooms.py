"""Macro-identity refinement for existing Academy/Workshop, sources readonly."""
import ast,pathlib,sys,math,json,bpy
sys.dont_write_bytecode=True
ROOT=pathlib.Path(__file__).resolve().parents[2]
source=ROOT/'assets/blender/build_alpha_final_rooms.py'
tree=ast.parse(source.read_text(encoding='utf-8-sig'))
class Version(ast.NodeTransformer):
    def visit_Constant(self,n):
        if isinstance(n.value,str):n.value=n.value.replace('alpha-final','alpha-refinement')
        return n
tree=ast.fix_missing_locations(Version().visit(tree))
cut=next(i for i,n in enumerate(tree.body) if isinstance(n,ast.Expr) and isinstance(n.value,ast.Call) and ast.unparse(n.value.func)=='exec' and 'tail' in ast.unparse(n))
ctx={'__file__':str(source),'__name__':'room_refinement_helpers'}
exec(compile(ast.Module(body=tree.body[:cut],type_ignores=[]),str(source),'exec'),ctx)
ns=ctx['ns'];stage=ROOT/'review/alpha-refinement/rooms/staging';stage.mkdir(parents=True,exist_ok=True)
ns['stage']=stage;ns['api'].update(OUT=stage,SRC=stage)
cube=ctx['cube'];cylinder=ctx['cylinder'];torus=ctx['torus'];sphere=ctx['sphere'];tube=ctx['tube'];empty=ctx['empty'];mat=ctx['mat'];kit=ctx['kit']
original_export=ns['export_room']

def remove_group(name):
    obj=bpy.data.objects.get(name)
    if obj:
        for child in list(obj.children_recursive):bpy.data.objects.remove(child,do_unlink=True)
        bpy.data.objects.remove(obj,do_unlink=True)

def target(m,root,x,z,yaw,scale=1):
    g=empty('Directional simulation target',root,(x,0,z));g.rotation_euler.z=-yaw
    cylinder('Target anchored foot',(0,.405,0),.23,.10,m['metal'],g,vertices=32)
    cube('Target precision telescoping rail',(0,.86,-.046),(.068,.85,.075),m['trim'],g,.018)
    for j in range(4):cube('Target rail indexed detent',(0,.64+j*.115,.001),(.042,.026,.008),m['dark'],g,.004)
    y=1.34
    face=cylinder('Simulation target impact surface',(0,y,.002),.245*scale,.095,m['rubber'],g,vertices=48);face.rotation_euler.x=math.pi/2
    torus('Target ceramic outer frame',(0,y,.043),.243*scale,.031,m['shell'],g,True)
    torus('Target recessed response halo',(0,y,.078),.181*scale,.009,m['accent'],g,True)
    torus('Target central optical scoring ring',(0,y,.080),.079*scale,.008,m['trim'],g,True)
    lens=cylinder('Target optical centre',(0,y,.082),.049*scale,.013,m['screen'],g,vertices=24);lens.rotation_euler.x=math.pi/2
    for i in range(4):
        a=i*math.pi/2
        cube('Target attack calibration notch',(math.sin(a)*.209*scale,y+math.cos(a)*.209*scale,.080),(.026,.015,.006),m['tactical'],g,.003)

def academy_identity(m,root):
    m['tactical']=mat('AcademyTacticalLED','#ee5f77',.43,0,1.8)
    for obj in list(bpy.context.scene.objects):
        if obj.type=='MESH' and obj.name.startswith(('Simulation emitter','Emitter','Optical target machined housing','Target inner optical lens')):
            bpy.data.objects.remove(obj,do_unlink=True)
    for sign in (-1,1):
        x,z=sign*1.95,-1.01
        cube('Simulation gantry mounted footing',(x,.395,z),(.25,.09,.28),m['metal'],root,.029)
        cube('Gantry indexed structural spine',(x,1.35,z),(.098,1.84,.13),m['metal'],root,.025)
        cube('Gantry selective ceramic facing',(x,1.31,z+.074),(.068,1.32,.023),m['shell'],root,.013)
        cube('Gantry red-team recessed locator',(x,1.39,z+.090),(.009,.74,.008),m['tactical'],root,.003)
        for yy in (.54,2.12):ctx['fastener'](m,root,x,yy,z+.098,.009)
    cube('Tactical overhead gantry',(0,2.284,-1.01),(4.06,.11,.22),m['metal'],root,.035)
    cube('Overhead projection service reveal',(0,2.226,-.968),(3.41,.027,.052),m['dark'],root,.008)
    for x in (-.66,0,.66):
        g=empty('Directional projection optics',root,(x,2.225,-.88));g.rotation_euler.x=-.31
        cube('Projector ceramic body',(0,-.054,0),(.16,.095,.18),m['shell'],g,.025)
        cube('Projector dark underside',(0,-.105,.035),(.10,.013,.10),m['dark'],g,.008)
        cylinder('Projection optical lens',(0,-.117,.035),.033,.008,m['screen'],g,vertices=20)
        torus('Projection lens recessed collar',(0,-.119,.035),.040,.004,m['trim'],g)
    target(m,root,-1.64,-.33,.34,1);target(m,root,1.66,-.40,-.34,.93)
    for sign in (-1,1):
        for j in range(3):
            bar=cube('Arena approach directional chevron',(sign*(.66+j*.045),.437,.98+j*.064),(.12,.003,.015),m['tactical'],root,0);bar.rotation_euler.z=-sign*.45
    cube('Academy tactical identity bar',(0,2.17,-2.015),(1.80,.019,.029),m['tactical'],root,.004)

def robotic_arm(m,root):
    g=empty('Full scale precision repair arm',root,(-1.71,0,.19))
    cylinder('Repair fixture anchored pedestal',(0,.411,0),.282,.122,m['metal'],g,vertices=48)
    torus('Repair pedestal recessed amber',(0,.478,0),.244,.009,m['accent'],g)
    cylinder('Repair yaw drive housing',(0,.583,0),.166,.21,m['shell'],g,vertices=36)
    cylinder('Repair yaw dark rotary bearing',(0,.71,0),.123,.05,m['dark'],g,vertices=32)
    p0=(0,.738,0);p1=(.09,1.218,-.087);p2=(.48,1.43,-.09);p3=(.62,1.285,-.013)
    for name,a,b,width in [('Shoulder ceramic structural link',p0,p1,.082),('Elbow ceramic structural link',p1,p2,.064),('Wrist machined structural link',p2,p3,.038)]:
        tube(name,[a,b],width,m['shell'] if 'ceramic' in name else m['metal'],g)
        tube('Dark service cable along link',[(a[0]-.055,a[1],a[2]-.018),(b[0]-.055,b[1],b[2]-.018)],.014,m['dark'],g)
    for a,r in ((p0,.111),(p1,.10),(p2,.076),(p3,.054)):
        bearing=cylinder('Articulated joint circular drive',a,r,.128,m['metal'],g,vertices=32);bearing.rotation_euler.x=math.pi/2
        torus('Articulated joint machined cap',(a[0],a[1],a[2]+.069),r*.76,.009,m['trim'],g,True)
        cap=cylinder('Joint service disc',(a[0],a[1],a[2]+.075),r*.55,.012,m['dark'],g,vertices=24);cap.rotation_euler.x=math.pi/2
    cube('Repair wrist optical gripper',(p3[0],p3[1]-.057,p3[2]),(.10,.11,.085),m['shell'],g,.022)
    for sign in (-1,1):
        cube('Precision repair gripper jaw',(p3[0]+sign*.052,p3[1]-.134,p3[2]),(.021,.11,.049),m['trim'],g,.009)
        cube('Grip insulating tool pad',(p3[0]+sign*.039,p3[1]-.177,p3[2]),(.012,.041,.04),m['dark'],g,.004)
    cube('Tool tip blue optical feedback',(p3[0],p3[1]-.112,p3[2]+.048),(.044,.027,.012),m['screen'],g,.004)

def workshop_identity(m,root):
    remove_group('Bench inspection arm');remove_group('Agent maintenance scanner');remove_group('Scanner finish')
    robotic_arm(m,root)
    g=empty('Inspection drive disassembly',root,(.10,1.169,-.35))
    for offset,y,r in ((-.08,.043,.137),(.17,.048,.113),(.40,.031,.137)):
        cylinder('Disassembled drive housing',(offset,y,0),r,.053,m['metal'] if offset<.2 else m['shell'],g,vertices=40)
        torus('Drive machined retaining ring',(offset,y+.031,0),r*.80,.007,m['trim'],g)
        if offset<.2:
            for j in range(8):
                a=j*math.tau/8
                cube('Drive coil module',(offset+math.sin(a)*r*.63,y+.037,math.cos(a)*r*.63),(.024,.018,.036),m['copper'],g,.005)
        cylinder('Drive central service seat',(offset,y+.034,0),r*.34,.032,m['dark'],g,vertices=24)
    g=empty('Precision service tool cradle',root,(-.61,1.169,-.30))
    for sign in (-1,1):
        z=sign*.104
        cube('Instrument retained insulating bed',(0,.009,z),(.25,.018,.067),m['dark'],g,.009)
        tube('Calibration probe body',[(-.08,.038,z),(.068,.038,z)],.018,m['trim'],g)
        tube('Calibration insulated grip',[(-.065,.038,z),(.0,.038,z)],.025,m['shell'],g)
        tube('Probe precision tip',[(.069,.038,z),(.116,.038,z)],.006,m['metal'],g)
        cube('Probe status locator',(-.040,.063,z),(.038,.007,.009),m['accent'],g,.002)
    g=empty('Workshop diagnostic service rail',root,(.07,0,-1.784))
    cube('Diagnostic modular backplate',(0,1.149,0),(1.12,.20,.05),m['metal'],g,.025)
    for x in (-.39,0,.39):
        cube('Quick tool retained slot',(x,1.153,.051),(.196,.113,.041),m['dark'],g,.010)
        cube('Retained diagnostic instrument',(x,1.202,.088),(.074,.158,.082),m['shell'],g,.021)
        cube('Instrument diagnostic optical face',(x,1.219,.131),(.047,.094,.008),m['screen'],g,.009)
    cube('Amber bench functional identity bar',(0,1.045,.161),(1.10,.015,.01),m['accent'],g,.003)
    for sign in (-1,1):cube('Fabricator amber chamber cove',(1.47+sign*.247,1.255,-.760),(.009,.47,.008),m['accent'],root,.002)

def refinement_export(name):
    base=ctx['raw_export']
    def final_export(n):
        m,root=ns['m'],ns['root']
        if n.endswith('academy'):academy_identity(m,root)
        else:workshop_identity(m,root)
        root['room_identity']='Tactical Agent simulation' if n.endswith('academy') else 'Precision manufacture and repair'
        root['presentation_only']=True
        base(n)
    ctx['raw_export']=final_export
    try:original_export(name)
    finally:ctx['raw_export']=base

ns['export_room']=refinement_export
exec(compile(ctx['tail'],str(source),'exec'),ns)
print('REFINEMENT_ROOM_EXPORTS',json.dumps(ns['api']['META']),flush=True)
