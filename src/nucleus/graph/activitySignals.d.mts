import type {KnowledgeReceipt,GraphSnapshot} from './types';
export interface SignalSample{active:boolean;ids:string[];edgeIds:string[];progress:number;receipt?:KnowledgeReceipt;expiresAt?:number}
export interface ActivitySignals{accept(receipt:KnowledgeReceipt,snapshot:GraphSnapshot,now:number):boolean;sample(now:number):SignalSample;invalidate():void;dispose():void;stats():{pending:number;seen:number}}
export function createActivitySignals(options?:{maxPending?:number;maxSeen?:number;ttlMs?:number;durationMs?:number}):ActivitySignals;
