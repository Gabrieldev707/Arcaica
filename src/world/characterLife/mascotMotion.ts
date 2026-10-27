import {Euler,Quaternion} from 'three';import type {Emotion,Gesture,Pose} from './types';
export type MascotPose={paws:[Pose,Pose,Pose,Pose];body:Pose;head:Pose;tail:Pose;ears:[Pose,Pose];emotion:Emotion};
const e=new Euler(),q=new Quaternion();const pose=():Pose=>({translation:[0,0,0],quaternion:[0,0,0,1],scale:[1,1,1]});
export function makeMascotPose():MascotPose{return{paws:[pose(),pose(),pose(),pose()],body:pose(),head:pose(),tail:pose(),ears:[pose(),pose()],emotion:'RELAXED'};}
function set(p:Pose,x=0,y=0,z=0,tx=0,ty=0,tz=0){q.setFromEuler(e.set(x,y,z));q.toArray(p.quaternion);p.translation[0]=tx;p.translation[1]=ty;p.translation[2]=tz;p.scale[0]=p.scale[1]=p.scale[2]=1;}
/** Grounded motion: gait phase derives solely from measured path distance. */
export function sampleMascotPose(gesture:Gesture,time:number,distance:number,out:MascotPose):void{
 const walk=gesture==='WALK'||gesture==='SHORT_RUN',phase=Math.max(0,distance)/.12*Math.PI*2,run=gesture==='SHORT_RUN',low=gesture==='SLEEP'||gesture==='LIE_DOWN',stretch=gesture==='STRETCH',dy=low?-.016:stretch?-.009:walk?-.0015*Math.abs(Math.sin(phase*2)):0;
 set(out.body,low?1.0:stretch?-.13:walk?-.03:0,0,0,0,dy,low?-.015:0);set(out.head,low?.12:stretch?-.12:walk?-.025:0,gesture==='LOOK_AT_AGENT'?.18:gesture==='LOOK_AT_USER'?-.18:low?0:walk?-.025:Math.sin(time*.24)*.028,gesture==='HEAD_TILT'?.12:0,0,low?-.070:stretch?-.012:0,low?.074:0);
 for(let i=0;i<4;i++){const footPhase=phase+([0,Math.PI,Math.PI,0][i]),lift=walk?Math.max(0,Math.sin(footPhase))*(run?.007:.004):0;set(out.paws[i],walk?Math.cos(footPhase)*(run?.19:.12):low?(i<2?.08:-.08):stretch?(i<2?-.16:.11):0,0,0,0,(walk?Math.max(0,-dy):0)+lift,low?(i<2?.018:-.014):walk?Math.cos(footPhase)*.012:stretch?(i<2?.012:-.004):0);}
 set(out.tail,low?-.13:0,low?0:Math.sin(time*(gesture==='TAIL_SWING'?1.1:.45))*(gesture==='PLAY'?.27:.09),stretch?.08:0);
 for(let i=0;i<2;i++)set(out.ears[i],low?.10:gesture==='EAR_REACTION'?-.08:0,0,gesture==='EAR_REACTION'?(i?-.10:.10):0);
 if(gesture==='WAVE'){set(out.paws[0],-.45,0,-.12,0,.023,.013);set(out.head,.03,-.10,.03);out.emotion='HAPPY';}if(gesture==='PLAY'){set(out.paws[0],-.35,0,-.18,0,.019,.018);set(out.head,.07,-.05,.035);}out.emotion=gesture==='WAVE'?'HAPPY':gesture==='SLEEP'?'SLEEPY':gesture==='PLAY'?'PLAYFUL':run?'EXCITED':'RELAXED';
}
/** Long seeded rests with deliberate, short locomotion; no world writes. */
export function mascotRoutine(time:number,seed:number):{gesture:Gesture;phase:number;moving:boolean}{const t=(Math.max(0,time)+(seed%5))%112;const segments:[number,Gesture][]=[[7,'SIT'],[16,'WALK'],[27,'SIT'],[36,'LOOK_AT_AGENT'],[46,'LIE_DOWN'],[65,'SLEEP'],[74,'STRETCH'],[83,'TAIL_SWING'],[91,'EAR_REACTION'],[96,'SHORT_RUN'],[104,'PLAY'],[112,'SIT']];let start=0;for(const [end,gesture]of segments){if(t<end)return{gesture,phase:t-start,moving:gesture==='WALK'||gesture==='SHORT_RUN'};start=end;}return{gesture:'SIT',phase:0,moving:false};}

/** Context/reaction wins over the visual idle schedule; never writes operational state. */
export function resolveMascotGesture(action:string,routine:{gesture:Gesture;moving:boolean},activeGesture:Gesture|null):Gesture{
 if(activeGesture)return activeGesture;
 if(action==='REST')return'SLEEP';
 if(action==='INSPECT')return'LOOK_AT_AGENT';
 if(action==='GREET'&&routine.gesture==='PLAY')return'WAVE';
 if(!['PLAY','GREET'].includes(action)&&routine.moving)return'SIT';
 return routine.gesture;
}
