import { invoke, isTauri } from '@tauri-apps/api/core';
import type {GraphRequest,GraphSnapshot} from '../nucleus/graph/types';
import type {WorkspaceSource,SourceInput,AccessSubject,SourceGrant,IndexProgress,KnowledgeHit,SourceRef,SourceReading,PersonalMemory,MemoryEvidence} from '../memory/types';
import type {AgentMessageDto,CapabilityCallDto,CapabilityLinkDto,CapabilityMapDto,CommandRunDto,DiscoveredProjectDto,ProjectManifestDto,ProjectSourceDto} from './types';
import type {AgentConversation,AgentMessage,AppErrorDto,BackendAgent,BackendAgentSkill,BackendApproval,BackendHealth,BackendMemory,BackendPermissionRule,BackendProject,BackendSearchHit,BackendSkill,BootstrapDto,ConnectionDefinition,GithubBinding,GithubPublicItem,ModelProviderDefinition,SaveAgentInput,PersonalTask,TaskInput,PersonalNote,NoteInput,FileReference,FileInput,CalendarItem,CalendarInput,PersonalNotification,ProjectOverview,TodayProjection} from './types';

export {isTauri};
export const backendPages={agentOffset:0,projectOffset:0,hasMoreAgents:false,hasMoreProjects:false};

async function call<T>(command:string,args?:Record<string,unknown>):Promise<T>{
 try{return await invoke<T>(command,args);}catch(error){
  const value=error as Partial<AppErrorDto>;
  if(value&&typeof value==='object'&&typeof value.code==='string')throw value;
  throw {code:'BACKEND_ERROR',message:'Não foi possível comunicar com o backend local.',requestId:crypto.randomUUID()} satisfies AppErrorDto;
 }
}

