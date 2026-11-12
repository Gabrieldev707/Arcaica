"""Art-directed secondary vegetation, derived from the user's pack. Principal tree is never edited."""
import argparse,hashlib,json,re,struct,sys,zipfile,shutil
from pathlib import Path
import bpy
from mathutils import Matrix,Vector

p=argparse.ArgumentParser();p.add_argument('--archive',required=True);p.add_argument('--scratch',required=True);p.add_argument('--repo',required=True)
a=p.parse_args(sys.argv[sys.argv.index('--')+1:]);repo=Path(a.repo).resolve();scratch=Path(a.scratch).resolve();scratch.mkdir(parents=True,exist_ok=True)
out=repo/'public/assets/ultimate-nature';original=out/'ultimate-nature-v1.manifest.json'
if not original.exists():shutil.copy2(out/'manifest.json',original)
old=json.loads(original.read_text(encoding='utf-8'));archive=Path(a.archive).resolve()
new_models={'NormalTree_2':'tree','NormalTree_3':'tree','PineTree_1':'tree','PineTree_3':'tree','Bush_Large':'bush','Bush_Large_Flowers':'bush'}
source_meta={};texture_sources={t['source']['path'].rsplit('/',1)[-1]:t['source']for t in old['textures']}
with zipfile.ZipFile(archive)as z:
 prefix=next(n.rsplit('/',1)[0]for n in z.namelist()if n.endswith('/License.txt'))
 for name in z.namelist():
  if '/Textures/'not in name and not any(name.endswith('/FBX/'+model+'.fbx')for model in new_models):continue
  relative=Path(*Path(name).parts);target=(scratch/relative).resolve()
  if not target.is_relative_to(scratch):raise ValueError('Archive path escaped scratch')
  data=z.read(name);target.parent.mkdir(parents=True,exist_ok=True);target.write_bytes(data)
  entry={'path':name,'sha256':hashlib.sha256(data).hexdigest(),'bytes':len(data)}
  if '/Textures/'in name:texture_sources[relative.name]=entry
  else:source_meta[relative.stem]=entry

bpy.ops.wm.read_factory_settings(use_empty=True);scene=bpy.context.scene
bpy.ops.import_scene.gltf(filepath=str(out/'ultimate-nature.glb'))
keep=['Flower_1_Clump','Flower_2_Clump','Grass_Small','Rock_1','Rock_3','Rock_5']
keep_nodes={old['models'][name]['node']for name in keep}
for obj in list(scene.objects):
 root=obj
 while root.parent:root=root.parent
 if root.name not in keep_nodes:bpy.data.objects.remove(obj,do_unlink=True)
materials={m.name:m for o in scene.objects if o.type=='MESH'for m in o.data.materials if m}
images={re.sub(r'\.\d{3}$','',img.name):img for img in bpy.data.images}
result={name:old['models'][name]for name in keep}

def image_for(name,normal=False):
 if name in images:return images[name]
 file=scratch/prefix/'Textures'/(name+'.png');img=bpy.data.images.load(str(file));img.name=name
 if normal:img.colorspace_settings.name='Non-Color'
 images[name]=img;return img

def material_for(name):
 if name in materials:return materials[name]
 mat=bpy.data.materials.new(name);mat.use_nodes=True;nodes=mat.node_tree.nodes;links=mat.node_tree.links;bs=nodes.get('Principled BSDF')
 bs.inputs['Roughness'].default_value=.92;bs.inputs['Metallic'].default_value=0
 tex=nodes.new('ShaderNodeTexImage');tex.image=image_for(name);links.new(tex.outputs['Color'],bs.inputs['Base Color'])
 if 'Leaves'in name or 'Flowers'in name:links.new(tex.outputs['Alpha'],bs.inputs['Alpha']);mat.surface_render_method='DITHERED'
 if 'Bark'in name:
  n=nodes.new('ShaderNodeTexImage');n.image=image_for(name+'_Normal',True);normal=nodes.new('ShaderNodeNormalMap');normal.inputs['Strength'].default_value=.5;links.new(n.outputs['Color'],normal.inputs['Color']);links.new(normal.outputs['Normal'],bs.inputs['Normal'])
 mat.diffuse_color=(1,1,1,1);materials[name]=mat;return mat

