import bpy,bmesh,sys,pathlib,json,hashlib,collections
root=pathlib.Path(__file__).resolve().parents[2]
source=root/'assets/blender/character-life-v1-lab.blend'
bpy.ops.wm.open_mainfile(filepath=str(source))
rows=[]
for obj in bpy.context.scene.objects:
 if obj.type!='MESH':continue
 bm=bmesh.new();bm.from_mesh(obj.data);bm.verts.ensure_lookup_table();bm.faces.ensure_lookup_table();remaining=set(bm.verts);components=[]
 while remaining:
  todo=[remaining.pop()];component=[]
  while todo:
   vert=todo.pop();component.append(vert)
   for edge in vert.link_edges:
    other=edge.other_vert(vert)
    if other in remaining:remaining.remove(other);todo.append(other)
  components.append({'vertices':len(component),'faces':len({f for v in component for f in v.link_faces})})
 zero=sum(f.calc_area()<1e-12 for f in bm.faces);loose=sum(not v.link_faces for v in bm.verts)
 rows.append({'name':obj.name,'materials':[m.name for m in obj.data.materials],'vertices':len(bm.verts),'edges':len(bm.edges),'polygons':len(bm.faces),'triangles':sum(max(0,len(f.verts)-2) for f in bm.faces),'zeroAreaFaces':zero,'looseVertices':loose,'components':components,'modifiers':[{'name':m.name,'type':m.type} for m in obj.modifiers]});bm.free()
out=root/'review/character-life-motion-2026-10-07/iterations/t12-native-triangle-audit.json'
assert not out.exists();out.write_text(json.dumps({'source':str(source),'sha256':hashlib.sha256(source.read_bytes()).hexdigest(),'objects':rows,'mutated':False},indent=2),encoding='utf8');print('LAB_AUDIT_READ_ONLY',len(rows),sum(r['triangles'] for r in rows))
