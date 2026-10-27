export interface ImmersiveTransition {open:boolean;reduced:boolean;phase:'WORLD'|'EXITING_WORLD'|'CORTEX';startedAt:number;handoff:boolean;worldRenderEnabled:boolean;cortexRenderEnabled:boolean;worldPresentationVisible:boolean}
export function initialTransition(open?:boolean,reduced?:boolean):ImmersiveTransition;
export function transition(state:ImmersiveTransition,event:{type:'OPEN'|'CLOSE'}|{type:'REDUCED';value:boolean},now:number):ImmersiveTransition;
export function tick(state:ImmersiveTransition,now:number):ImmersiveTransition;
