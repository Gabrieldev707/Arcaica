import {useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import {Group} from 'three';
import type {Agent} from '../core/types';
import {useArcadia} from '../core/store';
import {AgentPresence3D} from '../rooms/AgentPresence3D';
import {useQuietMotion} from './HabitatLife';
import {normalizedAngle} from './commandPresentation';
import {roomOccupationSample} from './roomOccupationPresentation';
import type {OccupiedRoom} from './roomOccupationPresentation';

/** Background-safe presentation clock occupying the existing room apron or
 * Academy platform. No Core writes, invented entities or executor commands. */
export function RoomAgentRoutine({agent,index,template}:{agent:Agent;index:number;template:OccupiedRoom}){
 const {command}=useArcadia(),quiet=useQuietMotion(),group=useRef<Group>(null),time=useRef(0);
 const start=roomOccupationSample(template,index,0,'IDLE');
 useFrame((_,delta)=>{
  const node=group.current;if(!node)return;const dt=Math.min(delta,.10),mobile=!['OFFLINE','WAITING','BLOCKED','ALERT','EXHAUSTED'].includes(agent.presence),live=!quiet&&mobile&&command.emergency==='CLEAR';
  if(live)time.current+=dt;
  const s=roomOccupationSample(template,index,time.current,agent.presence);
  node.position.set(s.x,s.y,s.z);
  const yawStep=normalizedAngle(s.yaw-node.rotation.y)*(1-Math.exp(-dt*2.7));
  if(live){node.rotation.y+=yawStep;const lean=Math.min(.055,s.speed*.19)+Math.max(-.009,Math.min(.012,s.acceleration*.10));node.rotation.x+=(lean-node.rotation.x)*(1-Math.exp(-dt*4));const bank=-Math.max(-.042,Math.min(.042,yawStep/Math.max(.001,dt)*.027));node.rotation.z+=(bank-node.rotation.z)*(1-Math.exp(-dt*4));}
  Object.assign(node.userData,{motionSpeed:live?s.speed:0,motionAcceleration:live?s.acceleration:0,gazeYaw:s.headYaw,visualAction:s.visualAction,presentationTime:time.current,presence:agent.presence,station:s.station,segment:s.segment,cycle:s.cycle,thrustMode:!live||s.speed<.008?'IDLE':s.acceleration>.012?'ACCELERATE':s.acceleration<-.012?'STOP':'MOVE'});
 });
 return <group ref={group} name={`RoomRoutine-${agent.id}`} position={[start.x,start.y,start.z]} rotation={[0,start.yaw,0]} userData={{agentId:agent.id,visualLane:index,visualRoutine:true,visualOnly:true,template}}><AgentPresence3D agent={agent} position={[0,.45,0]} scale={.85}/></group>;
}
