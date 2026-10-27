import type {Presence} from '../core/types';
import type {CommandState} from '../nucleus/contracts';
import type {Agent} from '../core/types';

export function projectEnergy(command:CommandState,agents:readonly Agent[]){
 if(command.emergency!=='CLEAR')return {mode:'PAUSED',color:'#e7ae69',speed:0};
 if(command.permissions.some(p=>p.status==='PENDING'))return {mode:'WAITING',color:'#ffc66b',speed:.35};
 if(command.runs.some(r=>r.status==='FAILED'||!['CANCELLED','COMPLETED'].includes(r.status)&&(r.blockedReason==='POLICY'||r.blockedReason==='DENIED'))||agents.some(a=>a.presence==='BLOCKED'))return {mode:'BLOCKED',color:'#ff7287',speed:.25};
 if(agents.some(a=>a.presence==='ALERT'))return {mode:'ALERT',color:'#ff9a64',speed:.6};
 if(command.planning||agents.some(a=>a.presence==='THINKING'))return {mode:'THINKING',color:'#a897ff',speed:.65};
 if(command.runs.some(r=>['STARTING','RUNNING'].includes(r.status)))return {mode:'WORKING',color:'#21b4ff',speed:1.3};
 if(command.runs.some(r=>r.status==='COMPLETED'))return {mode:'SUCCESS',color:'#65d5b6',speed:.65};
 if(agents.length&&agents.every(a=>['IDLE','OFFLINE'].includes(a.presence)))return {mode:'STANDBY',color:'#d5e6ee',speed:.25};
 return {mode:'STABLE',color:'#21b4ff',speed:.6};
}

