import type { Agent, CoreState, Presence } from '../core/types';
import type { IntentEnvelope, PlanPreview, PlannedAction } from '../nucleus/contracts';
import { MockCortexAdapter } from '../nucleus/adapters';
import type { PresenceAdapter } from './contracts';
import { presenceStates } from './contracts';

export class MockPresenceAdapter implements PresenceAdapter {
  async observe(agent: Readonly<Agent>, presence: Presence) {
    if(!presenceStates.includes(presence))throw new Error('Estado de presença inválido.');
    return {agentId:agent.id,presence,reason:'Observação de presença simulada; nenhuma execução real.'};
  }
}
/** Delegates all existing Nucleus inputs unchanged. Room plans use the same permission/runtime contracts. */
export class RoomCortexAdapter extends MockCortexAdapter {
  async interpret(intent: IntentEnvelope, core: Readonly<CoreState>): Promise<PlanPreview> {
    const scenario=intent.contextRefs.find(c=>c.startsWith('room-operation:'))?.split(':')[1];
    if(!scenario)return super.interpret(intent,core);
    const roomId=intent.contextRefs.find(c=>c.startsWith('room:'))?.slice(5);
    const agentId=intent.contextRefs.find(c=>c.startsWith('agent:'))?.slice(6);
    const room=core.rooms.find(r=>r.id===roomId&&!r.archived);
    const agent=core.agents.find(a=>a.id===agentId&&a.roomId===roomId);
    if(!room||room.projectId!==intent.projectId||!agent||intent.executionAdapter!==this.id||!['OBSERVE','PERMISSION','BLOCKED'].includes(scenario))throw new Error('Contexto local da sala inválido.');
    const project=core.projects.find(p=>p.id===room.projectId);if(!project||project.status==='ARCHIVED')throw new Error('Projeto indisponível.');
    const steps: PlannedAction[]=[{id:crypto.randomUUID(),objective:`Observar contexto de ${project.name}`,capability:'context.read',effect:'READ',permission:'ALLOW',target:project.name,estimatedTokens:120}];
    if(scenario!=='OBSERVE')steps.push({id:crypto.randomUUID(),objective:scenario==='PERMISSION'?'Simular publicação do registro da sala':'Simular arquivamento da referência',capability:scenario==='PERMISSION'?'github.publish':'project.archive',effect:scenario==='PERMISSION'?'EXTERNAL':'DESTRUCTIVE',permission:scenario==='PERMISSION'?'ASK':'DENY',target:scenario==='PERMISSION'?`GitHub / ${project.name} / room-${intent.id.slice(0,8)}`:`Referência Arcádia / ${project.name}`,estimatedTokens:180});
    return {id:crypto.randomUUID(),revision:1,intent,title:intent.text,kind:scenario==='OBSERVE'?'QUICK_ACTION':'MISSION',projectIds:[project.id],participantAgentIds:[agent.id],steps,estimatedTokens:steps.reduce((s,a)=>s+a.estimatedTokens,0),status:'DRAFT'};
  }
}
