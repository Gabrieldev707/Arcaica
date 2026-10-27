/** Presentation-only hysteresis. Seconds and camera samples supplied by R3F; no Core writes. */
export class TagMotion {
 private position?:readonly number[];
 private rotation?:readonly number[];
 private fov?:number;
 private movedAt=0;
 update(now:number,position:readonly number[],rotation:readonly number[],fov:number) {
  const changed=!this.position||position.some((v,i)=>Math.abs(v-this.position![i])>.0003)||rotation.some((v,i)=>Math.abs(v-this.rotation![i])>.00003)||Math.abs(fov-(this.fov??fov))>.0003;
  if(changed)this.movedAt=now;
  this.position=[...position];this.rotation=[...rotation];this.fov=fov;
  return now-this.movedAt<.24;
 }
}
