import {batchImmutableRoomParts} from './immutableRoomBatches';
import {useArcadia} from '../core/store';
import {freezeRoomTransforms} from './roomStaticTransforms';
import {useMemo,useEffect} from 'react';
import {Mesh} from 'three';
import {useGLTF} from '@react-three/drei';
import type {Room} from '../core/types';
import {useArtMaterials} from './RuntimeArt';
import {RoomProcessMotion} from './completion/RoomProcessMotion';import {refineStudioWallTrack} from './characterLife/studioWallTrack';
export function AtelierRoomArt({room}:{room:Room}){
 const {settings}=useArcadia();
 const source=useGLTF('/assets/arcadia/completion-v11-atelier.glb',false,false);
 const resource=useMemo(()=>{const copy=source.scene.clone(true);copy.traverse(o=>{if(o instanceof Mesh){o.castShadow=true;o.receiveShadow=true;o.raycast=()=>{};}});const owned=refineStudioWallTrack(copy);return{scene:freezeRoomTransforms(copy),owned};},[source.scene]);const scene=resource.scene;useEffect(()=>()=>{resource.owned.geometries.forEach(g=>g.dispose());resource.owned.materials.forEach(m=>m.dispose());},[resource,scene]);
 useArtMaterials(scene);useEffect(()=>batchImmutableRoomParts(scene),[scene,settings.graphics]);
 return <group name="AtelierRoomArt" userData={{visualOnly:true,roomId:room.id}}><primitive object={scene} dispose={null}/><RoomProcessMotion scene={scene} roomId={room.id}/></group>;
}
useGLTF.preload('/assets/arcadia/completion-v11-atelier.glb');
