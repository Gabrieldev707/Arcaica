"""Breathing-room variant of the approved Command, not a redesign.

Same protected builders/palette/proportions. Remove exactly strategy chairs
0 and 3, retain 4 strategy + 3 operator chairs and all other approved props.
The original Command sources and generated assets remain untouched.
"""
import ast, pathlib, sys, json, math, bpy, shutil
sys.dont_write_bytecode = True
ROOT=pathlib.Path(__file__).resolve().parents[2]
source=ROOT/'assets/blender/build_arcadia_assets.py';library=[]
for node in ast.parse(source.read_text(encoding='utf-8-sig')).body:
    if isinstance(node,ast.Expr) and isinstance(node.value,ast.Call) and ast.unparse(node.value.func)=='sys.path.insert':break
    library.append(node)
api={'__file__':str(source),'__name__':'command_consolidation_helpers'}
exec(compile(ast.Module(body=library,type_ignores=[]),str(source),'exec'),api)
stage=ROOT/'review/alpha-consolidation/staging-command';stage.mkdir(parents=True,exist_ok=True)
api.update(OUT=stage,SRC=stage);sys.path.insert(0,str(ROOT/'assets/blender'))
import finish_habitat
original_chair=finish_habitat.chair
original_export=api['export']
audit={'removed':[],'retained':[]}

def breathing_chair(name,x,z,a,m,par):
    if name in ('Strategy chair 0','Strategy chair 3'):
        audit['removed'].append({'name':name,'x':x,'z':z})
        return
    audit['retained'].append({'name':name,'x':x,'z':z})
    return original_chair(name,x,z,a,m,par)

def versioned_export(name,reference):
    if name!='room-command':raise RuntimeError('Only the Command builder may execute')
    # Keep the original exporter branch for transform baking, optimization and
    # baked contact depth. Rename only the result in this new staging folder.
    root=bpy.data.objects.get('CommandRoom')
    root['visualOnly']=True
    root['strategy_chair_count']=4
    root['retired_chair_indices']=[0,3]
    root['source_identity']='Approved Command; only two strategy chairs removed'
    original_export(name,reference)
    asset='alpha-consolidation-command'
    for ext in ('glb','blend'):
        old=stage/(name+'.'+ext);new=stage/(asset+'.'+ext)
        old.replace(new)
        destination=ROOT/('public/assets/arcadia' if ext=='glb' else 'assets/blender')/(asset+'.'+ext)
        shutil.copy2(new,destination)
    item=api['META'][-1]
    item.update(asset=asset,source=f'assets/blender/{asset}.blend',file=f'/assets/arcadia/{asset}.glb')

api['export']=versioned_export
finish_habitat.chair=breathing_chair
finish_habitat.build_command(api)
if len(audit['removed'])!=2 or len(audit['retained'])!=7:raise RuntimeError('Chair scope did not match')
(stage/'metadata.json').write_text(json.dumps(api['META'],indent=2),encoding='utf-8')
(stage/'chair-audit.json').write_text(json.dumps(audit,indent=2),encoding='utf-8')
print('COMMAND_CONSOLIDATION_EXPORTED',json.dumps(api['META']),flush=True)
