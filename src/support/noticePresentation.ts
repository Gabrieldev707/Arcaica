import type {CoreState} from '../core/types';
import type {CommandState} from '../nucleus/contracts';
/** One operational notice: supplement existing permission with the responsible character. */
export function supportPermissionOwner(core:CoreState,command:CommandState){
 if(command.emergency!=='CLEAR'||!command.notice?.permissionId)return;
 const request=command.permissions.find(p=>p.id===command.notice?.permissionId&&p.status==='PENDING');
 const run=request&&command.runs.find(r=>r.id===request.executionId);
 return run&&core.supportBots?.find(bot=>run.plan.intent.contextRefs.includes(`support:${bot.id}`)&&bot.interrupted?.reason==='PERMISSION');
}
