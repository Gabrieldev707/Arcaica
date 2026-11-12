export interface BackendRoom { id:string; key:'COMMAND'|'LAB'|'WORKSHOP'|'ACADEMY'|'STUDIO'; displayName:string; enabled:boolean }
export interface BackendProject { id:string;slug:string;name:string;status:'ACTIVE'|'PAUSED'|'ARCHIVED';defaultRoomId?:string;roomIds:string[];createdAt:string;updatedAt:string }
export interface BackendAgent { id:string;name:string;role:string;projectId?:string;homeRoomId?:string;status:'ENABLED'|'DISABLED'|'ARCHIVED';runtimeState:'STOPPED'|'READY'|'RUNNING'|'WAITING'|'ERROR';presence:'OFFLINE'|'IDLE'|'THINKING'|'WORKING'|'WAITING'|'BLOCKED'|'ALERT'|'SUCCESS'|'EXHAUSTED';shellColor:string;accentColor:string;ledColor:string;finish:'MATTE'|'SATIN'|'GLOSSY'|'METALLIC';expressionPreset:'DEFAULT'|'HAPPY'|'FOCUSED';variant:'CANONICAL'|'GITHUB'|'DRONE';accessory:'NONE'|'SENSOR'|'BADGE';createdAt:string;updatedAt:string }
export interface BackendActivity { id:string;kind:string;projectId?:string;agentId?:string;title:string;severity:string;createdAt:string }
export interface BootstrapDto { schemaVersion:number;rooms:BackendRoom[];projects:BackendProject[];agents:BackendAgent[];activities:BackendActivity[];worldAgents:AgentWorldProjection[];agentOffset:number;projectOffset:number;hasMoreAgents:boolean;hasMoreProjects:boolean }
export interface BackendHealth {status:'BOOTING'|'READY'|'ERROR';schemaVersion?:number;dbConnected:boolean}
export interface AppErrorDto {code:string;message:string;requestId?:string}
export interface BackendEmbodiment {id:string;agentId:string;actorKey:string;chassisKey:'AGENT_CANONICAL_V1';enabled:boolean;createdAt:string;updatedAt:string}
export interface AgentWorldProjection {agentId:string;embodiment?:BackendEmbodiment;homeRoomId?:string;currentRoomId?:string;runtimeState:BackendAgent['runtimeState'];presence:BackendAgent['presence'];appearance:BackendAgent}
export interface SaveAgentInput {expectedUpdatedAt:string;agentId:string;name:string;shellColor:string;accentColor:string;ledColor:string;finish:BackendAgent['finish'];expressionPreset:BackendAgent['expressionPreset'];variant:BackendAgent['variant'];accessory:BackendAgent['accessory']}
export interface BackendSkill {id:string;key:string;name:string;description:string;origin:string;enabled:boolean}
export interface BackendAgentSkill {skillId:string;key:string;name:string;enabled:boolean;priority:number}
export interface BackendPermissionRule {id:string;agentId?:string;projectId?:string;capabilityKey:string;scopeKey:string;decision:'ALLOW'|'ASK'|'DENY';source:'USER'|'PROJECT'}
export interface BackendApproval {id:string;operationId:string;contextToken:string;status:string;expiresAt:string}
export interface BackendMemory {id:string;projectId?:string;agentId?:string;kind:string;content:string;source:string;sourceEventId?:string;confidence?:number|null;createdAt:string;updatedAt:string;archivedAt?:string}
export interface AgentConversation {id:string;projectId?:string;agentId:string;title:string;createdAt:string;updatedAt:string}
export interface AgentMessage {id:string;conversationId:string;role:'USER'|'ASSISTANT';content:string;status:'COMPLETE'|'PENDING'|'STREAMING'|'FAILED'|'CANCELLED';providerKey?:string;modelKey?:string;inputTokens?:number;outputTokens?:number;errorCode?:string;replyToMessageId?:string;attemptNumber:number;createdAt:string;updatedAt?:string}
export interface ChatNotice {agentId:string;conversationId:string;messageId:string;requestId:string;delta?:string;round?:number}
export interface AgentTurnView {
 turn:{agentId:string;conversationId:string;messageId:string;requestId:string;projectId?:string;state:'GENERATING'|'WAITING'|'COMPLETE'|'FAILED'|'CANCELLED';modelKey:string;contextHash:string};
 pending?:{callId:string;toolName:string;context:import('./arcadiaApi').IntentContext;approval?:BackendApproval};
 tools:{callId:string;toolName:string;operationId:string;state:string;createdAt:string;updatedAt:string}[];
 selectedSources:string[];estimatedTokens:number;
}
export interface ModelProviderDefinition {key:string;name:string}
export interface GithubBinding {id:string;projectId:string;owner:string;repo:string;status:'ACTIVE'|'DISABLED'}
export interface GithubPublicItem {externalId:string;kind:'ISSUE'|'PULL_REQUEST'|'COMMIT';number:number;title:string;state:string;htmlUrl:string;updatedAt:string}
export interface BackendSearchHit {id:string;kind:'PROJECT'|'AGENT'|'ROOM'|'MEMORY'|'ACTIVITY'|'SKILL'|'TASK'|'NOTE'|'FILE'|'CALENDAR'|'GITHUB';title:string;subtitle?:string;projectId?:string;agentId?:string;roomKey?:BackendRoom['key'];score:number;indexCoverage?:import('../memory/types').IndexCoverage}
export interface ConnectionDefinition {key:string;name:string;provider:string;description:string;category:'PRODUCTIVITY'|'FILES'|'COMMUNICATION'|'DEVELOPMENT'|'DESIGN'|'AUTOMATION'|'LOCAL';connectionType:'NATIVE'|'MCP'|'LOCAL'|'FUTURE';capabilities:string[];status:'NOT_CONFIGURED'|'AUTH_REQUIRED'|'NOT_CONNECTED'|'CONNECTING'|'CONNECTED'|'DEGRADED'|'ERROR'|'DISABLED'|'COMING_LATER';connectionId?:string}

