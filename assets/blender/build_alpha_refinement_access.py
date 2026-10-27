"""Readonly GLB derivative: structural pressure portal, no new route/Core state."""
import sys
sys.dont_write_bytecode=True
import ast,pathlib,json,hashlib,shutil,bpy
from mathutils import Matrix
ROOT=pathlib.Path(__file__).resolve().parents[2]
stage=ROOT/'review/alpha-refinement/access/staging';stage.mkdir(parents=True,exist_ok=True)
original=ROOT/'public/assets/arcadia/alpha-final-access-v3.glb'
before=hashlib.sha256(original.read_bytes()).hexdigest()
helper=ROOT/'assets/blender/build_arcadia_assets.py'
tree=ast.parse(helper.read_text(encoding='utf-8-sig'));body=[]
for node in tree.body:
    if isinstance(node,ast.Expr) and isinstance(node.value,ast.Call) and ast.unparse(node.value.func)=='sys.path.insert':break
    body.append(node)
api={'__file__':str(helper),'__name__':'access_refinement_helpers'}
exec(compile(ast.Module(body=body,type_ignores=[]),str(helper),'exec'),api)
api.update(OUT=stage,SRC=stage)
globals().update({k:api[k] for k in ('reset','cube','tube','parent','xyz')})
def cube(name,p,s,m,par=None,bevel=.05):
    # Sub-centimetre cover bevels need a single cut; large portal edges keep2.
    bpy.ops.mesh.primitive_cube_add(size=1,location=xyz(p));o=bpy.context.object;o.scale=(s[0],s[2],s[1])
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);parent(o,name,m,par)
    if bevel:
        b=o.modifiers.new('Scale-aware fitted edge','BEVEL');b.width=min(bevel,min(s)/3);b.segments=1 if min(s)<.035 else 2
        bpy.context.view_layer.objects.active=o;bpy.ops.object.modifier_apply(modifier=b.name)
        n=o.modifiers.new('Production surface normals','WEIGHTED_NORMAL');bpy.ops.object.modifier_apply(modifier=n.name)
    return o
reset();bpy.ops.import_scene.gltf(filepath=str(original));bpy.context.view_layer.update()
root=next(o for o in bpy.context.scene.objects if o.type=='EMPTY' and not o.parent)
root.name='Alpha Refinement Pressure Access'
root['visualOnly']=True;root['far_leaf_anchor_m']=6.06;root['runtime_z_scale']=.62;root['free_aperture']=[-1.47,1.47,.09,2.55]
for obj in list(bpy.context.scene.objects):
    if obj.type!='MESH':continue
    world=obj.matrix_world.copy();obj.parent=None;obj.data.transform(world);obj.matrix_world=Matrix.Identity(4);obj.parent=root
root.matrix_world=Matrix.Identity(4)
m={k:bpy.data.materials.get(v) for k,v in {'shell':'AlphaFinalSatinShell','metal':'AlphaFinalAnodizedMetal','trim':'AlphaFinalMachinedMetal','field':'AlphaFinalFloorField','dark':'AlphaFinalGraphite','led':'AlphaFinishFinalCyan','warm':'AlphaFinishFinalWarm'}.items()}
assert all(m.values())

def surface(name,verts,faces,material):
    mesh=bpy.data.meshes.new(name);mesh.from_pydata([xyz(p) for p in verts],[],faces);mesh.update()
    o=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(o);return parent(o,name,material,root)

def compression_collar(z,depth):
    inner=[(-1.52,.09),(-1.52,2.58),(-1.37,2.80),(-1.16,2.93),(1.16,2.93),(1.37,2.80),(1.52,2.58),(1.52,.09)]
    outer=[(-1.845,.09),(-1.845,2.61),(-1.62,2.91),(-1.27,3.086),(1.27,3.086),(1.62,2.91),(1.845,2.61),(1.845,.09)]
    n=len(inner);verts=[(x,y,zz) for zz in (z-depth/2,z+depth/2) for shape in (inner,outer) for x,y in shape];faces=[]
    for i in range(n-1):
        faces.extend([(i,i+1,n+i+1,n+i),(2*n+i,3*n+i,3*n+i+1,2*n+i+1),(i,2*n+i,2*n+i+1,i+1),(n+i,n+i+1,3*n+i+1,3*n+i)])
    faces.extend([(0,n,3*n,2*n),(n-1,2*n-1,4*n-1,3*n-1)])
    o=surface('Machined layered pressure portal',verts,faces,m['metal'])
    bevel=o.modifiers.new('Machined edge radius','BEVEL');bevel.width=.007;bevel.segments=2;bpy.context.view_layer.objects.active=o;bpy.ops.object.modifier_apply(modifier=bevel.name)
    normal=o.modifiers.new('Portal face normals','WEIGHTED_NORMAL');bpy.ops.object.modifier_apply(modifier=normal.name)
    front=z+depth/2+.008
    tube('Portal recessed optical gasket',[(x*.998,y,front) for x,y in inner],.006,m['led'],root)
    for sign in (-1,1):
        cube('Portal satin fitted jamb facing',(sign*1.712,1.40,front+.004),(.125,2.34,.009),m['shell'],root,.004)
        cube('Portal low abrasion kickplate',(sign*1.712,.35,front+.011),(.135,.42,.010),m['trim'],root,.004)
        for y in (.64,2.39):
            cube('Portal pressure locking cassette',(sign*1.755,y,front+.009),(.13,.12,.018),m['dark'],root,.009)
            cube('Portal fitted cassette centre',(sign*1.755,y,front+.023),(.056,.061,.008),m['trim'],root,.003)
    cube('Header inset dark optical enclosure',(0,2.997,front+.011),(1.69,.115,.011),m['dark'],root,.014)
    cube('Header precision brushed bezel',(0,2.997,front+.020),(1.59,.074,.007),m['trim'],root,.009)
    cube('Header pressure readiness inset',(0,2.997,front+.025),(1.44,.025,.004),m['led'],root,.003)

