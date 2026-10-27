export function worldActors<T extends {id:string;roomId?:string;status?:string;embodimentEnabled?:boolean;actorKey?:string}>(agents:T[],persistent:boolean):T[];
export class ActorRegistry{claim(id:string,owner:string):boolean;release(id:string,owner:string):void;}
