// Resource-owned rendering of the exact historical kit. No architecture or asset edits.
import {setOwnedInstance} from './instanceOwnership';
import {useLayoutEffect,useMemo,useRef,useEffect,useCallback} from 'react';
import {useFrame} from '@react-three/fiber';
import {useGLTF} from '@react-three/drei';
import {InstancedMesh,Matrix4,Mesh,MeshStandardMaterial,Object3D} from 'three';
import {useArcadia} from '../../core/store';
import {useArtMaterials} from '../RuntimeArt';
import {alphaConnections} from '../sectorAlphaLayout';

/** Read-only visual kit. All historical assets remain loaded from their original
 * files elsewhere; this component has no Room/controller/Core writes. */
function useArchitecture(asset:string){
 const gltf=useGLTF(`/assets/arcadia/${asset}.glb`,false,false);
 const scene=useMemo(()=>{const copy=gltf.scene.clone(true);copy.traverse(o=>{o.updateMatrix();o.matrixAutoUpdate=false;if(o instanceof Mesh){const transparent=(o.material as MeshStandardMaterial).transparent;o.castShadow=!transparent;o.receiveShadow=!transparent;o.raycast=()=>{};}});return copy;},[gltf.scene]);
 useArtMaterials(scene,true,asset==='alpha-refinement-access');return scene;
}
function ArchitectureAsset({asset}:{asset:string}){
 const scene=useArchitecture(asset);return <group name={asset} userData={{visualOnly:true,asset}}><primitive object={scene} dispose={null}/></group>;
}
function AccessBatch({mesh,placements}:{mesh:Mesh;placements:Matrix4[]}){
 const ref=useRef<InstancedMesh|null>(null),initialMaterial=useMemo(()=>mesh.material,[mesh]);
 const attach=useCallback((next:InstancedMesh|null)=>setOwnedInstance(ref,next),[]);
 useEffect(()=>()=>setOwnedInstance(ref,null),[]);
 useLayoutEffect(()=>{if(!ref.current)return;placements.forEach((m,i)=>ref.current!.setMatrixAt(i,m.clone().multiply(mesh.matrixWorld)));ref.current.instanceMatrix.needsUpdate=true;ref.current.computeBoundingSphere();});
 useFrame(()=>{if(ref.current&&ref.current.material!==mesh.material)ref.current.material=mesh.material;});
 return <instancedMesh ref={attach} args={[mesh.geometry,initialMaterial,placements.length]} dispose={null} castShadow={mesh.castShadow} receiveShadow raycast={()=>{}} userData={{visualOnly:true,instancedArchitecture:true}}/>;
}
export function AlphaFinalAccesses(){
 const scene=useArchitecture('alpha-refinement-access');
 const meshes=useMemo(()=>{scene.updateMatrixWorld(true);const result:Mesh[]=[];scene.traverse(o=>{if(o instanceof Mesh)result.push(o);});return result;},[scene]);
 const placements=useMemo(()=>alphaConnections.map(c=>{const dummy=new Object3D();dummy.position.set(Math.sin(c.angle)*c.radius,0,Math.cos(c.angle)*c.radius);dummy.rotation.y=c.angle;dummy.scale.z=.62;dummy.updateMatrix();return dummy.matrix.clone();}),[]);
 return <group name="AlphaFinalAccesses" userData={{visualOnly:true,leafAnchorRadius:16.9+6.06*.62}}>{meshes.map((mesh,i)=><AccessBatch key={i} mesh={mesh} placements={placements}/>)}</group>;
}
export function AlphaFinalDomeJoints(){
 const {navigation}=useArcadia();return <group name="AlphaFinalDomeJoints" userData={{visualOnly:true,boundaryRadius:18.1}}>
  <ArchitectureAsset asset="alpha-final-pressure-joints-rear"/>
  <group visible={navigation.mode==='PANORAMA'}><ArchitectureAsset asset="alpha-final-pressure-joints-front"/></group>
 </group>;
}
export function ManagedAlphaFinalArchitecture(){
 return <group name="AlphaFinalArchitecture" userData={{visualOnly:true,sector:'sector-alpha'}}>
  <ArchitectureAsset asset="alpha-final-plaza-v3"/>
  <ArchitectureAsset asset="alpha-final-orbital-hull-v3"/>
  <ArchitectureAsset asset="alpha-final-plaza-technology"/>
  <AlphaFinalAccesses/><AlphaFinalDomeJoints/>
 </group>;
}
