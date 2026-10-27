"""Use approved primitive/export helpers without running the old builders.
Export only the two authorized assets into staging. No writes to approved assets.
"""
import ast,pathlib,sys,json
ROOT=pathlib.Path(__file__).resolve().parents[2]
source=ROOT/'assets/blender/build_arcadia_assets.py'
tree=ast.parse(source.read_text(encoding='utf-8-sig'))
library=[]
for node in tree.body:
    # The original script's main begins with sys.path.insert. Its helpers remain unchanged.
    if isinstance(node,ast.Expr) and isinstance(node.value,ast.Call) and ast.unparse(node.value.func)=='sys.path.insert':break
    library.append(node)
api={'__file__':str(source),'__name__':'arcadia_asset_helpers'}
exec(compile(ast.Module(body=library,type_ignores=[]),str(source),'exec'),api)
stage=ROOT/'review/integrated-refinement/staging';stage.mkdir(parents=True,exist_ok=True)
api.update(OUT=stage,SRC=stage)
sys.path.insert(0,str(ROOT/'assets/blender'))
from integrated_habitat import build_habitat,build_plaza
targets=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else ['vessel-habitat','nucleus-vessel']
assert set(targets)<= {'vessel-habitat','nucleus-vessel'}
previous=json.loads((stage/'metadata.json').read_text(encoding='utf-8')) if (stage/'metadata.json').exists() else []
if 'vessel-habitat' in targets:build_habitat(api)
if 'nucleus-vessel' in targets:build_plaza(api)
api['META'].extend(e for e in previous if e['asset'] not in targets)
(stage/'metadata.json').write_text(json.dumps(api['META'],indent=2),encoding='utf-8')
from pack_integrated_refinement import optimize_stage
optimize_stage(stage)
print('HABITAT_REFINEMENT_STAGED',len(api['META']),flush=True)
