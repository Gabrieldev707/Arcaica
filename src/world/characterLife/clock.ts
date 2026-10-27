import type {Gate,Gesture,LifeState,Emotion} from './types';
const stopped=new Set(['OFFLINE','WAITING','BLOCKED','ALERT','EXHAUSTED']);
export function lifeAllowed(gate:Gate):boolean{return gate.active&&!gate.emergency&&!gate.interrupted&&!(gate.presence&&stopped.has(gate.presence));}
export function lifeDelta(delta:number,gate:Gate):number{return lifeAllowed(gate)&&!gate.reducedMotion&&Number.isFinite(delta)&&delta>0?Math.min(delta,.1):0;}
export function createLifeState(seed:number):LifeState{return{seed:seed>>>0,time:0,action:null,pending:null,cooldownUntil:0,emotion:'RELAXED',layers:[],resolved:{}};}
export const gestureDuration:Partial<Record<Gesture,number>>={COMMIT:4.5,PUSH:5,PULL_SYNC:5.5,BRANCH:4.5,CONFLICT:5,SUCCESS:3.5,WAVE:2.3,POINT:2.7,ACKNOWLEDGE:1.8,THINK:3.8,OBSERVE:3.4,CELEBRATE:3.1,CONFUSED:2.9,TOOL_USE:5,INSPECT:4,SCAN:4,SLEEP:12,LIE_DOWN:8,SIT:8,STRETCH:4,SHORT_RUN:2.4,PLAY:5};
const keyEmotion:Partial<Record<Gesture,Emotion>>={WAVE:'HAPPY',ACKNOWLEDGE:'HAPPY',CELEBRATE:'EXCITED',SUCCESS:'HAPPY',CONFUSED:'CONFUSED',THINK:'FOCUSED',OBSERVE:'SUSPICIOUS',CONFLICT:'CONFUSED',SCAN:'FOCUSED',SLEEP:'SLEEPY',PLAY:'PLAYFUL'};
/** Data clock only. No timers, adapters, operational events or pose writers. */
export function advanceLife(state:LifeState,delta:number,gate:Gate):void{
 const dt=lifeDelta(delta,gate);if(dt===0)return;state.time+=dt;
 const action=state.action;if(!action)return;action.elapsed=Math.min(action.duration,action.elapsed+dt);
 const u=action.elapsed/action.duration;action.phase=u<.15?'PREPARE':u<.27?'LOOK':u<.65?'GESTURE':u<.8?'EFFECT':'RETURN';
 if(u>=1){state.action=null;state.pending=null;}
}
export function requestGesture(state:LifeState,gesture:Gesture,source:'POINTER'|'CONTEXT'|'QA',contextToken:string|null,gate:Gate):boolean{
 if(!lifeAllowed(gate))return false;
 if(source==='POINTER'&&(state.time<state.cooldownUntil||state.action?.contextToken!==null&&!!state.action))return false;
 if(source==='CONTEXT'&&state.action?.contextToken===contextToken&&state.action?.gesture===gesture)return false;
 // A reduced-motion request is one readable static key, without a hidden clock.
 if(gate.reducedMotion){state.emotion=keyEmotion[gesture]??'FOCUSED';state.pending=null;state.action=null;if(source==='POINTER')state.cooldownUntil=state.time+2.5;return true;}
 state.action={gesture,phase:'PREPARE',elapsed:0,duration:gestureDuration[gesture]??3,contextToken};state.pending=null;state.emotion=keyEmotion[gesture]??'FOCUSED';
 if(source==='POINTER')state.cooldownUntil=state.time+2.5;return true;
}
/** Called on resume/context change, never to clear a frozen emergency pose. */
export function revalidateContext(state:LifeState,token:string|null):void{if(state.action?.contextToken!==null&&state.action&&state.action.contextToken!==token){state.action=null;state.pending=null;state.emotion='RELAXED';}}
/** Interruptions invalidate demos on recovery, without changing the frozen pose. */
export function invalidateIllustration(override:{demo:boolean;emotion:Emotion|null}|undefined,gate:Gate):void{if(override&&(gate.emergency||gate.interrupted||!lifeAllowed(gate))){override.demo=false;override.emotion=null;}}
