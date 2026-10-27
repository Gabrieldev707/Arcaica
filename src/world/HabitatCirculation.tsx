import {useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import {Group} from 'three';
import type {Agent} from '../core/types';
import {useArcadia} from '../core/store';
import {AgentLifeRenderer} from './characterLife/AgentLifeRenderer';
import {useQuietMotion} from './HabitatLife';
import {normalizedAngle,actionForPresence} from './commandPresentation';
import {inhabitedCirculationSample as circulationSample} from './inhabitedCirculationPresentation';

/** One existing Agent, one body; association stays in Core while pose is ephemeral. */
export function HabitatCirculatingAgent({agent,lane}:{agent:Agent;lane:number}){
 const {command}=useArcadia(),quiet=useQuietMotion(),node=useRef<Group>(null),time=useRef(8);
 const start=circulationSample(lane,8);
 useFrame((_,delta)=>{if(!node.current)return;const dt=Math.min(delta,.2),live=!quiet&&command.emergency==='CLEAR'&&['IDLE','THINKING','SUCCESS'].includes(agent.presence)&&!agent.currentMissionId;
  if(live)time.current+=dt;const s=circulationSample(lane,time.current);node.current.position.set(s.x,0,s.z);
  if(live){const turn=normalizedAngle(s.yaw-node.current.rotation.y)*(1-Math.exp(-dt*3));node.current.rotation.y+=turn;node.current.rotation.x+=(Math.min(.055,s.speed*.07)-node.current.rotation.x)*(1-Math.exp(-dt*4));node.current.rotation.z+=(-Math.max(-.04,Math.min(.04,turn/dt*.025))-node.current.rotation.z)*(1-Math.exp(-dt*4));}
  Object.assign(node.current.userData,{presence:agent.presence,presentationTime:time.current,cycle:s.cycle,routePhase:s.visualPhase,station:s.station,segment:s.segment,motionSpeed:live?s.speed:0,motionAcceleration:live?s.acceleration:0,gazeYaw:s.headYaw,visualAction:actionForPresence(agent.presence,live&&s.moving?'MOVE':s.station?'ANALYZE_PANEL':'WAIT'),thrustMode:live&&s.speed>.01?'MOVE':'IDLE',coreRoomId:agent.roomId});
 });
 return <group ref={node} name={`Circulation-${agent.id}`} position={[start.x,0,start.z]} rotation={[0,start.yaw,0]} userData={{visualOnly:true,visualRoutine:true,agentId:agent.id,ephemeralCirculation:true}}><AgentLifeRenderer agent={agent} position={[0,.49,0]} scale={.85} groundY={.085}/></group>;
}

