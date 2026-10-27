import {actions,getArcadiaSnapshot} from '../core/store';
import type {ArcadiaContext} from '../core/types';
import {isTauri} from '../backend/arcadiaApi';

export interface ArcadiaAction {
 id:string;
 label:string;
 iconKey:string;
 keywords:string[];
 availability:(context:ArcadiaContext)=>boolean;
 execute:(context:ArcadiaContext)=>void|Promise<void>;
}

export const actionRegistry:ArcadiaAction[]=[
 {id:'connect-project-memory',label:'Conectar Project à memória',iconKey:'project',keywords:['conectar pasta','conectar projeto','indexar projeto','memoria do project'],availability:()=>isTauri(),execute:context=>actions.navigate('nucleus','connect:'+(context.projectId||''))},
 {id:'open-cortex',label:'Abrir Córtex',iconKey:'memory',keywords:['nucleo','cortex','grafo','cerebro','profundidade'],availability:()=>isTauri(),execute:()=>actions.navigate('nucleus')},
 {id:'open-project-cortex',label:'Explorar Project no Córtex',iconKey:'memory',keywords:['contexto','mapa do projeto'],availability:context=>isTauri()&&!!context.projectId,execute:context=>actions.navigate('nucleus','project:'+context.projectId)},
 {id:'open-panorama',label:'Abrir Panorama',iconKey:'home',keywords:['inicio','home','mundo'],availability:()=>true,execute:()=>actions.navigate('home')},
 {id:'open-project',label:'Abrir Project',iconKey:'project',keywords:['projeto','projects'],availability:()=>true,execute:context=>actions.navigate('projects',context.projectId)},
 {id:'create-project',label:'Criar Project',iconKey:'add',keywords:['novo projeto','criar projeto'],availability:()=>true,execute:()=>actions.createProject()},
 {id:'open-agent',label:'Abrir Agent',iconKey:'agent',keywords:['agente','agent bay'],availability:()=>true,execute:context=>context.agentId?actions.openAgent(context.agentId):actions.navigate('agents')},
 {id:'create-agent',label:'Criar Agent',iconKey:'add',keywords:['novo agente','criar agente'],availability:()=>true,execute:()=>actions.createAgent()},
 {id:'open-room',label:'Abrir Room',iconKey:'room',keywords:['sala','room'],availability:()=>true,execute:context=>{if(context.roomId)actions.focusRoom(context.roomId);else actions.navigate('rooms')}},
 {id:'open-memory-sources',label:'Abrir fontes do computador',iconKey:'memory',keywords:['fontes','pastas','memoria do computador'],availability:()=>true,execute:()=>actions.navigate('memory','sources')},
 {id:'open-memory',label:'Abrir Memory',iconKey:'memory',keywords:['memoria','memoria dos agents'],availability:()=>true,execute:()=>actions.navigate('memory')},
 {id:'open-skills',label:'Abrir Skills',iconKey:'skill',keywords:['habilidades','skills'],availability:()=>true,execute:context=>context.agentId?actions.openAgent(context.agentId,'capabilities'):actions.navigate('skills')},
 {id:'open-permissions',label:'Abrir Permissions',iconKey:'shield',keywords:['permissao','permissoes','permissions'],availability:context=>!!context.agentId,execute:context=>{if(context.agentId)return actions.openAgent(context.agentId,'capabilities')}},
 {id:'open-activity',label:'Abrir Activity',iconKey:'activity',keywords:['atividade','historico','eventos'],availability:()=>true,execute:()=>actions.navigate('activity')},
 {id:'open-connections',label:'Abrir Connections',iconKey:'connection',keywords:['conexoes','integracoes','connections'],availability:()=>true,execute:()=>actions.navigate('connections')},
 {id:'open-settings',label:'Abrir Settings',iconKey:'settings',keywords:['configuracoes','preferences'],availability:()=>true,execute:()=>actions.navigate('settings')},
 {id:'open-today',label:'Abrir Today',iconKey:'today',keywords:['hoje','mostrar hoje','inicio do dia'],availability:()=>isTauri(),execute:()=>actions.navigate('today')},
 {id:'open-tasks',label:'Abrir Tasks',iconKey:'task',keywords:['tarefas','abrir tarefas','pendencias'],availability:()=>isTauri(),execute:()=>actions.navigate('tasks')},
 {id:'create-task',label:'Criar Task',iconKey:'add',keywords:['criar tarefa','nova tarefa','adicionar tarefa'],availability:()=>isTauri(),execute:()=>actions.createPersonal('tasks')},
 {id:'open-notes',label:'Abrir Notes',iconKey:'note',keywords:['abrir notas','notas pessoais','anotacoes'],availability:()=>isTauri(),execute:()=>actions.navigate('notes')},
 {id:'create-note',label:'Criar Note',iconKey:'add',keywords:['criar nota','nova nota','adicionar nota'],availability:()=>isTauri(),execute:()=>actions.createPersonal('notes')},
 {id:'open-project-notes',label:'Mostrar notas do Project atual',iconKey:'note',keywords:['notas do project atual'],availability:context=>isTauri()&&!!context.projectId,execute:context=>{if(context.projectId)actions.openPersonalPage('notes',context.projectId)}},
 {id:'open-files',label:'Abrir Files',iconKey:'file',keywords:['abrir arquivos','arquivos','referencias'],availability:()=>isTauri(),execute:()=>actions.navigate('files')},
 {id:'add-file-reference',label:'Adicionar referência',iconKey:'add',keywords:['adicionar arquivo','criar referencia','referencia'],availability:()=>isTauri(),execute:()=>actions.createPersonal('files')},
 {id:'open-calendar',label:'Abrir Calendar',iconKey:'calendar',keywords:['abrir calendário','agenda','calendario'],availability:()=>isTauri(),execute:()=>actions.navigate('calendar')},
 {id:'create-event',label:'Criar evento',iconKey:'add',keywords:['novo evento','agendar evento'],availability:()=>isTauri(),execute:()=>actions.createPersonal('calendar')},
 {id:'open-notifications',label:'Abrir notificações',iconKey:'bell',keywords:['notificacoes','avisos'],availability:()=>true,execute:()=>window.dispatchEvent(new Event('arcadia:open-notifications'))},
];

export function executeAction(id:string,contextOverride?:Partial<ArcadiaContext>):Promise<void> {
 const entry=actionRegistry.find(item=>item.id===id);
 if(!entry)throw new Error('Ação indisponível.');
 const context={...getArcadiaSnapshot().context,...contextOverride};
 if(!entry.availability(context))throw new Error('Ação indisponível neste contexto.');
 return Promise.resolve(entry.execute(context));
}

export function normalizeQuery(value:string):string {
 return value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').trim();
}
