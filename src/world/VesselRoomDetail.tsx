import {useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import {Group,Vector3} from 'three';
import {useArcadia} from '../core/store';
/** Presentation LOD only: instances and operational state stay mounted. */
export function VesselRoomDetail({roomId,children}:{roomId:string;children:React.ReactNode}){
 const {navigation}=useArcadia(),node=useRef<Group>(null),point=useRef(new Vector3());
 useFrame(({camera,gl})=>{if(!node.current)return;node.current.getWorldPosition(point.current);const visible=navigation.mode!=='ROOM'||navigation.roomId===roomId||camera.position.distanceToSquared(point.current)<144;if(node.current.visible!==visible){node.current.visible=visible;gl.shadowMap.needsUpdate=true;}});
 return <group ref={node} name={'RoomDetail-'+roomId}>{children}</group>;
}
