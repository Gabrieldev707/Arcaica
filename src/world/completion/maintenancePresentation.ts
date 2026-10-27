import {travelEase} from '../commandPresentation';
/** Inspection choreography only; phase comes from the existing physical arm. */
export function completionMaintenanceSample(time:number,armPhase:string){
 const t=((time%40)+40)%40;
 const u=t<4?0:t<10?travelEase((t-4)/6):t<30?1:t<36?1-travelEase((t-30)/6):0;
 const gesture=t>=24&&t<29&&armPhase==='INSPECT'?'TOOL':u>.99?'OBSERVE':'REST';
 return {offset:[.32*u,0,-.22*u] as [number,number,number],yaw:-.12+.32*u,gazeTarget:[-1.10,1.0,-.48] as [number,number,number],gesture};
}
