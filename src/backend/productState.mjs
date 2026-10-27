const transitions={IDLE:{edit:'DIRTY'},DIRTY:{edit:'DIRTY',validate:'VALIDATING'},VALIDATING:{submit:'SAVING',failure:'ERROR'},SAVING:{success:'SAVED',failure:'ERROR'},SAVED:{edit:'DIRTY'},ERROR:{edit:'DIRTY',validate:'VALIDATING'}};
export function formState(state,event){const next=transitions[state]?.[event];if(!next)throw new Error('Invalid form transition');return next;}
export class RequestEpoch{constructor(){this.value=0;}begin(){return ++this.value;}current(value){return this.value===value;}}
