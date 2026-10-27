"""Preserve contact shading while removing redundant corner-color vertex splits.
Only the two new staged assets; never opens/modifies approved room/agent sources.
"""
import bpy,pathlib,json,sys
import numpy as np
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parent))
from integrated_surface_finish import finish_scene

def optimize_stage(stage):
    stage=pathlib.Path(stage);results=[]
    for name in ('vessel-habitat','nucleus-vessel'):
        bpy.ops.wm.open_mainfile(filepath=str(stage/(name+'.blend')))
        if name=='nucleus-vessel':
            root=bpy.context.scene.objects.get('NucleusVessel')
            if root:root.scale=(1,1,1)
        bpy.context.view_layer.update()
        # Reset helpers may retain orphan material users between builds. Keep
        # canonical material names stable for runtime surface/energy lookup.
        used={m for obj in bpy.context.scene.objects if obj.type=='MESH' for m in obj.data.materials if m}
        for material in used:
            canonical=material.name.split('.')[0]
            if canonical.startswith('Habitat') and material.name!=canonical:
                prior=bpy.data.materials.get(canonical)
                if prior and prior!=material:
                    assert prior not in used,'Conflicting live material '+canonical
                    prior.name='StagingUnused_'+canonical
                material.name=canonical
        finish_scene(bpy.context.scene)
        converted=0
        for obj in bpy.context.scene.objects:
            if obj.type!='MESH':continue
            data=obj.data;old=data.color_attributes.active_color
            if not old or old.domain!='CORNER':continue
            colors=np.empty(len(old.data)*4,dtype=np.float32);old.data.foreach_get('color',colors);colors=colors.reshape(-1,4)
            indices=np.empty(len(data.loops),dtype=np.int32);data.loops.foreach_get('vertex_index',indices)
            sums=np.zeros((len(data.vertices),4),dtype=np.float32);counts=np.zeros(len(data.vertices),dtype=np.float32)
            np.add.at(sums,indices,colors);np.add.at(counts,indices,1);sums/=np.maximum(counts,1)[:,None]
            data.color_attributes.remove(old);layer=data.color_attributes.new(name='BakedContact',type='BYTE_COLOR',domain='POINT');layer.data.foreach_set('color',sums.ravel());data.color_attributes.active_color=layer;converted+=1
        # glTF retains UV/hard-normal splits, but no longer splits a smooth vertex
        # due solely to stochastic AO differences at adjacent baked corners.
        bpy.ops.wm.save_as_mainfile(filepath=str(stage/(name+'.blend')))
        bpy.ops.export_scene.gltf(filepath=str(stage/(name+'.glb')),export_format='GLB',export_yup=True,export_animations=True,export_apply=True,export_extras=True,export_cameras=False,export_lights=False,export_vertex_color='ACTIVE')
        results.append({'asset':name,'contactMeshesSmoothed':converted,'bytes':(stage/(name+'.glb')).stat().st_size})
    meta_path=stage/'metadata.json'
    if meta_path.exists():
        metadata=json.loads(meta_path.read_text(encoding='utf-8'))
        for entry in metadata:
            entry['bytes']=(stage/(entry['asset']+'.glb')).stat().st_size
            if entry['asset']=='nucleus-vessel':entry['metresBlenderXYZ']=[[-8.064,8.064],[-8.064,8.064],[0,8]]
        meta_path.write_text(json.dumps(metadata,indent=2),encoding='utf-8')
    (stage/'packing.json').write_text(json.dumps(results,indent=2),encoding='utf-8');print('HABITAT_CONTACT_PACKED',results,flush=True)

if __name__=='__main__':optimize_stage(pathlib.Path(__file__).resolve().parents[2]/'review/integrated-refinement/staging')
