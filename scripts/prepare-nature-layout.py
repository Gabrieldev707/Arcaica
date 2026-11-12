"""Place original pack models on the existing terrain; does not create geometry."""
import argparse
import json
from pathlib import Path
import sys
import math
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

p=argparse.ArgumentParser();p.add_argument('--repo',required=True);args=p.parse_args(sys.argv[sys.argv.index('--')+1:])
repo=Path(args.repo).resolve();bpy.ops.wm.read_factory_settings(use_empty=True)
terrain=repo/'public/assets/arcadia/campus-reino-vista-v5.glb'
bpy.ops.import_scene.gltf(filepath=str(terrain));bpy.context.view_layer.update()
surfaces=[o for o in bpy.context.scene.objects if o.type=='MESH'and any('VistaTerrain'in slot.material.name for slot in o.material_slots if slot.material)]
assert surfaces,'Existing foothill terrain was not found'
vertices=[];faces=[]
for obj in surfaces:
    start=len(vertices);vertices.extend(obj.matrix_world@v.co for v in obj.data.vertices)
    faces.extend(tuple(start+i for i in face.vertices)for face in obj.data.polygons)
tree=BVHTree.FromPolygons(vertices,faces)
placements=[]
def add(id,asset,x,z,scale,rotation=0,role='forest',tier=0):
    if math.hypot(x,z)>50:
        hit=tree.ray_cast(Vector((x,-z,300)),Vector((0,0,-1)))
        assert hit[0] is not None,(x,z)
        y=hit[0].z
    else:y=0
    placements.append({'id':id,'asset':asset,'position':[round(x,4),round(y+.015,4),round(z,4)],'scale':scale,'rotation':rotation,'role':role,'tier':tier})

# Trees and solid understory stay beyond both the camera radius and the walkable square.
groves=[(-55,16),(55,16),(-9,-56),(10,-57),(-56,-32),(56,-34),(-31,56),(32,56)]
trees=['BirchTree_2','BirchTree_4','MapleTree_3']
for group,(x,z)in enumerate(groves):
    for j,(dx,dz)in enumerate([(-1.7,-1.0),(2.4,2.7),(0.8,-4.4)]):
        add(f'grove-{group}-tree-{j}',trees[(group+j)%3],x+dx,z+dz,[.85,.94,.76][j],group*.71+j*.9,tier=j)
    for j,(dx,dz)in enumerate([(-3.5,2.5),(3.0,-1.8)]):
        add(f'grove-{group}-bush-{j}',['Bush_Small','Bush_Small_Flowers'][j],x+dx,z+dz,.65+j*.12,group*.5+j,tier=j)
        add(f'grove-{group}-rock-{j}',['Rock_1','Rock_3','Rock_5'][(group+j)%3],x+dx+1.2,z+dz+.5,1.1+j*.6,group*.7+j,tier=j)
    for j in range(10):
        a=j*2.399+group*.8;r=1.5+(j%4)*.55
        add(f'grove-{group}-grass-{j}','Grass_Small',x+math.sin(a)*r,z+math.cos(a)*r,.9+(j%3)*.15,a,tier=j%3)
    for j in range(3):
        add(f'grove-{group}-flower-{j}','Flower_1_Clump'if j%2==0 else'Flower_2_Clump',x-2+j*.7,z+1.4,.8,group+j,tier=j)

# Low, pass-through flower/grass patches beside the approach, away from yards, farms and the river.
patches=[(-8.5,15.8),(8.5,15.8),(-11.2,18.4),(11.2,18.4),(-8.2,24.1),(8.2,24.1),(-7.8,-9.4),(7.8,-9.4),(-11.2,-9.0),(11.2,-9.0)]
for group,(x,z)in enumerate(patches):
    for j in range(7):
        a=j*2.399;r=.25+(j%3)*.19
        add(f'meadow-{group}-grass-{j}','Grass_Small',x+math.sin(a)*r,z+math.cos(a)*r,.65+(j%2)*.2,a,role='meadow',tier=j%3)
    for j in range(3):
        add(f'meadow-{group}-flower-{j}','Flower_1_Clump'if(group+j)%2 else'Flower_2_Clump',x+(j-1)*.25,z+.1*(j%2),.6,group+j,role='meadow',tier=j%3)

out=repo/'src/world/nature/campusPlacements.json';out.parent.mkdir(parents=True,exist_ok=True)
out.write_text(json.dumps({'terrainSource':'campus-reino-vista-v5.glb','placements':placements},indent=2)+'\n',encoding='utf-8')
print('ULTIMATE_LAYOUT',json.dumps({'placements':len(placements),'groves':len(groves),'meadows':len(patches)}))
