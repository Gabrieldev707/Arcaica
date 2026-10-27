export function createActivation():{
 observe(event:{kind:'QUERY_EXPLICIT'|'QUERY_COMPLETED'|'SOURCE_READ';ids:string[];at:number}):void;clear():void;
 sample(now:number,reduced?:boolean):{active:boolean;staticHighlight:boolean;ids:string[];progress:number;phase:number;expiresAt?:number};
};
