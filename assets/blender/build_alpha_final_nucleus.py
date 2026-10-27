"""Versioned physical reactor. Historical inputs are never saved over."""
import sys
sys.dont_write_bytecode = True
import ast, pathlib, math, json, shutil, bpy
ROOT = pathlib.Path(__file__).resolve().parents[2]
source = ROOT/'assets/blender/build_alpha_finish.py'
nodes = []
for node in ast.parse(source.read_text(encoding='utf-8-sig')).body:
    if isinstance(node, ast.Expr) and isinstance(node.value, ast.Call) and ast.unparse(node.value.func) == 'reset': break
    nodes.append(node)
scope = {'__file__':str(source), '__name__':'final_nucleus_helpers'}
exec(compile(ast.Module(body=nodes,type_ignores=[]),str(source),'exec'),scope)
stage = ROOT/'review/alpha-final/staging-nucleus'; stage.mkdir(parents=True,exist_ok=True)
scope['stage']=stage; scope['api'].update(OUT=stage,SRC=stage); scope['api']['META'].clear()
globals().update({k:scope[k] for k in ('reset','empty','mat','cube','tube','torus','cylinder','lathe','palette','finish','kit')})
reset(); m=palette(); root=empty('Alpha Final Operational Heart')
root['visualOnly']=True; root['height_m']=3.72; root['energy_clear_bore_m']=1.18
# Recessed floor collar and an accessible low service pedestal.
lathe('Foundation titanium isolation',[(.012,1.64),(.065,1.65),(.13,1.59)],m['metal'],root,80)
lathe('Satin segmented reactor podium',[(.065,1.56),(.105,1.62),(.17,1.57),(.24,1.37),(.265,1.28)],m['ceramic'],root,80)
torus('Ground luminous reveal',(0,.088,0),1.62,.012,m['led'],root)
lathe('Lower machined pressure manifold',[(.27,.96),(.31,1.08),(.40,1.08),(.455,.90),(.51,.79),(.59,.75)],m['trim'],root,80)
lathe('Recessed graphite service belt',[(.33,1.092),(.385,1.092)],m['dark'],root,80)
for y,r in ((.278,.97),(.456,.90),(.60,.73),(3.12,.73),(3.26,1.19),(3.51,1.12)):
    torus('Precision retaining lip',(0,y,0),r,.018,m['metal'],root)
# Eight slim swept ribs hold the pressure chamber without concealing energy.
for i in range(8):
    a=i*math.tau/8; s,c=math.sin(a),math.cos(a)
    points=[(s*.98,.41,c*.98),(s*.82,.69,c*.82),(s*.72,1.01,c*.72),(s*.72,2.75,c*.72),(s*.88,3.16,c*.88)]
    kit.beam('Swept load bearing spar',points,.031,.064,m['metal'],root)
    tube('Spar functional fine locator',[(x*.982,y,z*.982) for x,y,z in points[1:]],.0045,m['led'],root)
    g=empty('Service petal '+str(i),root); g.rotation_euler.z=a
    p=cube('Satin tilted inspection petal',(0,.48,1.025),(.29,.21,.055),m['shell'],g,.032);p.rotation_euler.x=-.43
    cube('Petal recessed ceramic inset',(0,.49,1.067),(.20,.09,.014),m['dark'],g,.012)
    cube('Petal status optic',(0,.49,1.077),(.044,.040,.006),m['led'],g,.005)
    for z in (.85,1.13):cylinder('Service flush fastener',(s*z,.252,c*z),.014,.005,m['trim'],root,vertices=12)
# Visually broad crown: a ceramic shell, graphite undercut and machined lip.
lathe('Crown pressure shoulder',[(3.00,.72),(3.10,.86),(3.17,1.10),(3.24,1.20),(3.31,1.20)],m['trim'],root,96)
lathe('Crown dark optical reveal',[(3.302,1.205),(3.34,1.215),(3.365,1.19)],m['dark'],root,96)
lathe('Floating ceramic crown',[(3.36,1.19),(3.43,1.21),(3.50,1.14),(3.56,.96),(3.61,.82),(3.68,.80),(3.72,.71)],m['ceramic'],root,96)
torus('Crown lower energy edge',(0,3.255,0),1.202,.012,m['led'],root)
torus('Crown upper soft locator',(0,3.59,0),.88,.007,m['led'],root)
cylinder('Top recessed service cap',(0,3.702,0),.62,.018,m['dark'],root,vertices=64)
for i in range(12):
    a=i*math.tau/12
    kit.inset_arc('Crown ceramic segmented insert',.93,3.57,a+.048,a+math.tau/12-.048,m['metal'],.028,root)
    kit.inset_arc('Podium embedded radial seam',1.46,.20,a+.04,a+math.tau/12-.04,m['trim'],.008,root)
finish('alpha-final-nucleus-frame')
meta=scope['api']['META'];(stage/'metadata.json').write_text(json.dumps(meta,indent=2),encoding='utf-8')
for entry in meta:
    name=entry['asset']
    shutil.copy2(stage/(name+'.glb'),ROOT/'public/assets/arcadia'/(name+'.glb'))
    shutil.copy2(stage/(name+'.blend'),ROOT/'assets/blender'/(name+'.blend'))
print('FINAL_NUCLEUS',json.dumps(meta),flush=True)
