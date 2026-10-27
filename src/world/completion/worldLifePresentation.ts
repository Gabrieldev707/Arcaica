import {ambientPopulation} from './ambientPopulation';import {ambientDroneAltitude} from '../characterLife/droneMotion';import type {AmbientActor} from './ambientPopulation';
import type {AmbientPose} from './AmbientActorInstances';
export type AmbientMask={population:boolean;agents:boolean;chassis:boolean;drones:boolean;meteor:boolean;displayEffects:boolean};
export const defaultAmbientMask:AmbientMask={population:true,agents:true,chassis:true,drones:true,meteor:true,displayEffects:true};
export type VisualObstacle={x:number;y:number;z:number;radius:number};
export type LifeContext={active:boolean;paused:boolean;reducedMotion:boolean;mask:AmbientMask;obstacles:readonly VisualObstacle[]};
export type LifeFrame={time:number;actors:AmbientPose[];meteor:ReturnType<typeof meteorSample>;displayEffects:boolean};
export type WorldLifeState={seed:number;time:number;routeTimes:Record<string,number>;animationTimes:Record<string,number>;frame:LifeFrame};
const ease=(q:number)=>q*q*q*(10+q*(-15+6*q));
const speed=(q:number)=>30*q*q*(1-q)*(1-q);
const interiorFloor=ambientPopulation.filter(actor=>actor.kind!=='DRONE'&&actor.region!=='RING');
const initialRouteTime=(actor:AmbientActor)=>actor.kind==='DRONE'||actor.region==='RING'?actor.phaseOffset:0;
export function meteorSample(time:number,seed:number){
 let n=(seed>>>0)||1;const random=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};let start=20+random()*10;
 for(let index=0;index<10000;index++){const duration=2.5+random();if(time<start)return{active:false,index,start,duration,u:0};if(time<start+duration)return{active:true,index,start,duration,u:(time-start)/duration};start+=35+random()*15;}
 return{active:false,index:-1,start,duration:0,u:0};
}
export function createWorldLifeState(seed:number):WorldLifeState{
 const actors=ambientPopulation.map(a=>{const start=sampleRoute(a,initialRouteTime(a));return{key:a.key,position:start.position,yaw:start.yaw,bank:0,pitch:0,phase:'REST',visible:true,time:0,speed:0,inspection:0,wheelAngle:0}});
 return{seed,time:0,routeTimes:Object.fromEntries(ambientPopulation.map(a=>[a.key,initialRouteTime(a)])),animationTimes:Object.fromEntries(ambientPopulation.map(a=>[a.key,0])),frame:{time:0,actors,meteor:meteorSample(0,seed),displayEffects:true}};
}
function sampleRoute(a:AmbientActor,t:number){
 const drone=a.kind==='DRONE',ring=a.region==='RING',cycle=drone?97:ring?14.6:16,phase=((t%cycle)+cycle)%cycle;let q=0,direction=1,label='REST';const travel=drone?18:ring?7:5,returnStart=drone?30:ring?7.3:8;
 if(phase<travel){q=phase/travel;label='MOVE';}else if(phase<returnStart){q=1;label=a.kind==='MAINTENANCE_CHASSIS'?'INSPECT':'OBSERVE';}else if(phase<returnStart+travel){q=1-(phase-returnStart)/travel;direction=-1;label='RETURN';}
 const [from,to]=a.route,u=ease(q),position=from.map((v,i)=>v+(to[i]-v)*u) as [number,number,number],moving=label==='MOVE'||label==='RETURN',length=Math.hypot(...to.map((v,i)=>v-from[i]));
 let yaw=Math.atan2((to[0]-from[0])*direction,(to[2]-from[2])*direction),distance=length;
 // Follow the actual annular gallery; a chord would cut across empty space.
 if(ring){const radius=Math.hypot(from[0],from[2]),start=Math.atan2(from[0],from[2]),end=Math.atan2(to[0],to[2]),arc=Math.atan2(Math.sin(end-start),Math.cos(end-start)),angle=start+arc*u;position[0]=Math.sin(angle)*radius;position[2]=Math.cos(angle)*radius;yaw=angle+Math.sign(arc)*direction*Math.PI/2;distance=Math.abs(arc)*radius}
 if(drone)position[1]=ambientDroneAltitude(a.region,position[1]);const velocity=moving?speed(q)*distance/travel:0;return{position,yaw,speed:velocity,phase:label};
}
/** Ephemeral presentation state only. Operational bodies always have priority. */
export function stepWorldLife(state:WorldLifeState,delta:number,context:LifeContext):LifeFrame{
 const live=context.active&&!context.paused&&!context.reducedMotion,dt=live&&Number.isFinite(delta)&&delta>0?Math.min(delta,.2):0;state.time+=dt;
 for(const [index,a]of ambientPopulation.entries()){
  const pose=state.frame.actors[index],visible=context.active&&context.mask.population&&(a.kind==='DRONE'?context.mask.drones:a.kind==='AGENT'?context.mask.agents:context.mask.chassis);pose.visible=visible;
  if(!visible||dt===0)continue;
  // Circulation has five continuous, separate lanes. Only interior extras
  // share the two-body choreography budget; no actor is added or duplicated.
  const slot=Math.floor(state.time/4)%Math.max(1,Math.ceil(interiorFloor.length/2)),scheduled=a.kind==='DRONE'||a.region==='RING'||slot===Math.floor(interiorFloor.indexOf(a)/2),advance=visible&&scheduled?dt:0,old=state.routeTimes[a.key],candidate=sampleRoute(a,old+advance),radius=a.kind==='DRONE'?.66:.52;
  const blocked=advance>0&&context.obstacles.some(o=>Math.abs(o.y-candidate.position[1])<(a.kind==='DRONE'?1.1:1.4)&&Math.hypot(o.x-candidate.position[0],o.z-candidate.position[2])<o.radius+radius+.25);
  if(!blocked)state.routeTimes[a.key]+=advance;if(visible)state.animationTimes[a.key]+=dt;
  const current=blocked?sampleRoute(a,old):candidate;pose.position=current.position;const turn=Math.atan2(Math.sin(current.yaw-pose.yaw),Math.cos(current.yaw-pose.yaw)),limit=Math.PI/1.2*dt;pose.yaw+=Math.max(-limit,Math.min(limit,turn));pose.time=state.animationTimes[a.key]+a.phaseOffset;
  pose.speed=scheduled&&!blocked?current.speed:0;pose.phase=blocked?'YIELD':!scheduled?'REST':current.phase;pose.inspection+=((pose.phase==='INSPECT'?1:0)-pose.inspection)*(1-Math.exp(-5*dt));pose.wheelAngle+=dt*pose.speed*3;pose.bank=a.kind==='DRONE'?Math.sin(pose.time*.31)*.018+Math.min(.07,pose.speed*.06):Math.sin(pose.time*.61)*.006;pose.pitch=a.kind==='DRONE'?Math.min(.045,pose.speed*.04):-.035*pose.inspection;
 }
 state.frame.time=state.time;const meteor=meteorSample(state.time,state.seed);state.frame.meteor={...meteor,active:meteor.active&&context.active&&!context.reducedMotion&&context.mask.meteor};state.frame.displayEffects=context.active&&context.mask.displayEffects;return state.frame;
}
