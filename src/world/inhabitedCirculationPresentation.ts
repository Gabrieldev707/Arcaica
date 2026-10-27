import {circulationSample} from './circulationPresentation';
import {travelEase,travelSpeed,travelAcceleration} from './commandPresentation';
import {completionRoomSample} from './completion/roomPresentation';
type Point=[number,number];
const lab:Point=[8.827619,-6.811435],command:Point=[-8.827619,-6.811435];
const outside:Point=[Math.sin(.72)*16.3,Math.cos(.72)*16.3];
const labDoor:Point=[lab[0]-.5,lab[1]+2.85],labEntry:Point=[lab[0]-.5,lab[1]+2.2];
const commandDoor:Point=[command[0]-.18,command[1]+3.85],commandEntry:Point=[command[0]-.18,command[1]+2.84];
const studio:Point=[10.516353,3.705243],studioOutside:Point=[Math.sin(3.86)*16.3,Math.cos(3.86)*16.3];
const studioCycle=completionRoomSample('STUDIO',0,0).cycle,studioWindow=studioCycle*2+4;
const studioEntry:Point=[studio[0]-.25,studio[1]+2.2],studioDoor:Point=[studio[0]-.25,studio[1]+2.85];
const studioWaypoints:Point[]=[studioOutside,[-4.8,-10.2],[4.8,-10.2],[4.8,7.7],studioDoor,studioEntry];
const studioDurations=[8,12,24,10,2];
/** Miro's existing single circulating body visits its assigned creative Room.
 * This is presentation occupation, never a room transfer or duplicated Agent. */
