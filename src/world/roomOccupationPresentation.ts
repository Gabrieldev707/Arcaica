import type {Presence} from '../core/types';
import {actionForPresence,normalizedAngle,travelEase,travelSpeed,travelAcceleration} from './commandPresentation';
import type {AgentVisualAction} from './commandPresentation';
import {completionRoomSample} from './completion/roomPresentation';
export type OccupiedRoom='COMMAND'|'ACADEMY'|'WORKSHOP'|'LAB'|'STUDIO';
/** Metres in the existing interior. Furniture footprints, not runtime facts. */
export const occupationFixtures={
 ACADEMY:[{x:-1.30,z:-1.51,w:.70,d:.52},{x:1.30,z:-1.51,w:.70,d:.52},{x:-1.84,z:-.58,w:.54,d:.54},{x:1.84,z:-.58,w:.54,d:.54}],
 WORKSHOP:[{x:0,z:-.31,w:1.90,d:.88},{x:-1.71,z:.19,w:.58,d:.58},{x:1.47,z:-1.03,w:.75,d:.70},{x:-1.48,z:-1.14,w:.71,d:.47}],
} as const;
export const occupationCycle=52;
/** Station use/observation choreography only. Callers freeze their own clocks;
 * the renderer never changes an Agent room, task, mission or Presence. */
