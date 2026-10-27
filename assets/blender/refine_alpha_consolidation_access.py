"""Re-export only the current versioned access derivative, no historic writes."""
import pathlib,json,shutil
ROOT=pathlib.Path(__file__).resolve().parents[2]
source=ROOT/'assets/blender/build_alpha_consolidation.py'
text=source.read_text(encoding='utf-8')
setup=text.split('# New plaza derives',1)[0]
access='# Refine the existing access envelope'+text.split('# Refine the existing access envelope',1)[1].split("(stage/'architecture-metadata.json')",1)[0]
scope={'__file__':str(source),'__name__':'alpha_consolidation_access_refinement'}
exec(compile(setup+access,str(source),'exec'),scope)
stage=ROOT/'review/alpha-consolidation/staging'
entry=scope['api']['META'][0]
metadata=json.loads((stage/'architecture-metadata.json').read_text(encoding='utf-8'))
metadata=[entry if e['asset']==entry['asset'] else e for e in metadata]
(stage/'architecture-metadata.json').write_text(json.dumps(metadata,indent=2),encoding='utf-8')
shutil.copy2(stage/(entry['asset']+'.glb'),ROOT/'public/assets/arcadia'/(entry['asset']+'.glb'))
shutil.copy2(stage/(entry['asset']+'.blend'),ROOT/'assets/blender'/(entry['asset']+'.blend'))
print('CONSOLIDATION_ACCESS_REFINEMENT',entry,flush=True)
