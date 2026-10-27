import type {GraphRequest,GraphSnapshot} from './types';
export interface GraphQueryState {snapshot?:GraphSnapshot;loading:boolean;error?:string;requestKey?:string}
export function stateForRequest(state:GraphQueryState,request:GraphRequest):GraphQueryState;
export function graphChangeMode(channel:string,payload:unknown):'REFRESH'|'INVALIDATE';
export function prepareGraphWatch(subscribe:(channel:string,changed:()=>void)=>Promise<()=>void>,channels:string[],changed:()=>void):Promise<()=>void>;
export function createGraphQuery(fetcher:(request:GraphRequest)=>Promise<GraphSnapshot>):{
 readonly snapshot:GraphSnapshot|undefined;getState():GraphQueryState;subscribe(fn:()=>void):()=>void;
 invalidate():void;fail(request:GraphRequest):void;dispose():void;load(request:GraphRequest):Promise<void>;
 refresh(request:GraphRequest):Promise<void>;
};