export interface PersonalTask {id:string;title:string;description:string;status:'TODO'|'IN_PROGRESS'|'BLOCKED'|'DONE'|'CANCELLED';priority:'LOW'|'NORMAL'|'HIGH'|'URGENT';projectId?:string;agentId?:string;dueAt?:string;scheduledAt?:string;completedAt?:string;createdAt:string;updatedAt:string}
export type TaskInput=Omit<PersonalTask,'id'|'completedAt'|'createdAt'|'updatedAt'> & {id?:string;expectedUpdatedAt?:string;utcOffsetMinutes?:number};
export interface PersonalNote {id:string;title:string;content:string;projectId?:string;agentId?:string;pinned:boolean;createdAt:string;updatedAt:string;archivedAt?:string}
export type NoteInput=Omit<PersonalNote,'id'|'createdAt'|'updatedAt'|'archivedAt'> & {id?:string;expectedUpdatedAt?:string};
export interface FileReference {id:string;title:string;locator:string;kind:'LOCAL_PATH'|'LOCAL_FILE'|'LOCAL_FOLDER'|'URL'|'ARTIFACT'|'FUTURE_EXTERNAL';description:string;mimeType?:string;sizeBytes?:number;source:'USER'|'ARCADIA'|'FUTURE_EXTERNAL'|'GOOGLE_DRIVE';pinned:boolean;projectId?:string;agentId?:string;createdAt:string;updatedAt:string;archivedAt?:string}
export type FileInput=Omit<FileReference,'id'|'createdAt'|'updatedAt'|'archivedAt'|'source'> & {id?:string;expectedUpdatedAt?:string};
export interface CalendarItem {id:string;title:string;description:string;startsAt:string;endsAt:string;allDay:boolean;projectId?:string;agentId?:string;createdAt:string;updatedAt:string;cancelledAt?:string;source:'LOCAL'|'GOOGLE_CALENDAR';externalId?:string;status:'CONFIRMED'|'CANCELLED'}
export type CalendarInput=Omit<CalendarItem,'id'|'createdAt'|'updatedAt'|'cancelledAt'|'source'|'externalId'|'status'|'endsAt'> & {endsAt?:string;id?:string;expectedUpdatedAt?:string;utcOffsetMinutes?:number};
export interface PersonalNotification {id:string;title:string;body:string;severity:'INFO'|'SUCCESS'|'WARNING'|'ERROR';targetKind:'TASK'|'NOTE'|'FILE'|'CALENDAR'|'PROJECT'|'AGENT'|'ACTIVITY';targetId:string;projectId?:string;agentId?:string;createdAt:string;readAt?:string;dismissedAt?:string;kind:string;dedupKey?:string}
export interface ProjectOverview {agentCount:number;openTaskCount:number;nextEventTitle?:string;nextEventAt?:string;recentNotes:string[];recentFiles:string[];recentActivity:string[]}
export interface TodayProjection {overdueCount:number;dueCount:number;calendarCount:number;overdueTasks:PersonalTask[];dueTasks:PersonalTask[];upcomingTasks:PersonalTask[];calendarToday:CalendarItem[];nextEvent?:CalendarItem;unreadNotifications:PersonalNotification[];recentNotes:PersonalNote[]}


