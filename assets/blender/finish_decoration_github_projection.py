"""Project Gabriel's unchanged GitHub PNG onto the actual curved belly."""
import bpy,bmesh,pathlib,json
from mathutils import Vector
ROOT=pathlib.Path(__file__).resolve().parents[2]
bpy.ops.wm.open_mainfile(filepath=str(ROOT/'assets/blender/identity-user-git.blend'))
bpy.context.scene.frame_set(1);bpy.context.view_layer.update()
body=bpy.data.objects['BodyPivot'];mark=bpy.data.objects['GitHubOfficialMark']
bm=bmesh.new();bm.from_mesh(mark.data)
bmesh.ops.subdivide_edges(bm,edges=list(bm.edges),cuts=23,use_grid_fill=True)
bm.to_mesh(mark.data);bm.free()
shells=[o for o in body.children if o.type=='MESH' and o!=mark and any(m.name=='SupportCeramic' for m in o.data.materials)]
penetrations=[]
for vertex in mark.data.vertices:
 start=Vector((vertex.co.x,-.15,vertex.co.z));direction=Vector((0,1,0));hits=[]
 for o in shells:
  transform=o.matrix_world.inverted()@body.matrix_world
  hit,p,n,index=o.ray_cast(transform@start,(transform.to_3x3()@direction).normalized())
  if hit:
   p=body.matrix_world.inverted()@o.matrix_world@p
   if p.y<0:hits.append(p)
 assert hits,'Logo must have actual ceramic underneath'
 p=min(hits,key=lambda p:p.y);penetrations.append(vertex.co.y-p.y)
 p.y-=.0008;vertex.co=p
for polygon in mark.data.polygons:polygon.use_smooth=True
mark.data.update();mark['conformsToActualShell']=True;mark['surfaceOffset']=.0008
mark['maximumPreviousPenetration']=max(penetrations);mark['textureUnchanged']=True
blend=ROOT/'assets/blender/identity-user-v2-git.blend';glb=ROOT/'public/assets/arcadia/identity-user-v2-git.glb'
assert not blend.exists() and not glb.exists()
bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(blend))
bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',export_yup=True,export_apply=True,export_extras=True,export_animations=True,export_animation_mode='SCENE',export_force_sampling=True,export_cameras=False,export_lights=False)
(ROOT/'review/room-decoration-2026-10-06/assets/github-projection.json').write_text(json.dumps({'vertices':len(mark.data.vertices),'maximumPreviousPenetration':max(penetrations),'minimumPreviousPenetration':min(penetrations),'unchangedImage':'GitHub_User_Approved.png'},indent=2))
print('GITHUB_SURFACE_PROJECTED',max(penetrations),len(mark.data.vertices),flush=True)
