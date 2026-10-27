import {useSyncExternalStore} from 'react';
import {parseSupportAppearance,supportAppearanceKey} from './appearanceModel.mjs';
import type {SupportAppearance} from './appearanceModel.mjs';
const storageKey='arcadia.support-cosmetics.v1';
let snapshot:{values:Record<string,SupportAppearance>;storageError:boolean}={values:{},storageError:false};
try{
 const saved=JSON.parse(localStorage.getItem(storageKey)||'{}');
 if(saved&&typeof saved==='object')for(const [key,value]of Object.entries(saved))if(supportAppearanceKey(key))snapshot.values[key]=parseSupportAppearance(value);
}catch{snapshot={values:{},storageError:true}}
const listeners=new Set<()=>void>();
export function useSupportAppearance(){return useSyncExternalStore(callback=>{listeners.add(callback);return()=>listeners.delete(callback)},()=>snapshot)}
function persist(values:Record<string,SupportAppearance>){
 let storageError=false;try{localStorage.setItem(storageKey,JSON.stringify(values))}catch{storageError=true}
 snapshot={values,storageError};listeners.forEach(callback=>callback());
}
export const supportAppearanceActions={
 set(id:string,patch:SupportAppearance){if(!supportAppearanceKey(id))return;persist({...snapshot.values,[id]:parseSupportAppearance({...snapshot.values[id],...patch})})},
 reset(id:string){if(!supportAppearanceKey(id))return;const values={...snapshot.values};delete values[id];persist(values)},
};
