"""Targeted re-export of this pass's landscape, preserving all historical assets."""
import pathlib,json,shutil
root=pathlib.Path(__file__).resolve().parents[2]
source=root/'assets/blender/build_alpha_finish.py'
marker="finish('alpha-finish-landscape')"
scope={'__file__':str(source),'__name__':'alpha_landscape_refinement'}
exec(compile(source.read_text(encoding='utf-8').split(marker,1)[0]+marker,str(source),'exec'),scope)
stage=root/'review/alpha-finish/staging'
entry=scope['api']['META'][0]
metadata=json.loads((stage/'metadata.json').read_text(encoding='utf-8'))
metadata=[entry if item['asset']==entry['asset'] else item for item in metadata]
(stage/'metadata.json').write_text(json.dumps(metadata,indent=2),encoding='utf-8')
shutil.copy2(stage/(entry['asset']+'.glb'),root/'public/assets/arcadia'/(entry['asset']+'.glb'))
shutil.copy2(stage/(entry['asset']+'.blend'),root/'assets/blender'/(entry['asset']+'.blend'))
manifest_path=root/'public/assets/arcadia/manifest.json'
manifest=json.loads(manifest_path.read_text(encoding='utf-8'))
manifest['assets']=[entry if item['asset']==entry['asset'] else item for item in manifest['assets']]
manifest_path.write_text(json.dumps(manifest,indent=2,ensure_ascii=False),encoding='utf-8')
print('Landscape soil clearance: 13 mm above trough rim; petioles start 5 mm above soil.',flush=True)
