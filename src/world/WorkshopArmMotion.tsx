import {useMemo,useRef} from 'react';import {useFrame} from '@react-three/fiber';import type {Group} from 'three';
import {useArcadia} from '../core/store';import {useQuietMotion} from './HabitatLife';import {workshopArmPose} from './workshopArmPresentation';
/** Articulates the Blender rig only. No action, event, task or Core mutation. */
export function WorkshopArmMotion({scene}:{scene:Group}){
 const {command}=useArcadia(),quiet=useQuietMotion(),time=useRef(0);
 const joints=useMemo(()=>({yaw:scene.getObjectByName('RepairYaw'),shoulder:scene.getObjectByName('RepairShoulder'),elbow:scene.getObjectByName('RepairElbow'),wrist:scene.getObjectByName('RepairWrist'),part:scene.getObjectByName('RepairPart')}),[scene]);
 useFrame((_,dt)=>{if(!quiet&&command.emergency==='CLEAR')time.current+=Math.min(dt,.1);const p=workshopArmPose(time.current);
  if(joints.yaw)joints.yaw.rotation.y=p.yaw;if(joints.shoulder)joints.shoulder.rotation.z=p.shoulder;if(joints.elbow)joints.elbow.rotation.z=p.elbow;if(joints.wrist)joints.wrist.rotation.z=p.wrist;
  const part=p.held?p.part:[-1.10,.95,.18];if(joints.part){joints.part.position.set(part[0],part[1],part[2]);joints.part.scale.set(.63,1,.63);}
  Object.assign(scene.userData,{visualOnly:true,armPhase:p.phase,armTime:time.current,armPaused:quiet||command.emergency!=='CLEAR'});
 });return null;
}
