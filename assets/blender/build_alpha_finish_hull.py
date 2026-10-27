"""Additional versioned hull depth + sealed access continuity. No prior output edits.
World metres, 18.1m dome sockets preserved. Four existing access anchors only.
"""
import ast,pathlib,math,bpy,json
from mathutils import Matrix
ROOT=pathlib.Path(__file__).resolve().parents[2]
source=ROOT/'assets/blender/build_alpha_finish.py';tree=ast.parse(source.read_text(encoding='utf-8-sig'));library=[]
for node in tree.body:
    if isinstance(node,ast.Expr) and isinstance(node.value,ast.Call) and ast.unparse(node.value.func)=='reset':break
    library.append(node)
api_finish={'__file__':str(source),'__name__':'alpha_finish_hull_helpers'}
exec(compile(ast.Module(body=library,type_ignores=[]),str(source),'exec'),api_finish)
globals().update({k:api_finish[k] for k in ('api','stage','reset','empty','mat','cube','tube','torus','cylinder','lathe','export','smooth','palette','finish','kit')})
api['META'].clear()
reset();m=palette();root=empty('Alpha Finish Orbital Hull Detail');root['visualOnly']=True;root['pressure_dome_radius_m']=18.1;root['existing_access_count']=4

# A deep habitable station deck, rather than a plane with a decorative thin rim.
# Existing walking surfaces sit above this structural body, never replaced.
lathe('Layered orbital titanium girder',[
    (-1.52,14.02),(-1.46,16.42),(-1.37,17.15),(-1.13,17.72),
    (-.37,18.04),(-.28,18.10),(-.10,18.06),(-.10,17.84),
    (-.25,17.78),(-.37,17.53),(-1.02,17.32),(-1.16,16.91),(-1.19,14.02)
],m['metal'],root,192)
lathe('Recessed dark structural belt',[(-1.06,17.82),(-.97,17.92),(-.62,18.055),(-.55,18.085)],m['dark'],root,192)
lathe('Upper satin hull shoulder',[(-.47,18.067),(-.37,18.102),(-.29,18.11),(-.26,18.085)],m['shell'],root,192)
for r,y in ((18.092,-.28),(17.82,-1.14),(16.53,-1.46),(14.06,-1.52)):
    torus('Continuous machined hull edge',(0,y,0),r,.021,m['trim'],root)
for i in range(48):
    a=i*math.tau/48;g=empty('Orbital structural cassette '+str(i),root);g.rotation_euler.z=a
    # Thin actual recesses behind alloy fairings, not extruded block panels.
    cube('Dark radiator cassette recess',(0,-.82,17.997),(1.72,.35,.034),m['dark'],g,.019)
    for j in range(4):
        # These 18mm strips never need a three-segment bevel at panorama scale.
        cube('Thermal cassette blade',(0,-.955+j*.076,18.02),(1.51,.018,.026),m['metal'],g,0)
    for sign in (-1,1):
        cube('Cassette brushed endcap',(sign*.83,-.82,18.031),(.039,.34,.023),m['trim'],g,0)
    if i%3==0:
        cube('Low service optic',(0,-1.075,17.902),(.16,.020,.006),m['warm'],g,.003)
    # Segmented functional cove above the structural recess.
    kit.inset_arc('Architectural hull cove',18.114,-.34,a+.018,a+math.tau/48-.018,m['led'],.013,root)
    # Lower structural joints are wider spaced and do not pattern every surface.
    if i%2==0:
        cube('Lower load bearing gusset',(0,-1.23,17.48),(.11,.36,.055),m['trim'],g,0)

# Dome-to-deck socket collar at the fixed hull limit. The redoma itself stays18.1m.
kit.annulus('Pressure socket rim',17.97,18.12,-.094,0,math.tau,m['trim'],root,192)
for i in range(7):
    a=-math.pi/2+i*math.tau/7
    g=empty('Pressure girder saddle '+str(i),root,(math.sin(a)*18.07,-.03,math.cos(a)*18.07));g.rotation_euler.z=a
    cube('Pressure saddle foot',(0,-.05,0),(.39,.29,.48),m['shell'],g,.038)
    cube('Pressure saddle anchor',(0,-.20,0),(.49,.058,.53),m['dark'],g,.015)

