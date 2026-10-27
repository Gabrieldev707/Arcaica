"""Finish the two existing operational room interiors; historical inputs readonly.
Derive existing layout/anchors, add mechanical finish rather than filler props.
"""
import ast,pathlib,sys,json,math,bpy
sys.dont_write_bytecode=True
ROOT=pathlib.Path(__file__).resolve().parents[2]
source=ROOT/'assets/blender/build_alpha_operational_rooms.py'
tree=ast.parse(source.read_text(encoding='utf-8-sig'))
class Versions(ast.NodeTransformer):
    def visit_Constant(self,node):
        if isinstance(node.value,str):
            node.value=node.value.replace('alpha-consolidation','alpha-final')
        return node
tree=ast.fix_missing_locations(Versions().visit(tree))
split=next(i for i,n in enumerate(tree.body) if isinstance(n,ast.Expr) and isinstance(n.value,ast.Call) and ast.unparse(n.value.func)=='reset')
ns={'__file__':str(source),'__name__':'alpha_final_rooms'}
exec(compile(ast.Module(body=tree.body[:split],type_ignores=[]),str(source),'exec'),ns)
kit=ns['kit'];mat=ns['mat'];cylinder=ns['cylinder'];tube=ns['tube'];empty=ns['empty'];sphere=ns['sphere']
raw_palette=ns['palette'];raw_export=ns['export_room']

def cube(name,p,s,m,par=None,bevel=.05):
    bpy.ops.mesh.primitive_cube_add(size=1,location=ns['api']['xyz'](p));obj=bpy.context.object
    obj.scale=(s[0],s[2],s[1]);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    ns['api']['parent'](obj,name,m,par)
    if bevel:
        mod=obj.modifiers.new('Scale-conscious manufactured radius','BEVEL');mod.width=min(bevel,min(s)/3)
        mod.segments=1 if min(s)<.05 else 2
        bpy.context.view_layer.objects.active=obj;bpy.ops.object.modifier_apply(modifier=mod.name)
        mod=obj.modifiers.new('Production weighted normals','WEIGHTED_NORMAL');bpy.ops.object.modifier_apply(modifier=mod.name)
    return obj

def torus(name,p,r,t,m,par=None,vertical=False):
    bpy.ops.mesh.primitive_torus_add(major_radius=r,minor_radius=t,major_segments=32 if r<.15 else 64,minor_segments=6,location=ns['api']['xyz'](p),rotation=(math.pi/2,0,0) if vertical else (0,0,0))
    return ns['api']['smooth'](ns['api']['parent'](bpy.context.object,name,m,par))

def palette(accent):
    m={}
    # Author albedo in sRGB and physically distinct finishes; avoid uniformly
    # white ceramic equipment while keeping the approved family/room accent.
    def replace(key,name,color,rough,metal=0,emission=0):m[key]=mat(name,color,rough,metal,emission)
    replace('shell','FinalRoomCeramic','#cdd5d4',.32,.025)
    replace('panel','FinalRoomSatin','#a6b7bc',.52,.015)
    replace('metal','FinalRoomTitanium','#496574',.34,.78)
    replace('trim','FinalRoomBrushed','#a6bbc3',.27,.88)
    replace('dark','FinalRoomGraphite','#101c25',.70,.06)
    replace('accent','OperationalAccentLED',accent,.4,0,1.15)
    m['rubber']=mat('FinalRoomWorkSurface','#1b2b36',.81,.025)
    m['copper']=mat('FinalRoomCopper','#9c6e48',.43,.72)
    m['board']=mat('FinalRoomCircuitBoard','#193f42',.63,.03)
    m['warm']=mat('FinalRoomServiceWarm','#ffd1a3',.42,0,.63)
    m['screen']=mat('OperationalScreenGlass','#071722',.26,.025,.05)
    m['glass']=mat('OperationalScannerGlass','#8ca9b1',.09,.01,0,.055)
    return m

def finish_cube(name,p,s,m,par=None,bevel=.05):
    materials=ns.get('m',{})
    if name in ('Simulation emitter chassis','Evaluation console housing','Workbench modular drawer foot','Fabricator base','Scanner support spine','Reusable component cassette'):
        m=materials.get('metal',m)
    if name in ('Console service inset','Fabricator service hatch','Storage fitted shelf'):
        m=materials.get('dark',m)
    if name in ('Fabricator upper enclosure','Emitter top hood','Console floating top'):
        m=materials.get('metal',m)
    return cube(name,p,s,m,par,bevel)

def fastener(m,par,x,y,z,r=.008):
    obj=cylinder('Recessed flush service fastener',(x,y,z),r,.007,m['trim'],par,vertices=10)
    obj.rotation_euler.x=math.pi/2

