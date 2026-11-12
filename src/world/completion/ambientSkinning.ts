import {BufferGeometry,Float32BufferAttribute,Matrix3,Matrix4,Mesh,Object3D,Material} from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
const articulated=new Set(['BodyMotionRoot','HeadPivot','ArmLeft','ArmRight','FlipperLeft','FlipperRight','RotorLeft','RotorRight','RotorLeftSpinPivot','RotorRightSpinPivot','WheelLeft','WheelRight']);
export type SkinBatch={geometry:BufferGeometry;source:Mesh;initialMaterial:Mesh['material'];castShadow:boolean};
/** Rigid joint skinning preserves geometry, UVs, materials and individual articulation. */
export function ambientBodyCaster(source:Mesh):boolean{if(Array.isArray(source.material)||source.material.transparent||!/Ceramic|^Shell$|Polymer/.test(source.material.name))return false;for(let p=source.parent;p;p=p.parent)if(/Arm|Flipper|Rotor|Wheel|Ear|Paw|Tool/.test(p.name))return false;return true;}
export function skinAmbientParts(root:Object3D,parts:readonly Mesh[]){
 const joints:Object3D[]=[root],buckets=new Map<string,{source:Mesh;geometries:BufferGeometry[];castShadow:boolean}>(),inverse=new Matrix4();root.updateMatrixWorld(true);
 for(const source of parts){
  let pivot=root;if(!Array.isArray(source.material)&&source.material.name==='PresenceLEDOptical')pivot=source;
  else for(let parent=source.parent;parent&&parent!==root;parent=parent.parent)if(articulated.has(parent.name)){pivot=parent;break;}
  let joint=joints.indexOf(pivot);if(joint<0){joint=joints.length;joints.push(pivot);}
  const geometry=source.geometry.clone().applyMatrix4(inverse.copy(pivot.matrixWorld).invert().multiply(source.matrixWorld));
  geometry.setAttribute('completionJoint',new Float32BufferAttribute(new Float32Array(geometry.attributes.position.count).fill(joint),1));
  const material=Array.isArray(source.material)?source.material.map(m=>m.uuid).join(','):source.material.uuid;
  const layout=Object.keys(geometry.attributes).sort().map(k=>`${k}:${geometry.attributes[k].itemSize}`).join(',');
  const caster=ambientBodyCaster(source),key=`${material}/${layout}/${Boolean(geometry.index)}/${caster}`,bucket=buckets.get(key);if(bucket)bucket.geometries.push(geometry);else buckets.set(key,{source,geometries:[geometry],castShadow:caster});
 }
 const batches:SkinBatch[]=[];for(const bucket of buckets.values()){
  const merged=bucket.geometries.length>1?mergeGeometries(bucket.geometries,false):bucket.geometries[0];
  if(!merged){bucket.geometries.forEach(geometry=>batches.push({geometry,source:bucket.source,initialMaterial:bucket.source.material,castShadow:bucket.castShadow}));continue;}
  if(bucket.geometries.length>1)bucket.geometries.forEach(g=>g.dispose());batches.push({geometry:merged,source:bucket.source,initialMaterial:bucket.source.material,castShadow:bucket.castShadow});
 }return{batches,joints};
}
type PackedPose={frame:number;pose:Float32Array;normal:Float32Array;scratch:Matrix3};
const packedPoseCache=new WeakMap<Matrix4[],PackedPose>();
function packPose(matrices:Matrix4[],packed:PackedPose){for(let i=0;i<matrices.length;i++){packed.pose.set(matrices[i].elements,i*16);packed.normal.set(packed.scratch.getNormalMatrix(matrices[i]).elements,i*9);}}
export function ambientSkinMaterial<T extends Material>(base:T,matrices:Matrix4[],jointCount:number):T{
 const material=base.clone(),previous=base.onBeforeCompile,cache=base.customProgramCacheKey.bind(base);
 let packed=packedPoseCache.get(matrices);if(!packed){packed={frame:-1,pose:new Float32Array(matrices.length*16),normal:new Float32Array(matrices.length*9),scratch:new Matrix3()};packPose(matrices,packed);packedPoseCache.set(matrices,packed);}const pose=packed;
 const previousRender=material.onBeforeRender;
 // Share GPU-ready buffers across color/depth materials; pack once per rendered frame.
 material.onBeforeRender=(...args)=>{previousRender.call(material,...args);const frame=args[0].info.render.frame;if(pose.frame===frame)return;pose.frame=frame;packPose(matrices,pose);};
 material.onBeforeCompile=(shader,renderer)=>{
  previous.call(material,shader,renderer);shader.uniforms.completionPose={value:pose.pose};shader.uniforms.completionNormalPose={value:pose.normal};
  shader.vertexShader=`attribute float completionJoint;\nuniform mat4 completionPose[${matrices.length}];\nuniform mat3 completionNormalPose[${matrices.length}];\nmat4 completionMatrix(){return completionPose[int(completionJoint)+gl_InstanceID*${jointCount}];}\n`+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>\nobjectNormal=completionNormalPose[int(completionJoint)+gl_InstanceID*${jointCount}]*objectNormal;`);
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed=(completionMatrix()*vec4(transformed,1.)).xyz;');
 };
 material.customProgramCacheKey=()=>`${cache()}/completion-rigid-skin-v2/${jointCount}/${matrices.length}`;return material;
}
