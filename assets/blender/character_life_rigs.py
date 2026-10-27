import bpy, bmesh, sys, json, argparse, hashlib
from mathutils import Matrix
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument('--family',choices=['drone','almofadas'],required=True);p.add_argument('--source',required=True);p.add_argument('--output');p.add_argument('--glb');p.add_argument('--audit',required=True);args=p.parse_args(sys.argv[sys.argv.index('--')+1:]);source=Path(args.source).resolve();bpy.ops.wm.open_mainfile(filepath=str(source));before=[{'name':o.name,'type':o.type,'parent':o.parent.name if o.parent else None,'materials':[m.name if m else None for m in o.data.materials] if o.type=='MESH' else []} for o in bpy.context.scene.objects];changes=[]
if args.output:
 target=Path(args.output).resolve();glb=Path(args.glb).resolve();assert target!=source and not target.exists() and not glb.exists()
 if args.family=='drone':
  for anchor_name in ['RotorLeft','RotorRight']:
   anchor=bpy.data.objects.get(anchor_name);assert anchor is not None
   hubs=[o for o in anchor.children_recursive if o.type=='MESH' and 'hub' in o.name.lower()];assert len(hubs)==1,[o.name for o in hubs]
   pivot=bpy.data.objects.new(anchor_name+'SpinPivot',None);bpy.context.scene.collection.objects.link(pivot);pivot.parent=anchor;pivot.matrix_world=anchor.matrix_world.copy();world=hubs[0].matrix_world.copy();hubs[0].parent=pivot;hubs[0].matrix_world=world;changes.append({'anchor':anchor_name,'hub':hubs[0].name,'pivot':pivot.name})
 else:
  head=bpy.data.objects.get('HeadPivot');assert head is not None
  pivots={}
  for side,x in [('Left',-.053),('Right',.053)]:
   pivot=bpy.data.objects.new('Ear'+side+'Pivot',None);bpy.context.scene.collection.objects.link(pivot);pivot.parent=head;pivot.matrix_world=Matrix.Translation((x,0,.244));pivots[side]=pivot
  for ear in list(head.children):
   if ear.type!='MESH' or ear.data.materials[0].name not in ['SupportCeramic','SupportElastomer','PresenceLED']:continue
   bm=bmesh.new();bm.from_mesh(ear.data);bm.verts.ensure_lookup_table();remaining=set(bm.verts);selected=[]
   while remaining:
    start=remaining.pop();component={start};queue=[start]
    while queue:
     v=queue.pop()
     for edge in v.link_edges:
      other=edge.other_vert(v)
      if other in remaining:remaining.remove(other);component.add(other);queue.append(other)
    coords=[ear.matrix_world@v.co for v in component]
    if min(v.z for v in coords)>.24:
     side='Left' if sum(v.x for v in coords)<0 else 'Right';keep={v.index for v in component};copy=bm.copy();copy.verts.ensure_lookup_table();bmesh.ops.delete(copy,geom=[v for v in copy.verts if v.index not in keep],context='VERTS');data=bpy.data.meshes.new('ArticulatedEar'+side);copy.to_mesh(data);copy.free();data.materials.append(ear.data.materials[0]);o=bpy.data.objects.new('Ear'+side+'_'+ear.data.materials[0].name,data);bpy.context.scene.collection.objects.link(o);o.parent=pivots[side];o.matrix_world=ear.matrix_world.copy();selected.extend(component);changes.append({'ear':o.name,'pivot':pivots[side].name,'vertices':len(component)})
   if selected:bmesh.ops.delete(bm,geom=selected,context='VERTS');bm.to_mesh(ear.data);ear.data.update()
   bm.free()
  assert len(changes)==6,changes
 bpy.ops.wm.save_as_mainfile(filepath=str(target));bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',export_animations=True,export_apply=False)
receipt={'source':str(source),'sha256':hashlib.sha256(source.read_bytes()).hexdigest(),'before':before,'changes':changes,'output':args.output,'glb':args.glb};Path(args.audit).write_text(json.dumps(receipt,indent=2),encoding='utf8')
