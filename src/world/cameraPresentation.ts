export function cameraLimits(mode:'PANORAMA'|'FOCUS'|'ROOM'){
 return mode==='PANORAMA'?{min:12,max:84}:mode==='FOCUS'?{min:5,max:25}:{min:2.8,max:16};
}
export function panoramaEye(vessel:boolean,aspect:number):[number,number,number]{
 if(!vessel)return [0,30,40];
 const factor=Math.max(1,1.60/Math.max(1.05,aspect));
 return [0,1.5+24.5*factor,49*factor];
}
/** Campus Reino panorama looks past the plaza so the castle on the hill stays in frame. */
export const reinoPanoramaTarget:[number,number,number]=[0,1.5,-10];
/** Campus opening view: a little lower and closer than the Nave's, so the village fills the frame. */
export const reinoPanoramaEye:[number,number,number]=[0,23,33];
/** Repeated clicks on a focused Room are observation, not another navigation. */
export function shouldFocusRoom(current:{page:string;mode:string;roomId?:string},roomId:string){
 return current.page!=='home'||current.mode==='PANORAMA'||current.roomId!==roomId;
}
