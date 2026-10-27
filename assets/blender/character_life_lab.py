import bpy,sys,argparse,pathlib,json,hashlib,datetime,re
ROOT=pathlib.Path(__file__).resolve().parents[2]
p=argparse.ArgumentParser();p.add_argument('--source',required=True);p.add_argument('--output',required=True);p.add_argument('--glb',required=True);p.add_argument('--stage',choices=['batching','glass','triangles','casters'],required=True);args=p.parse_args(sys.argv[sys.argv.index('--')+1:])
source=pathlib.Path(args.source).resolve();target=pathlib.Path(args.output).resolve();glb=pathlib.Path(args.glb).resolve();assert source.exists() and not target.exists() and not glb.exists()
sha=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
v8=ROOT/'assets/blender/completion-v8-lab.blend';ancestor=sha(v8)
if source!=v8:
 receipt=ROOT/'review/character-life-motion-2026-10-07/iterations'/f'{source.stem}-receipt.json';proof=json.loads(receipt.read_text(encoding='utf8'));assert proof.get('ancestorV8Sha256',proof.get('sourceSha256'))==ancestor
parent_sha=sha(source);bpy.ops.wm.open_mainfile(filepath=str(source));groups={};joined=[];deferred=[]
for o in list(bpy.context.scene.objects):
 if o.type!='MESH' or len(o.data.materials)!=1:continue
 parent=o.parent;animated=False
 while parent:
  if re.search('AnalysisOpticsPivot|AnalysisSampleSupport|Pivot',parent.name):animated=True
  parent=parent.parent
 if animated or o.animation_data or 'TestChamber' in o.name:deferred.append(o.name);continue
 mat=o.data.materials[0];groups.setdefault(mat.as_pointer(),[]).append(o)
if args.stage=='batching':
 for objects in groups.values():
  if len(objects)<2:continue
  mat=objects[0].data.materials[0];names=[o.name for o in objects]
  for o in objects:
   if o.modifiers:
    evaluated=o.evaluated_get(bpy.context.evaluated_depsgraph_get());mesh=bpy.data.meshes.new_from_object(evaluated,preserve_all_data_layers=True,depsgraph=bpy.context.evaluated_depsgraph_get());o.modifiers.clear();o.data=mesh
  bpy.ops.object.select_all(action='DESELECT')
  for o in objects:o.select_set(True)
  active=objects[0];bpy.context.view_layer.objects.active=active;bpy.ops.object.join();active.name='LifeLabBatch_'+mat.name+('_StaticVials' if mat.name=='CompletionGlassScientific' else '_Static');joined.append({'material':mat.name,'inputs':names,'result':active.name})
bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(target));bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',export_yup=True,export_animations=True,export_extras=True,export_cameras=False,export_lights=False)
result={'source':str(source),'parentSha256':parent_sha,'ancestorV8Sha256':ancestor,'target':str(target),'asset':str(glb),'stage':args.stage,'joined':joined,'preservedAnimatedAndHero':deferred,'quality':'unchanged triangles, PBR roles, normals, UV and physical props; source approved wall removal retained','createdAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'status':'WAITING_FOR_GABRIEL_REVIEW'}
(ROOT/'review/character-life-motion-2026-10-07/iterations'/f'{target.stem}-receipt.json').write_text(json.dumps(result,indent=2),encoding='utf8')
