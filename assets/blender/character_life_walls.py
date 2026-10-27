import bpy,bmesh,sys,pathlib,math,json,argparse,hashlib
sys.dont_write_bytecode=True
ROOT=pathlib.Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT/'assets/blender'));from frontend_completion_common import mat,cube,palette,zone;import finish_habitat as kit
p=argparse.ArgumentParser();p.add_argument('--room',choices=['studio','lab','academy','workshop'],required=True);p.add_argument('--version',default='v1');args=p.parse_args(sys.argv[sys.argv.index('--')+1:]);name=f'character-life-walls-{args.version}-{args.room}';blend=ROOT/'assets/blender'/f'{name}.blend';glb=ROOT/'public/assets/arcadia'/f'{name}.glb';assert not blend.exists() and not glb.exists();source=ROOT/'assets/blender/completion-v1-envelope.blend';bpy.ops.wm.open_mainfile(filepath=str(source));removed=[]
# Keep every original platform, front glazing and circulation light component.
for o in list(bpy.context.scene.objects):
 if o.type!='MESH' or not o.data.materials:continue
 role=o.data.materials[0].name
 if role in ['RoomPanelSatin','RoomCoveWarm']:
  removed.append({'name':o.name,'whole':True});bpy.data.objects.remove(o,do_unlink=True);continue
 if role not in ['RoomCeramic','RoomTitanium','RoomBrushed','RoomGasket']:continue
 bm=bmesh.new();bm.from_mesh(o.data);remaining=set(bm.verts);selected=[]
 while remaining:
  start=remaining.pop();component={start};queue=[start]
  while queue:
   v=queue.pop()
   for edge in v.link_edges:
    other=edge.other_vert(v)
    if other in remaining:remaining.remove(other);component.add(other);queue.append(other)
  coords=[o.matrix_world@v.co for v in component];maxz=max(v.z for v in coords);cy=sum(v.y for v in coords)/len(coords)
  if maxz>1.65 and cy>=-.06:selected.extend(component)
 if selected:bmesh.ops.delete(bm,geom=selected,context='VERTS');bm.to_mesh(o.data);o.data.update();removed.append({'name':o.name,'removedVertices':len(selected)})
 bm.free()
 if not o.data.polygons:bpy.data.objects.remove(o,do_unlink=True)
g=zone('RoomWall_'+args.room.upper());colors={'studio':['#e5dfd1','#9b7959','#b6a38b','#fff0c8'],'lab':['#d4e1e4','#81979f','#97aeb9','#70d9ed'],'academy':['#bfcbd1','#26333e','#8199aa','#fb7a8a'],'workshop':['#d7dbd6','#34444e','#9faeb1','#ffc888']}[args.room];m={'panel':mat('RoomWall_Satin',colors[0],.46,.025),'liner':mat('RoomWall_Liner',colors[1],.64,.035),'trim':mat('RoomWall_Trim',colors[2],.32,.56),'shadow':mat('RoomWall_Shadow','#23333b',.76,.01),'led':mat('RoomWall_CoveLED',colors[3],.40,0,.85),'body':mat('RoomWall_Casing',colors[0],.42,.04)}
if args.room=='studio':m['liner']=palette()['wood'];m['liner'].name='RoomWall_Timber'
# Elliptical footprint stays inside the existing platform; all corners are real volume.
def ribbon(label,rx,rz,low,high,a0,a1,thickness,material,steps=48):
 verts=[];uv=[]
 for radius in [0,thickness]:
  for i in range(steps+1):
   a=a0+(a1-a0)*i/steps
   for y,v in [(low,0),(high,1)]:verts.append(((rx+radius)*math.sin(a),y,-(rz+radius)*math.cos(a)));uv.append((i/steps,v))
 n=(steps+1)*2;faces=[]
 for i in range(steps):
  k=i*2;faces.extend([(k,k+2,k+3,k+1),(n+k,n+k+1,n+k+3,n+k+2),(k,n+k,n+k+2,k+2),(k+1,k+3,n+k+3,n+k+1)])
 faces.extend([(0,1,n+1,n),(n-2,2*n-2,2*n-1,n-1)]);o=kit.mesh(label,verts,faces,material,g,uv)
 for f in o.data.polygons:f.use_smooth=True
 return o
