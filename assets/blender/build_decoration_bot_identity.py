"""Clean GitHub/service insignia and legible optical eyes on unchanged support rigs."""
import ast,pathlib,math,json,sys,bpy,bmesh
from mathutils import Vector
sys.dont_write_bytecode=True
ROOT=pathlib.Path(__file__).resolve().parents[2]
source=ROOT/'assets/blender/build_arcadia_assets.py';tree=ast.parse(source.read_text(encoding='utf-8-sig'));stop=next(i for i,n in enumerate(tree.body) if isinstance(n,ast.Expr) and isinstance(n.value,ast.Call) and ast.unparse(n.value.func)=='sys.path.insert');api={'__file__':str(source),'__name__':'identity_helpers'};exec(compile(ast.Module(body=tree.body[:stop],type_ignores=[]),str(source),'exec'),api)
records=[]
for name in ('git','maintenance'):
 bpy.ops.wm.open_mainfile(filepath=str(ROOT/'assets/blender'/f'decor-{name}.blend'));bpy.context.scene.frame_set(1);bpy.context.view_layer.update()
 body=bpy.data.objects['BodyPivot'];head=bpy.data.objects['HeadPivot'];removed=0
 for o in list(body.children):
  if o.type!='MESH':continue
  if name=='git' and o.name=='Batch_SupportOpticGlass_BodyPivot':bpy.data.objects.remove(o,do_unlink=True);removed+=1;continue
  if name!='maintenance':continue
  bm=bmesh.new();bm.from_mesh(o.data);unseen=set(bm.verts);victims=[];transform=body.matrix_world.inverted()@o.matrix_world
  while unseen:
   v=unseen.pop();component={v};stack=[v]
   while stack:
    v=stack.pop()
    for e in v.link_edges:
     other=e.other_vert(v)
     if other in unseen:unseen.remove(other);component.add(other);stack.append(other)
   pts=[transform@v.co for v in component]
   # Original chest wrench only; held wrench and backpack stay intact.
   if max(abs(v.x) for v in pts)<.012 and min(v.z for v in pts)>.09 and max(v.z for v in pts)<.140 and max(v.y for v in pts)<-.053:victims.extend(component);removed+=1
  if victims:bmesh.ops.delete(bm,geom=victims,context='VERTS');bm.to_mesh(o.data);o.data.update()
  bm.free()
 body['previousChestGlyphRemoved']=removed
 if name=='maintenance':
  # Single silhouette with open jaws, rotated 35 degrees; flush painted mark.
  pts=[(-.004,-.017),(.004,-.017),(.004,.004),(.011,.010),(.010,.018),(.004,.012),(-.003,.014),(-.003,.021),(-.010,.015),(-.011,.008),(-.004,.002)]
  a=-.61;vs=[]
  for x,y in pts:vs.append(api['xyz']((x*math.cos(a)-y*math.sin(a),.115+x*math.sin(a)+y*math.cos(a),.060)))
  mesh=bpy.data.meshes.new('Service wrench outline');mesh.from_pydata(vs,[],[tuple(range(len(vs)))]);mesh.update();o=bpy.data.objects.new('MaintenanceWrenchInsignia',mesh);bpy.context.collection.objects.link(o);o.parent=body;o.data.materials.append(api['mat']('ServiceInsigniaInk','#163348',.72,0));o['visualOnly']=True
 for state in ('IDLE','THINKING','WORKING','WAITING'):
  face=bpy.data.objects['Face_'+state]
  for o in list(face.children_recursive):bpy.data.objects.remove(o,do_unlink=True)
  face['opticalFinish']='CLEAN_LED_PAIR';face['visualOnly']=True
  eye=bpy.data.materials['PresenceLEDOptical'];rx=.088;ry=.069 if name=='git' else .077;rz=.074
  for sign in (-1,1):
   x=sign*.024;z=rz*math.sqrt(1-(x/rx)**2)+.0022
   h=.005 if state=='WAITING' else .009 if state=='WORKING' else .011
   o=api['sphere']('CleanOpticalEye',(x,0,z),(.009,h,.0010),eye,face,32,20)
   if state=='THINKING':o.rotation_euler.y=sign*.10
  if state=='THINKING':
   # Focus indicator sits below the eyes instead of three overlapping reticles.
   for x in (-.007,0,.007):api['sphere']('AnalysisMicroLED',(x,-.023,rz*math.sqrt(1-(x/rx)**2-(-.023/ry)**2)+.0022),(.0011,.0011,.0008),eye,face,12,8)
  face['expression']='ANALYZING_CLEAN' if state=='THINKING' else 'WAITING' if state=='WAITING' else 'FOCUSED' if state=='WORKING' else 'NEUTRAL'
 file='identity-'+name;blend=ROOT/'assets/blender'/f'{file}.blend';glb=ROOT/'public/assets/arcadia'/f'{file}.glb';assert not blend.exists() and not glb.exists()
 bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(blend));bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',export_yup=True,export_apply=True,export_extras=True,export_animations=True,export_animation_mode='SCENE',export_force_sampling=True,export_cameras=False,export_lights=False)
 records.append({'asset':file,'file':f'/assets/arcadia/{file}.glb','source':str(blend.relative_to(ROOT)).replace(chr(92),'/'),'bytes':glb.stat().st_size,'removedChestGlyphComponents':removed})
 print('BOT_IDENTITY_EXPORTED',file,removed,flush=True)
(ROOT/'review/room-decoration-2026-10-06/assets/bot-identity-export.json').write_text(json.dumps(records,indent=2),encoding='utf8')
