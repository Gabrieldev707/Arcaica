/** Ephemeral gesture classification; cannot change any operational state. */
export function pointerTravel(start:{x:number;y:number},end:{x:number;y:number}){return Math.hypot(end.x-start.x,end.y-start.y);}
export function allowMissedClick(gesture:{travel:number;releasedAt:number;wheelAt:number},now:number){return !(gesture.travel>3&&now-gesture.releasedAt<350)&&now-gesture.wheelAt>200;}
