import bpy,bmesh,sys,pathlib,argparse,json,hashlib
ROOT=pathlib.Path(__file__).resolve().parents[2];p=argparse.ArgumentParser();p.add_argument('--room',choices=['lab','academy','workshop'],required=True);args=p.parse_args(sys.argv[sys.argv.index('--')+1:]);family={'lab':'completion-v8-lab','academy':'completion-v7-academy','workshop':'completion-v6-workshop'}[args.room];source=ROOT/'assets/blender'/f'{family}.blend';name=f'character-life-interior-v1-{args.room}';target=ROOT/'assets/blender'/f'{name}.blend';glb=ROOT/'public/assets/arcadia'/f'{name}.glb';assert not target.exists() and not glb.exists();bpy.ops.wm.open_mainfile(filepath=str(source));removed=[]
for o in list(bpy.context.scene.objects):
 if o.type!='MESH' or not o.data.materials:continue
 role=o.data.materials[0].name
 if role not in ['CompletionStatic_Polymer','CompletionCyanLED','CompletionTrainingRedLED','OperationalAccentLED']:continue
 bm=bmesh.new();bm.from_mesh(o.data);remaining=set(bm.verts);selected=[]
 while remaining:
  start=remaining.pop();component={start};queue=[start]
  while queue:
   v=queue.pop()
   for edge in v.link_edges:
    other=edge.other_vert(v)
    if other in remaining:remaining.remove(other);component.add(other);queue.append(other)
  coords=[o.matrix_world@v.co for v in component];bounds=[(min(v[i] for v in coords),max(v[i] for v in coords)) for i in range(3)];size=[b-a for a,b in bounds];rear=min(abs(bounds[1][0]),abs(bounds[1][1]))>2.05;panel=role=='CompletionStatic_Polymer' and size[0]>2.5 and size[2]>2 and size[1]<.3;header=size[0]>4 and bounds[2][0]>2.65 and size[2]<.14
  if rear and (panel or header):selected.extend(component);removed.append({'mesh':o.name,'role':role,'bounds':bounds,'vertices':len(component),'kind':'legacy panel' if panel else 'legacy header'})
 if selected:bmesh.ops.delete(bm,geom=selected,context='VERTS');bm.to_mesh(o.data);o.data.update()
 bm.free()
 if not o.data.polygons:bpy.data.objects.remove(o,do_unlink=True)
assert len(removed)==3,removed
bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(target));bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',export_yup=True,export_extras=True,export_cameras=False,export_lights=False,export_animations=False)
receipt={'source':str(source),'sourceSha256':hashlib.sha256(source.read_bytes()).hexdigest(),'derivative':name,'removed':removed,'preserved':'all equipment, animated pivots, scanners and material roles','status':'WAITING_FOR_GABRIEL_REVIEW'};(ROOT/f'review/character-life-motion-2026-10-07/iterations/{name}-receipt.json').write_text(json.dumps(receipt,indent=2),encoding='utf8')
