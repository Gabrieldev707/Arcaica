import {closeSurfaceFrame} from '../usability/dismissalModel.mjs';
import {RequestEpoch} from '../backend/productState.mjs';
import {appearanceActions} from '../agents/appearance';
import { useSyncExternalStore } from 'react';
import { fixtures } from './fixtures';
import {projectOfRoom,projectsOfRoom} from './projectRooms';
import type { ArcadiaContext, CoreState, Navigation, Settings } from './types';
import { CommandEngine } from '../nucleus/engine';
import { MockRuntimeAdapter } from '../nucleus/adapters';
import { MockPresenceAdapter, RoomCortexAdapter } from '../rooms/adapters';
import { RoomController } from '../rooms/controller';
import { projectPresence } from '../rooms/presence';
import type { PresenceWorldState } from '../rooms/contracts';
import { initialCommandState } from '../nucleus/fixtures';
import type { CommandState } from '../nucleus/contracts';
import {createSupportBots} from '../support/fixtures';
import {applySupportEvent} from '../support/engine';
import type {SupportEvent} from '../support/contracts';
import {arcadiaApi,isTauri,backendPages} from '../backend/arcadiaApi';
import {mapBootstrap,visualRoomId} from '../backend/mappers';
import type {BackendRoom} from '../backend/types';
const desktop=isTauri();
const emptyCore:CoreState={projects:[],rooms:[],agents:[],capabilities:[],connectors:[],goals:[],missions:[],tasks:[],findings:[],notifications:[],usage:[],conversations:[]};
const defaults: Settings = {worldTheme:'CAMPUS',uiTheme:'DARK',timeMode:'AUTO',graphics:'AUTO'};
function resolvePhase(settings:Settings): Exclude<Settings['timeMode'],'AUTO'> { if(settings.timeMode!=='AUTO')return settings.timeMode;const hour=new Date().getHours();return hour<6||hour>=18?'NIGHT':hour>=12?'AFTERNOON':'MORNING'; }
function loadSettings(): Settings { try { const saved=JSON.parse(localStorage.getItem('arcadia.settings.v1')||'null'); if(!saved)return defaults; return {worldTheme:['VESSEL','CAMPUS'].includes(saved.worldTheme)?saved.worldTheme:defaults.worldTheme,uiTheme:['LIGHT','DARK','AUTO'].includes(saved.uiTheme)?saved.uiTheme:defaults.uiTheme,timeMode:['AUTO','MORNING','AFTERNOON','NIGHT'].includes(saved.timeMode)?saved.timeMode:defaults.timeMode,graphics:['AUTO','PERFORMANCE','BALANCED','HIGH'].includes(saved.graphics)?saved.graphics:defaults.graphics,spatialReflections:saved.spatialReflections===true}; } catch { return defaults; } }
const initialSettings=loadSettings();
const initialCore=desktop?emptyCore:structuredClone(fixtures);
const emptyCommand:CommandState={planning:false,runs:[],permissions:[],scopeRules:{},events:[],artifacts:[],adapters:[],emergency:'CLEAR',budget:{unit:'SIMULATED_TOKENS',limit:0,used:0},backgroundDemo:'IDLE'};
let snapshot: {core:CoreState;command:CommandState;presenceWorld:PresenceWorldState;roomError?:string;selectedAgentId?:string;settings:Settings;navigation:Navigation;context:ArcadiaContext;storageError:boolean;worldPhase:Exclude<Settings['timeMode'],'AUTO'>;backendStatus:'BOOTING'|'READY'|'ERROR';dataSource:'SQLITE'|'MOCK_DEV';backendError?:string} = {core:initialCore,command:desktop?emptyCommand:initialCommandState(initialCore),presenceWorld:projectPresence(undefined,initialCore),settings:initialSettings,navigation:{page:desktop?'today':'home',mode:'PANORAMA'},context:{surface:desktop?'TODAY':'PANORAMA'},storageError:false,worldPhase:resolvePhase(initialSettings),backendStatus:desktop?'BOOTING':'READY',dataSource:desktop?'SQLITE':'MOCK_DEV'};
const navigationHistory: {navigation:Navigation;selectedAgentId?:string;context:ArcadiaContext}[]=[];
let createRequestId=0;
let backendRooms:BackendRoom[]=[];
function contextFor(navigation:Navigation,previous:ArcadiaContext,selectedAgentId?:string):ArcadiaContext {
 const core=snapshot.core;
 if(navigation.page==='home'){
  if(navigation.mode==='PANORAMA')return {surface:'PANORAMA'};
  const room=core.rooms.find(r=>r.id===navigation.roomId&&!r.archived);
  const agent=core.agents.find(a=>a.id===selectedAgentId&&a.roomId===room?.id&&a.status!=='ARCHIVED');
  const candidates=room?projectsOfRoom(core,room):[];
  const requested=navigation.contextProjectId!==undefined?navigation.contextProjectId:agent?.projectId||(candidates.some(p=>p.id===previous.projectId)?previous.projectId:undefined);
  const projectId=room?projectOfRoom(core,room,requested):undefined;
  return {surface:'ROOM',roomId:room?.id,agentId:agent&&agent.projectId===projectId?agent.id:undefined,projectId};
 }
 if(navigation.page==='projects')return {surface:'PROJECT',projectId:navigation.entityId||previous.projectId};
 if(navigation.page==='agents'){
  const agent=core.agents.find(a=>a.id===navigation.entityId);
  return {surface:'AGENT_BAY',agentId:navigation.entityId||previous.agentId,projectId:agent?.projectId||previous.projectId,roomId:agent?.roomId||previous.roomId};
 }
 if((navigation.page==='memory'||navigation.page==='activity')&&(navigation.contextProjectId||navigation.contextAgentId)){
  const agent=core.agents.find(a=>a.id===navigation.contextAgentId);
  return {surface:navigation.page==='memory'?'MEMORY':'ACTIVITY',projectId:navigation.contextProjectId||agent?.projectId,agentId:navigation.contextAgentId,roomId:agent?.roomId};
 }
 const personalSurfaces:Partial<Record<Navigation['page'],ArcadiaContext['surface']>>={today:'TODAY',tasks:'TASKS',notes:'NOTES',files:'FILES',calendar:'CALENDAR'};
 const surface:ArcadiaContext['surface']=personalSurfaces[navigation.page]|| (navigation.page==='settings'?'SETTINGS':navigation.page==='connections'?'CONNECTIONS':navigation.page==='activity'?'ACTIVITY':navigation.page==='memory'?'MEMORY':navigation.page==='skills'?'SKILLS':'OTHER');
 return {...previous,projectId:navigation.contextProjectId||previous.projectId,agentId:navigation.contextAgentId||previous.agentId,surface};
}
function transition(navigation:Navigation,selectedAgentId?:string){
 if(JSON.stringify(snapshot.navigation)===JSON.stringify(navigation)&&snapshot.selectedAgentId===selectedAgentId)return;
 navigationHistory.push({navigation:snapshot.navigation,selectedAgentId:snapshot.selectedAgentId,context:snapshot.context});
 if(navigationHistory.length>50)navigationHistory.shift();
 snapshot={...snapshot,navigation,selectedAgentId,context:contextFor(navigation,snapshot.context,selectedAgentId),roomError:undefined};emit();
}
const refreshEpoch=new RequestEpoch();
const listeners=new Set<()=>void>();
snapshot={...snapshot,core:{...snapshot.core,supportBots:createSupportBots(new Date().toISOString()),supportEvents:[]}};
export const getArcadiaSnapshot=()=>snapshot;
function emit(){listeners.forEach(fn=>fn());}
export function useArcadia(){return useSyncExternalStore(fn=>{listeners.add(fn);return()=>listeners.delete(fn);},()=>snapshot);}
const inertCommandEngine=new Proxy({getSnapshot:()=>emptyCommand},{get:(target,key)=>key in target?target[key as keyof typeof target]:()=>undefined}) as unknown as CommandEngine;
export const commandEngine = desktop?inertCommandEngine:new CommandEngine({
 readCore:()=>snapshot.core,
 publish:(command,core)=>{if(desktop)return;const previous=snapshot.command.preview;if(previous?.status==='DRAFT'&&previous.intent.contextRefs.some(c=>c.startsWith('room-operation:'))&&(!command.preview||command.preview.status==='DISCARDED')){const agentId=previous.intent.contextRefs.find(c=>c.startsWith('agent:'))?.slice(6);const agent=core.agents.find(a=>a.id===agentId);if(agent?.presence==='THINKING')agent.presence='IDLE';}const presenceWorld=projectPresence(snapshot.core,core,snapshot.presenceWorld);snapshot={...snapshot,command,core,presenceWorld};emit();},
 navigate:(page,entityId)=>actions.navigate(page,entityId),
},new RoomCortexAdapter(),new MockRuntimeAdapter());
if(!desktop)snapshot={...snapshot,command:commandEngine.getSnapshot()};
const inertRoomController=new Proxy({available:()=>false},{get:(target,key)=>key in target?target[key as keyof typeof target]:()=>undefined}) as unknown as RoomController;
export const roomController = desktop?inertRoomController:new RoomController({
 readCore:()=>snapshot.core,readCommand:()=>snapshot.command,
 updateCore:(mutate)=>{if(desktop)return;const core=structuredClone(snapshot.core);mutate(core);const presenceWorld=projectPresence(snapshot.core,core,snapshot.presenceWorld);snapshot={...snapshot,core,presenceWorld};emit();},
 reportError:(roomError)=>{snapshot={...snapshot,roomError};emit();},
},commandEngine,new MockPresenceAdapter());
export const actions={
 async bootstrap(){if(!desktop)return;for(let attempt=0;attempt<80;attempt++){
   try {const health=await arcadiaApi.health();if(health.status==='ERROR')throw new Error('Falha ao abrir o banco local. Reinicie após reparar o armazenamento.');if(health.status==='READY'){await actions.refreshBackend();return;}}
   catch(error){snapshot={...snapshot,backendStatus:'ERROR',backendError:error instanceof Error?error.message:'Falha ao iniciar o backend local.'};emit();return;}
   await new Promise(resolve=>setTimeout(resolve,250));
  }snapshot={...snapshot,backendStatus:'ERROR',backendError:'Tempo esgotado ao iniciar o banco local.'};emit();
 },
 async refreshBackend(){if(!desktop)return;const token=refreshEpoch.begin();try{const data=await arcadiaApi.bootstrap();if(!refreshEpoch.current(token))return;backendRooms=data.rooms;backendPages.hasMoreAgents=data.hasMoreAgents;backendPages.hasMoreProjects=data.hasMoreProjects;appearanceActions.syncBackend(data.agents);const core=mapBootstrap(data);const selected=snapshot.navigation.entityId;if(snapshot.navigation.page==='agents'&&selected&&!core.agents.some(a=>a.id===selected)){const cached=snapshot.core.agents.find(a=>a.id===selected);if(cached)core.agents.push(cached)}if(snapshot.navigation.page==='projects'&&selected&&!core.projects.some(p=>p.id===selected)){const cached=snapshot.core.projects.find(p=>p.id===selected);if(cached)core.projects.push(cached)}core.supportBots=snapshot.core.supportBots;core.supportEvents=snapshot.core.supportEvents;const presenceWorld=projectPresence(snapshot.core,core,snapshot.presenceWorld);snapshot={...snapshot,core,presenceWorld,backendStatus:'READY',backendError:undefined};snapshot={...snapshot,context:contextFor(snapshot.navigation,snapshot.context,snapshot.selectedAgentId)};emit();}catch(error){if(!refreshEpoch.current(token))return;snapshot={...snapshot,backendStatus:'ERROR',backendError:(error as {message?:string})?.message||'Falha ao carregar dados locais.'};emit();throw error;}},
 async backendPage(mode:'agents'|'projects',offset:number){if(!Number.isInteger(offset)||offset<0||offset>1000000)return;backendPages[mode==='agents'?'agentOffset':'projectOffset']=offset;await actions.refreshBackend();},
 supportEvent(event:SupportEvent){const result=applySupportEvent(snapshot.core.supportBots||[],event);if(result.bots===snapshot.core.supportBots)return;const notification=result.notification&&{...result.notification,linkedEntityType:'bot' as const,linkedEntityId:event.botId};snapshot={...snapshot,core:{...snapshot.core,supportBots:result.bots,supportEvents:[...(snapshot.core.supportEvents||[]),event].slice(-200),notifications:notification?[notification,...snapshot.core.notifications]:snapshot.core.notifications}};emit();},
 navigate(page:Navigation['page'],entityId?:string){transition({page,entityId,mode:'PANORAMA'});},
 async openProject(projectId:string){
  if(desktop){
   const value=await arcadiaApi.projects.get(projectId);
   if(value.status==='ARCHIVED')throw new Error('Project arquivado.');
   const existing=snapshot.core.projects.find(p=>p.id===projectId);
   const mapped:CoreState['projects'][number]={...existing,id:value.id,name:value.name,sourceType:'empty',status:value.status,roomIds:value.roomIds.map(id=>backendRooms.find(r=>r.id===id)).filter((r):r is BackendRoom=>!!r).map(r=>visualRoomId(r.key)),agentIds:existing?.agentIds||[],connectorIds:existing?.connectorIds||[]};
   snapshot={...snapshot,core:{...snapshot.core,projects:[...snapshot.core.projects.filter(p=>p.id!==projectId),mapped]}};emit();
  }
  transition({page:'projects',mode:'PANORAMA',entityId:projectId});
 },
 openRecord(page:'memory'|'activity',entityId:string,projectId?:string,agentId?:string){transition({page,mode:'PANORAMA',entityId,contextProjectId:projectId,contextAgentId:agentId});},
 openPersonal(page:'tasks'|'notes'|'files'|'calendar',entityId:string,projectId?:string,agentId?:string){transition({page,mode:'PANORAMA',entityId,contextProjectId:projectId,contextAgentId:agentId});},
 openPersonalPage(page:'tasks'|'notes'|'files'|'calendar',projectId?:string,agentId?:string){transition({page,mode:'PANORAMA',contextProjectId:projectId,contextAgentId:agentId});},
 async openAgent(agentId:string,agentTab?:Navigation['agentTab']){
  if(desktop){
   const value=await arcadiaApi.agents.get(agentId);
   if(value.status==='ARCHIVED')throw new Error('Agent arquivado.');
   const room=backendRooms.find(r=>r.id===value.homeRoomId);
   const existing=snapshot.core.agents.find(a=>a.id===agentId);
   const mapped:CoreState['agents'][number]={...existing,id:value.id,name:value.name,role:value.role,type:'SPECIALIST',projectId:value.projectId,homeRoomId:value.homeRoomId,roomId:existing?.roomId||(room?visualRoomId(room.key):undefined),status:value.status,runtimeState:value.runtimeState,updatedAt:value.updatedAt,presence:value.presence,capabilityIds:existing?.capabilityIds||[],appearance:{shell:value.shellColor,accent:value.accentColor}};
   snapshot={...snapshot,core:{...snapshot.core,agents:[...snapshot.core.agents.filter(a=>a.id!==agentId),mapped]}};emit();
  }
  transition({page:'agents',mode:'PANORAMA',entityId:agentId,agentTab});
 },
 openAgentTab(agentTab:Navigation['agentTab']){snapshot={...snapshot,navigation:{...snapshot.navigation,agentTab}};emit();},
 createAgent(){transition({page:'agents',mode:'PANORAMA',create:'agent',createRequestId:++createRequestId});},
 createProject(){transition({page:'projects',mode:'PANORAMA',create:'project',createRequestId:++createRequestId});},
 createPersonal(page:'tasks'|'notes'|'files'|'calendar'){const create=page==='tasks'?'task':page==='notes'?'note':page==='files'?'file':'calendar';transition({page,mode:'PANORAMA',create,createRequestId:++createRequestId});},
 focusRoom(roomId:string,projectId?:string){if(!snapshot.core.rooms.some(r=>r.id===roomId&&!r.archived))return;transition({page:'home',mode:'FOCUS',roomId,contextProjectId:projectId});},
 selectRoomProject(projectId:string){const room=snapshot.core.rooms.find(r=>r.id===snapshot.navigation.roomId&&!r.archived);if(!room||projectId&&!projectsOfRoom(snapshot.core,room).some(p=>p.id===projectId))return;transition({...snapshot.navigation,contextProjectId:projectId});},
 selectAgent(agentId:string){const agent=snapshot.core.agents.find(a=>a.id===agentId);if(!agent||agent.roomId!==snapshot.navigation.roomId)return;transition({...snapshot.navigation,contextProjectId:agent.projectId},agentId);},
 enterRoom(){if(!snapshot.navigation.roomId)return;transition({...snapshot.navigation,mode:'ROOM'},snapshot.selectedAgentId);},
 dismissSurface(){const result=closeSurfaceFrame(snapshot,navigationHistory);navigationHistory.splice(0,navigationHistory.length,...result.history);snapshot={...snapshot,...result.frame,roomError:undefined};emit();},
 back(){const previous=navigationHistory.pop();if(previous){snapshot={...snapshot,...previous};emit();return;}if(snapshot.navigation.page!=='home'||snapshot.navigation.mode!=='PANORAMA'){snapshot={...snapshot,navigation:{page:'home',mode:'PANORAMA'},selectedAgentId:undefined,context:{surface:'PANORAMA'}};emit();}},
 settings(patch:Partial<Settings>){const settings={...snapshot.settings,...patch};let storageError=false;try{localStorage.setItem('arcadia.settings.v1',JSON.stringify(settings));}catch{storageError=true;}snapshot={...snapshot,settings,storageError,worldPhase:resolvePhase(settings)};emit();},
 refreshVisualTime(){const worldPhase=resolvePhase(snapshot.settings);if(worldPhase!==snapshot.worldPhase){snapshot={...snapshot,worldPhase};emit();}},
 readNotifications(){snapshot={...snapshot,core:{...snapshot.core,notifications:snapshot.core.notifications.map(n=>n.state==='UNREAD'?{...n,state:'READ'}:n)}};emit();}
};

