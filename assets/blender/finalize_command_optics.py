"""Final room optical calibration; preserves the existing baked geometry/AO."""
import bpy,json,pathlib
root=pathlib.Path(__file__).resolve().parents[2]
source=root/'assets/blender/room-command.blend'
bpy.ops.wm.open_mainfile(filepath=str(source))
for image in bpy.data.images:
    if image.name.startswith('globe-map'):
        image.filepath=str(root/'assets/textures/command-hologram.png');image.reload();image.pack()
for obj in bpy.data.objects:
    if obj.type=='MESH' and any(m and m.name=='HologramMap' for m in obj.data.materials):
        if not obj.get('front_calibrated'):
            for loop in obj.data.uv_layers.active.data:loop.uv.x=(loop.uv.x+.25)%1
            obj['front_calibrated']=True
bpy.ops.wm.save_as_mainfile(filepath=str(source))
target=root/'public/assets/arcadia/room-command.glb'
bpy.ops.export_scene.gltf(filepath=str(target),export_format='GLB',export_yup=True,export_animations=True,export_animation_mode='SCENE',export_apply=True,export_extras=True,export_cameras=False,export_lights=False,export_force_sampling=True,export_vertex_color='ACTIVE')
path=root/'public/assets/arcadia/manifest.json';manifest=json.loads(path.read_text())
for item in manifest['assets']:
    if item['asset']=='room-command':item['bytes']=target.stat().st_size
path.write_text(json.dumps(manifest,indent=2),encoding='utf8')