export const arcadiaApi={
 workspace:{
    detachProjectSource:(projectId:string,sourceId:string,expectedUpdatedAt:string,expectedPolicyRevision:number)=>call<import('../memory/types').ProjectMemoryStatus>('monitoring_request',{input:{action:'detachProjectSource',projectId,sourceId,expectedUpdatedAt,expectedPolicyRevision}}),
    connectProject:(input:import('../memory/types').ConnectProjectInput)=>call<import('../memory/types').ProjectMemoryStatus>('monitoring_request',{input:{action:'connectProject',input}}),
    projectMemory:(projectId:string)=>call<import('../memory/types').ProjectMemoryStatus>('monitoring_request',{input:{action:'projectMemory',projectId}}),
    checkMonitor:(sourceId:string)=>call<import('../memory/types').WorkspaceMonitor>('monitoring_request',{input:{action:'check',sourceId}}),
    retryMonitor:(sourceId:string,expectedRevision:number)=>call<import('../memory/types').WorkspaceMonitor>('monitoring_request',{input:{action:'retry',sourceId,expectedRevision}}),
    monitors:()=>call<import('../memory/types').WorkspaceMonitor[]>('monitoring_request',{input:{action:'list'}}),
    registerRoot:(displayName:string,selectedPath:string)=>call<import('../memory/types').WorkspaceMonitor>('monitoring_request',{input:{action:'registerRoot',displayName,selectedPath}}),
    candidates:(sourceId:string)=>call<import('../memory/types').DiscoveredProject[]>('monitoring_request',{input:{action:'candidates',sourceId}}),
    scanMonitor:(sourceId:string)=>call<import('../memory/types').WorkspaceMonitor>('monitoring_request',{input:{action:'scan',sourceId}}),
    setMonitor:(sourceId:string,enabled:boolean)=>call<import('../memory/types').WorkspaceMonitor>('monitoring_request',{input:{action:'setEnabled',sourceId,enabled}}),
    associateProject:(candidateId:string,name:string,expectedUpdatedAt:string,projectId?:string)=>call<{projectId:string;sourceId:string}>('monitoring_request',{input:{action:'associate',candidateId,name,expectedUpdatedAt,projectId}}),
    ignoreCandidate:(candidateId:string)=>call<void>('monitoring_request',{input:{action:'ignore',candidateId}}),
  list:()=>call<WorkspaceSource[]>('workspace_request',{input:{action:'list'}}),
  register:(input:SourceInput)=>call<WorkspaceSource>('workspace_request',{input:{action:'register',input}}),
  disable:(id:string,revision:number)=>call<void>('workspace_request',{input:{action:'disable',id,revision}}),
  subjects:()=>call<AccessSubject[]>('workspace_request',{input:{action:'subjects'}}),
  agentSubject:(agentId:string)=>call<AccessSubject>('workspace_request',{input:{action:'agentSubject',agentId}}),
  grants:(subjectId:string,sourceId:string,projectId?:string)=>call<SourceGrant[]>('workspace_request',{input:{action:'grants',subjectId,sourceId,projectId}}),
  grant:(subjectId:string,sourceId:string,capability:string,decision:string,projectId?:string)=>call<void>('workspace_request',{input:{action:'grant',subjectId,sourceId,capability,decision,projectId}}),
  start:(sourceId:string)=>call<IndexProgress>('workspace_request',{input:{action:'start',sourceId}}),
  control:(id:string,state:string)=>call<IndexProgress>('workspace_request',{input:{action:'control',id,state}}),
  jobs:()=>call<IndexProgress[]>('workspace_request',{input:{action:'jobs'}}),
  search:(text:string,sourceIds:string[]=[],projectIds:string[]=[],limit=20)=>call<KnowledgeHit[]>('workspace_request',{input:{action:'search',query:{text,sourceIds,projectIds,limit}}}),
  read:(reference:SourceRef)=>call<SourceReading>('workspace_request',{input:{action:'read',reference}}),
  requestRead:(reference:SourceRef)=>call<{id:string;contextHash:string;status:string;expiresAt:string}>('workspace_request',{input:{action:'requestRead',reference}}),
  resolveRead:(id:string,token:string,allow:boolean)=>call<void>('workspace_request',{input:{action:'resolve',id,token,allow}}),
  approvedRead:(reference:SourceRef,id:string,token:string)=>call<SourceReading>('workspace_request',{input:{action:'approvedRead',reference,id,token}}),
  history:(reference:SourceRef)=>call<SourceReading>('workspace_request',{input:{action:'history',reference}}),
 },
 knowledge:{
  activityCursor:()=>call<{cursor:number}>('knowledge_request',{input:{action:'activityCursor'}}),
  activity:(query:import('../nucleus/graph/types').ActivityQuery)=>call<import('../nucleus/graph/types').ActivityPage>('knowledge_request',{input:{action:'activity',query}}),
  graph:(query:GraphRequest)=>call<GraphSnapshot>('knowledge_request',{input:{action:'graph',query}}),
  list:(query='',limit=50)=>call<PersonalMemory[]>('knowledge_request',{input:{action:'list',query,limit}}),
  get:(id:string)=>call<PersonalMemory>('knowledge_request',{input:{action:'get',id}}),
  evidence:(id:string)=>call<MemoryEvidence[]>('knowledge_request',{input:{action:'evidence',id}}),
  sessionEvents:()=>call<[string,string,string][]>('knowledge_request',{input:{action:'sessionEvents'}}),
  propose:(kind:string,content:string,evidence:SourceRef[]=[],sessionEvent?:string)=>call<PersonalMemory>('knowledge_request',{input:{action:'propose',kind,content,evidence,sessionEvent}}),
  confirm:(m:PersonalMemory)=>call<PersonalMemory>('knowledge_request',{input:{action:'confirm',id:m.id,expectedUpdatedAt:m.updatedAt}}),
  correct:(m:PersonalMemory,content:string)=>call<PersonalMemory>('knowledge_request',{input:{action:'correct',id:m.id,expectedUpdatedAt:m.updatedAt,content}}),
  archive:(m:PersonalMemory)=>call<void>('knowledge_request',{input:{action:'archive',id:m.id,expectedUpdatedAt:m.updatedAt}}),
 },
 health:()=>call<BackendHealth>('backend_health'),
 bootstrap:()=>call<BootstrapDto>('get_bootstrap',{agentOffset:backendPages.agentOffset,projectOffset:backendPages.projectOffset}),
 search:(query:string,limit=30)=>call<BackendSearchHit[]>('global_search',{query,limit}),
 connectionCatalog:()=>call<ConnectionDefinition[]>('list_connection_catalog',{}),
 connections:{beginGoogleCalendar:()=>call<string>('begin_google_calendar_connection',{}),refreshGoogleCalendar:(id:string)=>call<string>('refresh_google_calendar_connection',{id}),status:(id:string)=>call<string>('get_connection_credential_status',{id}),disconnect:(id:string)=>call<void>('disconnect_connection',{id})},
 projects:{connection:(projectId:string)=>call<import('./types').ProjectConnectionDto>('get_project_connection',{projectId}),list:(includeArchived=false,limit=100,offset=0)=>call<BackendProject[]>('list_projects',{includeArchived,limit,offset}),get:(projectId:string)=>call<BackendProject>('get_project',{projectId}),create:(name:string,roomIds:string[],defaultRoomId?:string)=>call<BackendProject>('create_project',{input:{name,roomIds,defaultRoomId}}),update:(input:{projectId:string;name:string;roomIds:string[];defaultRoomId?:string;expectedUpdatedAt:string})=>call<BackendProject>('update_project',{input}),status:(p:BackendProject,status:BackendProject['status'])=>call<BackendProject>('set_project_status',{projectId:p.id,status,expectedUpdatedAt:p.updatedAt})},
 agents:{list:(includeArchived=false,limit=100,offset=0)=>call<BackendAgent[]>('list_agents',{includeArchived,limit,offset}),get:(agentId:string)=>call<BackendAgent>('get_agent',{agentId}),create:(name:string,role:string,projectId?:string,homeRoomId?:string,withEmbodiment=true)=>call<BackendAgent>('create_agent',{input:{name,role,projectId,homeRoomId,withEmbodiment}}),save:(input:SaveAgentInput)=>call<BackendAgent>('save_agent',{input}),update:(input:{agentId:string;name:string;role:string;projectId?:string;homeRoomId?:string;expectedUpdatedAt:string})=>call<BackendAgent>('update_agent',{input}),status:(a:BackendAgent,status:'ENABLED'|'DISABLED')=>call<BackendAgent>('set_agent_status',{agentId:a.id,status,expectedUpdatedAt:a.updatedAt}),archive:(a:BackendAgent)=>call<BackendAgent>('archive_agent',{agentId:a.id,expectedUpdatedAt:a.updatedAt}),ensureBody:(agentId:string)=>call<unknown>('ensure_agent_embodiment',{agentId}),bodyEnabled:(agentId:string,enabled:boolean)=>call<unknown>('set_agent_embodiment_enabled',{agentId,enabled})},
 runtime:{start:(agentId:string)=>call<BackendAgent>('start_agent',{agentId}),stop:(agentId:string)=>call<BackendAgent>('stop_agent',{agentId}),read:(agentId:string,projectScope=false)=>call<MemoryReadOutcome>('run_agent_memory_read',{agentId,projectScope}),resume:(context:IntentContext)=>call<MemoryReadOutcome>('resume_agent_memory_read',{context})},
 chat:{turn:(agentId:string,conversationId:string)=>call<import('./types').AgentTurnView|null>('get_agent_turn',{agentId,conversationId}),providers:()=>call<ModelProviderDefinition[]>('list_model_providers'),conversations:(agentId:string)=>call<AgentConversation[]>('list_agent_conversations',{agentId}),create:(agentId:string,title:string)=>call<AgentConversation>('create_agent_conversation',{agentId,title}),messages:(agentId:string,conversationId:string)=>call<AgentMessage[]>('list_agent_messages',{agentId,conversationId}),modelStatus:(agentId:string)=>call<'PROVIDER_NOT_CONFIGURED'|'CONFIGURED'|'DISABLED'>('get_agent_model_status',{agentId}),configure:(agentId:string,provider:string,model:string,maxOutputTokens:number,apiKey:string)=>call<'CONFIGURED'>('configure_agent_model',{agentId,provider,model,maxOutputTokens,apiKey}),send:(agentId:string,conversationId:string,content:string)=>call<AgentMessage>('send_agent_message',{agentId,conversationId,content}),retry:(agentId:string,messageId:string)=>call<AgentMessage>('retry_agent_message',{agentId,messageId}),cancel:(agentId:string,requestId:string)=>call<boolean>('cancel_agent_message',{agentId,requestId})},
 tools:{list:()=>call<ReadToolDefinition[]>('list_agent_read_tools',{}),run:(agentId:string,key:string,arg?:string|Record<string,string>)=>call<ReadToolResult>('run_agent_read_tool',arg===undefined?{agentId,key}:typeof arg==='string'?{agentId,key,arg}:{agentId,key,args:arg}),resume:(context:IntentContext)=>call<ReadToolResult>('resume_agent_read_tool',{context})},
 manifests:{discover:(root:string)=>call<DiscoveredProjectDto[]>('discover_project_manifests',{root}),import:(dirPath:string)=>call<BackendProject>('import_project_manifest',{dirPath}),list:()=>call<ProjectSourceDto[]>('list_project_manifests'),health:()=>call<ProjectSourceDto[]>('check_project_health'),create:(dirPath:string,manifest:ProjectManifestDto)=>call<string>('create_project_manifest',{dirPath,manifest})},
 commands:{execution:(projectId:string,cursor:import('./types').RunCursor|null=null)=>call<import('./types').ProjectExecutionDto>('get_project_execution',{projectId,cursor}),run:(projectId:string,runId:string)=>call<CommandRunDto>('get_project_command_run',{projectId,runId}),request:(projectId:string,commandKey:string)=>call<CommandRunDto>('request_project_command',{projectId,commandKey}),resolve:(runId:string,approve:boolean)=>call<CommandRunDto>('resolve_project_command',{runId,approve}),stop:(runId:string)=>call<boolean>('stop_project_command',{runId}),list:(projectId:string)=>call<CommandRunDto[]>('list_project_command_runs',{projectId}),agent:(projectId:string)=>call<BackendAgent>('ensure_project_agent',{projectId})},
 capabilities:{map:()=>call<CapabilityMapDto>('get_capability_map',{}),decide:(consumerProjectId:string,providerProjectId:string,capability:string,approve:boolean)=>call<{link?:CapabilityLinkDto|null;error?:string|null}>('decide_capability_link',{consumerProjectId,providerProjectId,capability,approve}),resolveCall:(callId:string,approve:boolean)=>call<CapabilityCallDto>('resolve_capability_call',{callId,approve})},
 mail:{list:(limit=100)=>call<AgentMessageDto[]>('list_agent_mail',{limit}),resolve:(messageId:string,approve:boolean)=>call<AgentMessageDto>('resolve_agent_mail',{messageId,approve})},
 github:{bindings:(projectId:string)=>call<GithubBinding[]>('list_project_github_bindings',{projectId}),bind:(projectId:string,owner:string,repo:string)=>call<GithubBinding>('bind_project_github',{projectId,owner,repo}),disable:(projectId:string,bindingId:string)=>call<void>('disable_project_github',{projectId,bindingId}),items:(projectId:string,bindingId:string)=>call<GithubPublicItem[]>('list_project_github_items',{projectId,bindingId}),sync:(bindingId:string)=>call<{bindingId:string;count:number}>('sync_project_github',{bindingId})},
 activity:()=>call<import('./types').BackendActivity[]>('list_activities',{limit:50,offset:0}),
 getActivity:(id:string)=>call<import('./types').BackendActivity>('get_activity',{id}),
 skills:{get:(id:string)=>call<BackendSkill>('get_skill',{id}),list:(offset=0)=>call<BackendSkill[]>('list_skills',{limit:100,offset}),listForAgent:(agentId:string,catalogOffset?:number)=>call<BackendAgentSkill[]>('list_agent_skills',{agentId,catalogOffset}),create:(key:string,name:string,description:string)=>call<BackendSkill>('create_skill',{input:{key,name,description}}),setForAgent:(agentId:string,skillId:string,enabled:boolean,priority=0,configJson?:string)=>call<void>('set_agent_skill',{input:{agentId,skillId,enabled,priority,configJson}})},
 permissions:{check:(agentId:string,projectId:string|undefined,capabilityKey:string,scopeKey='')=>call<'ALLOW'|'ASK'|'DENY'>('check_permission',{agentId,projectId,capabilityKey,scopeKey}),listRules:(agentId?:string,projectId?:string)=>call<BackendPermissionRule[]>('get_permission_rules',{agentId,projectId}),listApprovals:(agentId:string)=>call<BackendApproval[]>('list_approval_requests',{agentId}),resolve:(requestId:string,operationId:string,contextToken:string,approve:boolean)=>call<void>('resolve_approval_request',{requestId,operationId,contextToken,approve}),setRule:(input:{agentId?:string;projectId?:string;capabilityKey:string;scopeKey:string;decision:'ALLOW'|'ASK'|'DENY'})=>call<void>('set_permission_rule',{input})},
 memory:{get:(id:string)=>call<BackendMemory>('get_memory',{id}),list:(agentId?:string,projectId?:string,offset=0)=>call<BackendMemory[]>('list_memory',{agentId,projectId,includeArchived:false,limit:100,offset}),create:(input:{agentId?:string;projectId?:string;kind:string;content:string;source:string;confidence?:number|null})=>call<BackendMemory>('create_memory',{input}),archive:(id:string)=>call<void>('archive_memory',{id})},
 personal:{
  calendarTasks:(from:string,to:string,limit=100,offset=0)=>call<PersonalTask[]>('list_calendar_tasks',{from,to,limit,offset}),
  today:()=>call<TodayProjection>('get_today_projection',{utcOffsetMinutes:new Date().getTimezoneOffset()}),
  projectOverview:(projectId:string)=>call<ProjectOverview>('get_personal_project_overview',{projectId}),
  tasks:{list:(limit=100,offset=0)=>call<PersonalTask[]>('list_personal_tasks',{limit,offset}),get:(id:string)=>call<PersonalTask>('get_personal_task',{id}),save:(input:TaskInput)=>call<PersonalTask>('save_personal_task',{input})},
  notes:{list:(limit=100,offset=0)=>call<PersonalNote[]>('list_personal_notes',{limit,offset}),get:(id:string)=>call<PersonalNote>('get_personal_note',{id}),save:(input:NoteInput)=>call<PersonalNote>('save_personal_note',{input})},
  files:{list:(limit=100,offset=0)=>call<FileReference[]>('list_file_references',{limit,offset}),get:(id:string)=>call<FileReference>('get_file_reference',{id}),save:(input:FileInput)=>call<FileReference>('save_file_reference',{input}),open:(id:string)=>call<void>('open_file_reference',{id})},
  calendar:{list:(from:string,to:string,limit=100,offset=0)=>call<CalendarItem[]>('list_calendar_items',{from,to,limit,offset}),get:(id:string)=>call<CalendarItem>('get_calendar_item',{id}),save:(input:CalendarInput)=>call<CalendarItem>('save_calendar_item',{input})},
  archive:(kind:'NOTE'|'FILE'|'CALENDAR',id:string,expectedUpdatedAt:string)=>call<void>('archive_personal_record',{kind,id,expectedUpdatedAt}),
  notifications:{list:(limit=100,offset=0)=>call<PersonalNotification[]>('list_personal_notifications',{limit,offset}),syncDue:()=>call<number>('sync_due_notifications',{utcOffsetMinutes:new Date().getTimezoneOffset()}),mark:(id:string,dismiss=false,read=true)=>call<PersonalNotification>('mark_personal_notification',{id,dismiss,read}),markAll:()=>call<number>('mark_all_personal_notifications')},
 },
};
export interface IntentContext{operationId:string;contextToken:string;agentId:string;projectId?:string;capabilityKey:string;scopeKey:string;target:string;revision:string}
export type MemoryReadOutcome={status:'DENIED'}|{status:'PENDING';data:{context:IntentContext;request:BackendApproval}}|{status:'READ';data:BackendMemory[]};
export interface ReadToolDefinition {key:string;description:string}
export interface ReadToolItem {id?:string;kind?:string;content?:string;source?:string;name?:string;status?:string}
export interface ReadToolResult {status:'DENIED'|'PENDING'|'READ';items:ReadToolItem[];context?:IntentContext;approval?:BackendApproval}

