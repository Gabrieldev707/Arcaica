export interface WorkspaceSource {id:string;displayName:string;canonicalPath:string;status:'ENABLED'|'DISABLED';policyRevision:number;projectIds:string[];exclusions:string[];createdAt:string;updatedAt:string}
export interface SourceInput {displayName:string;selectedPath:string;projectIds:string[];capabilities:string[]}
export interface AccessSubject {id:string;kind:string;agentId?:string;enabled:boolean;revision:number}
export interface SourceGrant {subjectId:string;sourceId:string;projectId?:string;capability:string;decision:'ALLOW'|'ASK'|'DENY';revision:number}
export interface IndexProgress {jobId:string;sourceId:string;sourceRevision:number;state:string;scanned:number;indexed:number;skipped:number;derivedBytes:number;lastErrorCode?:string;updatedAt:string}
export interface SourceRef {sourceId:string;documentId:string;revisionId:string;hash:string;start:number;end:number;projectId?:string;freshness:'CURRENT'|'STALE'|'UNAVAILABLE'}
export interface KnowledgeHit {title:string;excerpt:string;source:SourceRef;score:number;indexCoverage?:IndexCoverage}
export interface SourceReading {content:string;source:SourceRef;untrustedData:boolean;sourceName:string;relativePath:string;receipt?:import('../nucleus/graph/types').KnowledgeReceipt|null}
export interface PersonalMemory {id:string;kind:string;content:string;status:'PROPOSED'|'CONFIRMED'|'SUPERSEDED'|'ARCHIVED';source:string;createdAt:string;updatedAt:string;supersedesId?:string}
export interface MemoryEvidence {id:string;eventId?:string;sourceRef?:SourceRef;observedAt:string;origin:string;available:boolean}
export interface WorkspaceMonitor{sourceId:string;mode:'DISCOVERY'|'INDEX';enabled:boolean;revision:number;state:'PENDING'|'UPDATED'|'PARTIAL'|'UNAVAILABLE'|'PAUSED'|'INDEXING';fingerprint?:string|null;lastCheckedAt?:string|null;jobId?:string|null;lastErrorCode?:string|null;updatedAt:string}
export interface DiscoveredProject{id:string;rootSourceId:string;relativePath:string;displayName:string;fileIdentity:string;marker:string;state:'DETECTED'|'ASSOCIATED'|'IGNORED'|'MISSING';projectId?:string|null;sourceId?:string|null;updatedAt:string;blockedReason?:string|null}

export type IndexCoverageState='NOT_INDEXED'|'QUEUED'|'INDEXING'|'UPDATED'|'PARTIAL'|'PAUSED'|'INTERRUPTED'|'UNAVAILABLE';
export interface IndexCoverage{state:IndexCoverageState;sourceCount:number;indexedDocuments:number;unsupportedDocuments:number;partialSources:number;monitoredSources:number;checkedAt?:string|null}
export interface ProjectMemorySource{source:WorkspaceSource;monitor?:WorkspaceMonitor|null;job?:IndexProgress|null;coverage?:IndexCoverage|null;canRead:boolean;canIndex:boolean}
export interface ProjectMemoryStatus{project:import('../backend/types').BackendProject;sources:ProjectMemorySource[];coverage?:IndexCoverage|null}
export interface ConnectProjectInput{selectedPath:string;projectId?:string;projectName?:string}

