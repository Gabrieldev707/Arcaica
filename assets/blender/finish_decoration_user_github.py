import bpy,pathlib
ROOT=pathlib.Path(__file__).resolve().parents[2]
bpy.ops.wm.open_mainfile(filepath=str(ROOT/'assets/blender/identity-v4-git.blend'));bpy.context.scene.frame_set(1)
mark=bpy.data.objects['GitHubOfficialMark'];m=mark.data.materials[0]
for node in m.node_tree.nodes:
 if node.type=='TEX_IMAGE':node.image=bpy.data.images.load(str(ROOT/'public/assets/arcadia/branding/GitHub_User_Approved.png'),check_existing=True);node.image.pack()
# Exact square aspect of supplied mark, same unobtrusive belly placement.
lo=min(v.co.z for v in mark.data.vertices);hi=max(v.co.z for v in mark.data.vertices)
for v in mark.data.vertices:v.co.z=lo+(v.co.z-lo)*.046/(hi-lo)
mark['source']='Gabriel supplied approved PNG 2026-10-06';mark['approvedInput']='public/assets/arcadia/branding/GitHub_User_Approved.png';bpy.data.objects['BodyPivot']['repositoryIdentity']='GitHub user-approved mark'
blend=ROOT/'assets/blender/identity-user-git.blend';glb=ROOT/'public/assets/arcadia/identity-user-git.glb';assert not blend.exists() and not glb.exists();bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(blend));bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',export_yup=True,export_apply=True,export_extras=True,export_animations=True,export_animation_mode='SCENE',export_force_sampling=True,export_cameras=False,export_lights=False)
print('USER_GITHUB_MARK_EXPORTED',flush=True)
