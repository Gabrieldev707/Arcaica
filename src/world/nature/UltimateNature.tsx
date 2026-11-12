import {useCallback,useEffect,useLayoutEffect,useMemo,useRef} from 'react';
import {useGLTF} from '@react-three/drei';
import {Color,InstancedMesh,Mesh,Object3D} from 'three';
import type {Matrix4} from 'three';
import type {Settings,WorldTheme} from '../../core/types';
import {setOwnedInstance} from '../completion/instanceOwnership';
import {naturePack,naturePlacements} from './natureLayout';
import type {NatureAsset,NaturePlacement} from './natureLayout';

function NatureBatch({mesh,matrices,tints,asset,world,shadow}:{mesh:Mesh;matrices:Matrix4[];tints:string[];asset:NatureAsset;world:WorldTheme;shadow:boolean}){
 const ref=useRef<InstancedMesh|null>(null);
 const attach=useCallback((next:InstancedMesh|null)=>setOwnedInstance(ref,next),[]);
 useEffect(()=>()=>setOwnedInstance(ref,null),[]);
 useLayoutEffect(()=>{
  if(!ref.current)return;
  matrices.forEach((matrix,i)=>{ref.current!.setMatrixAt(i,matrix);if(tints[i])ref.current!.setColorAt(i,new Color(tints[i]));});
  if(ref.current.instanceColor)ref.current.instanceColor.needsUpdate=true;
  ref.current.instanceMatrix.needsUpdate=true;ref.current.computeBoundingSphere();ref.current.computeBoundingBox();
 },[matrices,tints]);
 return <instancedMesh ref={attach} name={`Ultimate-${asset}`} args={[mesh.geometry,mesh.material,matrices.length]} dispose={null}
  castShadow={shadow} receiveShadow raycast={()=>null} matrixAutoUpdate={false}
  userData={{visualOnly:true,naturePack:'ultimate-stylized-nature',sourceAsset:asset,instances:matrices.length,shadow,world}}/>;
}

/** Reworked secondary vegetation; shared prototypes and static per-region instance buffers. */
export function UltimateNature({world,graphics}:{world:WorldTheme;graphics:Settings['graphics']}){
 const {scene}=useGLTF(naturePack.url,false,false);
 const parts=useMemo(()=>{
  scene.updateMatrixWorld(true);const result=new Map<NatureAsset,Mesh[]>();
  for(const name of Object.keys(naturePack.models)as NatureAsset[]){
   const root=scene.getObjectByName(naturePack.models[name].node);if(!root)throw Error(`Nature pack is missing ${name}`);
   const meshes:Mesh[]=[];root.traverse(o=>{if(o instanceof Mesh)meshes.push(o);});result.set(name,meshes);
  }
  return result;
 },[scene]);
 const batches=useMemo(()=>{
  const groups=new Map<string,{asset:NatureAsset;shadow:boolean;placements:NaturePlacement[]}>();
  for(const p of naturePlacements(world,graphics)){
   // Static spatial chunks let whole groves leave the frustum without rebuilding any instance every frame.
   const cell=world==='CAMPUS'?`${Math.floor(p.position[0]/40)},${Math.floor(p.position[2]/40)}`:'habitat';
   const shadow=world==='VESSEL'||p.shadow===true;const key=p.asset+':'+cell+':'+shadow;let group=groups.get(key);if(!group){group={asset:p.asset,shadow,placements:[]};groups.set(key,group);}group.placements.push(p);
  }
  const transform=new Object3D();
  return [...groups].flatMap(([key,g])=>(parts.get(g.asset)??[]).map((mesh,i)=>({key:key+':'+i,mesh,asset:g.asset,shadow:g.shadow,tints:g.placements.map(p=>/Leaves/.test((Array.isArray(mesh.material)?mesh.material[0]:mesh.material).name)?p.tint??'':''),
   matrices:g.placements.map(p=>{transform.position.set(...p.position);transform.rotation.set(0,p.rotation,0);transform.scale.setScalar(p.scale);transform.updateMatrix();return transform.matrix.clone().multiply(mesh.matrixWorld);})})));
 },[parts,world,graphics]);
 // Textures/materials/geometries belong to useGLTF's shared cache, not an individual world or batch.
 return <group name={`UltimateNature-${world}`} userData={{visualOnly:true,asset:'ultimate-stylized-nature',world,natureInstances:naturePlacements(world,graphics).length}}>
  {batches.map(batch=><NatureBatch key={batch.key} mesh={batch.mesh} matrices={batch.matrices} asset={batch.asset} world={world} shadow={batch.shadow} tints={batch.tints}/>)}
 </group>;
}
