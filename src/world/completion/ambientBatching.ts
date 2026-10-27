import {BufferGeometry,Matrix4,Mesh,Object3D} from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type AmbientBatch={geometry:BufferGeometry;source:Mesh;pivot:Object3D};
const joints=new Set(['HeadPivot','ArmLeft','ArmRight','FlipperLeft','FlipperRight','RotorLeft','RotorRight','WheelLeft','WheelRight']);
/** Merge only geometry with an identical material and articulated reference frame. */
export function batchAmbientParts(root:Object3D,parts:readonly Mesh[]):AmbientBatch[]{
 const buckets=new Map<string,{source:Mesh;pivot:Object3D;geometries:BufferGeometry[]}>(),inverse=new Matrix4();
 root.updateMatrixWorld(true);
 for(const source of parts){
  let pivot:Object3D=root;
  if(!Array.isArray(source.material)&&source.material.name==='PresenceLEDOptical')pivot=source;
  else for(let parent=source.parent;parent&&parent!==root;parent=parent.parent)if(joints.has(parent.name)){pivot=parent;break;}
  const materials=Array.isArray(source.material)?source.material.map(m=>m.uuid).join(','):source.material.uuid;
  const layout=Object.keys(source.geometry.attributes).sort().map(k=>`${k}:${source.geometry.attributes[k].itemSize}`).join(',');
  const key=`${pivot.uuid}/${materials}/${layout}/${Boolean(source.geometry.index)}`;
  const geometry=source.geometry.clone().applyMatrix4(inverse.copy(pivot.matrixWorld).invert().multiply(source.matrixWorld));
  const bucket=buckets.get(key);if(bucket)bucket.geometries.push(geometry);else buckets.set(key,{source,pivot,geometries:[geometry]});
 }
 return [...buckets.values()].flatMap(bucket=>{
  if(bucket.geometries.length===1)return[{...bucket,geometry:bucket.geometries[0]}];
  const merged=mergeGeometries(bucket.geometries,false);
  if(!merged)return bucket.geometries.map(geometry=>({source:bucket.source,pivot:bucket.pivot,geometry}));
  bucket.geometries.forEach(g=>g.dispose());return[{source:bucket.source,pivot:bucket.pivot,geometry:merged}];
 });
}