def vault(root,z0,z1,rx,ry,base,material):
    vs=[];faces=[]
    for z in (z0,z1):
        for j in range(33):
            a=-math.pi/2+j*math.pi/32;vs.append((math.sin(a)*rx,base+math.cos(a)*ry,z))
    for j in range(32):faces.append((j,j+1,j+34,j+33))
    o=kit.flat_mesh('Sealed access envelope',vs,faces,material,root);smooth(o)
    mod=o.modifiers.new('Pressure shell thickness','SOLIDIFY');mod.thickness=.045;bpy.context.view_layer.objects.active=o;bpy.ops.object.modifier_apply(modifier=mod.name)

for i,a in enumerate((.72,2.42,3.86,5.56)):
    # Same existing exit centre as independent animated leaves, no new room/route.
    r=20.65;g=empty('Existing sealed access continuation '+str(i),root,(math.sin(a)*r,0,math.cos(a)*r));g.rotation_euler.z=a
    cube('Continuation structural sill',(0,-.245,1.03),(4.14,.44,2.39),m['metal'],g,.070)
    cube('Continuation mineral tread',(0,-.027,1.02),(3.11,.027,2.20),m['walk'],g,.018)
    vault(g,-.055,2.14,2.06,3.10,.10,m['shell'])
    vault(g,-.04,2.16,2.14,3.17,.10,m['metal'])
    # A lateral return and the far sealed end reveal useful architecture past
    # the open leaves. Nobody exits into space and this is not a new destination.
    cap=[(math.sin(-math.pi/2+j*math.pi/32)*2.06,.10+math.cos(-math.pi/2+j*math.pi/32)*3.10,2.145) for j in range(33)]
    cap.extend([(2.06,-.03,2.145),(-2.06,-.03,2.145)])
    kit.flat_mesh('Rounded far pressure bulkhead',cap,[tuple(range(len(cap)))],m['shell'],g)
    cube('Sealed service panel',(-.78,1.49,2.10),(1.0,1.72,.021),m['dark'],g,.05)
    for sign in (-1,1):
        cube('Continuation floor guide',(sign*1.43,-.008,1.02),(.025,.010,2.08),m['led'],g,.003)
        tube('Continuation cove',[(sign*1.70,1.80,-.02),(sign*1.70,1.80,2.08)],.01,m['warm'],g)
    # Visible 90-degree service return inside the sealed hull, open to the
    # short continuation. Exterior shell has an integrated rounded side fairing.
    cube('Lateral return mineral tread',(1.65,-.032,1.29),(2.85,.032,1.38),m['walk'],g,.06)
    cube('Lateral return lower chassis',(1.65,-.24,1.29),(3.03,.38,1.57),m['metal'],g,.08)
    for z in (.48,2.08):
        cube('Return pressure wall',(2.06,1.29,z),(2.06,2.53,.055),m['shell'],g,.06)
        cube('Return low wall optic',(2.07,.72,z-.031),(1.85,.020,.010),m['led'],g,.003)
    cube('Sealed return terminus',(3.035,1.24,1.29),(.074,2.53,1.59),m['shell'],g,.08)
    cube('Return roof transition',(2.02,2.57,1.28),(2.14,.15,1.72),m['metal'],g,.15)
    cube('Return inset upper light',(2.02,2.48,1.28),(1.76,.010,.035),m['warm'],g,.009)
    # Structure ties the forecourt physically to the main deck below its floor.
    cube('Access main-deck structural bridge',(0,-.58,-1.35),(3.13,.61,3.23),m['metal'],g,.08)
    for sign in (-1,1):
        cube('Access bridge upper reveal',(sign*1.55,-.255,-1.43),(.055,.032,3.15),m['trim'],g,.007)

finish('alpha-finish-hull-detail')
(stage/'hull-metadata.json').write_text(json.dumps(api['META'],indent=2),encoding='utf-8')
print('ALPHA_FINISH_HULL',api['META'],flush=True)
