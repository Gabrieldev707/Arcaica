"""Versioned Alpha presentation kit. Never overwrites frozen Command/Agent assets."""
import ast,pathlib,sys,json,math,bpy
from mathutils import Matrix
ROOT=pathlib.Path(__file__).resolve().parents[2]
source=ROOT/'assets/blender/build_arcadia_assets.py';tree=ast.parse(source.read_text(encoding='utf-8-sig'));library=[]
for node in tree.body:
    if isinstance(node,ast.Expr) and isinstance(node.value,ast.Call) and ast.unparse(node.value.func)=='sys.path.insert':break
    library.append(node)
api={'__file__':str(source),'__name__':'alpha_helpers'};exec(compile(ast.Module(body=library,type_ignores=[]),str(source),'exec'),api)
stage=ROOT/'review/sector-alpha/staging';stage.mkdir(parents=True,exist_ok=True)
api.update(OUT=stage,SRC=stage);sys.path.insert(0,str(ROOT/'assets/blender'))
import integrated_habitat as kit
kit.install(api)
globals().update({k:api[k] for k in ('reset','empty','mat','cube','tube','torus','cylinder','lathe','export')})
def flatten_export(name):
    bpy.context.view_layer.update()
    for obj in list(bpy.context.scene.objects):
        if obj.type!='MESH':continue
        root=obj.parent
        while root and root.parent:root=root.parent
        world=obj.matrix_world.copy();obj.parent=None;obj.data.transform(world);obj.matrix_world=Matrix.Identity(4);obj.parent=root
    export(name,'review/runtime-final-art/approved-target.png')
def palette():
    m=kit.palette();m['shell']=mat('AlphaCeramic','#c8d0d1',.38,0)
    m['metal']=mat('AlphaTitanium','#71848e',.38,.78)
    m['dark']=mat('AlphaGraphite','#233642',.72,.25)
    m['trim']=mat('AlphaBrushed','#b4bec3',.28,.75)
    m['seat']=mat('AlphaFabric','#4c6774',.89,0)
    m['led']=mat('AlphaCyan','#4ebfe9',.42,0,1.8)
    m['warm']=mat('AlphaWarm','#f1c9a0',.5,0,1.0)
    return m
reset();m=palette();root=empty('Alpha Landscape');root['visualOnly']=True
cylinder('Habitat continuous subfloor',(0,-.09,0),13.95,.18,m['dark'],root,vertices=128)
for band,(inner,outer) in enumerate([(0,5.15),(5.18,7.12),(7.16,11.8),(11.84,13.94)]):
    for i in range(40):
        a=i*math.tau/40
        kit.annulus('Mineral plaza' if band==0 else 'Circulation modular stone',inner,outer,.012,a+.0007,a+math.tau/40-.0007,m['deck'] if band in (0,2) else m['walk'],root,4)
for r in (5.14,7.14,13.9):
    kit.annulus('Recessed brushed boundary',r-.033,r+.033,.015,0,math.tau,m['trim'],root,128)
    for i in range(20):kit.inset_arc('Functional circulation illumination',r-.065,.021,i*math.tau/20+.018,(i+1)*math.tau/20-.018,m['warm'] if r==5.14 else m['led'],.012,root)
positions=[(-8.1,-6.25),(8.1,-6.25),(-9.65,3.4),(0,10.2),(9.65,3.4)]
for i,(x,z) in enumerate(positions):
    a=math.atan2(x,z);length=math.hypot(x,z);start=5.2;end=length+2.7
    g=empty('Room visual route '+str(i),root,(math.sin(a)*(start+end)/2,0,math.cos(a)*(start+end)/2));g.rotation_euler.z=-a
    cube('Graphite path shoulders',(0,.034,0),(1.90,.045,end-start),m['dark'],g,.025)
    cube('Walkable mineral path',(0,.065,0),(1.65,.028,end-start-.06),m['walk'],g,.025)
    for sign in (-1,1):cube('Path integrated LED',(sign*.83,.083,0),(.018,.014,end-start-.1),m['led'],g,.004)
    for j in range(5):cube('Flush circulation seam',(0,.082,-(end-start)/2+(j+.5)*(end-start)/5),(1.59,.004,.008),m['trim'],g,0)
