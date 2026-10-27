"""Small, reproducible Blender kit for visual-only existing Arcadia Rooms.

Room-specific layout and identity belong in the five build entry points.
All dimensions are metres and Blender is Z-up; exported glTF is Y-up.
"""
from pathlib import Path
from typing import Sequence
import bpy
from mathutils import Vector


def build_material(name: str, base_color: tuple[float, float, float, float], metallic: float,
                   roughness: float, emission: tuple[float, float, float, float] | None = None) -> bpy.types.Material:
    material = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    material.diffuse_color = base_color
    material.use_nodes = True
    shader = material.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = base_color
    shader.inputs['Metallic'].default_value = metallic
    shader.inputs['Roughness'].default_value = roughness
    shader.inputs['Alpha'].default_value = base_color[3]
    if emission:
        shader.inputs['Emission Color'].default_value = emission
        shader.inputs['Emission Strength'].default_value = 1.0
    return material


def room_materials(accent: tuple[float, float, float, float] = (0.20, 0.72, 0.95, 1.0)) -> dict[str, bpy.types.Material]:
    return {
        'ceramic': build_material('Ceramic', (0.72, 0.79, 0.82, 1), 0.0, 0.28),
        'polymer': build_material('Polymer', (0.40, 0.49, 0.54, 1), 0.0, 0.38),
        'graphite': build_material('Graphite', (0.025, 0.065, 0.085, 1), 0.16, 0.48),
        'metal': build_material('MachinedMetal', (0.30, 0.42, 0.48, 1), 0.76, 0.27),
        'rubber': build_material('Rubber', (0.045, 0.075, 0.085, 1), 0.0, 0.79),
        'accent': build_material('Accent', accent, 0.08, 0.24, accent),
        'glass': build_material('FunctionalGlass', (0.20, 0.46, 0.54, 0.22), 0.08, 0.16),
    }


def make_beveled_box(name: str, size: tuple[float, float, float], location: tuple[float, float, float],
                     material: bpy.types.Material, bevel: float) -> bpy.types.Object:
    bpy.ops.mesh.primitive_cube_add(size=1, location=location)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(material)
    if bevel > 0:
        modifier = obj.modifiers.new('Manufactured edge radius', 'BEVEL')
        modifier.width = min(bevel, min(size) * 0.45)
        modifier.segments = 3
        modifier.limit_method = 'ANGLE'
        normal = obj.modifiers.new('Weighted surface normals', 'WEIGHTED_NORMAL')
        normal.keep_sharp = True
    return obj


def assert_inside_bounds(objects: Sequence[bpy.types.Object], bounds: tuple[float, float, float, float, float, float],
                         tolerance: float = 0.01) -> None:
    low = Vector(bounds[::2])
    high = Vector(bounds[1::2])
    for obj in objects:
        for corner in obj.bound_box:
            point = obj.matrix_world @ Vector(corner)
            if any(point[i] < low[i] - tolerance or point[i] > high[i] + tolerance for i in range(3)):
                raise ValueError(f'{obj.name} exceeds approved room envelope: {tuple(point)}')


def merge_static_meshes_by_material(objects: Sequence[bpy.types.Object]) -> list[bpy.types.Object]:
    """Batch only static single-material props; keep multi-material actors untouched."""
    groups: dict[str, list[bpy.types.Object]] = {}
    retained: list[bpy.types.Object] = []
    for obj in objects:
        if obj.type != 'MESH' or obj.parent or len(obj.data.materials) != 1:
            retained.append(obj)
            continue
        groups.setdefault(obj.data.materials[0].name, []).append(obj)
    for material_name, group in groups.items():
        if len(group) == 1:
            retained.append(group[0])
            continue
        bpy.ops.object.select_all(action='DESELECT')
        for obj in group:
            obj.select_set(True)
            bpy.context.view_layer.objects.active = obj
            bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        active = group[0]
        bpy.context.view_layer.objects.active = active
        bpy.ops.object.join()
        active.name = f'RoomBatch-{material_name}'
        retained.append(active)
    return retained


def export_room(scene: bpy.types.Scene, blend_path: Path, glb_path: Path) -> None:
    blend_path.parent.mkdir(parents=True, exist_ok=True)
    glb_path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(blend_path))
    bpy.ops.export_scene.gltf(filepath=str(glb_path), export_format='GLB', export_yup=True,
                              export_apply=True, export_cameras=False, export_lights=False,
                              export_materials='EXPORT', export_image_format='AUTO',
                              export_extras=True, use_selection=False)
    if not blend_path.is_file() or not glb_path.is_file() or glb_path.stat().st_size < 1024:
        raise RuntimeError('Room export did not produce a non-empty .blend and GLB')
