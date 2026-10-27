"""Static architecture from the approved runtime target. No Rooms or routes.
Metres; ring and repeated gateway module exported separately for R3F instancing.
"""
import ast,pathlib,sys,json,math,bpy
from mathutils import Matrix,Vector
ROOT=pathlib.Path(__file__).resolve().parents[2]
source=ROOT/'assets/blender/build_arcadia_assets.py';tree=ast.parse(source.read_text(encoding='utf-8-sig'));library=[]
for node in tree.body:
    if isinstance(node,ast.Expr) and isinstance(node.value,ast.Call) and ast.unparse(node.value.func)=='sys.path.insert':break
    library.append(node)
api={'__file__':str(source),'__name__':'hull_helpers'};exec(compile(ast.Module(body=library,type_ignores=[]),str(source),'exec'),api)
stage=ROOT/'review/runtime-final-art/staging';stage.mkdir(parents=True,exist_ok=True);api.update(OUT=stage,SRC=stage)
sys.path.insert(0,str(ROOT/'assets/blender'))
import integrated_habitat as kit
kit.install(api)
globals().update({k:api[k] for k in ('reset','empty','mat','cube','tube','torus','cylinder','lathe','export')})
def palette():
    return {'metal':mat('HullTitanium','#637887',.38,.72),'trim':mat('HullBrushed','#99a9b2',.33,.68),'dark':mat('HullGraphite','#172631',.74,.28),'deck':mat('HullPorcelain','#a6b7bd',.43,.06),'shell':mat('HullPolymer','#c3cbca',.46,0),'led':mat('HullCyan','#56caff',.35,0,2.1),'warm':mat('HullWarm','#ffddb3',.42,0,1.1),'glass':mat('HullGlass','#b6d3df',.11,0,0,.12)}
def flatten():
    bpy.context.view_layer.update()
    for obj in list(bpy.context.scene.objects):
        if obj.type!='MESH':continue
        parent=obj.parent
        while parent and parent.parent:parent=parent.parent
        world=obj.matrix_world.copy();obj.parent=None;obj.data.transform(world);obj.matrix_world=Matrix.Identity(4);obj.parent=parent
    bpy.context.view_layer.update()
reset();m=palette();root=empty('OrbitalHull');root['visualOnly']=True
# Structural section gives actual depth to the existing 24 m habitat disk.
lathe('Load bearing habitat rim',[(-1.62,11.90),(-1.45,12.28),(-.36,12.34),(-.13,12.15),(-.04,12.0)],m['metal'],root,128)
for i in range(48):
    a=i*math.tau/48;gap=.0007
    kit.annulus('Outer circulation tile',12.32,16.45,-.13,a+gap,a+math.tau/48-gap,m['deck'],root,3)
    kit.annulus('Inset walkway guide',12.47,12.68,-.122,a+gap,a+math.tau/48-gap,m['dark'],root,3)
    kit.annulus('Outer maintenance tile',16.53,17.90,-.24,a+gap,a+math.tau/48-gap,m['metal'],root,3)
    g=empty('Hull rib',root);g.rotation_euler.z=a
    cube('Structural rim cassette',(0,-.85,12.13),(.42,1.28,.31),m['dark'],g,.045)
    cube('Rim inspection face',(0,-.86,12.34),(.30,.82,.035),m['trim'],g,.025)
    if i%2==0:
        cube('Gallery rail stanchion',(0,.29,16.40),(.052,.86,.052),m['trim'],g,.007)
        cube('Gallery rail socket',(0,-.10,16.40),(.17,.08,.19),m['dark'],g,.01)
        # Pane is only a thin transparent visual guard, not a pressure shell.
        kit.kit.band('Outer gallery glazing',16.40,-.03,.66,a+.012,a+math.tau/24-.012,m['glass'],root)
    kit.inset_arc('Hull architectural line',12.22,-.31,a+.022,a+math.tau/48-.022,m['led'],.016,root)
    kit.inset_arc('Outer path LED',16.13,-.115,a+.016,a+math.tau/48-.016,m['led'],.014,root)
    kit.inset_arc('Warm circulation guide',13.00,-.115,a+.018,a+math.tau/48-.018,m['warm'],.009,root)
