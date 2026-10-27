const fields=s=>({...s,worldRenderEnabled:!s.open,cortexRenderEnabled:s.open&&(s.phase==='CORTEX'||s.handoff===true),worldPresentationVisible:!s.open||(s.phase==='EXITING_WORLD'&&!s.handoff)});
export function initialTransition(open=false,reduced=false){return fields({open,reduced,phase:open?'CORTEX':'WORLD',startedAt:0,handoff:open})}
export function transition(state,event,now){
 if(event.type==='REDUCED'){const next={...state,reduced:event.value};return fields(event.value&&next.open?{...next,phase:'CORTEX',handoff:true}:next)}
 if(event.type==='CLOSE')return fields({...state,open:false,phase:'WORLD',handoff:false});
 if(event.type==='OPEN'&&!state.open)return fields({...state,open:true,startedAt:now,handoff:state.reduced,phase:state.reduced?'CORTEX':'EXITING_WORLD'});
 return fields(state);
}
export function tick(state,now){if(state.phase!=='EXITING_WORLD')return fields(state);const elapsed=now-state.startedAt;return fields({...state,handoff:elapsed>=200,phase:elapsed>=400?'CORTEX':'EXITING_WORLD'})}
