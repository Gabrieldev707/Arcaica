import type {GraphSnapshot,GraphEdge} from './types';
export function layoutGraph(snapshot:GraphSnapshot):{positions:Record<string,[number,number,number]>;links:GraphEdge[];selectableIds:string[]};
export function graphTopology(snapshot:GraphSnapshot):string;
export function ambientNetwork():{positions:Float32Array;segments:Float32Array;progress:Float32Array;edgeIndex:Float32Array};