def board(m,par,x,y,z,scale=1):
    cube('Inspection circuit assembly',(x,y,z),(.23*scale,.016,.18*scale),m['board'],par,.009)
    cube('Central diagnostic chip',(x,y+.018,z),(.083*scale,.025,.067*scale),m['dark'],par,.006)
    for side in (-1,1):
        for j in range(4):cube('Board interface connector',(x+side*.106*scale,y+.014,z-.055*scale+j*.035*scale),(.018*scale,.014,.020*scale),m['copper'],par,.003)
    for j in range(3):cylinder('Board choke',(x-.064*scale+j*.062*scale,y+.023,z-.059*scale),.015*scale,.021,m['metal'],par,vertices=12)

def academy_finish(m,root):
    # A segmented calibration rim and directional aperture hardware gives
    # these devices specific training roles without humanoid fitness gear.
    for i in range(8):
        a=i*math.tau/8+.09
        kit.annulus('Arena segmented machined calibration',1.454,1.512,.433,a,a+.43,m['trim'],root,10)
        for j in range(3):
            aa=a+.065+j*.14
            mark=cube('Arena optical reference inset',(math.sin(aa)*1.485,.438,math.cos(aa)*1.485),(.019,.003,.042),m['dark'],root,0)
            mark.rotation_euler.z=-aa
    for sign in (-1,1):
        x,z=sign*1.84,-.58
        for side in (-1,1):
            cube('Emitter ceramic cheek',(x+side*.156,1.035,z),(.029,.85,.242),m['shell'],root,.024)
            cube('Emitter cheek reveal',(x+side*.174,1.035,z+.041),(.006,.62,.079),m['dark'],root,.003)
        for yy in (.79,1.01,1.23):
            torus('Optical target machined housing',(x,yy,z+.168),.080,.006,m['trim'],root,True)
            cylinder('Target inner optical lens',(x,yy,z+.178),.052,.012,m['screen'],root,vertices=24).rotation_euler.x=math.pi/2
            for dx in (-.097,.097):fastener(m,root,x+dx,yy,z+.170,.005)
        cube('Emitter lower serial plate',(x,.612,z+.17),(.186,.051,.013),m['panel'],root,.007)
        cube('Emitter charging seam',(x,.505,z+.15),(.012,.14,.008),m['accent'],root,.002)
    for sign in (-1,1):
        x,z=sign*1.30,-1.51
        cube('Console ceramic inner cheek',(x+sign*.319,.798,z),(.022,.60,.367),m['shell'],root,.012)
        cube('Console low structural plinth',(x,.398,z),(.59,.09,.42),m['dark'],root,.018)
        for j in range(5):cube('Console thermal service vent',(x-.19+j*.095,.982,z+.245),(.030,.064,.010),m['metal'],root,.004)
        for dx in (-.235,.235):fastener(m,root,x+dx,.57,z+.261)
        cube('Console optical connector',(x,.49,z+.254),(.108,.040,.021),m['trim'],root,.005)
        for j in (-1,1):cube('Console tactile navigator',(x+j*.22,1.272,z-.075),(.032,.011,.082),m['trim'],root,.007)
    # Low wall service band keeps visual identity beneath the existing display.
    cube('Academy integrated environmental service',(0,.62,-2.20),(1.25,.28,.081),m['metal'],root,.028)
    for j in range(8):cube('Academy environmental louvre',(-.49+j*.14,.62,-2.151),(.058,.118,.012),m['dark'],root,.004)
    cube('Arena standby circulation locator',(0,.465,-1.69),(.54,.019,.13),m['shell'],root,.016)
    for s in (-1,1):cube('Arena standby optical guide',(s*.21,.477,-1.69),(.049,.004,.055),m['accent'],root,.003)

