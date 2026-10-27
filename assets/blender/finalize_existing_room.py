"""Calibrate an approved local interior into an additive Room-finalization derivative."""
from pathlib import Path
import argparse
import bpy
import sys

ROOT = Path(__file__).resolve().parents[2]
parser = argparse.ArgumentParser()
parser.add_argument('--room', choices=['room-2', 'room-3'], required=True)
parser.add_argument('--output-blend', required=True)
parser.add_argument('--output-glb', required=True)
args = parser.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])

source = 'alpha-refinement-workshop.blend' if args.room == 'room-2' else 'alpha-refinement-academy.blend'
source_path = ROOT / 'assets/blender' / source
bpy.ops.wm.open_mainfile(filepath=str(source_path))
sys.path.insert(0, str(ROOT / 'assets/blender'))
from room_finalization_common import build_material, export_room

# Keep the approved meshes, layout, pivots and Room envelope. This derivative
# calibrates the established finish stack and adds named material families for
# a restrained equipment grip/finish layer while retaining state-reactive LEDs.
name_map = {
    'FinalRoomCeramic': 'Ceramic',
    'FinalRoomSatin': 'Polymer',
    'FinalRoomGraphite': 'Graphite',
    'FinalRoomBrushed': 'MachinedMetal',
    'FinalRoomWorkSurface': 'Rubber',
    'FinalRoomTitanium': 'Polymer',
}
finish = {
    'Ceramic': (0.04, 0.30),
    'Polymer': (0.02, 0.38),
    'Graphite': (0.16, 0.43),
    'MachinedMetal': (0.76, 0.27),
    'Rubber': (0.0, 0.74),
}
for material in bpy.data.materials:
    if material.name in name_map:
        category = name_map[material.name]
        material.name = category
        material.use_nodes = True
        shader = material.node_tree.nodes.get('Principled BSDF')
        if shader:
            shader.inputs['Metallic'].default_value, shader.inputs['Roughness'].default_value = finish[category]
    elif material.name in ('OperationalAccentLED', 'AcademyTacticalLED'):
        material.use_nodes = True
        shader = material.node_tree.nodes.get('Principled BSDF')
        if shader:
            shader.inputs['Metallic'].default_value = 0.08
            shader.inputs['Roughness'].default_value = 0.23
            shader.inputs['Emission Strength'].default_value = min(1.15, shader.inputs['Emission Strength'].default_value or 1.0)
    elif material.name == 'OperationalScreenGlass':
        material.use_nodes = True
        shader = material.node_tree.nodes.get('Principled BSDF')
        if shader:
            shader.inputs['Metallic'].default_value = 0.12
            shader.inputs['Roughness'].default_value = 0.19

# The approved Academy blend contains an unused Satin material and a used
# Titanium material. Keep the rendered surface's PBR values and give that used
# mesh the canonical Polymer name required by the local material QA.
if args.room == 'room-3':
    used_polymer = bpy.data.materials.get('Polymer.001')
    unused_polymer = bpy.data.materials.get('Polymer')
    if used_polymer and unused_polymer and unused_polymer.users == 0:
        unused_polymer.name = 'PolymerUnused'
        used_polymer.name = 'Polymer'

accent_color = (0.19, 0.68, 0.88, 1.0) if args.room == 'room-3' else (0.96, 0.59, 0.27, 1.0)
build_material('Accent', accent_color, 0.08, 0.25, accent_color)
build_material('Ceramic', (0.72, 0.79, 0.82, 1.0), 0.04, 0.30)
build_material('Polymer', (0.40, 0.49, 0.54, 1.0), 0.02, 0.38)
build_material('Graphite', (0.025, 0.065, 0.085, 1.0), 0.16, 0.43)
build_material('MachinedMetal', (0.30, 0.42, 0.48, 1.0), 0.76, 0.27)
build_material('Rubber', (0.045, 0.075, 0.085, 1.0), 0.0, 0.74)
accent = bpy.data.materials['Accent']
indicator = next((obj for obj in bpy.context.scene.objects if obj.type == 'MESH' and any('AccentLED' in m.name or 'TacticalLED' in m.name for m in obj.data.materials if m)), None)
if indicator and indicator.data.polygons:
    indicator.data.materials.append(accent)
    min(indicator.data.polygons, key=lambda polygon: polygon.area).material_index = len(indicator.data.materials) - 1

# Blender material IDs are already read-only presentation metadata in the GLB.
for obj in bpy.context.scene.objects:
    if obj.type == 'MESH':
        obj['visualOnly'] = True
        obj['roomId'] = args.room
bpy.context.scene.unit_settings.system = 'METRIC'
bpy.context.view_layer.update()
export_room(bpy.context.scene, ROOT / args.output_blend, ROOT / args.output_glb)
print('ROOM_DERIVATIVE_EXPORTED', args.room, args.output_glb, flush=True)
