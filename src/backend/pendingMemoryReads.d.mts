import type {IntentContext} from './arcadiaApi';
import type {BackendApproval,BackendAgent} from './types';
export interface PendingMemoryRead {context:IntentContext;request:BackendApproval}
export class PendingMemoryReads {
 remember(agentId:string,receipt:PendingMemoryRead):void;
 get(agentId:string,runtimeState:BackendAgent['runtimeState']):PendingMemoryRead|undefined;
 clear(agentId:string):void;
}
