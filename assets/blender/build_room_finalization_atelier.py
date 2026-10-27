"""Blender-authored static art furniture for the existing Atelier Room."""
from pathlib import Path
import argparse, bpy, sys
ROOT = Path(__file__).resolve().parents[2]
parser=argparse.ArgumentParser();parser.add_argument('--output-blend',default='assets/blender/room-final-atelier.blend');parser.add_argument('--output-glb',default='public/assets/arcadia/room-final-atelier.glb')
args=parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
sys.path.insert(0,str(ROOT/'assets/blender'))
from room_finalization_common import room_materials,make_beveled_box,assert_inside_bounds,merge_static_meshes_by_material,export_room
m=room_materials((.28,.68,.82,1.0));m['warm']=bpy.data.materials.new('AtelierWarmAccent');m['warm'].diffuse_color=(.78,.45,.29,1);m['warm'].use_nodes=True
def p(x,y,z):return (x,-z,y)
def box(name,size,at,mat,bevel=.025):return make_beveled_box(name,(size[0],size[2],size[1]),p(*at),mat,bevel)
def sphere(name,at,scale,mat):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=20,ring_count=12,radius=1,location=p(*at));o=bpy.context.object;o.name=name;o.scale=(scale[0],scale[2],scale[1]);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.data.materials.append(mat);return o
# Agent-height work surface, storage legs, dark removable mat, and service lip.
box('Atelier ceramic making table',(1.72,.12,.92),(.22,.70,.28),m['ceramic'],.055)
for x in (-.43,.87):box('Atelier graphite table pedestal',(.18,.60,.70),(x,.36,.28),m['graphite'],.04)
box('Atelier graphite working mat',(.78,.018,.54),(.22,.77,.27),m['graphite'],.018)
box('Atelier accent table rail',(1.22,.018,.025),(.22,.79,.73),m['accent'],.006)
# Compact easel and carrier; the canvas surfaces remain dynamically painted in R3F.
for x in (-1.44,-.92):box('Atelier wood easel upright',(.055,.90,.055),(x,.81,-.40),m['warm'],.012)
box('Atelier easel crossbar',(.61,.06,.12),(-1.18,.40,-.40),m['warm'],.012)
box('Atelier canvas support rail',(.72,.06,.13),(-1.18,.56,-.37),m['metal'],.012)
box('Atelier non-slip easel foot',(.18,.022,.14),(-1.18,.36,-.40),m['rubber'],.01)
# Peripheral pigment palette and slender tools, low triangle count.
box('Atelier graphite pigment palette',(.30,.025,.23),(.82,.825,-.03),m['graphite'],.02)
for i,color in enumerate((m['accent'],m['ceramic'],m['warm'],m['polymer'])):
 bpy.ops.mesh.primitive_cylinder_add(vertices=20,radius=.047,depth=.018,location=p(.72+(i%2)*.13,.85,-.10+(i//2)*.13));o=bpy.context.object;o.name='Atelier pigment well';o.data.materials.append(color)
for i,color in enumerate((m['accent'],m['warm'],m['metal'],m['polymer'],m['ceramic'])):
 bpy.ops.mesh.primitive_cylinder_add(vertices=12,radius=.018,depth=.30+(i%2)*.06,location=p(-.30+i*.18,.84,.70));o=bpy.context.object;o.name='Atelier brush handle';o.data.materials.append(color)
scene=bpy.context.scene;scene.unit_settings.system='METRIC';bpy.context.view_layer.update()
objects=merge_static_meshes_by_material([o for o in scene.objects if o.type=='MESH'])
assert_inside_bounds(objects,(-2.65,2.65,-2.65,2.65,-.02,2.75))
for o in objects:o['visualOnly']=True;o['roomId']='room-4'
export_room(scene,ROOT/args.output_blend,ROOT/args.output_glb)
print('ROOM_DERIVATIVE_EXPORTED','room-4',args.output_glb,flush=True)
