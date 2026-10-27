import bpy,bmesh,json,sys,pathlib
ROOT=pathlib.Path(__file__).resolve().parents[2];bpy.ops.wm.open_mainfile(filepath=str(ROOT/'assets/blender/decor-almofadas.blend'));head=bpy.data.objects['HeadPivot'];out=[]
for o in head.children:
 if o.type!='MESH' or o.data.materials[0].name not in ['SupportCeramic','SupportElastomer','PresenceLED']:continue
 bm=bmesh.new();bm.from_mesh(o.data);remaining=set(bm.verts)
 while remaining:
  start=remaining.pop();component={start};queue=[start]
  while queue:
   v=queue.pop()
   for edge in v.link_edges:
    other=edge.other_vert(v)
    if other in remaining:remaining.remove(other);component.add(other);queue.append(other)
  coords=[o.matrix_world@v.co for v in component];bounds=[(min(v[i] for v in coords),max(v[i] for v in coords)) for i in range(3)]
  out.append({'mesh':o.name,'bounds':bounds,'vertices':len(component)})
 bm.free()
(ROOT/'review/character-life-motion-2026-10-07/iterations/mascot-ear-islands.json').write_text(json.dumps(out,indent=2))
