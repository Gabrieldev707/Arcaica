import bpy,pathlib,math,json
from mathutils import Vector
ROOT=pathlib.Path(__file__).resolve().parents[2];records=[]
for name,source,ry in [('git','identity-git',.069),('maintenance','identity-v2-maintenance',.077)]:
 bpy.ops.wm.open_mainfile(filepath=str(ROOT/'assets/blender'/f'{source}.blend'));bpy.context.scene.frame_set(1);bpy.context.view_layer.update()
 for state in ('IDLE','THINKING','WORKING','WAITING'):
  face=bpy.data.objects['Face_'+state]
  for o in list(face.children):
   if o.type=='MESH' and o.name.startswith('CleanOpticalEye'):bpy.data.objects.remove(o,do_unlink=True)
  for sign in (-1,1):
   cx=sign*.024;h=.005 if state=='WAITING' else .009 if state=='WORKING' else .011;verts=[];faces=[]
   def vertex(x,y):return (x,-(.074*math.sqrt(max(0,1-(x/.088)**2-(y/ry)**2))+.0025),y)
   verts.append(vertex(cx,0))
   for ring in range(1,9):
    for i in range(48):
     a=i*math.tau/48;x=cx+math.cos(a)*.009*ring/8;y=math.sin(a)*h*ring/8;verts.append(vertex(x,y))
   for i in range(48):faces.append((0,1+i,1+(i+1)%48))
   for j in range(7):
    for i in range(48):a=1+j*48+i;b=1+j*48+(i+1)%48;faces.append((a,a+48,b+48,b))
   data=bpy.data.meshes.new('Conforming clean LED ellipse');data.from_pydata(verts,[],faces);data.update();o=bpy.data.objects.new('CleanOpticalEye',data);bpy.context.collection.objects.link(o);o.parent=face;o.data.materials.append(bpy.data.materials['PresenceLEDOptical']);o['conformingOptics']=True;o['ry']=ry;o['surfaceOffset']=.0025
   for p in data.polygons:p.use_smooth=True
 file='identity-v4-'+name;blend=ROOT/'assets/blender'/f'{file}.blend';glb=ROOT/'public/assets/arcadia'/f'{file}.glb';assert not blend.exists() and not glb.exists()
 bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(blend));bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',export_yup=True,export_apply=True,export_extras=True,export_animations=True,export_animation_mode='SCENE',export_force_sampling=True,export_cameras=False,export_lights=False)
 records.append({'asset':file,'file':f'/assets/arcadia/{file}.glb','source':str(blend.relative_to(ROOT)).replace(chr(92),'/'),'bytes':glb.stat().st_size})
 print('CLEAN_CONFORMING_EYES',file,flush=True)
(ROOT/'review/room-decoration-2026-10-06/assets/bot-optics-v4-export.json').write_text(json.dumps(records,indent=2),encoding='utf8')