export function roomOccupationSample(template:OccupiedRoom,index:number,time:number,presence:Presence){
 if(template==='STUDIO'||template==='LAB'||template==='ACADEMY'||template==='COMMAND'){const sample=completionRoomSample(template,index,time);return{...sample,visualAction:actionForPresence(presence,sample.action)};}
 return retainedRoomOccupationSample(template,index,time,presence);
}
function retainedRoomOccupationSample(template:OccupiedRoom,index:number,time:number,presence:Presence){
 let route=template==='COMMAND'?[[.20,2.35],[1.11,1.99],[1.10,1.40],[1.10,1.05],[2.15,.85],[1.10,1.05],[1.10,1.40],[1.11,1.99],[.20,2.35]]:
 template==='LAB'?[[.5,2.2],[.55,.75],[1.20,.75],[1.20,-.48],[1.20,.75],[.5,2.2]]:
 template==='STUDIO'?[[0,2.2],[.28,1.22],[1.48,1.2],[1.48,-.65],[1.48,1.2],[0,2.2]]:
 [[0,2.2],[template==='WORKSHOP'?.55:-.80,1.00],[.45,template==='ACADEMY'?.74:.66],[template==='ACADEMY'?1.25:1.30,.66],[template==='ACADEMY'?1.25:1.30,template==='WORKSHOP'?-.20:-.34],[template==='ACADEMY'?1.25:1.30,.66],[template==='WORKSHOP'?.55:-.80,1.00],[0,2.2]];
 // A second observer uses the separate front apron, never the returning aisle.
 if(index%2&&(template==='ACADEMY'||template==='WORKSHOP'))route=[[1.70,1.40],[1.50,1.60],[1.70,1.40],[1.50,1.60],[1.70,1.40],[1.50,1.60],[1.70,1.40],[1.70,1.40]];
 // Independent observer aprons: a WAITING/OFFLINE body must never freeze on
 // the resident's return path. These are visual lanes, not Core movement.
 if(index%2&&template==='COMMAND')route=[[-1.55,1.40],[-1.72,1.25],[-1.75,.82],[-1.68,.68],[-1.55,.82],[-1.68,.68],[-1.75,.82],[-1.72,1.25],[-1.55,1.40]];
 if(index%2&&template==='LAB')route=[[1.78,1.18],[1.80,1.15],[1.78,1.18],[1.80,1.15],[1.78,1.18],[1.78,1.18]];
 if(index%2&&template==='STUDIO')route=[[-1.35,1.45],[-1.45,1.30],[-1.35,1.45],[-1.45,1.30],[-1.35,1.45],[-1.35,1.45]];
 const durations=template==='COMMAND'?[4,4,4,5,5,4,4,4]:['LAB','STUDIO'].includes(template)?[6,5,6,6,7]:[6,6,4,6,6,6,6];
 const dwells=template==='COMMAND'?[1,4,1,5,1,1,1,4]:['LAB','STUDIO'].includes(template)?[2,2,2,2,2]:[1,3,1,4,1,1,1];
 const cycle=durations.reduce((sum,d,i)=>sum+d+dwells[i],0);let phase=((time+(index%2)*26)%cycle+cycle)%cycle;
 for(let i=0;i<durations.length;i++){
  const total=durations[i]+dwells[i];if(phase>=total){phase-=total;continue;}
  const q=Math.min(1,phase/durations[i]),u=travelEase(q),a=route[i],b=route[i+1],x=a[0]+(b[0]-a[0])*u,z=a[1]+(b[1]-a[1])*u;
  const length=Math.hypot(b[0]-a[0],b[1]-a[1]),speed=q>=1?0:travelSpeed(q)*length/durations[i],acceleration=q>=1?0:travelAcceleration(q)*length/durations[i]**2;
  const second=template==='COMMAND'?i===3:i===3||(['LAB','STUDIO'].includes(template)&&i===2);
  const target=second?(template==='COMMAND'?[index%2?-2.45:2.45,-.32]:template==='LAB'?[1.62,-1.24]:template==='STUDIO'?[1.57,-1.40]:template==='WORKSHOP'?[1.47,-1.03]:[1.66,-.4]):template==='STUDIO'?[.22,.28]:[0,template==='COMMAND'?0:-.31];
  const yaw=speed>.008?Math.atan2(b[0]-a[0],b[1]-a[1]):Math.atan2(target[0]-x,target[1]-z),moving=speed>0;
  const action:AgentVisualAction=moving?(i>=durations.length/2?'RETURN':'GO_TO_STATION'):template==='ACADEMY'?'OBSERVE_HOLOGRAM':'ANALYZE_PANEL';
  const stations=template==='COMMAND'?['STRATEGY_TABLE','OPERATOR_STATION']:template==='LAB'?['ANALYSIS_BENCH','SAMPLE_STORAGE']:template==='STUDIO'?['CREATION_TABLE','EXHIBITOR']:template==='WORKSHOP'?['ASSEMBLY_BENCH','FABRICATOR']:['SIMULATION_ARENA','RESISTANCE_STATION'];
  return {x,z,y:template==='ACADEMY'?.078:0,yaw,headYaw:yaw,moving,speed,acceleration,visualAction:actionForPresence(presence,action),action,lean:Math.min(.045,speed*.16),headCompensation:0,phase,station:stations[second?1:0],segment:i,cycle};
 }
 throw new Error('Invalid Room presentation route');
}
/** Previous choreography retained as a reference, not used by the runtime. */
export function previousRoomOccupationSample(template:OccupiedRoom,index:number,time:number,presence:Presence){
 if(template==='LAB'||template==='STUDIO'){
  const points=template==='LAB'?[[-.8,1.15],[.55,.80],[1.24,.80],[1.24,-.48],[1.24,.80],[-.8,1.15]]:[[-.95,1.25],[.28,1.22],[1.48,1.2],[1.48,-.65],[1.48,1.2],[-.95,1.25]];
  const durations=[6,5,6,6,7];let t=((time+index*11)%40+40)%40;
  for(let i=0;i<5;i++){const duration=durations[i]+2;if(t>=duration){t-=duration;continue;}const q=Math.min(1,t/durations[i]),u=travelEase(q),a=points[i],b=points[i+1],x=a[0]+(b[0]-a[0])*u,z=a[1]+(b[1]-a[1])*u;const length=Math.hypot(b[0]-a[0],b[1]-a[1]),speed=q>=1?0:travelSpeed(q)*length/durations[i];const target=i===2?(template==='LAB'?[1.62,-1.24]:[1.57,-1.40]):template==='LAB'?[0,-.29]:[.22,.28];const yaw=speed>.008?Math.atan2(b[0]-a[0],b[1]-a[1]):Math.atan2(target[0]-x,target[1]-z);
   return {x,z,y:0,yaw,headYaw:yaw,moving:speed>0,speed,acceleration:q>=1?0:travelAcceleration(q)*length/durations[i]**2,visualAction:actionForPresence(presence,speed>0?'GO_TO_STATION':'ANALYZE_PANEL'),phase:t,station:i===2?(template==='LAB'?'SAMPLE_STORAGE':'EXHIBITOR'):(template==='LAB'?'ANALYSIS_BENCH':'CREATION_TABLE')};
  }
 }
 const lane=index%2,offset=lane?17:0,t=((time+offset)%occupationCycle+occupationCycle)%occupationCycle;
 const start=lane?[1.05,.84]:[-.80,1.00],control=lane?[1.18,.78]:[-.26,.92],end=lane?[1.15,.64]:[.45,template==='ACADEMY'?.74:.66];
 let action:AgentVisualAction='IDLE',u=0,speed=0,acceleration=0,direction=1;
 if(t>=4&&t<6)action='LOOK_AT';
 else if(t>=6&&t<15){const q=(t-6)/9;u=travelEase(q);speed=travelSpeed(q);acceleration=travelAcceleration(q);action='GO_TO_STATION';}
 else if(t>=15&&t<30){u=1;action=template==='ACADEMY'?'OBSERVE_HOLOGRAM':'ANALYZE_PANEL';}
 else if(t>=30&&t<32){u=1;action='LOOK_AT';direction=-1;}
 else if(t>=32&&t<41){const q=(t-32)/9;u=1-travelEase(q);speed=travelSpeed(q);acceleration=travelAcceleration(q);direction=-1;action='RETURN';}
 else if(t>=41&&t<47)action='WAIT';
 else if(t>=47)action='TALK_TO_AGENT';
 const a=1-u,x=a*a*start[0]+2*a*u*control[0]+u*u*end[0],z=a*a*start[1]+2*a*u*control[1]+u*u*end[1];
 const tx=2*((1-u)*(control[0]-start[0])+u*(end[0]-control[0])),tz=2*((1-u)*(control[1]-start[1])+u*(end[1]-control[1]));
 const target=template==='ACADEMY'?[0,-.39]:[0,-.31],lookYaw=Math.atan2(target[0]-x,target[1]-z),travelYaw=Math.atan2(tx*direction,tz*direction);
 const moving=speed>0,weight=moving?Math.min(1,speed*3):0,yaw=lookYaw+normalizedAngle(travelYaw-lookYaw)*weight;
 const anticipating=action==='LOOK_AT';
 return {x,z,y:template==='ACADEMY'?.078:0,yaw,headYaw:moving||anticipating?travelYaw:lookYaw,moving,speed:speed*Math.hypot(tx,tz)/9,acceleration:acceleration*Math.hypot(tx,tz)/81,visualAction:actionForPresence(presence,action),phase:t,station:template==='ACADEMY'?'SIMULATION_ARENA':'ASSEMBLY_BENCH'};
}
