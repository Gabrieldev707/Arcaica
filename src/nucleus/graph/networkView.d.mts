import type {GraphSnapshot} from './types';
export function navigationSignal(snapshot:GraphSnapshot,from:string|undefined,to:string):{ids:string[];edgeIds:string[]};
export function searchGraphTarget(hit:{id:string;type:string},snapshot:GraphSnapshot):string|undefined;
