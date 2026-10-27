import layouts from './roomLayout.json';
import {travelEase,travelSpeed,travelAcceleration} from '../commandPresentation';
import type {AgentVisualAction} from '../commandPresentation';
export type CompletionRoom=keyof typeof layouts;
// Visual routes for the two existing Command residents. Local metres, independent clocks.
// The protected room asset, furniture, agent scale and operational room assignments are unchanged.
const commandLanes=[{
 route:[[.6,2.35],[.9,1.6],[.9,1.07],[1.72,1.07],[.9,1.07],[.6,1.75],[.6,2.35]],
 durations:[4,4,4,4,4,3],dwells:[1,1,3,1,4,1],stationIndices:[0,1,1,2,2,4],
},{
 route:[[-1.65,1.75],[-1.72,.85],[-1.65,1.75],[-.6,1.75],[-.6,2.35],[-.6,1.75],[-1.65,1.75]],
 durations:[4,4,5,3,3,5],dwells:[3,1,4,1,1,2],stationIndices:[3,3,2,4,4,3],
}];
const commandLayouts=commandLanes.map(lane=>({...layouts.COMMAND,...lane}));
/** Local metres and visual stations. No Core writes or operational transitions. */
export function completionRoomSample(template:CompletionRoom,lane:number,time:number){
 const layout=template==='COMMAND'?commandLayouts[lane%2]:layouts[template],cycle=layout.durations.reduce((sum,d,i)=>sum+d+layout.dwells[i],0);
 let phase=((time%cycle)+cycle)%cycle;
 if(template!=='COMMAND'&&lane%2){const [x,z]=layout.observer;return{x,y:layout.floorOffset,z,yaw:Math.atan2(-x,-z),headYaw:Math.atan2(-x,-z),moving:false,speed:0,acceleration:0,lean:0,headCompensation:0,phase,station:'REFERENCE_OBSERVATION',segment:-1,cycle,action:'LOOK_AT' as AgentVisualAction};}
 for(let i=0;i<layout.durations.length;i++){
  const duration=layout.durations[i],total=duration+layout.dwells[i];if(phase>=total){phase-=total;continue;}
  const a=layout.route[i],b=layout.route[i+1],q=Math.min(1,phase/duration),u=travelEase(q),x=a[0]+(b[0]-a[0])*u,z=a[1]+(b[1]-a[1])*u;
  const length=Math.hypot(b[0]-a[0],b[1]-a[1]),speed=q>=1?0:travelSpeed(q)*length/duration,stationIndex=layout.stationIndices[i],target=layout.targets[stationIndex],moving=speed>.008;
  const yaw=moving?Math.atan2(b[0]-a[0],b[1]-a[1]):Math.atan2(target[0]-x,target[2]-z);
  return{x,y:layout.floorOffset,z,yaw,headYaw:yaw,moving,speed,acceleration:q>=1?0:travelAcceleration(q)*length/duration**2,lean:Math.min(.045,speed*.16),headCompensation:0,phase,station:layout.stations[stationIndex],segment:i,cycle,action:(moving?(i>=layout.durations.length/2?'RETURN':'GO_TO_STATION'):'ANALYZE_PANEL') as AgentVisualAction};
 }
 throw new Error('Invalid completion Room route');
}