ribbon('StructuralWallCasing',3.38,3.25,.44,3.055,-1.56,1.56,.13,m['body'])
# Rounded panels use a subdivided curved surface, not a flat box with a decal.
def panel(label,a,width,height,cy,rx,rz,radius,thickness,material):
 columns=sorted(set([-width/2+radius-radius*math.cos(k*math.pi/16) for k in range(9)]+[-width/2+radius+(width-2*radius)*k/8 for k in range(9)]+[width/2-radius+radius*math.sin(k*math.pi/16) for k in range(9)]));nu,nv=len(columns)-1,8;verts=[];uv=[]
 for side in [0,thickness]:
  for i in range(nu+1):
   u=columns[i];du=max(0,abs(u)-(width/2-radius));half=height/2-radius+math.sqrt(max(0,radius*radius-du*du));angle=a+u/3.30
   for j in range(nv+1):
    y=cy-half+2*half*j/nv;verts.append(((rx+side)*math.sin(angle),y,-(rz+side)*math.cos(angle)));uv.append((i/nu,j/nv))
 n=(nu+1)*(nv+1);faces=[]
 for i in range(nu):
  for j in range(nv):
   k=i*(nv+1)+j;faces.extend([(k,k+nv+1,k+nv+2,k+1),(n+k,n+k+1,n+k+nv+2,n+k+nv+1)])
 border=list(range(nv+1))+[i*(nv+1)+nv for i in range(1,nu+1)]+[nu*(nv+1)+j for j in range(nv-1,-1,-1)]+[i*(nv+1) for i in range(nu-1,0,-1)]
 for k,v in enumerate(border):w=border[(k+1)%len(border)];faces.append((v,w,n+w,n+v))
 o=kit.mesh(label,verts,faces,material,g,uv)
 for f in o.data.polygons:f.use_smooth=True
 return o
for i,a in enumerate([-1.22,-.61,0,.61,1.22]):
 panel(f'BayFrame{i}',a,1.94,2.40,1.71,3.295,3.175,.16,.08,m['trim']);panel(f'BayReveal{i}',a,1.85,2.30,1.71,3.275,3.155,.15,.045,m['shadow']);panel(f'InsetWall{i}',a,1.76,2.22,1.71,3.245,3.125,.14,.032,m['panel'])
 # Recessed functional architectural lighting, no extra lights or controllers.
 ribbon(f'BayTaskCove{i}',3.22,3.10,2.70,2.717,a-.235,a+.235,.008,m['led'],16)
ribbon('LowerServiceLining',3.21,3.09,.44,1.08,-1.53,1.53,.018,m['liner'])
ribbon('TopCornice',3.30,3.18,3.015,3.11,-1.56,1.56,.19,m['body']);ribbon('TopLightReveal',3.255,3.135,2.987,3.002,-1.52,1.52,.015,m['led'])
# New static details are joined by material; historical kept meshes remain unchanged.
batches={}
for o in list(g.children):
 if o.type=='MESH':batches.setdefault(o.data.materials[0].name,[]).append(o)
for role,objects in batches.items():
 bpy.ops.object.select_all(action='DESELECT')
 for o in objects:o.select_set(True)
 bpy.context.view_layer.objects.active=objects[0]
 if len(objects)>1:bpy.ops.object.join()
 bpy.context.object.name='WallBatch_'+role
bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(blend));bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',export_yup=True,export_extras=True,export_cameras=False,export_lights=False,export_animations=False)
receipt={'source':str(source),'sourceSha256':hashlib.sha256(source.read_bytes()).hexdigest(),'room':args.room,'removed':removed,'blend':str(blend),'glb':str(glb),'kept':['platform','front glazing','circulation LEDs'],'topology':'unchanged','status':'WAITING_FOR_GABRIEL_REVIEW'};(ROOT/f'review/character-life-motion-2026-10-07/iterations/{name}-receipt.json').write_text(json.dumps(receipt,indent=2),encoding='utf8')
