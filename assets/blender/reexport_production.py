"""Re-export saved production sources with baked vertex color explicitly enabled."""
import bpy,pathlib,json
root=pathlib.Path(__file__).resolve().parents[2]
manifest=root/'public/assets/arcadia/manifest.json'
data=json.loads(manifest.read_text())
for item in data['assets']:
    if item['asset'] not in ('room-command','nucleus-vessel','vessel-habitat'):continue
    bpy.ops.wm.open_mainfile(filepath=str(root/item['source']))
    if item['asset']=='room-command':
        for image in bpy.data.images:
            if 'globe-map' in image.name:
                image.filepath=str(root/'assets/textures/globe-map.png');image.reload();image.pack()
    bpy.ops.wm.save_as_mainfile(filepath=str(root/item['source']))
    target=root/('public'+item['file'])
    bpy.ops.export_scene.gltf(filepath=str(target),export_format='GLB',export_yup=True,export_animations=True,export_animation_mode='SCENE',export_apply=True,export_extras=True,export_cameras=False,export_lights=False,export_force_sampling=True,export_vertex_color='ACTIVE')
    item['bytes']=target.stat().st_size
manifest.write_text(json.dumps(data,indent=2),encoding='utf8')