compression_collar(.225,.092);compression_collar(6.195,.064)
# Reassign existing shoulder polygons; no original vertices or surfaces removed.
for obj in list(bpy.context.scene.objects):
    if obj.type!='MESH' or not obj.data.materials or obj.data.materials[0] not in (m['shell'],m['field']):continue
    obj.data.materials.append(m['metal']);index=len(obj.data.materials)-1;changed=False
    for face in obj.data.polygons:
        p=face.center
        if p.z>2.36 and abs(p.x)>1.48 and abs(p.y)>.39:face.material_index=index;changed=True
    if changed:
        bpy.ops.object.select_all(action='DESELECT');obj.select_set(True);bpy.context.view_layer.objects.active=obj
        bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.separate(type='MATERIAL');bpy.ops.object.mode_set(mode='OBJECT')
for z in (.97,2.44,3.91,5.38):
    cube('Dorsal graphite inset',(0,3.090,z),(.86,.014,.91),m['dark'],root,.004)
    cube('Dorsal anodized fitted cover',(0,3.102,z),(.75,.005,.78),m['metal'],root,.002)
    for x in (-.25,.25):cube('Dorsal recessed longitudinal slot',(x,3.107,z),(.014,.003,.50),m['dark'],root,0)
    cube('Dorsal warm maintenance index',(0,3.108,z+.28),(.20,.002,.010),m['warm'],root,0)
    for sign in (-1,1):
        tube('Shoulder fitted compression rib',[(sign*1.31,3.069,z-.12),(sign*1.66,2.916,z-.12),(sign*1.90,2.642,z-.12)],.014,m['trim'],root)
        cube('Lower service fascia backing',(sign*2.055,.67,z),(.020,.38,.88),m['dark'],root,.005)
        cube('Removable lower service cover',(sign*2.070,.68,z),(.008,.27,.73),m['metal'],root,.003)
        for j in range(3):cube('Inset side service ventilation',(sign*2.078,.63+j*.042,z),(.004,.012,.40),m['trim'],root,0)
        cube('Service inset optical status',(sign*2.078,.82,z-.25),(.004,.023,.073),m['led'],root,.002)
for z in (1.70,3.19,4.68):tube('Dorsal segmented structural joint',[(-1.29,3.068,z),(1.29,3.068,z)],.012,m['trim'],root)
bpy.context.view_layer.update()
for obj in list(bpy.context.scene.objects):
    if obj.type!='MESH':continue
    world=obj.matrix_world.copy();obj.parent=None;obj.data.transform(world);obj.matrix_world=Matrix.Identity(4);obj.parent=root
    if len(obj.data.materials)>1:
        bpy.ops.object.select_all(action='DESELECT');obj.select_set(True);bpy.context.view_layer.objects.active=obj
        bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.separate(type='MATERIAL');bpy.ops.object.mode_set(mode='OBJECT')
for obj in list(bpy.context.scene.objects):
    if obj.type!='MESH':continue
    used=next((p.material_index for p in obj.data.polygons),0);material=obj.data.materials[used]
    obj.data.materials.clear();obj.data.materials.append(material)
    for p in obj.data.polygons:p.material_index=0
api['export']('alpha-refinement-access','review/alpha-final/approved-target.png')
assert hashlib.sha256(original.read_bytes()).hexdigest()==before
metadata={'assets':api['META'],'source':str(original.relative_to(ROOT)).replace('\\','/'),'sourceSHA256':before,'sourceUnchanged':True,'walkableAperture':{'x':[-1.47,1.47],'y':[.09,2.55]},'doorAnchorLocalZ':6.06,'runtimeScaleZ':.62}
(stage/'metadata.json').write_text(json.dumps(metadata,indent=2),encoding='utf-8')
for ext,directory in [('glb','public/assets/arcadia'),('blend','assets/blender')]:shutil.copy2(stage/('alpha-refinement-access.'+ext),ROOT/directory/('alpha-refinement-access.'+ext))
print('ALPHA_REFINEMENT_ACCESS',json.dumps(metadata),flush=True)
