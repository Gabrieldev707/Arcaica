import {useSyncExternalStore} from 'react';
export type AgentVariant='CANONICAL'|'GITHUB'|'DRONE';
export type AgentFace='DEFAULT'|'HAPPY'|'FOCUSED';
export type AgentAccessory='NONE'|'SENSOR'|'BADGE';
export type AgentFinish='MATTE'|'SATIN'|'GLOSSY'|'METALLIC';
export interface AgentAppearance {name:string;shell:string;accent:string;led:string;finish:AgentFinish;face:AgentFace;accessory:AgentAccessory;variant:AgentVariant}
/** Presentation dimensions/materials only; never an Agent/role in Core. */
export const agentVariantProfiles={
 CANONICAL:{previewScale:6.3,roughness:.29,metalness:.015,hardware:'NONE'},
 GITHUB:{previewScale:6.3,roughness:.27,metalness:.07,hardware:'REPOSITORY'},
 DRONE:{previewScale:5.35,roughness:.28,metalness:.26,hardware:'OPTICS'},
} as const;
export const agentPresets:Record<string,AgentAppearance>={
 Arcádia:{name:'',shell:'#eef1f4',accent:'#35baff',led:'#28c8ff',finish:'SATIN',face:'DEFAULT',accessory:'NONE',variant:'CANONICAL'},
 Pesquisa:{name:'',shell:'#dae4ed',accent:'#a899ff',led:'#b4a1ff',finish:'MATTE',face:'FOCUSED',accessory:'SENSOR',variant:'CANONICAL'},
 'GitHub Bot':{name:'',shell:'#e1e5e9',accent:'#8da1b1',led:'#5fddbe',finish:'SATIN',face:'FOCUSED',accessory:'BADGE',variant:'GITHUB'},
 Drone:{name:'',shell:'#9caeba',accent:'#38c4ff',led:'#35ceff',finish:'METALLIC',face:'DEFAULT',accessory:'SENSOR',variant:'DRONE'},
};
export function parseAppearance(input:unknown):AgentAppearance{
 const v=input&&typeof input==='object'?input as Partial<AgentAppearance>:{};
 const color=(x:unknown,fallback:string)=>typeof x==='string'&&/^#[\da-f]{6}$/i.test(x)?x:fallback;
 return {name:typeof v.name==='string'?v.name.trim().slice(0,120):'',shell:color(v.shell,'#eef1f4'),accent:color(v.accent,'#35baff'),led:color(v.led,'#28c8ff'),finish:['MATTE','SATIN','GLOSSY','METALLIC'].includes(v.finish||'')?v.finish!:'SATIN',face:['DEFAULT','HAPPY','FOCUSED'].includes(v.face||'')?v.face!:'DEFAULT',accessory:['NONE','SENSOR','BADGE'].includes(v.accessory||'')?v.accessory!:'NONE',variant:['CANONICAL','GITHUB','DRONE'].includes(v.variant||'')?v.variant!:'CANONICAL'};
}
const key='arcadia.agent-appearance.v1';
let saved:Record<string,AgentAppearance>={};
let mockSavedLoaded=false;
function loadMockSaved(){if(mockSavedLoaded)return;mockSavedLoaded=true;try{const v=JSON.parse(localStorage.getItem(key)||'{}');if(v&&typeof v==='object')for(const [id,a] of Object.entries(v))if(/^agent-\d+$/.test(id))saved[id]=parseAppearance(a);}catch{/* Optional cosmetic preferences never prevent startup. */}}
let snapshot={selectedId:'agent-0',draft:parseAppearance(saved['agent-0']),saved,storageError:false,revision:0};
const listeners=new Set<()=>void>();
export function useAgentAppearance(){return useSyncExternalStore(fn=>{listeners.add(fn);return()=>listeners.delete(fn);},()=>snapshot);}
function publish(){listeners.forEach(fn=>fn());}
export const appearanceActions={
 syncBackend(values: {id:string;name:string;shellColor:string;accentColor:string;ledColor:string;finish:AgentFinish;expressionPreset:AgentFace;accessory:AgentAccessory;variant:AgentVariant}[]){const next:Record<string,AgentAppearance>={};for(const a of values)next[a.id]=parseAppearance({name:a.name,shell:a.shellColor,accent:a.accentColor,led:a.ledColor,finish:a.finish,face:a.expressionPreset,accessory:a.accessory,variant:a.variant});snapshot={...snapshot,saved:next};publish();},
 select(id:string,shell:string,accent:string){if(/^agent-\d+$/.test(id))loadMockSaved();snapshot={...snapshot,selectedId:id,draft:saved[id]||parseAppearance({shell,accent,led:accent})};publish();},
 loadBackend(id:string,appearance:AgentAppearance){snapshot={...snapshot,selectedId:id,draft:parseAppearance(appearance)};publish();},
 edit(patch:Partial<AgentAppearance>){snapshot={...snapshot,draft:parseAppearance({...snapshot.draft,...patch})};publish();},
 preset(name:string){if(agentPresets[name]){snapshot={...snapshot,draft:{...agentPresets[name],name:snapshot.draft.name}};publish();}},
 save(){if(!/^agent-\d+$/.test(snapshot.selectedId))return;saved={...snapshot.saved,[snapshot.selectedId]:{...snapshot.draft}};let storageError=false;try{localStorage.setItem(key,JSON.stringify(saved));}catch{storageError=true;}snapshot={...snapshot,saved,storageError,revision:snapshot.revision+1};publish();},
 reset(shell:string,accent:string){snapshot={...snapshot,draft:parseAppearance({shell,accent,led:accent})};publish();},
};