for radius,y in [(12.34,-.16),(16.45,-.19),(16.42,.73),(17.90,-.24)]:torus('Continuous hull rail',(0,y,0),radius,.034,m['trim'],root)
# Four physical walkways connect the ring. They have no logical destinations.
for a in (.72,2.42,3.86,5.56):
    g=empty('Architectural access bridge',root);g.rotation_euler.z=a
    cube('Bridge chassis',(0,-.42,15.9),(3.5,.40,4.0),m['metal'],g,.10)
    cube('Bridge tread',(0,-.19,15.9),(3.28,.10,3.95),m['deck'],g,.04)
    for sign in (-1,1):
        cube('Bridge guide',(sign*1.50,-.128,15.9),(.022,.012,3.9),m['led'],g,.002)
        tube('Bridge upper rail',[(sign*1.65,.71,13.45),(sign*1.65,.71,17.9)],.03,m['trim'],g)
    for j in range(5):cube('Bridge modular seam',(0,-.127,14.0+j*.78),(3.1,.008,.015),m['dark'],g,.001)
flatten();export('vessel-hull','review/runtime-final-art/approved-target.png')
reset();m=palette();root=empty('ArchitecturalGateway');root['visualOnly']=True
# One approved architectural access silhouette, instanced four times at runtime.
for sign in (-1,1):
    cube('Gateway column',(sign*1.85,1.55,0),(.48,3.48,1.02),m['shell'],root,.19)
    cube('Gateway inner seal',(sign*1.56,1.53,.15),(.13,3.05,.68),m['dark'],root,.04)
    cube('Gateway light',(sign*1.51,1.45,.48),(.025,2.75,.018),m['led'],root,.004)
cube('Gateway arch',(0,3.23,0),(4.16,.72,1.04),m['shell'],root,.22)
cube('Gateway fascia',(0,3.23,.54),(2.99,.45,.03),m['dark'],root,.045)
cube('Gateway header cove',(0,3.65,.21),(3.36,.024,.045),m['warm'],root,.007)
cube('Gateway sill',(0,-.13,0),(4.0,.18,1.38),m['trim'],root,.045)
for sign in (-1,1):cube('Gateway flank metal',(sign*2.06,1.62,-.08),(.11,3.15,.66),m['metal'],root,.035)
flatten();export('vessel-access-kit','review/runtime-final-art/approved-target.png')
def pressure_shell(name,start,end,rear=False):
    reset();m=palette();m['glass']=mat('HabitatGlass','#b6d3df',.12,0,0,.07);root=empty('Habitat pressure shell');root['visualOnly']=True
    radius=18.1;height=10.85;top=math.acos(1.8/radius)
    bays=6 if rear else 5
    for i in range(bays+1):
        a=start+(end-start)*i/bays;points=[]
        for j in range(49):
            t=j*top/48;points.append((math.sin(a)*radius*math.cos(t),.05+height*math.sin(t),math.cos(a)*radius*math.cos(t)))
        kit.beam('Habitat boundary pressure arch',points,.20,.28,m['metal'],root)
        cube('Boundary arch socket',(points[0][0],-.04,points[0][2]),(.43,.40,.43),m['trim'],root,.04)
        tube('Boundary architectural cove',[(p[0]*.997,p[1]-.025,p[2]*.997) for p in points],.006,m['warm'],root)
    for i in range(bays):
        a0=start+i*(end-start)/bays+.007;a1=start+(i+1)*(end-start)/bays-.007
        for t0,t1 in [(0,.48),(.489,.97),(.979,top)]:
            vs=[];faces=[]
            for row in range(9):
                t=t0+(t1-t0)*row/8
                for col in range(9):
                    a=a0+(a1-a0)*col/8;vs.append((math.sin(a)*radius*math.cos(t),.05+height*math.sin(t),math.cos(a)*radius*math.cos(t)))
            for row in range(8):
                for col in range(8):n=row*9+col;faces.append((n,n+1,n+10,n+9))
            api['smooth'](kit.flat_mesh('Habitat boundary glass',vs,faces,m['glass'],root))
        for t in (0,.485,.975,top):kit.inset_arc('Boundary glazing joint',radius*math.cos(t),.05+height*math.sin(t),a0,a1,m['trim'],.018,root)
    if rear:
        torus('Habitat crown',(0,.05+height*math.sin(top),0),1.80,.052,m['trim'],root)
        torus('Crown architectural cyan',(0,.035+height*math.sin(top),0),1.76,.012,m['led'],root)
    flatten();export(name,'review/runtime-final-art/approved-target.png')
pressure_shell('vessel-pressure-shell',.5*math.pi,1.5*math.pi,True)
pressure_shell('vessel-dome-front',-.5*math.pi,.5*math.pi)
reset();m=kit.palette();root=empty('Botanical gallery kit');root['visualOnly']=True
kit.foliage('Natural gallery planter',0,0,0,m,root,1.1,'broad',True)
flatten();export('vessel-botanical-kit','review/runtime-final-art/approved-target.png')
(stage/'metadata.json').write_text(json.dumps(api['META'],indent=2),encoding='utf-8');print('RUNTIME_HULL_STAGED',[(e['asset'],e['bytes']) for e in api['META']],flush=True)
