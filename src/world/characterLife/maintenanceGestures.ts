import type {Gesture,Layer} from './types';import {gestureEnvelope,writeLayer} from './agentGestures';import {gestureDuration} from './clock';
/** The existing arm's readiness is the only authority for physical tool use. */
export function maintenanceGestureFor(phase:string,cellTime:number,cellAvailable:boolean,armPhase='INSPECT'):Gesture{
 if(!cellAvailable||['MOVE','RETURN','SETTLE'].includes(phase))return 'STOW_TOOL';const t=((cellTime%40)+40)%40;
 if(t>=24&&t<29&&armPhase==='INSPECT')return 'TOOL_USE';if(t>=29&&t<30)return 'PANEL_CHECK';return 'INSPECT';
}
export function wheelAngle(distance:number,radius:number):number{return Number.isFinite(distance)&&radius>0?distance/radius:0;}
export function sampleMaintenanceGesture(gesture:Gesture,time:number,out:Layer[]):void{
 const idle=gesture==='IDLE',w=idle?1:gestureEnvelope(time,gestureDuration[gesture]??4),p=idle?'IDLE':'CONTEXT_ACTION',owner='service-'+gesture;const hz=0;let hx=-.015,hy=0,right=.55,left=-.08,elbow=0;
 if(idle){hy=Math.sin(time*.28)*.04;hx+=Math.sin(time*.4)*.01;}
 if(gesture==='INSPECT'){hy=-.12;hx=-.075;right=1.5;left=-.18;}
 if(gesture==='SCAN'||gesture==='PANEL_CHECK'){hy=Math.sin(time*.6)*.13;hx=-.055;right=1.20;}
 if(gesture==='TOOL_USE'||gesture==='TIGHTEN'){hy=-.12;hx=-.09;right=2.35+Math.sin(time*2.4)*.045;left=-.23;elbow=.15+Math.sin(time*2.4)*.04;}
 if(gesture==='CALIBRATE'){hy=-.09;right=1.88;elbow=.12;}
 if(gesture==='CLEAN'){hx=-.04;right=1.75+Math.sin(time*1.8)*.11;}
 if(gesture==='STOW_TOOL'){hx=.015;right=.55;left=-.08;}
 writeLayer(out,0,'head',owner,p,w,hx,hy,hz);writeLayer(out,1,'leftArm',owner,p,w,0,0,left);writeLayer(out,2,'rightArm',owner,p,w,0,0,right);writeLayer(out,3,'elbow',owner,p,w,0,0,elbow);writeLayer(out,4,'bodyAttitude',owner,p,w,0,0,0);writeLayer(out,5,'contextVfx',owner,p,0,0,0,0);out.length=6;
}