def metadata(name,kind,meshes,source,lod):
 pts=[o.data.vertices[i].co for o in meshes for p in o.data.polygons for i in p.vertices];lo=[min(v[i]for v in pts)for i in range(3)];hi=[max(v[i]for v in pts)for i in range(3)]
 base=max((v.x*v.x+v.y*v.y)**.5 for v in pts if v.z<=lo[2]+(hi[2]-lo[2])*.1+1e-5)
 leaf_points=[o.data.vertices[i].co for o in meshes for p in o.data.polygons if 'Leaves'in o.material_slots[p.material_index].material.name for i in p.vertices]
 crown=leaf_points or pts;clo=[min(v[i]for v in crown)for i in range(3)];chi=[max(v[i]for v in crown)for i in range(3)]
 return {'kind':kind,'node':'NatureAsset_'+name,'source':source,'lod':lod,
  'bounds':{'min':[lo[0],lo[2],-hi[1]],'max':[hi[0],hi[2],-lo[1]]},'baseRadius':base,
  'crownBounds':{'min':[clo[0],clo[2],-chi[1]],'max':[chi[0],chi[2],-clo[1]]},
  'triangles':sum(len(p.vertices)-2 for o in meshes for p in o.data.polygons),
  'primitives':sum(len(set(p.material_index for p in o.data.polygons))for o in meshes)}

for name,kind in new_models.items():
 before=set(bpy.data.objects);bpy.ops.import_scene.fbx(filepath=str(scratch/prefix/'FBX'/(name+'.fbx')))
 imported=[o for o in bpy.data.objects if o not in before];meshes=[o for o in imported if o.type=='MESH'];bpy.context.view_layer.update()
 points=[o.matrix_world@v.co for o in meshes for v in o.data.vertices];floor=min(v.z for v in points);height=max(v.z for v in points)-floor
 bases=[v for v in points if v.z<=floor+height*.08];cx=sum(v.x for v in bases)/len(bases);cy=sum(v.y for v in bases)/len(bases)
 root=bpy.data.objects.new('NatureAsset_'+name,None);scene.collection.objects.link(root)
 for i,obj in enumerate(meshes):
  transform=Matrix.Translation((-cx,-cy,-floor))@obj.matrix_world;obj.parent=None;obj.data.transform(transform);obj.matrix_world=Matrix.Identity(4);obj.parent=root;obj.name=name+'_part_'+str(i)
  for slot in obj.material_slots:
   canonical=re.sub(r'\.\d{3}$','',slot.material.name);slot.material=material_for(canonical)
  # Trunks have far more subdivisions than their silhouette needs. Keep leaf cards intact nearby.
  bark=[index for index,slot in enumerate(obj.material_slots)if 'Bark'in slot.material.name]
  if kind=='tree'and bark:
   group=obj.vertex_groups.new(name='BarkOnly');ids={v for p in obj.data.polygons if p.material_index in bark for v in p.vertices};group.add(list(ids),1,'REPLACE')
   total=sum(len(p.vertices)-2 for p in obj.data.polygons);bark_faces=sum(len(p.vertices)-2 for p in obj.data.polygons if p.material_index in bark)
   mod=obj.modifiers.new('Preserve crown; simplify bark','DECIMATE');mod.ratio=(total-bark_faces+bark_faces*.24)/total;mod.vertex_group=group.name;mod.vertex_group_factor=1000
   bpy.context.view_layer.objects.active=obj;bpy.ops.object.modifier_apply(modifier=mod.name)
 for obj in imported:
  if obj.type!='MESH':bpy.data.objects.remove(obj,do_unlink=True)
 bottom=min(v.co.z for obj in meshes for v in obj.data.vertices)
 for obj in meshes:obj.data.transform(Matrix.Translation((0,0,-bottom)))
 result[name]=metadata(name,kind,meshes,source_meta[name],'near')
 if kind=='tree':
  far_name=name+'_Far';far_root=bpy.data.objects.new('NatureAsset_'+far_name,None);scene.collection.objects.link(far_root);far=[]
  for i,obj in enumerate(meshes):
   copy=obj.copy();copy.data=obj.data.copy();scene.collection.objects.link(copy);copy.parent=far_root;copy.name=far_name+'_part_'+str(i);far.append(copy)
   mod=copy.modifiers.new('Distant silhouette budget','DECIMATE');mod.ratio=.27;bpy.context.view_layer.objects.active=copy;bpy.ops.object.modifier_apply(modifier=mod.name)
  # Retain the same root anchor; only close tiny numerical grounding gaps after simplification.
  bottom=min(v.co.z for obj in far for v in obj.data.vertices)
  for obj in far:obj.data.transform(Matrix.Translation((0,0,-bottom)))
  result[far_name]=metadata(far_name,kind,far,source_meta[name],'far')

