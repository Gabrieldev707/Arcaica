import {travelEase,travelSpeed,travelAcceleration} from './commandPresentation';

/** Ephemeral choreography for existing idle Agents, not a Core room transfer. */
export const circulationIds=['agent-4'] as const;
// Iris remains inside Command; Miro keeps the same approved habitat lane.
export const circulationLanes={'agent-4':1} as const;
export const circulationInnerRadius=16.30,circulationGalleryRadius=23.42;
export function circulationSample(lane:number,time:number){
 const a=lane===0?.72:3.86,b=lane===0?2.42:5.56;
 const segments=[{from:circulationInnerRadius,to:circulationGalleryRadius,angle:a,duration:12},
  {from:a,to:b,radius:circulationGalleryRadius,duration:38},
  {from:circulationGalleryRadius,to:circulationInnerRadius,angle:b,duration:12},
  {from:b,to:a,radius:circulationInnerRadius,duration:28}];
 const pause=1.6,cycle=segments.reduce((sum,s)=>sum+s.duration+pause,0);let t=((time%cycle)+cycle)%cycle;if(cycle-t<1e-8)t=0;
 for(const [index,s] of segments.entries()){
  const duration=s.duration+pause;if(t>=duration){t-=duration;continue;}
  const u=Math.max(0,Math.min(1,(t-pause/2)/s.duration)),e=travelEase(u),direction=Math.sign(s.to-s.from);
  const radius='radius'in s?s.radius!:s.from+(s.to-s.from)*e,angle='angle'in s?s.angle!:s.from+(s.to-s.from)*e;
  const distance='radius'in s?radius*Math.abs(s.to-s.from):Math.abs(s.to-s.from);
  const yaw='radius'in s?angle+direction*Math.PI/2:angle+(direction<0?Math.PI:0);
  return {x:Math.sin(angle)*radius,z:Math.cos(angle)*radius,yaw,headYaw:yaw,speed:travelSpeed(u)*distance/s.duration,acceleration:travelAcceleration(u)*distance/s.duration**2,cycle,segment:index,moving:u>0&&u<1};
 }
 throw new Error('Invalid circulation segment');
}

/** Door sensor volume in metres. Altitude and lane matter, not a large sphere. */
export function doorwayProximity(p:{x:number;y:number;z:number},door:{x:number;z:number;angle:number},open:boolean){
 const dx=p.x-door.x,dz=p.z-door.z;
 const along=dx*Math.sin(door.angle)+dz*Math.cos(door.angle);
 const across=dx*Math.cos(door.angle)-dz*Math.sin(door.angle);
 return p.y>=-.1&&p.y<2.8&&Math.abs(across)<1.9&&Math.abs(along)<(open?2.5:2.2);
}
