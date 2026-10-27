import type{GraphSnapshot,GraphEdge}from'./types';
export function universeLayout(snapshot:GraphSnapshot):{positions:Record<string,[number,number,number]>;selectableIds:string[];links:GraphEdge[]};
export function universeBackdrop():{positions:Float32Array};
export function constellationDust(snapshot:GraphSnapshot,positions:Record<string,[number,number,number]>):Float32Array;
export function travelPosition(position:number[],direction:number[],distance:number):[number,number,number];