def workshop_finish(m,root):
    # Replace generic cubes on the workmat with recognisable assemblies.
    board(m,root,-.40,1.190,-.33,.74)
    board(m,root,-.14,1.190,-.34,.75)
    x,y,z=.21,1.205,-.32
    cylinder('Precision motor housing',(x,y,z),.064,.079,m['trim'],root,vertices=32)
    torus('Motor machined retaining collar',(x,y+.049,z),.058,.006,m['copper'],root)
    cylinder('Motor diagnostic shaft',(x,y+.070,z),.015,.039,m['metal'],root,vertices=16)
    for side in (-1,1):
        xx=side*.66
        for yy in (.49,.685,.88):
            cube('Drawer dark fitted gasket',(xx,yy,.073),(.405,.160,.012),m['dark'],root,.009)
            cube('Drawer selective ceramic face',(xx,yy,.084),(.375,.135,.011),m['shell'],root,.009)
            cube('Drawer machined recessed handle',(xx,yy+.027,.095),(.127,.019,.012),m['trim'],root,.005)
        cube('Workbench support foundation',(xx,.388,-.31),(.40,.055,.64),m['dark'],root,.014)
    for x in (-.83,.83):
        for z in (-.61,-.03):cylinder('Bench assembly fastener',(x,1.16,z),.008,.005,m['trim'],root,vertices=12)
    cube('Workbench sealed data outlet',(.71,.969,.139),(.197,.05,.014),m['dark'],root,.006)
    for j in range(3):cube('Workbench data outlet',(.654+j*.055,.969,.151),(.023,.020,.009),m['trim'],root,.003)
    # A compact jointed inspection arm, not a decorative humanoid object.
    g=empty('Bench inspection arm',root,(.68,1.163,-.38))
    cylinder('Inspection arm anchor',(0,.025,0),.10,.05,m['metal'],g,vertices=32)
    cylinder('Inspection arm spindle',(0,.084,0),.057,.074,m['trim'],g,vertices=24)
    tube('Arm linked lower metal',[(0,.108,0),(.056,.243,-.03)],.028,m['metal'],g)
    tube('Arm ceramic lower fairing',[(.006,.126,.002),(.045,.219,-.022)],.020,m['shell'],g)
    sphere('Inspection arm elbow',(.055,.240,-.03),(.045,.045,.045),m['dark'],g,20,12)
    tube('Arm linked optical boom',[(.055,.240,-.03),(-.083,.310,.021)],.021,m['metal'],g)
    cube('Inspection arm optical end',(-.10,.299,.032),(.084,.069,.096),m['shell'],g,.019)
    cube('Inspection end blue lens',(-.10,.263,.043),(.048,.006,.048),m['screen'],g,.006)
    # Chamber and gantry finish: mechanics visible through restrained glass.
    g=empty('Fabricator precision finish',root,(1.47,0,-1.03))
    for sign in (-1,1):
        cylinder('Fabricator vertical precision rail',(sign*.21,1.155,-.187),.012,.49,m['trim'],g,vertices=12)
        cylinder('Fabricator rail bearing',(sign*.21,1.23,-.187),.027,.049,m['metal'],g,vertices=16)
        cube('Chamber bed fixture',(sign*.23,.897,0),(.025,.015,.40),m['trim'],g,.005)
        cube('Fabricator side service fairing',(sign*.355,.592,0),(.026,.30,.48),m['panel'],g,.014)
    cube('Gantry drive guide',(0,1.384,.015),(.46,.012,.019),m['dark'],g,.004)
    cube('Inspection chassis machined bezel',(0,1.541,.357),(.55,.065,.018),m['trim'],g,.007)
    for x in (-.265,.265):
        for yy in (.88,1.465):fastener(m,g,x,yy,.347)
    cube('Fabricator lower operating stripe',(0,.773,.344),(.42,.017,.009),m['warm'],g,.004)
    for x in (-.18,.18):cylinder('Fabricator bed standoff',(x,.853,.15),.014,.032,m['metal'],g,vertices=12)
    # A small printed lattice object offers a readable manufactured outcome.
    for i in range(6):
        a=i*math.tau/6
        tube('Printed lattice rib',[(math.sin(a)*.09,.91,math.cos(a)*.09),(math.sin(a+.25)*.075,1.02,math.cos(a+.25)*.075)],.008,m['copper'],g)
    torus('Printed lattice cap',(0,1.025,0),.077,.009,m['trim'],g)
    # Rack hardware and optical identity plates, not repetitive white boxes.
    g=empty('Storage hardware finish',root,(-1.48,0,-1.14))
    for j in range(4):
        y=.42+j*.375
        for sign in (-1,1):
            x=sign*.169
            cube('Cassette ceramic identifier',(x,y+.131,.192),(.188,.106,.014),m['panel'],g,.010)
            cube('Cassette handle mechanical inset',(x,y+.120,.204),(.070,.021,.012),m['trim'],g,.004)
            for dx in (-.11,.11):fastener(m,g,x+dx,y+.187,.197,.004)
    # Scanner optical assembly and warm bench task illumination.
    g=empty('Scanner finish',root,(-1.71,0,.19))
    for x in (-.13,.13):
        torus('Scanner underside lens ring',(x,1.352,.024),.035,.005,m['trim'],g)
        cylinder('Scanner optical lens',(x,1.346,.024),.028,.005,m['screen'],g,vertices=20)
    cube('Scanner service locator',(0,1.478,.099),(.123,.023,.012),m['accent'],g,.004)
    cube('Rear diagnosis non-slip work insert',(0,1.097,-1.76),(.89,.005,.28),m['rubber'],root,.006)
    board(m,root,-.27,1.111,-1.76,.63)
    cube('Rear diagnostic task lamp',(0,2.102,-1.973),(1.27,.016,.066),m['warm'],root,.007)

def export_room(name):
    m,root=ns['m'],ns['root']
    if name.endswith('academy'):academy_finish(m,root)
    else:workshop_finish(m,root)
    root['finish_revision']='Alpha final: selective ceramic, mechanical readability'
    raw_export(name)

ns.update(palette=palette,cube=finish_cube,torus=torus,export_room=export_room)
# Main source layout stays readonly; remove the old generic three block parts
# because the final workmat carries real circuit/motor inspection assemblies.
class Components(ast.NodeTransformer):
    def visit_For(self,node):
        if any(isinstance(n,ast.Constant) and n.value=='Prototype component' for n in ast.walk(node)):
            return None
        return self.generic_visit(node)
tail=ast.fix_missing_locations(Components().visit(ast.Module(body=tree.body[split:],type_ignores=[])))
exec(compile(tail,str(source),'exec'),ns)
