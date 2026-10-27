"""Recover only the scratch export index; historical models are opened readonly.
Original index hash was not captured, so do not claim byte-identical recovery.
"""
import pathlib,json,bpy
from mathutils import Vector
root=pathlib.Path(__file__).resolve().parents[2];records=[]
for name,reference in [('alpha-refinement-academy','04_academy.png'),('alpha-refinement-workshop','03_workshop.png')]:
 bpy.ops.wm.open_mainfile(filepath=str(root/'assets/blender'/f'{name}.blend'));bpy.context.view_layer.update();verts=[]
 for obj in bpy.context.scene.objects:
  if obj.type=='MESH':verts.extend([obj.matrix_world@Vector(c) for c in obj.bound_box])
 records.append(dict(asset=name,source=f'assets/blender/{name}.blend',file=f'/assets/arcadia/{name}.glb',reference='ARCADIA_UI_HANDOFF_v0.2/ARCADIA_UI_HANDOFF_v0.2/04_NAVE_PRODUCTION/'+reference,metresBlenderXYZ=[[min(v[i] for v in verts),max(v[i] for v in verts)] for i in range(3)],meshObjects=sum(o.type=='MESH' for o in bpy.context.scene.objects),bytes=(root/'public/assets/arcadia'/f'{name}.glb').stat().st_size))
out=root/'review/final-alpha-polish/assets/recovered-alpha-refinement-metadata.json';out.write_text(json.dumps(records,indent=2),encoding='utf-8');print('SCRATCH_INDEX_RECOVERED',out,flush=True)
