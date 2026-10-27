import {arcadiaApi,isTauri} from '../backend/arcadiaApi';
import type {BackendSearchHit} from '../backend/types';
import {visualRoomId} from '../backend/mappers';
import {actions,getArcadiaSnapshot} from '../core/store';
import {actionRegistry,executeAction,normalizeQuery} from './actions';
import {personalSnapshot} from '../personal/state';
import {openSource} from '../memory/navigation';

export type SearchType='PROJECT'|'AGENT'|'ROOM'|'MEMORY'|'ACTIVITY'|'SKILL'|'TASK'|'NOTE'|'FILE'|'CALENDAR'|'GITHUB'|'ACTION'|'SOURCE'|'KNOWLEDGE';
export const searchGroupOrder:SearchType[]=['ACTION','TASK','NOTE','CALENDAR','PROJECT','AGENT','GITHUB','FILE','SOURCE','KNOWLEDGE','MEMORY','ACTIVITY','ROOM','SKILL'];
export interface GlobalSearchResult {id:string;type:SearchType;title:string;subtitle?:string;projectId?:string;agentId?:string;roomId?:string;iconKey?:string;action:()=>void|Promise<void>;score:number;indexCoverage?:import('../memory/types').IndexCoverage}

function fromBackend(hit:BackendSearchHit):GlobalSearchResult {
 const roomId=hit.roomKey?visualRoomId(hit.roomKey):undefined;
 const context=getArcadiaSnapshot().context;const personal=personalSnapshot();
 const pinned=(hit.kind==='NOTE'&&personal.notes.some(item=>item.id===hit.id&&item.pinned))||(hit.kind==='FILE'&&personal.files.some(item=>item.id===hit.id&&item.pinned));
 const recentIndex=personal.activities.findIndex(item=>(hit.kind==='PROJECT'&&item.projectId===hit.id)||(hit.kind==='AGENT'&&item.agentId===hit.id));
 const score=hit.score+(context.projectId&&hit.projectId===context.projectId?15:0)+(pinned?10:0)+(recentIndex>=0?Math.max(0,10-recentIndex):0);
 return {id:hit.id,type:hit.kind,title:hit.title,subtitle:hit.subtitle,projectId:hit.projectId,agentId:hit.agentId,roomId,iconKey:hit.kind.toLowerCase(),score,indexCoverage:hit.indexCoverage,action:()=>{
  switch(hit.kind){
   case 'PROJECT':return actions.openProject(hit.id);
   case 'AGENT':return actions.openAgent(hit.id);
   case 'ROOM':if(roomId)actions.focusRoom(roomId);break;
   case 'MEMORY':actions.openRecord('memory',hit.id,hit.projectId,hit.agentId);break;
   case 'ACTIVITY':actions.openRecord('activity',hit.id,hit.projectId,hit.agentId);break;
   case 'SKILL':actions.navigate('skills',hit.id);break;
   case 'TASK':actions.openPersonal('tasks',hit.id,hit.projectId,hit.agentId);break;
   case 'NOTE':actions.openPersonal('notes',hit.id,hit.projectId,hit.agentId);break;
   case 'FILE':actions.openPersonal('files',hit.id,hit.projectId,hit.agentId);break;
   case 'CALENDAR':actions.openPersonal('calendar',hit.id,hit.projectId,hit.agentId);break;
   case 'GITHUB':if(hit.projectId)actions.openProject(hit.projectId);break;
  }
 }};
}

function demoResults(query:string):GlobalSearchResult[]{
 const core=getArcadiaSnapshot().core;
 const matches=(title:string)=>normalizeQuery(title).includes(query);
 return [
  ...core.projects.filter(p=>matches(p.name)).map(p=>({id:p.id,type:'PROJECT' as const,title:p.name,action:()=>actions.navigate('projects',p.id),score:60})),
  ...core.agents.filter(a=>matches(a.name)).map(a=>({id:a.id,type:'AGENT' as const,title:a.name,action:()=>actions.openAgent(a.id),score:60})),
  ...core.rooms.filter(r=>matches(r.name)).map(r=>({id:r.id,type:'ROOM' as const,title:r.name,action:()=>actions.focusRoom(r.id),score:60})),
 ];
}

export async function globalSearch(query:string):Promise<GlobalSearchResult[]> {
 const normalized=normalizeQuery(query);
 if(!normalized)return [];
 const context=getArcadiaSnapshot().context;
 const commands=actionRegistry.filter(item=>item.availability(context)&&[item.label,...item.keywords].some(value=>normalizeQuery(value).includes(normalized))).map(item=>({id:item.id,type:'ACTION' as const,title:item.label,subtitle:'Ação local',iconKey:item.iconKey,score:normalizeQuery(item.label)===normalized?110:55,action:()=>executeAction(item.id)}));
 const records:GlobalSearchResult[]=isTauri()?await Promise.all([
  arcadiaApi.search(query.trim(),30).then(hits=>hits.map(fromBackend)),
  arcadiaApi.workspace.search(query.trim(),[],[],10).then(hits=>hits.map(hit=>({id:hit.source.documentId,type:'SOURCE' as const,title:hit.title,subtitle:'Arquivo indexado · '+hit.excerpt,score:hit.score,indexCoverage:hit.indexCoverage,action:()=>openSource(hit.source)}))),
  arcadiaApi.knowledge.list(query.trim(),10).then(items=>items.map(item=>({id:item.id,type:'KNOWLEDGE' as const,title:item.content.slice(0,120),subtitle:item.status==='CONFIRMED'?'Memória pessoal confirmada':'Proposta de memória',score:65,action:()=>actions.navigate('memory','knowledge:'+item.id)}))),
 ]).then(groups=>groups.flat()):demoResults(normalized);
 return [...commands,...records].sort((a,b)=>searchGroupOrder.indexOf(a.type)-searchGroupOrder.indexOf(b.type)||b.score-a.score||a.title.localeCompare(b.title,'pt-BR')).slice(0,50);
}

export async function resolveCompanionCommand(input:string):Promise<{status:'MATCH'|'AMBIGUOUS'|'UNKNOWN';matches:GlobalSearchResult[]}> {
 const context=getArcadiaSnapshot().context;
 const direct=actionRegistry.filter(item=>item.availability(context)&&[item.label,...item.keywords].some(value=>normalizeQuery(value)===normalizeQuery(input)));
 if(direct.length){const matches=direct.map(item=>({id:item.id,type:'ACTION' as const,title:item.label,subtitle:'Ação local',iconKey:item.iconKey,score:110,action:()=>executeAction(item.id)}));return {status:matches.length===1?'MATCH':'AMBIGUOUS',matches}}
 const query=input.trim().replace(/^(abrir|mostrar|criar|ir para|encontrar)\s+/i,'').trim();
 if(!query)return {status:'UNKNOWN',matches:[]};
 const qualified=/^(agent|agente|project|projeto|room|sala)\s+(.+)$/i.exec(query);
 const kind:SearchType|undefined=qualified?({agent:'AGENT',agente:'AGENT',project:'PROJECT',projeto:'PROJECT',room:'ROOM',sala:'ROOM'} as Record<string,SearchType>)[qualified[1].toLowerCase()]:undefined;
 const target=qualified?.[2]||query;
 const results=(await globalSearch(target)).filter(item=>!kind||item.type===kind);
 const exact=results.filter(item=>normalizeQuery(item.title)===normalizeQuery(input)||normalizeQuery(item.title)===normalizeQuery(target));
 const matches=exact.length?exact:results.slice(0,5);
 return {status:matches.length===0?'UNKNOWN':matches.length>1?'AMBIGUOUS':'MATCH',matches};
}