used_images={}
for obj in scene.objects:
 if obj.type!='MESH':continue
 for mat in obj.data.materials:
  if not mat or not mat.use_nodes:continue
  for node in mat.node_tree.nodes:
   if node.type=='TEX_IMAGE'and node.image:used_images[node.image.name]=node.image
texture_report=[]
for name,img in used_images.items():
 canonical=re.sub(r'\.\d{3}$','',name);source=texture_sources.get(canonical+'.png')or next((t['source']for t in old['textures']if Path(t['source']['path']).stem==canonical),None)
 if not source:raise RuntimeError('Missing provenance for '+name)
 if img.packed_file:
  materialized=scratch/'embedded-source'/(canonical+'.png');materialized.parent.mkdir(exist_ok=True);materialized.write_bytes(bytes(img.packed_file.data))
  img.unpack(method='REMOVE');img.filepath_raw=str(materialized);img.reload()
 before=list(img.size);limit=512 if 'Normal'in canonical else 1024
 if max(img.size)>limit:
  f=limit/max(img.size);img.scale(round(img.size[0]*f),round(img.size[1]*f))
 dest=scratch/'optimized'/(canonical+'.png');dest.parent.mkdir(exist_ok=True);img.filepath_raw=str(dest);img.file_format='PNG';img.save();img.reload();img.pack()
 texture_report.append({'source':source,'originalSize':before,'size':list(img.size)})

target=out/'refined-vegetation-v1.glb';bpy.ops.export_scene.gltf(filepath=str(target),export_format='GLB',export_yup=True,export_extras=True,export_cameras=False,export_lights=False,export_animations=False)
binary=target.read_bytes();length=struct.unpack_from('<I',binary,12)[0];doc=json.loads(binary[20:20+length]);rest=binary[20+length:]
for mat in doc['materials']:
 name=re.sub(r'\.\d{3}$','',mat['name']);pbr=mat.setdefault('pbrMetallicRoughness',{});pbr['roughnessFactor']=.92;pbr['metallicFactor']=0
 if any(k in name for k in ['Leaves','Flowers','Grass']):mat['alphaMode']='MASK';mat['alphaCutoff']=.4;mat['doubleSided']=True
 if name=='NormalTree_Leaves':pbr['baseColorFactor']=[.24,.48,.30,1]
 elif name=='PineTree_Leaves':pbr['baseColorFactor']=[.12,.36,.22,1]
 elif name=='Bush_Leaves':pbr['baseColorFactor']=[.26,.48,.28,1]
payload=json.dumps(doc,separators=(',',':')).encode();payload+=b' '*((-len(payload))%4);target.write_bytes(struct.pack('<III',0x46546c67,2,20+len(payload)+len(rest))+struct.pack('<II',len(payload),0x4e4f534a)+payload+rest)
manifest={**old,'conversion':'Reworked secondary palette and species. Root anchors aligned; bark and distant foliage simplified; original leaf textures and protected principal tree preserved.',
 'url':'/assets/ultimate-nature/refined-vegetation-v1.glb','bytes':target.stat().st_size,'sha256':hashlib.sha256(target.read_bytes()).hexdigest(),'models':result,'textures':texture_report,
 'protectedPrincipal':{'file':'campus-reino-market-v13.glb','sha256':'dc699109ce19159d10602c398cbd0c84f3606872986900fa795844ca4a6c5194'}}
text=json.dumps(manifest,indent=2)+'\n';(out/'manifest.json').write_text(text,encoding='utf-8');(repo/'src/world/nature/catalog.json').write_text(text,encoding='utf-8')
print('REFINED_VEGETATION',json.dumps({'bytes':manifest['bytes'],'models':{n:m['triangles']for n,m in result.items()},'textures':len(texture_report)}))
