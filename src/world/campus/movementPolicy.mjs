/** Local visual occupancy only. Stable priority never changes backend Presence. */
export function createOccupancy(){
 const actors=new Map();
 return{get size(){return actors.size},register(key,read){if(!key||actors.size>=512||actors.has(key))throw Error('Invalid occupancy registration');actors.set(key,read);return()=>{if(actors.get(key)===read)actors.delete(key)}},
  shouldYield:(key,other)=>key>other,
  blocker(key,from,to,radius){const own=actors.get(key)?.()??(Number.isFinite(radius)?{radius}:null);if(!own)return null;const dx=to[0]-from[0],dz=to[1]-from[1],length=dx*dx+dz*dz;let found=null;
   for(const[k,read]of actors){if(k===key)continue;const p=read();if(!p)continue;const u=length?Math.max(0,Math.min(1,((p.x-from[0])*dx+(p.z-from[1])*dz)/length)):0;
    if(Math.hypot(p.x-from[0]-u*dx,p.z-from[1]-u*dz)<own.radius+p.radius+.05){
     // An already overlapping initial placement may separate, never move deeper into the other body.
     if(Math.hypot(to[0]-p.x,to[1]-p.z)>Math.hypot(from[0]-p.x,from[1]-p.z)+1e-6)continue;
     if(!found||k<found.key)found={key:k,x:p.x,z:p.z,stationary:p.hasRoute===false};
    }
   }return found;
  }};
}
/** Conservative air volume derived from scenery boxes. No descent through roofs. */
export function flightHeight([x,y,z],boxes,radius=.7){
 if(![x,y,z,radius].every(Number.isFinite)||radius<0||Math.abs(x)+radius>=46||Math.abs(z)+radius>=46)return null;
 let height=Math.max(4,y);for(const box of boxes)if(x+radius>=box.min[0]&&x-radius<=box.max[0]&&z+radius>=box.min[2]&&z-radius<=box.max[2])height=Math.max(height,box.max[1]+radius);
 return height+radius<=22?height:null;
}
