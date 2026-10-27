export interface BodyPose{x:number;z:number;radius:number;hasRoute?:boolean}
export interface Occupancy{readonly size:number;register(key:string,read:()=>BodyPose|null):()=>void;shouldYield(key:string,other:string):boolean;blocker(key:string,from:[number,number],to:[number,number],radius?:number):{key:string;x:number;z:number;stationary:boolean}|null}
export function createOccupancy():Occupancy;
export function flightHeight(point:[number,number,number],boxes:{min:number[];max:number[]}[],radius?:number):number|null;
