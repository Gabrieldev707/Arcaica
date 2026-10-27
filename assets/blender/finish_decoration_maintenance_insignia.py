import bpy,bmesh,pathlib,json
from mathutils import Vector
ROOT=pathlib.Path(__file__).resolve().parents[2]
bpy.ops.wm.open_mainfile(filepath=str(ROOT/'assets/blender/identity-maintenance.blend'))
bpy.context.scene.frame_set(1);bpy.context.view_layer.update()
body=bpy.data.objects['BodyPivot'];mark=bpy.data.objects['MaintenanceWrenchInsignia']
# Project the complete insignia onto the actual curved shell, not a guessed plane.
bm=bmesh.new();bm.from_mesh(mark.data);bmesh.ops.triangulate(bm,faces=list(bm.faces));bmesh.ops.subdivide_edges(bm,edges=list(bm.edges),cuts=5,use_grid_fill=True);bm.to_mesh(mark.data);bm.free()
shells=[o for o in body.children if o.type=='MESH' and o!=mark and any(m.name=='SupportCeramic' for m in o.data.materials)]
for vertex in mark.data.vertices:
 start=Vector((vertex.co.x,-.15,vertex.co.z));direction=Vector((0,1,0));hits=[]
 for o in shells:
  transform=o.matrix_world.inverted()@body.matrix_world;hit,p,n,index=o.ray_cast(transform@start,(transform.to_3x3()@direction).normalized())
  if hit:
   p=body.matrix_world.inverted()@o.matrix_world@p
   if p.y<0:hits.append(p)
 assert hits,'Glyph needs a real underlying shell'
 p=min(hits,key=lambda p:p.y);p.y-=.00055;vertex.co=p
mark.data.update();mark['conformsToActualShell']=True;mark['surfaceOffset']=.00055
blend=ROOT/'assets/blender/identity-v2-maintenance.blend';glb=ROOT/'public/assets/arcadia/identity-v2-maintenance.glb';assert not blend.exists() and not glb.exists()
bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(blend));bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',export_yup=True,export_apply=True,export_extras=True,export_animations=True,export_animation_mode='SCENE',export_force_sampling=True,export_cameras=False,export_lights=False)
print('MAINTENANCE_CURVED_INSIGNIA',len(mark.data.vertices),flush=True)
