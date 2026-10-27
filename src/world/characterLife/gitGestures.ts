import type {Gesture,Layer} from './types';import {gestureDuration} from './clock';import {gestureEnvelope,writeLayer} from './agentGestures';
/** Illustrative repository gestures; never repository activity or effects. */
export function sampleGitGesture(gesture:Gesture,time:number,out:Layer[]):void{
 const idle=gesture==='IDLE',duration=gestureDuration[gesture]??3.4,w=idle?1:gestureEnvelope(time,duration),u=Math.max(0,Math.min(1,time/duration));let hx=0,hy=0,hz=0,left=-.06,right=.06,lean=0;
 if(idle){hy=Math.sin(time*.32)*.055;hx=Math.sin(time*.47)*.012;}
 if(gesture==='COMMIT'){hx=.055;hy=-.08;right=.58;left=-.24;}
 if(gesture==='PUSH'){hy=-.16;hx=-.045;right=1.05;left=-.12;lean=-.016;}
 if(gesture==='PULL_SYNC'){hy=.12;hx=.025;right=.78-.28*Math.sin(u*Math.PI);left=-.46;}
 if(gesture==='BRANCH'){hy=-.08;right=.73;left=-.62;hz=-.025;}
 if(gesture==='CONFLICT'){hz=.09;hy=Math.sin(time*1.1)*.10;right=.42;left=-.32;hx=.045;}
 if(gesture==='SUCCESS'||gesture==='ACKNOWLEDGE'){hx=Math.sin(Math.min(1,u/.8)*Math.PI)*.12;right=.31;left=-.10;}
 if(gesture==='WAVE'){right=1.1+Math.sin(time*5)*.08;hy=-.08;}
 if(gesture==='THINK'||gesture==='OBSERVE'){hx=.05;hy=Math.sin(time*.65)*.11;right=.38;}
 const owner='git-'+gesture,p=idle?'IDLE':'CONTEXT_ACTION';writeLayer(out,0,'head',owner,p,w,hx,hy,hz);writeLayer(out,1,'leftArm',owner,p,w,0,0,left);writeLayer(out,2,'rightArm',owner,p,w,0,0,right);writeLayer(out,3,'bodyAttitude',owner,p,w,lean,0,0);writeLayer(out,4,'contextVfx',owner,p,idle?0:w,0,0,0);
}
