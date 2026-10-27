import type {Notification} from '../core/types';
import type {SupportAction, SupportAdapter, SupportBot, SupportEvent, SupportLocation, SupportMotion, SupportPolicy, SupportResult} from './contracts';

const presences = new Set(['OFFLINE','IDLE','THINKING','WORKING','WAITING','BLOCKED','ALERT','SUCCESS','EXHAUSTED']);
const actions = new Set(['IDLE','ANALYZE','PRESENT','INSPECT','REPAIR','SCAN','PATROL','PLAY','REST','GREET','WAIT']);
const reasons = new Set(['FAILURE','ALERT','BLOCKED','PERMISSION','IMPORTANT']);
const stopped = new Set(['ALERT','BLOCKED','WAITING']);
const active = new Set(['WORKING','THINKING']);
function validLocation(location: SupportLocation) {
  return ['ROOM','CORRIDOR','DOME','PLAZA'].includes(location.kind) && Array.isArray(location.anchor) && location.anchor.length===3 && location.anchor.every(Number.isFinite) && (location.kind!=='ROOM'||!!location.roomId);
}

/** Core calls this once for an observed fact. No timers, I/O, clock reads or renderer writes. */
export function applySupportEvent(bots: readonly SupportBot[], event: SupportEvent): SupportResult {
  const bot = bots.find(item=>item.id===event.botId);
  const timestamp = Date.parse(event.timestamp);
  if (!bot || !event.id?.trim() || !Number.isFinite(timestamp) || timestamp<Date.parse(bot.updatedAt) || bot.processedEventIds.includes(event.id) || !presences.has(event.presence) || !actions.has(event.action) || (event.location&&!validLocation(event.location))) return {bots};
  const interruption = event.interruption;
  if (interruption && (!reasons.has(interruption.reason)||!interruption.message?.trim()||!interruption.nextAction?.trim())) return {bots};
  const continuingStop = stopped.has(event.presence);
  const detail = continuingStop ? interruption || bot.interrupted : undefined;
  const key = detail ? detail.incidentId || `${detail.reason}:${event.taskLabel ?? bot.taskLabel}` : undefined;
  const important = detail?.important===true || detail?.reason==='IMPORTANT';
  const shouldNotify = !!interruption && continuingStop && bot.presence!=='OFFLINE' && (active.has(bot.presence)||important) && key!==bot.notifiedIncidentKey;
  const changedActivity = event.action!==bot.action || event.presence!==bot.presence || (event.taskLabel!==undefined&&event.taskLabel!==bot.taskLabel);
  const next: SupportBot = {
    ...bot, presence:event.presence, action:event.action,
    location:event.location?{...event.location,anchor:[...event.location.anchor]}:bot.location,
    taskLabel:event.taskLabel ?? bot.taskLabel,
    startedAt:changedActivity?event.timestamp:bot.startedAt, updatedAt:event.timestamp,
    interrupted:detail?{...detail}:undefined,
    processedEventIds:[...bot.processedEventIds,event.id],
    notifiedIncidentKey:continuingStop?(shouldNotify?key:bot.notifiedIncidentKey):undefined,
  };
  let notification: Notification | undefined;
  if (shouldNotify && interruption) {
    const id=`support-event-${event.id}`;
    notification={id,title:`${bot.name} · atividade interrompida`,message:`${interruption.message} Próxima ação: ${interruption.nextAction}`,type:interruption.reason==='PERMISSION'?'ACTION_REQUIRED':interruption.reason==='FAILURE'?'ERROR':'WARNING',state:'UNREAD',linkedEntityType:'execution',linkedEntityId:id,createdAt:event.timestamp};
  }
  return {bots:bots.map(item=>item.id===bot.id?next:item),...(notification?{notification}:{})};
}

/** Allowlisted local reads only; configuration cannot silently allow external/destructive operations. */
export function supportPolicy(operation: string, configured?: SupportPolicy): SupportPolicy {
  if (configured==='DENY') return 'DENY';
  if (!['git.status','git.diff','maintenance.inspect','drone.scan','mascot.play'].includes(operation)) return 'ASK';
  return configured ?? 'ALLOW';
}

/** Explicit UI-controlled demo adapter. It neither reads Git nor runs host commands. */
export class MockSupportAdapter implements SupportAdapter {
  readonly source = 'LOCAL_SIMULATION' as const;
  inspectLocal(bot: SupportBot, request: {id: string; timestamp: string}): SupportEvent {
    const action: Record<SupportBot['kind'],SupportAction> = {GIT:'ANALYZE',MAINTENANCE:'INSPECT',DRONE:'SCAN',MASCOT:'PLAY'};
    return {...request,botId:bot.id,presence:bot.kind==='GIT'?'THINKING':'WORKING',action:action[bot.kind],taskLabel:`${bot.name}: atividade local simulada; nenhum executor real`};
  }
}

/** Closed 12-second local trajectory; bounded offsets from the Core-owned anchor.
 * elapsedSeconds is presentation time, frozen by the caller during pause. No Core updates.
 * Paused/reduced-motion/interrupted states return the safe anchor pose immediately.
 */
export function safeMotion(bot: SupportBot, elapsedSeconds: number, options: {paused?: boolean; reducedMotion?: boolean} = {}): SupportMotion {
  if (options.paused||options.reducedMotion||!Number.isFinite(elapsedSeconds)||!active.has(bot.presence)||bot.interrupted||['IDLE','REST','WAIT'].includes(bot.action)) return {offset:[0,0,0],yaw:0};
  const phase=((Math.max(0,elapsedSeconds)%12)/12)*Math.PI*2;
  const travel=bot.action==='PATROL'?.4:bot.action==='PLAY'?.25:bot.action==='INSPECT'?.12:0;
  const lift=bot.kind==='DRONE'?.08:bot.action==='GREET'?.04:0;
  return {offset:[Math.sin(phase)*travel,Math.sin(phase*2)*lift,(1-Math.cos(phase))*travel],yaw:Math.sin(phase)*.22};
}
