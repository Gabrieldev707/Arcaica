import bpy,json,pathlib
from mathutils import Vector
root=pathlib.Path(__file__).resolve().parents[2]
records={}
for name in ('polish2-agent','polish2-git','corrective-maintenance','corrective-drone','corrective-almofadas'):
 bpy.ops.wm.open_mainfile(filepath=str(root/'assets/blender'/f'{name}.blend'))
 bpy.context.scene.frame_set(1);bpy.context.view_layer.update()
 h=bpy.data.objects.get('BodyPivot');arr=[]
 for o in h.children_recursive if h else []:
  if o.type!='MESH' or o.parent.name.startswith('Face_'):continue
  pts=[h.matrix_world.inverted()@o.matrix_world@Vector(v) for v in o.bound_box]
  arr.append({'name':o.name,'material':[m.name for m in o.data.materials],'bounds':[[min(p[i] for p in pts) for i in range(3)],[max(p[i] for p in pts) for i in range(3)]],'faces':len(o.data.polygons)})
 records[name]=arr
(root/'review/room-decoration-2026-10-06/assets/robot-body-inspection.json').write_text(json.dumps(records,indent=2))
