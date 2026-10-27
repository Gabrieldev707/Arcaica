import {useMemo} from 'react';
import {useGLTF} from '@react-three/drei';
import {Mesh,MeshStandardMaterial} from 'three';
import {useArtMaterials} from './RuntimeArt';

/** Shared set dressing at the five existing thresholds; never an entity or
 * controller. Rays pass through to the approved Room selection surface. */
export function RoomAccessArt({roomId,command=false}:{roomId:string;command?:boolean}){
 const source=useGLTF('/assets/arcadia/completion-v1-access.glb',false,false);
 const scene=useMemo(()=>{const copy=source.scene.clone(true);copy.traverse(o=>{if(o instanceof Mesh){o.raycast=()=>{};o.castShadow=false;o.receiveShadow=!(o.material as MeshStandardMaterial).transparent;}});return copy;},[source.scene]);
 useArtMaterials(scene);
 return <group name={`RoomThreshold-${roomId}`} position={[0,0,command?.65:0]} userData={{asset:'room-threshold',visualOnly:true,roomId}}><primitive object={scene} dispose={null}/></group>;
}
useGLTF.preload('/assets/arcadia/completion-v1-access.glb');
