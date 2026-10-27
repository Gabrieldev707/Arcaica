import type { Agent, CoreState, Presence } from '../core/types';
import type { AgentVisual, PresenceWorldState } from './contracts';

const profiles: Record<Presence,Omit<AgentVisual,'agentId'|'presence'|'led'>> = {
  IDLE: {label:'Disponível',expression:'neutral',intensity:2,floatAmplitude:.04,floatSpeed:1.5,tilt:0,armAngle:.32},
  THINKING: {label:'Pensando',expression:'thinking',intensity:1.5,floatAmplitude:.025,floatSpeed:1,tilt:.12,armAngle:.75},
  WORKING: {label:'Trabalhando',expression:'focused',intensity:2.2,floatAmplitude:.025,floatSpeed:2,tilt:-.04,armAngle:.6},
  WAITING: {label:'Aguardando',expression:'waiting',intensity:1.2,floatAmplitude:.02,floatSpeed:.8,tilt:0,armAngle:.32},
  BLOCKED: {label:'Bloqueado',expression:'error',intensity:1.6,floatAmplitude:.012,floatSpeed:.8,tilt:0,armAngle:.2},
  ALERT: {label:'Alerta',expression:'alert',intensity:2.5,floatAmplitude:.018,floatSpeed:2,tilt:.04,armAngle:.55},
  SUCCESS: {label:'Sucesso',expression:'smile',intensity:2.2,floatAmplitude:.05,floatSpeed:1.7,tilt:-.07,armAngle:.95},
  EXHAUSTED: {label:'Esgotado',expression:'tired',intensity:.55,floatAmplitude:.01,floatSpeed:.5,tilt:.08,armAngle:.15},
  OFFLINE: {label:'Offline',expression:'off',intensity:.1,floatAmplitude:0,floatSpeed:0,tilt:0,armAngle:.15},
};
export function projectAgent(agent: Agent): AgentVisual {
  const led = agent.presence==='OFFLINE'?'#697485':agent.presence==='BLOCKED'?'#ff7287':agent.presence==='ALERT'?'#ff9a64':agent.presence==='WAITING'?'#ffc66b':agent.presence==='SUCCESS'?'#65d5b6':agent.appearance.accent;
  return {agentId:agent.id,presence:agent.presence,led,...profiles[agent.presence]};
}
/** Consumes committed Core facts/events. Rendering cannot mutate this projection. */
export function projectPresence(previous: CoreState | undefined, core: CoreState, prior?: PresenceWorldState): PresenceWorldState {
  const revision=(prior?.revision||0)+1;
  const events=[...(prior?.events||[])];
  for(const agent of core.agents){
    const before=previous?.agents.find(a=>a.id===agent.id);
    if(before && (before.presence!==agent.presence || before.roomId!==agent.roomId))events.push({id:crypto.randomUUID(),type:before.roomId!==agent.roomId?'AGENT_MOVED':'AGENT_STATUS_CHANGED',timestamp:new Date().toISOString(),source:{type:'mock-runtime',id:'core-local'},entity:{type:'agent',id:agent.id},payload:{from:before.presence,to:agent.presence,roomId:agent.roomId,revision,simulated:true}});
  }
  if(events.length!==(prior?.events.length||0))events.push({id:crypto.randomUUID(),type:'WORLD_STATE_UPDATED',timestamp:new Date().toISOString(),source:{type:'presence-manager',id:'presence-world'},entity:{type:'world',id:'arcadia'},payload:{revision,simulated:true}});
  return {revision,agents:Object.fromEntries(core.agents.map(a=>[a.id,projectAgent(a)])),events:events.slice(-200)};
}
