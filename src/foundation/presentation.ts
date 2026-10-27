import {useSyncExternalStore} from 'react';
import {parsePreferences} from './preferences';
import type {PresentationPreferences} from './preferences';
const key='arcadia.presentation.v1';
let prefs:PresentationPreferences;
let storageError=false;
try {prefs=parsePreferences(JSON.parse(localStorage.getItem(key)||'null'));}catch {prefs=parsePreferences(null);storageError=true;}
let snapshot={...prefs,storageError};
const listeners=new Set<()=>void>();
export function usePresentation(){return useSyncExternalStore(fn=>{listeners.add(fn);return()=>listeners.delete(fn);},()=>snapshot);}
export function setPresentation(patch:Partial<PresentationPreferences>){const next=parsePreferences({...snapshot,...patch});let storageError=false;try{localStorage.setItem(key,JSON.stringify(next));}catch{storageError=true;}snapshot={...next,storageError};listeners.forEach(fn=>fn());}