function studioVisit(time:number,galleryCycle:number){
 const transit=studioDurations.reduce((sum,d)=>sum+d,0),cycle=galleryCycle+transit*2+studioWindow;let phase=((time%cycle)+cycle)%cycle;
 if(phase<galleryCycle)return{...circulationSample(1,phase),cycle,visualPhase:'ACCESS_CIRCULATION',station:null};phase-=galleryCycle;
 if(phase>=transit&&phase<transit+studioWindow){const s=completionRoomSample('STUDIO',0,Math.min(phase-transit,studioCycle*2));return{...s,x:s.x+studio[0],z:s.z+studio[1],cycle,visualPhase:'STUDIO'};}
 const returning=phase>=transit+studioWindow;if(returning)phase-=transit+studioWindow;
 const points=returning?[...studioWaypoints].reverse():studioWaypoints,durations=returning?[...studioDurations].reverse():studioDurations;
 for(let i=0;i<durations.length;i++){if(phase>=durations[i]){phase-=durations[i];continue;}const a=points[i],b=points[i+1],q=phase/durations[i],u=travelEase(q),dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz),yaw=Math.atan2(dx,dz);return{x:a[0]+dx*u,z:a[1]+dz*u,yaw,headYaw:yaw,speed:travelSpeed(q)*length/durations[i],acceleration:travelAcceleration(q)*length/durations[i]**2,cycle,segment:i,moving:q>0&&q<1,visualPhase:returning?'STUDIO_RETURN':'STUDIO_ACCESS',station:null};}
 throw new Error('Invalid Studio visitation phase');
}
type Leg={from:Point;to:Point;duration:number;phase:string}|{room:'LAB'|'COMMAND';origin:Point;duration:number};
const legs:Leg[]=[
 {from:outside,to:[7.2,9.3],duration:6,phase:'APPROACH'},
 {from:[7.2,9.3],to:[4.7,6.2],duration:6,phase:'APPROACH'},
 {from:[4.7,6.2],to:[4.7,-2.8],duration:12,phase:'APPROACH'},
 {from:[4.7,-2.8],to:labDoor,duration:7,phase:'LAB_ACCESS'},
 {from:labDoor,to:labEntry,duration:2,phase:'LAB_ACCESS'},
 {room:'LAB',origin:lab,duration:40},
 {from:labEntry,to:labDoor,duration:2,phase:'LAB_ACCESS'},
 {from:labDoor,to:[4.7,-3.9],duration:7,phase:'CONNECTING_AISLE'},
 {from:[4.7,-3.9],to:[-4.7,-3.9],duration:12,phase:'CONNECTING_AISLE'},
 {from:[-4.7,-3.9],to:commandDoor,duration:7,phase:'COMMAND_ACCESS'},
 {from:commandDoor,to:commandEntry,duration:4,phase:'COMMAND_ACCESS'},
 {room:'COMMAND',origin:command,duration:completionRoomSample('COMMAND',0,0).cycle+4},
 {from:commandEntry,to:commandDoor,duration:4,phase:'COMMAND_ACCESS'},
 {from:commandDoor,to:[-4.7,-3.9],duration:7,phase:'RETURN'},
 {from:[-4.7,-3.9],to:[4.7,-3.9],duration:12,phase:'RETURN'},
 {from:[4.7,-3.9],to:[4.7,6.2],duration:14,phase:'RETURN'},
 {from:[4.7,6.2],to:[7.2,9.3],duration:6,phase:'RETURN'},
 {from:[7.2,9.3],to:outside,duration:6,phase:'RETURN'},
];
/** Existing idle body's choreography; no Core room transfer or state write. */
export function inhabitedCirculationSample(lane:number,time:number){
 const galleryCycle=circulationSample(lane,0).cycle;
 if(lane!==0)return studioVisit(time,galleryCycle);
 const cycle=galleryCycle+legs.reduce((sum,s)=>sum+s.duration,0);let t=((time%cycle)+cycle)%cycle;
 if(t<galleryCycle)return {...circulationSample(lane,t),cycle,visualPhase:'ACCESS_CIRCULATION',station:null};
 t-=galleryCycle;
 for(const [index,s] of legs.entries()){
  if(t>=s.duration){t-=s.duration;continue;}
  if('room'in s){
   if(s.room==='COMMAND'){
    // Visiting observer stays in the separate front apron; the assigned Agent
    // keeps its table/operator aisle. No overlapping bodies or duplicate Agent.
    const u=Math.sin(Math.PI*t/s.duration)**2,x=-.18+.035*u,z=2.84+.015*u,station=t<s.duration/2?'STRATEGY_TABLE':'OPERATOR_STATION',target=t<s.duration/2?[0,0]:[2.45,-.32],yaw=Math.atan2(target[0]-x,target[1]-z);
    return {x:x+s.origin[0],z:z+s.origin[1],yaw,headYaw:yaw,speed:Math.abs(Math.PI/s.duration*Math.sin(2*Math.PI*t/s.duration))*.1414,acceleration:0,cycle,visualPhase:s.room,segment:index+4,moving:true,station};
   }
   // The Lab's assigned bodies occupy its right aisle. A visiting body uses
   // the left front bench/scanner aisle, including a separate entry lane.
   const points=[[-.5,2.2],[-.8,1.0],[-.85,.28],[-.85,.28],[-.8,1.0],[-.5,2.2]],durations=[6,5,6,6,7];let phase=t;
   for(let j=0;j<5;j++){if(phase>=durations[j]+2){phase-=durations[j]+2;continue;}const q=Math.min(1,phase/durations[j]),u=travelEase(q),a=points[j],b=points[j+1],dx=b[0]-a[0],dz=b[1]-a[1],x=a[0]+dx*u,z=a[1]+dz*u,moving=q<1&&Math.hypot(dx,dz)>0,target=j===1||j===2?[-.62,-.84]:[0,-.31],yaw=moving?Math.atan2(dx,dz):Math.atan2(target[0]-x,target[1]-z);return {x:x+s.origin[0],z:z+s.origin[1],yaw,headYaw:yaw,speed:q>=1?0:travelSpeed(q)*Math.hypot(dx,dz)/durations[j],acceleration:q>=1?0:travelAcceleration(q)*Math.hypot(dx,dz)/durations[j]**2,cycle,visualPhase:s.room,segment:index+4,moving,station:j===1||j===2?'SCANNER':'ANALYSIS_BENCH'};}
   throw new Error('Invalid Lab visitation phase');
  }
  const q=t/s.duration,u=travelEase(q),dx=s.to[0]-s.from[0],dz=s.to[1]-s.from[1],distance=Math.hypot(dx,dz),yaw=Math.atan2(dx,dz);
  return {x:s.from[0]+dx*u,z:s.from[1]+dz*u,yaw,headYaw:yaw,speed:travelSpeed(q)*distance/s.duration,acceleration:travelAcceleration(q)*distance/s.duration**2,cycle,segment:index+4,moving:q>0&&q<1,visualPhase:s.phase,station:null};
 }
 throw new Error('Invalid inhabited circulation phase');
}
