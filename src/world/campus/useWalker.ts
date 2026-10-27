import {useLayoutEffect,useMemo} from 'react';
import {Walker,campusOccupancy} from './Walker';
import {createWalkerCache} from './walkerCache.mjs';
export const campusWalkers=createWalkerCache((key,radius)=>new Walker(key,radius));
export function useWalker(key:string,radius:number,mode='support'){
 const entry=useMemo(()=>campusWalkers.get(key,radius),[key,radius]),walker=entry.walker;
 useLayoutEffect(()=>{const release=campusWalkers.retain(entry,mode),unregister=campusOccupancy.register(key,()=>walker.placed?{x:walker.pos.x,z:walker.pos.z,radius:walker.radius,hasRoute:!!walker.walk}:null);return()=>{unregister();release()}},[key,walker,entry,mode]);
 return walker;
}
