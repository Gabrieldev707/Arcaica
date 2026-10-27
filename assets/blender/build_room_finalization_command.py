"""Visual-only derivative of the existing Command Room, preserving its identity."""
from pathlib import Path
import argparse
import bpy
import math
import sys

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'assets/blender'))
from room_finalization_common import room_materials, make_beveled_box, assert_inside_bounds, export_room

parser = argparse.ArgumentParser()
parser.add_argument('--output-blend', required=True)
parser.add_argument('--output-glb', required=True)
args = parser.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
source = ROOT / 'public/assets/arcadia/alpha-consolidation-command.glb'
if not source.is_file():
    raise SystemExit(f'Approved Command source missing: {source}')
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=str(source))
materials = room_materials((0.12, 0.70, 0.96, 1.0))

# Calibrate authored material classes without removing image maps or changing
# the existing furniture/screens that define the canonical Command Room.
for material in bpy.data.materials:
    name = material.name.lower()
    if not material.use_nodes:
        continue
    shader = material.node_tree.nodes.get('Principled BSDF')
    if shader is None:
        continue
    if any(token in name for token in ('glass', 'window', 'transparen')):
        shader.inputs['Roughness'].default_value = max(.12, shader.inputs['Roughness'].default_value)
    elif any(token in name for token in ('metal', 'steel', 'chrome', 'frame')):
        shader.inputs['Metallic'].default_value = min(.82, max(.48, shader.inputs['Metallic'].default_value))
        shader.inputs['Roughness'].default_value = min(.42, max(.24, shader.inputs['Roughness'].default_value))
    elif any(token in name for token in ('ceramic', 'polymer', 'shell', 'white')):
        shader.inputs['Metallic'].default_value = 0
        shader.inputs['Roughness'].default_value = min(.40, max(.27, shader.inputs['Roughness'].default_value))

# Subtle in-floor power/data distribution joins the central work surface to the
# three existing operator stations; the channels stay flush with clear routes.
deck = materials['metal']
accent = materials['accent']
for x in (-2.12, 2.12):
    rail = make_beveled_box('Command recessed distribution rail', (.036, 2.12, .018), (x, 0, .018), deck, .009)
    rail.rotation_euler.z = math.pi / 2
    strip = make_beveled_box('Command service light inlay', (.009, 2.06, .004), (x, 0, .030), accent, .002)
    strip.rotation_euler.z = math.pi / 2
for radius in (1.18, 2.52):
    bpy.ops.mesh.primitive_torus_add(major_radius=radius, minor_radius=.011, major_segments=96, minor_segments=8, location=(0, 0, .025))
    ring = bpy.context.object
    ring.name = 'Command flush floor circuit'
    ring.data.materials.append(deck if radius > 2 else accent)
for x in (-1, 1):
    make_beveled_box('Command operator foot light', (.24, .018, .012), (x * 1.54, 1.32, .014), accent, .006)

# The local material family is intentionally exercised with function-bearing
# details so each finish remains visible and can be audited in the exported GLB.
make_beveled_box('Command ceramic floor index', (.34, .018, .018), (0, 2.18, .014), materials['ceramic'], .006)
make_beveled_box('Command polymer control rest', (.48, .075, .115), (-1.52, .67, .70), materials['polymer'], .028)
make_beveled_box('Command graphite cable raceway', (.08, 1.32, .055), (2.66, -1.10, .15), materials['graphite'], .018)
make_beveled_box('Command rubber operator stance mat', (.48, .34, .012), (1.45, 1.26, .012), materials['rubber'], .035)
make_beveled_box('Command optical control guard', (.38, .006, .23), (1.58, 1.14, .38), materials['glass'], .009)

scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
bpy.context.view_layer.update()
new_objects = [obj for obj in bpy.context.scene.objects if obj.type == 'MESH']
assert_inside_bounds(new_objects, (-3.30, 3.30, -3.30, 3.30, -.02, 3.28))
for obj in bpy.context.scene.objects:
    if obj.type == 'MESH':
        obj['visualOnly'] = True
        obj['roomId'] = 'room-0'
export_room(scene, ROOT / args.output_blend, ROOT / args.output_glb)
print('ROOM_FINALIZATION_COMMAND_EXPORTED', args.output_glb, flush=True)
