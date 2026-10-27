import type {Presence} from '../../core/types';import type {Gate,Emotion} from './types';
export function agentGate(presence:Presence,emergency:boolean,reducedMotion:boolean,active:boolean):Gate{return{presence,emergency,reducedMotion,active,interrupted:false};}
export function supportGate(presence:Presence,emergency:boolean,reducedMotion:boolean,active:boolean,interrupted:boolean):Gate{return{presence,emergency,reducedMotion,active,interrupted};}
export function emotionForPresence(presence:Presence):Emotion{return({OFFLINE:'EXHAUSTED',IDLE:'RELAXED',THINKING:'FOCUSED',WORKING:'FOCUSED',WAITING:'SUSPICIOUS',BLOCKED:'CONFUSED',ALERT:'SURPRISED',SUCCESS:'HAPPY',EXHAUSTED:'EXHAUSTED'} as const)[presence];}
export function seedForKey(key:string):number{let seed=2166136261;for(let i=0;i<key.length;i++){seed^=key.charCodeAt(i);seed=Math.imul(seed,16777619);}return seed>>>0;}
