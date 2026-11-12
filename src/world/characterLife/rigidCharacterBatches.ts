import {Box3,BufferGeometry,Float32BufferAttribute,Group,InstancedMesh,Matrix4,Mesh,MeshStandardMaterial,MeshDepthMaterial,MeshDistanceMaterial,RGBADepthPacking,Vector3,Material} from 'three';
import type {WebGLRenderer} from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {ambientSkinMaterial} from '../completion/ambientSkinning';
/** One palette entry per original mesh preserves every authored pivot exactly.
 * Expressions, transparency and sockets retain their original render owners. */
export function prepareRigidCharacterBatches(root:Group,maxPoseSlots=Infinity){
 const buckets=new Map<string,Mesh[]>();root.updateWorldMatrix(true,true);
 root.traverse(o=>{if(!(o instanceof Mesh)||Array.isArray(o.material)||!(o.material instanceof MeshStandardMaterial)||o.material.transparent||/Face|Eye|Optical/.test(o.material.name)||Reflect.get(o,'isSkinnedMesh')||Reflect.get(o,'isInstancedMesh')||Object.keys(o.geometry.morphAttributes).length)return;for(let p:typeof o|null=o;p;p=p.parent as typeof o|null)if(!p.visible)return;const g=o.geometry,simple=o.material.onBeforeCompile===Material.prototype.onBeforeCompile&&!o.material.vertexColors&&!Object.values(o.material).some(v=>v&&typeof v==='object'&&Reflect.get(v,'isTexture')),layout=simple?'position:3|normal:3':Object.keys(g.attributes).sort().map(k=>k+':'+g.attributes[k].itemSize).join('|'),key=[o.material.uuid,o.receiveShadow,!!g.index,layout].join(':');const bucket=buckets.get(key)??[];bucket.push(o);buckets.set(key,bucket);});
 const sources=[...buckets.values()].filter(b=>b.length>1).flat(),matrices=sources.map(()=>new Matrix4()),inverse=new Matrix4(),batches:InstancedMesh[]=[],geometries:BufferGeometry[]=[],hidden:Mesh[]=[];let lastFrame=-1,disposed=false;
 if(sources.length>maxPoseSlots)return{batches:[] as InstancedMesh[],matrices:[] as Matrix4[],sources:[] as Mesh[],update(){},dispose(){}};
 function update(renderer?:WebGLRenderer){if(disposed)return;if(renderer&&lastFrame===renderer.info.render.frame)return;if(renderer)lastFrame=renderer.info.render.frame;root.updateWorldMatrix(true,true);inverse.copy(root.matrixWorld).invert();sources.forEach((m,i)=>matrices[i].multiplyMatrices(inverse,m.matrixWorld));}
 update();const point=new Vector3();
 for(const parts of buckets.values()){
  if(parts.length<2)continue;
  const poses=parts.map(mesh=>matrices[sources.indexOf(mesh)]);
  const copies=parts.map((mesh,index)=>{const g=mesh.geometry.clone(),base=mesh.material as MeshStandardMaterial;if(base.onBeforeCompile===Material.prototype.onBeforeCompile&&!base.vertexColors&&!Object.values(base).some(v=>v&&typeof v==='object'&&Reflect.get(v,'isTexture')))for(const key of Object.keys(g.attributes))if(key!=='position'&&key!=='normal')g.deleteAttribute(key);g.setAttribute('completionJoint',new Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(index),1));return g;});
  const geometry=mergeGeometries(copies,false);copies.forEach(g=>g.dispose());if(!geometry)continue;
  geometries.push(geometry);const bounds=new Box3();for(const source of parts){const matrix=matrices[sources.indexOf(source)],positions=source.geometry.attributes.position;for(let i=0;i<positions.count;i++)bounds.expandByPoint(point.fromBufferAttribute(positions,i).applyMatrix4(matrix));}bounds.expandByScalar(.25);geometry.boundingBox=bounds;geometry.computeBoundingSphere();bounds.getCenter(geometry.boundingSphere!.center);geometry.boundingSphere!.radius=bounds.getSize(point).length()/2;
  const source=parts[0],base=source.material as MeshStandardMaterial,material=ambientSkinMaterial(base,poses,poses.length),batch=new InstancedMesh(geometry,material,1);batch.name='RigidCharacter-'+base.name;batch.castShadow=false;batch.receiveShadow=source.receiveShadow;batch.raycast=()=>{};batch.setMatrixAt(0,new Matrix4());batch.instanceMatrix.needsUpdate=true;
  batch.customDepthMaterial=ambientSkinMaterial(new MeshDepthMaterial({depthPacking:RGBADepthPacking}),poses,poses.length);batch.customDistanceMaterial=ambientSkinMaterial(new MeshDistanceMaterial(),poses,poses.length);
  batch.onBeforeRender=(renderer)=>{update(renderer);material.color.copy(base.color);material.emissive.copy(base.emissive);material.emissiveIntensity=base.emissiveIntensity;material.roughness=base.roughness;material.metalness=base.metalness;material.envMapIntensity=base.envMapIntensity;};batch.onBeforeShadow=renderer=>update(renderer);root.add(batch);batches.push(batch);parts.forEach(m=>{m.visible=false;hidden.push(m)});
 }
 return{batches,matrices,sources,update,dispose(){if(disposed)return;disposed=true;batches.forEach(b=>{root.remove(b);(b.material as MeshStandardMaterial).dispose();b.customDepthMaterial?.dispose();b.customDistanceMaterial?.dispose();b.dispose()});geometries.forEach(g=>g.dispose());hidden.forEach(m=>{m.visible=true})}};
}