# Four social pockets; leave radial Room routes unobstructed.
for i,a in enumerate((.75,2.35,3.45,5.45)):
    x,z=math.sin(a)*4.48,math.cos(a)*4.48
    kit.social_bench('Social bench '+str(i),x,z,-a,m,root,2.0)
    g=empty('Social garden '+str(i),root,(math.sin(a+.24)*4.35,0,math.cos(a+.24)*4.35));g.rotation_euler.z=-a
    cube('Garden ceramic enclosure',(0,.23,0),(1.30,.46,.58),m['shell'],g,.15)
    cube('Garden soil',(0,.465,0),(1.1,.012,.40),m['soil'],g,.03)
    for j in (-.32,.32):kit.foliage('Pocket foliage '+str(i)+str(j),j,.47,0,m,g,.78,'broad',False)
flatten_export('alpha-landscape')

reset();m=palette();root=empty('Alpha corridor continuation');root['visualOnly']=True;root['length_m']=6.1;root['connection']='future destination; not a route'
# Local +Z points away from Alpha. Seal the far end; no portals into empty space.
cube('Corridor chassis',(0,-.43,3.0),(4.5,.58,6.6),m['metal'],root,.16)
cube('Corridor mineral tread',(0,-.11,3.0),(3.25,.08,6.45),m['walk'],root,.03)
for s in (-1,1):
    cube('Pressure tunnel wall',(s*1.94,1.50,3.0),(.35,3.55,6.5),m['dark'],root,.09)
    cube('Hull outer fairing',(s*2.20,1.62,3.25),(.40,3.70,6.0),m['metal'],root,.11)
    cube('Tunnel cove',(s*1.73,2.95,3.0),(.026,.027,6.15),m['warm'],root,.005)
    cube('Tunnel floor guide',(s*1.53,-.058,3.0),(.021,.014,6.24),m['led'],root,.004)
    for j in range(5):cube('Hull inspection panel',(s*2.43,1.42,.7+j*1.17),(.035,2.15,1.09),m['trim'],root,.026)
for j in range(4):
    z=.65+j*1.5
    cube('Tunnel pressure rib header',(0,3.16,z),(4.35,.23,.21),m['trim'],root,.04)
    for s in (-1,1):cube('Tunnel pressure rib jamb',(s*1.74,1.45,z),(.17,3.25,.21),m['trim'],root,.03)
cube('Hull roof',(0,3.43,3.24),(4.70,.32,5.70),m['metal'],root,.09)
for j in range(5):
    cube('Roof inset service panel',(0,3.601,.82+j*1.05),(3.75,.018,.97),m['dark'],root,.025)
    for s in (-1,1):cube('Roof inset luminous seam',(s*1.99,3.606,.82+j*1.05),(.016,.012,.90),m['led'],root,.003)
cube('Far bulkhead',(0,1.48,6.23),(4.25,3.34,.25),m['dark'],root,.04)
root['door_leaf_travel']=1.45;root['trigger_radius']=2.2
flatten_export('alpha-corridor')

# Independent leaf, reusable at eight explicit runtime transforms. No controller.
reset();m=palette();root=empty('Alpha sliding door leaf');root['visualOnly']=True;root['travel_m']=1.45
cube('Pressure door leaf',(0,1.4,0),(1.44,2.95,.10),m['metal'],root,.035)
cube('Door inset polymer',(0,1.46,-.061),(1.24,2.50,.027),m['dark'],root,.028)
cube('Door lower ceramic armor',(0,.58,-.09),(1.18,.72,.04),m['shell'],root,.025)
for s in (-1,1):cube('Door gasket',(s*.69,1.4,-.071),(.027,2.77,.018),m['dark'],root,.006)
cube('Door locator LED',(.50,1.75,-.09),(.022,.45,.015),m['led'],root,.004)
flatten_export('alpha-door-leaf')