/** Visual vocabulary, never commands to an executor. */
export const visualActions=['GO_TO_STATION','ANALYZE_PANEL','OBSERVE_HOLOGRAM','TALK_TO_AGENT','IDLE','RETURN_TO_POSITION'] as const;
export type VisualAction=typeof visualActions[number];
/** Expanded animation vocabulary; legacy action names remain compatible. */
export const visualActionLibrary=['IDLE','MOVE','LOOK_AT','GO_TO_STATION','ANALYZE_PANEL','OBSERVE_HOLOGRAM','TALK_TO_AGENT','WAIT','RETURN'] as const;
export type AgentVisualAction=typeof visualActionLibrary[number];
type Point=[number,number];
const routes:Point[][]=[[[.20,2.35],[.70,2.20],[1.11,1.99]],[[1.72,1.60],[1.82,1.40],[1.97,1.12]]];
/** Jerk-limited departure/arrival stays on the approved collision-safe corridors. */
export function travelEase(t:number){const u=Math.min(1,Math.max(0,t));return u*u*u*(10+u*(-15+u*6));}
export function travelSpeed(t:number){const u=Math.min(1,Math.max(0,t));return 30*u*u*(1-u)*(1-u);}
export function travelAcceleration(t:number){const u=Math.min(1,Math.max(0,t));return u===0||u===1?0:60*u*(1-u)*(1-2*u);}
export function normalizedAngle(a:number){return Math.atan2(Math.sin(a),Math.cos(a));}
/** The frozen GLB stores HeadPivot at the root; rotate around the head's centre. */
export function headPivotCompensation(x:number,y:number,z:number){
 const a=Math.cos(x),b=Math.sin(x),c=Math.cos(y),d=Math.sin(y),e=Math.cos(z),f=Math.sin(z),h=.195;
 return [c*f*h,h-(a*e-b*f*d)*h,-(b*e+a*f*d)*h] as const;
}
function curvePoint(route:Point[],u:number){const a=1-u;return {x:a*a*route[0][0]+2*a*u*route[1][0]+u*u*route[2][0],z:a*a*route[0][1]+2*a*u*route[1][1]+u*u*route[2][1]};}
function curveTangent(route:Point[],u:number){return {x:2*((1-u)*(route[1][0]-route[0][0])+u*(route[2][0]-route[1][0])),z:2*((1-u)*(route[1][1]-route[0][1])+u*(route[2][1]-route[1][1]))};}
export function actionForPresence(presence:Presence,action:AgentVisualAction):AgentVisualAction{
 if(presence==='OFFLINE')return 'IDLE';
 return ['WAITING','BLOCKED','ALERT','EXHAUSTED'].includes(presence)?'WAIT':action;
}
/** Read-only thrust projection: state intensity + observed visual locomotion. */
export function propulsionDrive(power:number,speed:number,acceleration:number){
 if(power<.3)return 0;
 const presencePower=Math.min(1,Math.max(0,power/2.2)),travel=Math.min(1,Math.max(0,speed)/.22),depart=Math.min(1,Math.max(0,acceleration)/.10);
 // Idle still needs a readable supporting field; travel adds pressure instead
 // of replacing a nearly invisible baseline with a sudden flame.
 return Math.min(1.2,presencePower*(.78+travel*.36+depart*.14));
}
export const commandObstacles=[
 {x:0,z:0,r:1.10},
 ...Array.from({length:6},(_,i)=>{const a=.12+i*Math.PI/3;return {x:Math.sin(a)*1.43,z:Math.cos(a)*1.43,r:.37};}),
 {x:-1.53,z:-.2,r:.34},{x:1.53,z:-.2,r:.34},{x:-1.2,z:1.72,r:.36},
 {x:-2.45,z:-.32,r:.82},{x:2.45,z:-.32,r:.82},{x:-1.42,z:2.24,r:.82},
 {x:2.72,z:1.32,r:.42},{x:-2.8,z:1.2,r:.38},
];
export function presentationSample(index:number,time:number,presence:Presence){
 const lane=index%2,route=routes[lane];
 const mobile=!['OFFLINE','WAITING','BLOCKED','ALERT','EXHAUSTED'].includes(presence);
 const cycle=46;const t=mobile?((time+(lane?9:0))%cycle+cycle)%cycle:0;
 let progress=0,action:VisualAction='IDLE',travel=0,direction=1;
 if(t>=5&&t<12){travel=(t-5)/7;progress=travelEase(travel);action=lane?'GO_TO_STATION':'OBSERVE_HOLOGRAM';}
 else if(t>=12&&t<24){progress=1;action=lane?'ANALYZE_PANEL':'OBSERVE_HOLOGRAM';}
 else if(t>=24&&t<31){travel=(t-24)/7;direction=-1;progress=1-travelEase(travel);action='RETURN_TO_POSITION';}
 else if(t>=31&&t<40){action='TALK_TO_AGENT';}
 // Quadratic interpolation remains in the convex hull of the already vetted
 // corridor. Its derivative is continuous, unlike the old middle waypoint.
 const {x,z}=curvePoint(route,progress),tangent=curveTangent(route,progress);
 const look=action==='TALK_TO_AGENT'?(lane?routes[0][0]:routes[1][0]):action==='ANALYZE_PANEL'?[2.45,-.32]:[0,0];
 const moving=progress>0&&progress<1;
 const tangentYaw=Math.atan2(direction*tangent.x,direction*tangent.z);
 const lookYaw=Math.atan2(look[0]-x,look[1]-z);
 // At departure the body anticipates the route; on arrival it settles toward
 // its workstation. Interpolation handles +/-pi without a backwards spin.
 const directionalWeight=moving?Math.min(1,travelSpeed(travel)*3):0;
 const yaw=lookYaw+normalizedAngle(tangentYaw-lookYaw)*directionalWeight;
 const speed=moving?travelSpeed(travel)*Math.hypot(tangent.x,tangent.z)/7:0;
 const acceleration=moving?travelAcceleration(travel)*Math.hypot(tangent.x,tangent.z)/49:0;
 let visualAction:AgentVisualAction=action==='RETURN_TO_POSITION'?'RETURN':action;
 if(t>=3&&t<5||t>=23&&t<24)visualAction='LOOK_AT';
 else if(moving&&lane===0&&direction===1)visualAction='MOVE';
 else if(t>=34&&t<35)visualAction='WAIT';
 visualAction=actionForPresence(presence,visualAction);
 const anticipating=t>=3&&t<5||t>=23&&t<24;
 const headTangent=curveTangent(route,Math.min(1,Math.max(0,progress+direction*.12)));
 const headDirection=t>=23&&t<24?-1:direction;
 const headYaw=moving||anticipating?Math.atan2(headDirection*headTangent.x,headDirection*headTangent.z):lookYaw;
 return {x,z,yaw,headYaw,action,visualAction,moving,progress,speed,acceleration,lean:Math.min(.045,speed*.16),headCompensation:directionalWeight*.045};
}
