"""User-requested rear seam correction and official GitHub identity; additive assets."""
import ast,sys,pathlib,math,json,bpy,bmesh
from mathutils import Vector
sys.dont_write_bytecode=True
ROOT=pathlib.Path(__file__).resolve().parents[2]
source=ROOT/'assets/blender/build_arcadia_assets.py';tree=ast.parse(source.read_text(encoding='utf-8-sig'))
stop=next(i for i,n in enumerate(tree.body) if isinstance(n,ast.Expr) and isinstance(n.value,ast.Call) and ast.unparse(n.value.func)=='sys.path.insert')
api={'__file__':str(source),'__name__':'robot_finish_helpers'}
exec(compile(ast.Module(body=tree.body[:stop],type_ignores=[]),str(source),'exec'),api)
records=[]
for name,old,ry,rz,cy in [('agent','polish2-agent',.085,.079,.195),('git','polish2-git',.069,.074,0),('maintenance','corrective-maintenance',.077,.074,0),('drone','corrective-drone',.078,.073,0),('almofadas','corrective-almofadas',.069,.065,0)]:
 bpy.ops.wm.open_mainfile(filepath=str(ROOT/'assets/blender'/f'{old}.blend'))
 bpy.context.scene.frame_set(1);bpy.context.view_layer.update();head=bpy.data.objects['HeadPivot'];removed=0
 for o in list(head.children_recursive):
  if o.type!='MESH':continue
  if o.name in ('RearSeam','Rear shell service seam'):
   bpy.data.objects.remove(o,do_unlink=True);removed+=1;continue
  if not any(m.name=='SupportElastomer' for m in o.data.materials):continue
  # Delete only the narrow disconnected rear seam inside a batched material.
  bm=bmesh.new();bm.from_mesh(o.data);unseen=set(bm.verts);victims=[]
  inv=head.matrix_world.inverted()@o.matrix_world
  while unseen:
   v=unseen.pop();component={v};stack=[v]
   while stack:
    v=stack.pop()
    for e in v.link_edges:
     other=e.other_vert(v)
     if other in unseen:unseen.remove(other);component.add(other);stack.append(other)
   points=[inv@v.co for v in component]
   if max(p.x for p in points)-min(p.x for p in points)<.0022 and min(p.y for p in points)>.026:victims.extend(component);removed+=1
  if victims:bmesh.ops.delete(bm,geom=victims,context='VERTS');bm.to_mesh(o.data);o.data.update()
  bm.free()
 seam=api['mat']('RecessedShellSeam','#91a4af',.57,.3)
 points=[(0,cy+ry*u,-rz*math.sqrt(1-u*u)-.00020) for u in [.91-i*1.46/90 for i in range(91)]]
 obj=api['tube']('ConformingRearSeam',points,.00035,seam,head)
 obj['visualOnly']=True;obj['headY']=cy;obj['ry']=ry;obj['rz']=rz;obj['surfaceOffset']=.00020;obj['oldSeamRemoved']=removed
 if name=='agent':
  # Ceramic flush cover replaces the exposed black service square.
  o=bpy.data.objects.get('Refined_AgentGasket_HeadPivot')
  if o:o.data.materials.clear();o.data.materials.append(bpy.data.materials['Shell'])
 if name=='git':
  body=bpy.data.objects['BodyPivot']
  for o in list(body.children_recursive):
   if o.type=='MESH' and any(t in o.name.lower() for t in ('repository branch','branch spine','branch fork')):bpy.data.objects.remove(o,do_unlink=True)
  # Official PNG copied unchanged; square outline/ratio stays intact.
  m=api['mat']('GitHubOfficialMark','#ffffff',.65,0);p=m.node_tree.nodes.get('Principled BSDF')
  tex=m.node_tree.nodes.new('ShaderNodeTexImage');tex.image=bpy.data.images.load(str(ROOT/'public/assets/arcadia/branding/GitHub_Invertocat_Black.png'),check_existing=True);tex.image.pack()
  m.node_tree.links.new(tex.outputs['Color'],p.inputs['Base Color']);m.node_tree.links.new(tex.outputs['Alpha'],p.inputs['Alpha']);m.surface_render_method='DITHERED';m.use_backface_culling=True
  vs=[api['xyz'](v) for v in [(-.023,.080,.058),(.023,.080,.058),(.023,.080+.046*96/98,.058),(-.023,.080+.046*96/98,.058)]]
  data=bpy.data.meshes.new('Official GitHub mark geometry');data.from_pydata(vs,[],[(0,1,2,3)]);data.update()
  uv=data.uv_layers.new(name='UVMap')
  for j,v in enumerate(((0,0),(1,0),(1,1),(0,1))):uv.data[j].uv=v
  o=bpy.data.objects.new('GitHubOfficialMark',data);bpy.context.collection.objects.link(o);o.data.materials.append(m);o.parent=body;o['source']='https://brand.github.com/foundations/logo';o['visualOnly']=True
  body['repositoryIdentity']='GitHub Invertocat official'
 blend=ROOT/'assets/blender'/f'decor-{name}.blend';glb=ROOT/'public/assets/arcadia'/f'decor-{name}.glb'
 assert not blend.exists() and not glb.exists(),'Preserve earlier models'
 bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(blend))
 bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',export_yup=True,export_apply=True,export_extras=True,export_animations=True,export_animation_mode='SCENE',export_force_sampling=True,export_cameras=False,export_lights=False)
 records.append({'asset':f'decor-{name}','file':f'/assets/arcadia/decor-{name}.glb','source':str(blend.relative_to(ROOT)).replace(chr(92),'/'),'bytes':glb.stat().st_size,'removedSeamComponents':removed})
 print('ROBOT_DECOR_EXPORT',name,removed,flush=True)
(ROOT/'review/room-decoration-2026-10-06/assets/robot-export.json').write_text(json.dumps(records,indent=2),encoding='utf8')
