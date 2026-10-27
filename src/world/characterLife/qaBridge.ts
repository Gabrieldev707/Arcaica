import type {RefObject} from 'react';import type {Emotion,Family,Gate,Gesture,LifeState} from './types';import {lifeAllowed,requestGesture} from './clock';
type Entry={family:Family;life:RefObject<LifeState>;gate:()=>Gate;inspect:()=>unknown;emotion:Emotion|null;demo:boolean};
type Bridge={actors:Map<string,Entry>;mask:{expressions:boolean;thrust:boolean;contextVfx:boolean;casterSubset:boolean};api?:unknown};
const canvases=new WeakMap<object,Bridge>();
function bridge(canvas:object):Bridge{let value=canvases.get(canvas);if(!value){value={actors:new Map(),mask:{expressions:true,thrust:true,contextVfx:true,casterSubset:true}};canvases.set(canvas,value);}return value;}
export function lifeOverride(canvas:object,key:string):Entry|undefined{return canvases.get(canvas)?.actors.get(key);}
export function lifeMask(canvas:object):Bridge['mask']{return bridge(canvas).mask;}
export function registerLifeQa(canvas:object,key:string,entry:Omit<Entry,'emotion'|'demo'>):()=>void{
 if(!import.meta.env.DEV)return()=>{};const b=bridge(canvas),actor={...entry,emotion:null,demo:false};b.actors.set(key,actor);
 const api={
  getSnapshot:()=>({scope:'VISUAL_ONLY',actors:[...b.actors].map(([key,a])=>({key,family:a.family,time:a.life.current.time,seed:a.life.current.seed,emotion:a.life.current.emotion,action:a.life.current.action?{...a.life.current.action}:null,gate:{...a.gate()},illustrativeGestureDemo:a.demo,detail:a.inspect()})),mask:{...b.mask}}),
  setMask:(mask:Partial<Bridge['mask']>)=>{for(const name of Object.keys(b.mask) as (keyof Bridge['mask'])[])if(typeof mask[name]==='boolean')b.mask[name]=mask[name]!;},
  requestDemo:(key:string,gesture:Gesture)=>{const a=b.actors.get(key);if(!a)return false;const accepted=requestGesture(a.life.current,gesture,'QA','qa:ILLUSTRATIVE_GESTURE_DEMO',a.gate());if(accepted)a.demo=true;return accepted;},
  setEmotion:(key:string,emotion:Emotion)=>{const a=b.actors.get(key);if(!a||!lifeAllowed(a.gate()))return false;a.emotion=emotion;a.life.current.emotion=emotion;return true;},
  clearOverrides:()=>{for(const a of b.actors.values()){if(!lifeAllowed(a.gate()))continue;a.emotion=null;a.demo=false;if(a.life.current.action?.contextToken?.startsWith('qa:'))a.life.current.action=null;}},
 };
 const installed=b.api??api;b.api=installed;Object.assign(window,{__ARCADIA_CHARACTER_LIFE_QA__:installed});return()=>{if(b.actors.get(key)===actor)b.actors.delete(key);if(b.actors.size===0&&Reflect.get(window,'__ARCADIA_CHARACTER_LIFE_QA__')===installed)Reflect.deleteProperty(window,'__ARCADIA_CHARACTER_LIFE_QA__');};
}