def shell(name,start,end,rear):
    reset();m=palette();m['glass']=mat('HabitatGlass','#bddeec',.12,0,0,.035);root=empty('Alpha pressure envelope');root['radius_m']=18.1
    radius=18.1;height=10.85;top=math.acos(1.8/radius);bays=4 if rear else 3
    for i in range(bays+1):
        a=start+(end-start)*i/bays;points=[(math.sin(a)*radius*math.cos(j*top/40),.05+height*math.sin(j*top/40),math.cos(a)*radius*math.cos(j*top/40)) for j in range(41)]
        kit.beam('Tapered pressure arch',points,.115,.20,m['metal'],root)
        cube('Arch bolted footing',points[0],(.32,.31,.34),m['trim'],root,.03)
        tube('Arch inner cove',[(x*.997,y-.025,z*.997) for x,y,z in points],.004,m['warm'],root)
    for i in range(bays):
        a0=start+(end-start)*i/bays+.005;a1=start+(end-start)*(i+1)/bays-.005
        for t0,t1 in ((0,.76),(.765,top)):
            vs=[];faces=[]
            for j in range(13):
                t=t0+(t1-t0)*j/12
                for k in range(13):
                    a=a0+(a1-a0)*k/12;vs.append((math.sin(a)*radius*math.cos(t),.05+height*math.sin(t),math.cos(a)*radius*math.cos(t)))
            for j in range(12):
                for k in range(12):n=j*13+k;faces.append((n,n+1,n+14,n+13))
            api['smooth'](kit.flat_mesh('Large pressure glass',vs,faces,m['glass'],root))
        for t in (0,.762,top):kit.inset_arc('Pressure glass joint',radius*math.cos(t),.05+height*math.sin(t),a0,a1,m['trim'],.012,root)
    if rear:
        torus('Compression crown',(0,.05+height*math.sin(top),0),1.8,.045,m['trim'],root)
        torus('Crown cove',(0,.03+height*math.sin(top),0),1.75,.012,m['led'],root)
    flatten_export(name)
shell('alpha-pressure-rear',math.pi/2,math.pi*1.5,True)
shell('alpha-pressure-front',-math.pi/2,math.pi/2,False)

reset();m=palette();root=empty('Nucleus sculpted refinements');root['visualOnly']=True
lathe('Ground integrated reactor pedestal',[(.03,1.05),(.08,1.16),(.22,1.08),(.27,.90),(.40,.86)],m['metal'],root,64)
for y,r in ((.17,1.12),(.42,.84),(2.86,.68),(3.16,.83)):
    torus('Machined crown support',(0,y,0),r,.055,m['trim'],root)
    torus('Integrated crown light',(0,y+.022,0),r-.025,.010,m['led'],root)
for i in range(6):
    a=i*math.tau/6;points=[(math.sin(a)*1.08,.19,math.cos(a)*1.08),(math.sin(a)*.72,.65,math.cos(a)*.72),(math.sin(a)*.62,2.75,math.cos(a)*.62),(math.sin(a)*.80,3.15,math.cos(a)*.80)]
    kit.beam('Reactor protective spine',points,.10,.105,m['metal'],root)
for i,a in enumerate((1.0,4.14)):
    g=empty('Ambient slim interface '+str(i),root,(math.sin(a)*2.18,0,math.cos(a)*2.18));g.rotation_euler.z=-a
    cube('Interface foot',(0,.045,0),(.55,.09,.42),m['metal'],g,.05)
    cube('Slender interface support',(0,.44,0),(.085,.82,.075),m['trim'],g,.015)
    p=cube('Angled environmental interface',(0,.91,0),(.59,.32,.035),m['dark'],g,.035);p.rotation_euler.x=.30
    for j in range(3):cube('Interface luminous trace',(-.17+j*.16,.91,.025),(.045,.12-j*.025,.008),m['led'],g,.008)
flatten_export('alpha-nucleus-frame')

for family in ('broad','fern','canopy'):
    reset();m=palette();root=empty('Alpha botanical '+family);root['visualOnly']=True;root['family']=family
    if family!='canopy':kit.foliage('Botanical '+family,0,0,0,m,root,1.30 if family=='broad' else 1.22,'broad' if family=='broad' else 'palm',True)
    else:
        lathe('Organic ceramic planter',[(0,.20),(.04,.22),(.34,.31),(.36,.29)],m['shell'],root,24)
        cylinder('Recessed soil',(0,.35,0),.275,.008,m['soil'],root,vertices=24)
        for branch,a in enumerate((.2,2.4,4.5)):
            neck=(math.sin(a)*.12,.93+branch*.09,math.cos(a)*.12)
            tube('Organic woody branch',[(0,.35,0),(.02,.73,-.01),neck],.015,m['stem'],root)
            for i in range(7):
                aa=a+i*2.399;end=(neck[0]+math.sin(aa)*.44,neck[1]+.20+math.sin(i)*.13,neck[2]+math.cos(aa)*.44)
                kit.curved_leaf('Canopy broad leaf',neck,end,.11,m['leaf_light'] if i%3==0 else m['leaf'],root,.04)
    flatten_export('alpha-botanical-'+family)
(stage/'metadata.json').write_text(json.dumps(api['META'],indent=2),encoding='utf-8')
print('ALPHA_EXPORTS',[(e['asset'],e['bytes']) for e in api['META']],flush=True)
