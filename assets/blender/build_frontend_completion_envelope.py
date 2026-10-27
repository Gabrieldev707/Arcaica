"""User-authorized wider envelope for the four unapproved Rooms only."""
import sys,pathlib,bpy
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parent))
from frontend_completion_common import reset,zone,export,version,ROOT
reset();root=zone('ExpandedRoomEnvelope')
root['widthScale']=1.35;root['depthScale']=1.30;root['floorY']=.373
bpy.ops.import_scene.gltf(filepath=str(ROOT/'public/assets/arcadia/alpha-finish-room-shell.glb'))
bpy.context.view_layer.update()
for obj in list(bpy.context.scene.objects):
    if obj.type!='MESH':continue
    world=obj.matrix_world.copy();inverse=world.inverted()
    for vertex in obj.data.vertices:
        v=world@vertex.co;v.x*=1.35;v.y*=1.30
        if v.z>.4:v.z=.4+(v.z-.4)*1.20
        vertex.co=inverse@v
    obj.data.update()
for obj in list(bpy.context.scene.objects):
    if obj!=root and obj.parent is None:
        world=obj.matrix_world.copy();obj.parent=root;obj.matrix_world=world
export('envelope',version())
