import {Vector3} from 'three';
import {navFree,navReadyRoute,navRevision,navSegments,navSnap,reinoNavReady} from './reinoNav';
import {createOccupancy} from './movementPolicy.mjs';
export const campusOccupancy=createOccupancy();
type P=[number,number,number];
type Walk={pts:Vector3[];lengths:number[];total:number;d:number;revision?:string};
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
function rounded(points:[number,number][]):[number,number][]{
 if(points.length<3)return points;const out:[number,number][]=[points[0]];
 for(let i=0;i<points.length-1;i++){const[a,b]=[points[i],points[i+1]];if(i>0)out.push([a[0]*.75+b[0]*.25,a[1]*.75+b[1]*.25]);if(i<points.length-2)out.push([a[0]*.25+b[0]*.75,a[1]*.25+b[1]*.75])}out.push(points.at(-1)!);return out;
}
function pointAt(w:Walk,d:number,out:Vector3){let i=1;while(i<w.lengths.length-1&&w.lengths[i]<d)i++;const u=(d-w.lengths[i-1])/Math.max(1e-6,w.lengths[i]-w.lengths[i-1]);return out.lerpVectors(w.pts[i-1],w.pts[i],Math.max(0,Math.min(1,u)))}
/** Pure presentation movement. Route failure never grants permission to cross scenery. */
export class Walker{
 pos=new Vector3();yaw=0;speed=0;accel=0;walk:Walk|null=null;placed=false;
 status:'WAITING'|'NAV_NOT_READY'|'NO_PATH'|'OUT_OF_BOUNDS'|'MOVING'='WAITING';
 private checkedRevision:string|undefined;private look=new Vector3();private ahead=new Vector3();private candidate=new Vector3();private yieldCooldown=0;private yielding=false;private placementWait=0;
 constructor(readonly actorKey='',public radius=.25){}
 place(at:P,yaw=0){
  if(this.placed)return true;if(!reinoNavReady()||this.placementWait>0)return false;
  for(let ring=0;ring<4;ring++)for(let k=0;k<(ring?8:1);k++){
   const a=k*Math.PI/4,[x,z]=navSnap(at[0]+Math.cos(a)*ring*(this.radius*2+.2),at[2]+Math.sin(a)*ring*(this.radius*2+.2),this.radius);
   if(navFree(x,z,this.radius)&&!campusOccupancy.blocker(this.actorKey,[x,z],[x,z],this.radius)){this.pos.set(x,0,z);this.yaw=yaw;this.placed=true;return true}
  }this.placementWait=.5;this.status='WAITING';return false;
 }
 go(to:P){
  const route=navReadyRoute([this.pos.x,this.pos.z],[to[0],to[2]],this.radius);
  if(route.status!=='READY'){this.walk=null;this.speed=0;this.status=route.status;return this.status}
  // A blocked spawn may be repaired once at map availability; never teleport an established walker.
  if(Math.hypot(route.points[0][0]-this.pos.x,route.points[0][1]-this.pos.z)>.001){this.walk=null;this.speed=0;this.status='NO_PATH';return this.status}
  const curve=rounded(route.points),safe=navSegments(curve,this.radius)?curve:route.points,pts=safe.map(([x,z])=>new Vector3(x,0,z)),lengths=[0];
  for(let i=1;i<pts.length;i++)lengths.push(lengths[i-1]+pts[i].distanceTo(pts[i-1]));
  this.walk={pts,lengths,total:lengths.at(-1)!,d:0,revision:route.revision};this.status='MOVING';return this.status;
 }
 get arrived(){return !this.walk}
 step(delta:number,live:boolean,idleYaw?:number){
  const dt=Math.max(0,Math.min(Number.isFinite(delta)?delta:0,.1)),before=this.speed;this.yieldCooldown=Math.max(0,this.yieldCooldown-dt);this.placementWait=Math.max(0,this.placementWait-dt);
  if(!reinoNavReady()){this.walk=null;this.speed=0;this.accel=0;this.status='NAV_NOT_READY';return}
  if(!this.placed){this.walk=null;this.speed=0;this.status='WAITING';return}
  const revision=navRevision();if(this.checkedRevision!==revision){
   const initial=this.checkedRevision===undefined;this.checkedRevision=revision;
   if(!navFree(this.pos.x,this.pos.z,this.radius)){
    if(initial){const[x,z]=navSnap(this.pos.x,this.pos.z,this.radius);if(navFree(x,z,this.radius))this.pos.set(x,0,z)}
    if(!navFree(this.pos.x,this.pos.z,this.radius)){this.walk=null;this.speed=0;this.status='NO_PATH';return}
   }
   if(this.walk&&this.walk.revision!==revision){this.walk=null;this.speed=0;this.status='WAITING'}
  }
  if(!live){this.speed=0;this.accel=0;this.status='WAITING';return}
  const w=this.walk;
  if(w){
   if(w.total<.03){this.walk=null;this.speed=0;this.status='WAITING';return}
   pointAt(w,Math.min(w.total,w.d+.45),this.look);const want=Math.atan2(this.look.x-this.pos.x,this.look.z-this.pos.z),err=wrap(want-this.yaw);
   this.yaw+=Math.max(-2.6*dt,Math.min(2.6*dt,err));pointAt(w,Math.min(w.total,w.d+1.4),this.ahead);
   const bend=Math.abs(wrap(Math.atan2(this.ahead.x-this.look.x,this.ahead.z-this.look.z)-want)),left=w.total-w.d;
   const target=Math.abs(err)>1?0:.9*Math.min(1,left/1.1+.15)*(1-Math.min(.6,bend*.45))*(1-Math.abs(err)*.55);
   this.speed+=Math.max(-.9*dt*1.6,Math.min(.9*dt,target-this.speed));
   // Stop a frame exactly at a polyline corner; a chord across two safe segments can cut a wall.
   const nextCorner=w.lengths.find(length=>length>w.d+1e-6)??w.total;
   const distance=Math.min(w.total,w.d+this.speed*dt,nextCorner);pointAt(w,distance,this.candidate);
   if(!navSegments([[this.pos.x,this.pos.z],[this.candidate.x,this.candidate.z]],this.radius)){this.walk=null;this.speed=0;this.status='NO_PATH';return}
   const blocker=campusOccupancy.blocker(this.actorKey,[this.pos.x,this.pos.z],[this.candidate.x,this.candidate.z]);
   if(blocker){
    this.speed=0;this.accel=0;this.status='WAITING';
    if(!this.yielding&&this.yieldCooldown===0&&(blocker.stationary||campusOccupancy.shouldYield(this.actorKey,blocker.key))){
     const dx=this.look.x-this.pos.x,dz=this.look.z-this.pos.z,l=Math.hypot(dx,dz)||1;
     for(const sign of [1,-1]){const side:[number,number]=[this.pos.x+sign*dz/l*(this.radius*2+.2),this.pos.z-sign*dx/l*(this.radius*2+.2)];
      if(navSegments([[this.pos.x,this.pos.z],side],this.radius)&&!campusOccupancy.blocker(this.actorKey,[this.pos.x,this.pos.z],side)){
       if(this.go([side[0],0,side[1]])==='MOVING')this.yielding=true;break;
      }
     }this.yieldCooldown=1.5;
    }return;
   }
   w.d=distance;this.pos.copy(this.candidate);this.status='MOVING';
   if(w.total-w.d<.03){this.walk=null;this.speed=0;this.status='WAITING';this.yielding=false}
  }else{this.speed=0;if(idleYaw!==undefined){const err=wrap(idleYaw-this.yaw);this.yaw+=Math.max(-2.6*.6*dt,Math.min(2.6*.6*dt,err))}}
  this.accel=(this.speed-before)/Math.max(dt,1e-3);
 }
}
