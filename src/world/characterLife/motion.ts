import type {MotionState,Vec3,Drive} from './types';
/** Measure effective displacement after route/yield, not requested route speed. */
export function updateMotion(out:MotionState,position:Readonly<Vec3>,delta:number,moving:boolean):void{
 if(!Number.isFinite(delta)||delta<=0||position.some(v=>!Number.isFinite(v)))return;
 const dt=Math.min(delta,.1),length=Math.hypot(position[0]-out.previous[0],position[1]-out.previous[1],position[2]-out.previous[2]);
 const next=out.initialized&&moving?length/dt:0;
 const f=1-Math.exp(-dt*6);out.acceleration=out.initialized?(next-out.speed)/dt:0;out.speed+=(next-out.speed)*f;
 if(out.initialized)out.distance+=length;
 out.previous[0]=position[0];out.previous[1]=position[1];out.previous[2]=position[2];out.initialized=true;
}
export function deriveDrive(out:Drive,motion:MotionState,maxSpeed:number,floorDistance:number):void{
 const speed=Math.min(1,Math.max(0,motion.speed/Math.max(.01,maxSpeed))),accelerating=Math.min(.12,Math.max(0,motion.acceleration)*.015);
 out.value=Math.min(1,.32+speed*.56+accelerating);
 out.length=Math.min(.035+out.value*.10,Math.max(0,floorDistance)*.88);
 out.alpha=.19+out.value*.14;
}
