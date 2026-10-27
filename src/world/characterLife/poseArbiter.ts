import type {Channel,Layer,Priority} from './types';
export const priorityRank:Record<Priority,number>={EMERGENCY_ALERT:4,CONTEXT_ACTION:3,REACTION:2,MOVEMENT:1,IDLE:0};
/** One winning writer per channel; targets are applied against rig rest pose. */
export function resolvePose(layers:readonly Layer[],out:Partial<Record<Channel,Layer>>):void{
 for(const key in out)delete out[key as Channel];
 for(const layer of layers){if(!Number.isFinite(layer.weight)||layer.weight<=0)continue;const prior=out[layer.channel];if(!prior||priorityRank[layer.priority]>priorityRank[prior.priority]||priorityRank[layer.priority]===priorityRank[prior.priority]&&layer.owner<prior.owner)out[layer.channel]=layer;}
}
