export interface NavigationGrid {size:number;cell:number;half:number;blocked:Uint8Array;cost:Float32Array;revision:string}
export interface RouteResult {status:'READY'|'NAV_NOT_READY'|'NO_PATH'|'OUT_OF_BOUNDS';points:[number,number][];revision?:string}
export function pointFree(grid:NavigationGrid|null,point:[number,number],radius?:number):boolean;
export function snapPoint(grid:NavigationGrid|null,point:[number,number],radius?:number):[number,number]|null;
export function validateSegments(grid:NavigationGrid|null,points:[number,number][],radius?:number):boolean;
export function findRoute(grid:NavigationGrid|null,from:[number,number],to:[number,number],radius?:number):RouteResult;