/** Project contract (.arcadia/project.json), see src-tauri/src/services/project_manifest.rs */
export interface ProjectManifestDto {schema:'arcadia.project.v1';id:string;name:string;room:BackendRoom['key'];kind?:string|null;description?:string|null;commands?:Record<string,string|null>;health?:{port?:number|null;url?:string|null;process?:string|null}|null;capabilities?:unknown;events?:string|null}
export interface DiscoveredProjectDto {dirPath:string;folder:string;status:'READY'|'LINKED'|'INVALID'|'NONE';manifest?:ProjectManifestDto|null;error?:string|null;projectId?:string|null}
export type ProjectHealthStatus='ONLINE'|'OFFLINE'|'UNKNOWN'|'MISSING';
export interface ProjectSourceDto {projectId:string;manifestKey:string;dirPath:string;roomKey:BackendRoom['key'];healthStatus:ProjectHealthStatus;healthDetail?:string|null;healthCheckedAt?:string|null;manifest:ProjectManifestDto;pendingCommands?:number}
export interface CommandRunDto {id:string;projectId:string;commandKey:string;commandLine:string;dirPath:string;requestedBy:string;status:'PENDING_APPROVAL'|'APPROVED'|'RUNNING'|'SUCCEEDED'|'FAILED'|'CANCELLED'|'TIMED_OUT'|'DENIED'|'INTERRUPTED';exitCode?:number|null;outputTail:string;timeoutSecs:number;createdAt:string;resolvedAt?:string|null;startedAt?:string|null;finishedAt?:string|null}

export interface AgentMessageDto {id:string;fromAgentId:string;fromAgentName:string;fromProjectName:string;toAgentId:string;toAgentName:string;toProjectName:string;body:string;replyToId?:string|null;status:'PENDING_APPROVAL'|'SENT'|'READ'|'ANSWERED'|'DENIED';createdAt:string;resolvedAt?:string|null;readAt?:string|null}
export interface CapabilityToolDto {name:string;description?:string|null;inputSchema?:unknown}
export interface CapabilityLinkDto {consumerProjectId:string;consumerName:string;consumerRoom:string;providerProjectId:string;providerName:string;providerRoom:string;capability:string;status:'PROPOSED'|'APPROVED'|'REJECTED'|'STALE';mcpCommand?:string|null;tools:CapabilityToolDto[];server?:unknown;decidedAt?:string|null}
export interface CapabilityCallDto {id:string;agentId:string;agentName:string;consumerProjectId:string;consumerName:string;providerProjectId:string;providerName:string;capability:string;tool:string;input:unknown;mcpCommand?:string|null;providerDir:string;status:'PENDING_APPROVAL'|'APPROVED'|'RUNNING'|'SUCCEEDED'|'FAILED'|'DENIED'|'INTERRUPTED';result?:unknown;error?:string|null;createdAt:string;resolvedAt?:string|null;finishedAt?:string|null}
export interface CapabilityMapDto {links:CapabilityLinkDto[];unmet:{projectId:string;projectName:string;capability:string}[];calls:CapabilityCallDto[]}

export interface ProjectConnectionDto {
 projectId:string;projectStatus:BackendProject['status'];sourceCount:number;readableSourceCount:number;
 coverage:import('../memory/types').IndexCoverage|null;
 contract:{state:'NOT_REGISTERED'|'REGISTERED'|'INVALID';dirPath:string|null;commandKeys:string[];healthStatus:string|null;healthCheckedAt:string|null};
 pendingCommands:number;activeCommands:number;
}

export interface RunCursor{createdAt:string;id:string}
export interface RunSummary{id:string;commandKey:string;requestedBy:string;status:CommandRunDto['status'];exitCode:number|null;createdAt:string;startedAt:string|null;finishedAt:string|null}
export interface ProjectExecutionDto{projectId:string;projectStatus:BackendProject['status'];contract:ProjectConnectionDto['contract'];openRuns:RunSummary[];history:RunSummary[];nextCursor:RunCursor|null}
