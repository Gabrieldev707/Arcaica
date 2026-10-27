import type {AmbientMask,LifeFrame} from './worldLifePresentation';
export type CompletionQA={setMask(patch:Partial<AmbientMask>):void;getSnapshot():LifeFrame;resetSessionForMeasurement(seed:number):void;setActorVisibility?(key:string,visible:boolean):void;getLifeSnapshot?():unknown};
declare global{interface Window{__ARCADIA_COMPLETION_QA__?:CompletionQA;}}
let illustrativeFrame:LifeFrame|null=null;
export function publishIllustrativeFrame(frame:LifeFrame|null){illustrativeFrame=frame;}
/** Only gates decorative sweeps; operational pixels/state remain untouched. */
export function completionDisplayEnabled(roomId:string){if(!illustrativeFrame)return true;if(!illustrativeFrame.displayEffects)return false;const offset=Array.from(roomId).reduce((n,c)=>n+c.charCodeAt(0),0)%19;return(illustrativeFrame.time+offset)%19<8;}
export function installCompletionQA(bridge:CompletionQA){if(!import.meta.env.DEV)return()=>{};window.__ARCADIA_COMPLETION_QA__=bridge;return()=>{if(window.__ARCADIA_COMPLETION_QA__===bridge)delete window.__ARCADIA_COMPLETION_QA__;};}
