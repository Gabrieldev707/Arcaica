import {Euler,Quaternion} from 'three';import type {Channel,Gesture,Layer,Priority} from './types';import {gestureDuration} from './clock';
const euler=new Euler(),q=new Quaternion();
export function smoothUnit(u:number):number{const t=Math.max(0,Math.min(1,u));return t*t*(3-2*t);}
export function gestureEnvelope(time:number,duration:number):number{return smoothUnit(time/(duration*.15))*(1-smoothUnit((time-duration*.8)/(duration*.2)));}
export function writeLayer(out:Layer[],index:number,channel:Channel,owner:string,priority:Priority,weight:number,x:number,y:number,z:number):Layer{
 let layer=out[index];if(!layer){layer={owner,priority,channel,weight,pose:{translation:[0,0,0],quaternion:[0,0,0,1],scale:[1,1,1]}};out[index]=layer;}layer.owner=owner;layer.priority=priority;layer.channel=channel;layer.weight=weight;layer.pose.translation[0]=layer.pose.translation[1]=layer.pose.translation[2]=0;layer.pose.scale[0]=layer.pose.scale[1]=layer.pose.scale[2]=1;q.setFromEuler(euler.set(x,y,z));q.toArray(layer.pose.quaternion);return layer;
}
/** Small, sequenced silhouettes with a clear preparation and return. */
export function sampleAgentGesture(gesture:Gesture,time:number,out:Layer[]):void{
 const idle=gesture==='IDLE',weight=idle?1:gestureEnvelope(time,gestureDuration[gesture]??3),priority=idle?'IDLE':'REACTION';let hx=0,hy=0,hz=0,left=.12,right=-.12,lean=0;
 if(idle){hx=Math.sin(time*.43)*.014;hy=Math.sin(time*.29)*.04;hz=Math.sin(time*.37)*.012;left+=Math.sin(time*.51)*.014;right-=Math.sin(time*.51)*.014;}
 if(gesture==='WAVE'){right=-.64+Math.sin(time*6)*.09;hy=-.09;hz=-.035;}
 if(gesture==='POINT'){right=-.65;hy=-.14;hx=-.045;lean=.018;}
 if(gesture==='ACKNOWLEDGE'){hx=Math.sin(Math.min(1,time/1.4)*Math.PI)*.13;right=-.24;}
 if(gesture==='OBSERVE'){hy=Math.sin(time*.7)*.13;hx=-.035;right=-.19;}
 if(gesture==='THINK'){hz=.07;hx=.04;right=-.38;left=.14;}
 if(gesture==='CELEBRATE'){left=.52;right=-.52;hx=-.07;hz=Math.sin(time*2)*.025;}
 if(gesture==='CONFUSED'){hz=.10;hy=.07;left=.23;right=-.23;}
 writeLayer(out,0,'head','agent-'+gesture,priority,weight,hx,hy,hz);writeLayer(out,1,'leftArm','agent-'+gesture,priority,weight,0,0,left);writeLayer(out,2,'rightArm','agent-'+gesture,priority,weight,0,0,right);writeLayer(out,3,'bodyAttitude','agent-'+gesture,priority,weight,lean,0,0);writeLayer(out,4,'contextVfx','agent-'+gesture,priority,0,0,0,0);
}
