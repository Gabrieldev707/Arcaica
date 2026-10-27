import type {SourceRef} from '../../memory/types';
export interface KnowledgeReceipt{eventId:string;kind:'SOURCE_READ'|'INDEX_STARTED'|'INDEX_PROGRESS'|'INDEX_COMPLETE'|'MEMORY_CONFIRMED';occurredAt:string;sourceId?:string|null;documentId?:string|null;revisionId?:string|null;memoryId?:string|null;projectId?:string|null;agentId?:string|null;jobId?:string|null}
export interface ActivityQuery{after:number;projectId?:string;limit:number}
export interface ActivityPage{items:KnowledgeReceipt[];cursor:number;truncated:boolean}
export type GraphKind='PROJECT'|'PERSONAL'|'AGENT'|'SOURCE'|'DOCUMENT'|'PERSONAL_MEMORY'|'MEMORY'|'NOTE';
export interface GraphRequest {projectId?:string;focusId?:string;depth:1|2;nodeLimit:number;cursor?:string}
export interface GraphNode {id:string;kind:GraphKind;title:string;projectIds:string[];state:string;sourceRef?:SourceRef;indexCoverage?:import('../../memory/types').IndexCoverage}
export interface GraphEdge {id:string;from:string;to:string;relation:'BELONGS_TO'|'CONTAINS'|'EVIDENCED_BY';originId:string;state:string}
export interface GraphSnapshot {revision:string;nodes:GraphNode[];edges:GraphEdge[];meta:{truncated:boolean;nextCursor?:string;coverage:'REGISTERED_LOCAL_DATA';nodeLimit:number;edgeLimit:number}}

