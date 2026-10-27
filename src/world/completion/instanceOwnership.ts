/** Releases per-instance GPU state; geometry and calibrated material remain borrowed. */
export function setOwnedInstance<T extends {dispose():void}>(holder:{current:T|null},next:T|null){
 if(holder.current===next)return;
 holder.current?.dispose();
 holder.current=next;
}
