import {createLifeState} from './clock';import type {LifeState} from './types';
export type LifeEntry={life:LifeState;routeTime:number;owner:symbol|null};
const canvases=new WeakMap<object,Map<string,LifeEntry>>();
/** Canvas owns lifetime. Entries hold data only, never GL resources or timers. */
export function claimLife(canvas:object,key:string,seed:number,owner:symbol):LifeEntry{
 let entries=canvases.get(canvas);if(!entries){entries=new Map();canvases.set(canvas,entries);}let entry=entries.get(key);
 if(entry?.owner&&entry.owner!==owner)throw Error(`Character life already owned: ${key}`);
 if(!entry){entry={life:createLifeState(seed),routeTime:0,owner:null};entries.set(key,entry);}entry.owner=owner;return entry;
}
export function releaseLife(canvas:object,key:string,owner:symbol):void{const entry=canvases.get(canvas)?.get(key);if(entry?.owner===owner)entry.owner=null;}
export function pruneLife(canvas:object,remainingKeys:ReadonlySet<string>):void{const entries=canvases.get(canvas);if(!entries)return;for(const key of entries.keys())if(!remainingKeys.has(key))entries.delete(key);}

export function readLifeEntry(canvas:object,key:string):LifeEntry|undefined{return canvases.get(canvas)?.get(key);}
