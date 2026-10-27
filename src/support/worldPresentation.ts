import type {SupportKind} from './contracts';
const ease=(x:number)=>{const t=Math.max(0,Math.min(1,x));return Math.max(0,Math.min(1,t*t*t*(10+t*(-15+6*t))));};
export const supportPatrolCycle={DRONE:97,MAINTENANCE:24} as const;
/** Render-only routes in cleared circulation, never a Core location transfer. */
export function supportPatrolPose(kind:SupportKind,seconds:number){
 if(kind==='DRONE'){
  const points=[[-3,5.8,-8.5],[6,5.6,-4],[10.75,5.2,12.26],[10.75,1.55,12.26],[13.63,1.55,15.53],[10.75,1.55,12.26],[10.75,5.2,12.26],[-3,5.8,-8.5]];
  const durations=[17,22,8,10,10,8,22],cycle=supportPatrolCycle.DRONE;let t=((seconds%cycle)+cycle)%cycle;
  for(let i=0;i<durations.length;i++){const d=durations[i];if(t>d){t-=d;continue;}const a=points[i],b=points[i+1],travel=d-2,q=Math.max(0,Math.min(1,t/travel)),u=ease(q);const length=Math.hypot(...b.map((v,j)=>v-a[j]));const speed=q>=1?0:30*q*q*(1-q)*(1-q)*length/travel;return {position:a.map((v,j)=>Math.max(Math.min(v,b[j]),Math.min(Math.max(v,b[j]),v+(b[j]-v)*u))) as [number,number,number],yaw:Math.atan2(b[0]-a[0],b[2]-a[2]),segment:i,speed,phase:t>=travel?'OBSERVE':'MOVE'};}
 }
 // Maintenance remains inside the existing cleared technical aisle.
 const t=((seconds%24)+24)%24;
 // From the existing Workshop anchor (-1.5, 1.3) along the front apron.
 // Arrival (-.4,1.05) stays >.35m from the bench and its corner.
 const move=t>=2&&t<8,returning=t>=16&&t<22,q=move?(t-2)/6:returning?(t-16)/6:0;
 const u=move?ease(q):returning?1-ease(q):t>=8&&t<16?1:0;
 const speed=move||returning?30*q*q*(1-q)*(1-q)*Math.hypot(1.1,.25)/6:0;
 const travelYaw=Math.atan2(returning?-1.1:1.1,returning?.25:-.25),stationYaw=.42;
 const phase=t<2?'IDLE':move?'MOVE':t<10?'SETTLE':t<16?'INSPECT':returning?'RETURN':'IDLE';
 const yaw=phase==='SETTLE'?travelYaw+Math.atan2(Math.sin(stationYaw-travelYaw),Math.cos(stationYaw-travelYaw))*ease((t-8)/2):phase==='INSPECT'?stationYaw:travelYaw;
 return {position:[1.1*u,0,-.25*u] as [number,number,number],yaw,segment:returning?1:0,speed,phase};
}
