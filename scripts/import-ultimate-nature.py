"""Convert a selected subset of the user's Ultimate archive; no mesh or texture synthesis.

Run with Blender --background --disable-autoexec --python-exit-code 1 --python scripts/import-ultimate-nature.py --
  --archive <original.zip> --scratch <temporary-directory> --out public/assets/ultimate-nature
"""
import argparse
import hashlib
import json
from pathlib import Path, PurePosixPath
import re
import struct
import sys
from zipfile import ZipFile
import bpy
from mathutils import Matrix, Vector

parser=argparse.ArgumentParser()
parser.add_argument('--archive',required=True)
parser.add_argument('--scratch',required=True)
parser.add_argument('--out',required=True)
parser.add_argument('--catalog')
args=parser.parse_args(sys.argv[sys.argv.index('--')+1:])
archive=Path(args.archive).resolve();scratch=Path(args.scratch).resolve();out=Path(args.out).resolve()
scratch.mkdir(parents=True,exist_ok=True);out.mkdir(parents=True,exist_ok=True)
models={
 'BirchTree_2':'tree','BirchTree_4':'tree','MapleTree_3':'tree',
 'Bush_Small':'bush','Bush_Small_Flowers':'bush',
 'Flower_1_Clump':'flower','Flower_2_Clump':'flower','Grass_Small':'grass',
 'Rock_1':'rock','Rock_3':'rock','Rock_5':'rock',
}
entries={};sources={};texture_sources={}
with ZipFile(archive) as z:
    prefix=next(n.rsplit('/',1)[0]for n in z.namelist()if n.endswith('/License.txt'))
    license_path=prefix+'/License.txt';(out/'License.txt').write_bytes(z.read(license_path))
    def extract(name):
        relative=PurePosixPath(name)
        if relative.is_absolute() or '..'in relative.parts:raise ValueError('Invalid archive path')
        destination=(scratch/Path(*relative.parts)).resolve()
        if not destination.is_relative_to(scratch):raise ValueError('Archive escaped scratch')
        data=z.read(name);destination.parent.mkdir(parents=True,exist_ok=True);destination.write_bytes(data)
        return destination,hashlib.sha256(data).hexdigest()
    for name,kind in models.items():
        folder='OBJ'if kind=='rock'else'glTF';extension='.obj'if kind=='rock'else'.gltf'
        source=f'{prefix}/{folder}/{name}{extension}';local,digest=extract(source)
        sources[name]={'path':source,'sha256':digest};entries[name]=local
        if kind=='rock':extract(f'{prefix}/{folder}/{name}.mtl')
        else:
            d=json.loads(z.read(source))
            for reference in d.get('buffers',[])+d.get('images',[]):
                uri=reference.get('uri')
                if not uri or uri.startswith('data:'):continue
                external=str(PurePosixPath(source).parent/uri);path,sha=extract(external)
                if reference in d.get('images',[]):texture_sources[str(path.resolve())]={'path':external,'sha256':sha,'bytes':path.stat().st_size}

bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
material_cache={};image_cache={};result={}
for name,kind in models.items():
    before=set(bpy.data.objects)
    if kind=='rock':bpy.ops.wm.obj_import(filepath=str(entries[name]),forward_axis='NEGATIVE_Z',up_axis='Y')
    else:bpy.ops.import_scene.gltf(filepath=str(entries[name]))
    imported=[o for o in bpy.data.objects if o not in before]
    meshes=[o for o in imported if o.type=='MESH']
    bpy.context.view_layer.update()
    points=[o.matrix_world@v.co for o in meshes for v in o.data.vertices]
    lower=Vector(tuple(min(p[k]for p in points)for k in range(3)));upper=Vector(tuple(max(p[k]for p in points)for k in range(3)))
    offset=Vector((-(lower.x+upper.x)/2,-(lower.y+upper.y)/2,-lower.z))
    asset_node_name='NatureAsset_'+name
    root=bpy.data.objects.new(asset_node_name,None);scene.collection.objects.link(root)
    for index,o in enumerate(meshes):
        transform=Matrix.Translation(offset)@o.matrix_world
        o.parent=None;o.data.transform(transform);o.matrix_world=Matrix.Identity(4);o.parent=root;o.name=name+'_part_'+str(index)
        for slot in o.material_slots:
            mat=slot.material
            if not mat:continue
            canonical=re.sub(r'\.\d{3}$','',mat.name)
            if canonical in material_cache:slot.material=material_cache[canonical];continue
            mat.name=canonical;material_cache[canonical]=mat
            if mat.use_nodes:
                for node in mat.node_tree.nodes:
                    if node.type!='TEX_IMAGE'or not node.image:continue
                    image=node.image;source=str(Path(bpy.path.abspath(image.filepath)).resolve())
                    if source in image_cache:node.image=image_cache[source]
                    else:image_cache[source]=image
    for o in imported:
        if o.type!='MESH':bpy.data.objects.remove(o,do_unlink=True)
    triangles=sum(len(p.vertices)-2 for o in meshes for p in o.data.polygons)
    # Blender Z-up -> glTF Y-up: source geometry is translated, never resculpted.
    size=upper-lower
    base_radius=max((v.co.x*v.co.x+v.co.y*v.co.y)**.5 for o in meshes for v in o.data.vertices if v.co.z<=size.z*.1+1e-5)
    result[name]={'kind':kind,'node':asset_node_name,'source':sources[name],
      'bounds':{'min':[-size.x/2,0,-size.y/2],'max':[size.x/2,size.z,size.y/2]},
      'baseRadius':base_radius,'triangles':triangles,'primitives':sum(max(1,len(o.data.materials))for o in meshes)}
    root['sourceAsset']=name;root['visualOnly']=True

texture_report=[]
for source,image in image_cache.items():
    if image.packed_file:image.unpack(method='REMOVE')
    before=list(image.size);limit=512 if 'normal'in image.name.lower()else 1024
    if max(image.size)>limit:
        factor=limit/max(image.size);image.scale(max(1,round(image.size[0]*factor)),max(1,round(image.size[1]*factor)))
    destination=scratch/'optimized-textures'/(Path(source).stem+'.png');destination.parent.mkdir(exist_ok=True)
    image.filepath_raw=str(destination);image.file_format='PNG';image.save();image.reload();image.pack()
    texture_report.append({'source':texture_sources.get(source,{'path':source}),'originalSize':before,'size':list(image.size)})

bpy.ops.export_scene.gltf(filepath=str(out/'ultimate-nature.glb'),export_format='GLB',export_yup=True,
    export_extras=True,export_cameras=False,export_lights=False,export_animations=False,
    export_image_format='AUTO',export_normals=True,export_texcoords=True)
# Alpha cutouts stay in the opaque pass; no per-leaf blending or sorting is needed.
path=out/'ultimate-nature.glb';binary=path.read_bytes();length=struct.unpack_from('<I',binary,12)[0]
document=json.loads(binary[20:20+length]);rest=binary[20+length:]
for material in document.get('materials',[]):
    if any(key in material.get('name','')for key in ['Leaves','Flowers','Grass']):
        material['alphaMode']='MASK';material['alphaCutoff']=0.45
    material.setdefault('pbrMetallicRoughness',{})['roughnessFactor']=0.85
payload=json.dumps(document,separators=(',',':')).encode();payload+=b' '*((-len(payload))%4)
path.write_bytes(struct.pack('<III',0x46546C67,2,20+len(payload)+len(rest))+struct.pack('<II',len(payload),0x4E4F534A)+payload+rest)
manifest={'schema':'arcadia.nature-pack.v1','sourceArchive':archive.name,
 'sourceArchiveSha256':hashlib.sha256(archive.read_bytes()).hexdigest(),'license':'CC0 1.0 (see bundled License.txt)',
 'conversion':'Original meshes translated to a bottom-centred origin; original textures resized; shared materials; alpha cutouts. No new models or painted textures.',
 'url':'/assets/ultimate-nature/ultimate-nature.glb','bytes':path.stat().st_size,
 'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'models':result,'textures':texture_report}
(out/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf-8')
if args.catalog:
    catalog=Path(args.catalog).resolve();catalog.parent.mkdir(parents=True,exist_ok=True)
    catalog.write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf-8')
print('ULTIMATE_NATURE_IMPORT',json.dumps({'bytes':manifest['bytes'],'models':len(result),'textures':len(texture_report),'triangles':sum(m['triangles']for m in result.values())}))
