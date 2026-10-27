import type {Navigation,ArcadiaContext} from '../core/types';
export interface DismissEntry {priority:number;group?:string;canClose?:()=>boolean;close:()=>void;inside?:(target:Element)=>boolean;stamp?:()=>unknown}
export class DismissStack {register(entry:DismissEntry):()=>void;top():DismissEntry|undefined;dismissTop():boolean}
interface Frame {navigation:Navigation;context:ArcadiaContext;selectedAgentId?:string}
export function closeSurfaceFrame(current:Frame,history:Frame[]):{frame:Frame;history:Frame[]};
