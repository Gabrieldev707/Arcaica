import type { Presence } from '../core/types';
import type { CommandEngine } from '../nucleus/engine';
import { presenceStates } from './contracts';
import type { PresenceAdapter, RoomHost, RoomOperation } from './contracts';

const ended=new Set(['COMPLETED','CANCELLED','FAILED','INTERRUPTED']);
export class RoomController {
  private observationVersions=new Map<string,number>();
  constructor(private host: RoomHost, private engine: CommandEngine, private adapter: PresenceAdapter) {}
  available(agentId: string) {
    const preview=this.host.readCommand().preview;
    return !this.host.readCommand().runs.some(r=>!ended.has(r.status)&&r.plan.participantAgentIds.includes(agentId)) && !(preview?.status==='DRAFT'&&preview.intent.contextRefs.includes(`agent:${agentId}`));
  }
  async prepare(roomId: string, agentId: string, operation: RoomOperation) {
    const room=this.host.readCore().rooms.find(r=>r.id===roomId&&!r.archived);
    const agent=this.host.readCore().agents.find(a=>a.id===agentId&&a.roomId===roomId);
    const command=this.host.readCommand();
    if(!room?.projectId||!agent||!['IDLE','SUCCESS'].includes(agent.presence)||!this.available(agentId))return this.host.reportError('Escolha um agente disponível, sem execução ou plano reservado.');
    if(command.planning||command.preview?.status==='DRAFT')return this.host.reportError('Revise ou descarte o plano pendente antes de preparar outro.');
    if(command.emergency!=='CLEAR')return this.host.reportError('A pausa de emergência impede novas operações.');
    this.host.reportError();this.host.updateCore(core=>{core.agents.find(a=>a.id===agentId)!.presence='THINKING';});
    await this.engine.interpret({kind:operation==='OBSERVE'?'MONITOR':'CREATE',text:operation==='OBSERVE'?`Observar a atividade de ${agent.name}`:operation==='PERMISSION'?'Publicar registro da sala · demonstração':'Verificar política destrutiva · demonstração',projectId:room.projectId,capability:operation==='BLOCKED'?'project.archive':operation==='PERMISSION'?'github.publish':'local.report',executionAdapter:'local-simulator',contextRefs:[`project:${room.projectId}`,`room:${roomId}`,`agent:${agentId}`,`room-operation:${operation}`]});
    if(!this.host.readCommand().preview)this.host.updateCore(core=>{const a=core.agents.find(a=>a.id===agentId);if(a?.presence==='THINKING')a.presence='IDLE';});
  }
  start(roomId: string) {
    const plan=this.host.readCommand().preview;
    if(plan?.status==='DRAFT'&&plan.intent.contextRefs.includes(`room:${roomId}`))this.engine.startPreview();
  }
  discard(roomId: string) {
    const plan=this.host.readCommand().preview;if(plan?.status!=='DRAFT'||!plan.intent.contextRefs.includes(`room:${roomId}`))return;
    this.engine.discardPreview();
    const agentId=plan.intent.contextRefs.find(c=>c.startsWith('agent:'))?.slice(6);
    if(agentId&&this.available(agentId))this.host.updateCore(core=>{const agent=core.agents.find(a=>a.id===agentId);if(agent?.presence==='THINKING')agent.presence='IDLE';});
  }
  async observe(agentId: string, presence: Presence) {
    const agent=this.host.readCore().agents.find(a=>a.id===agentId);if(!agent||!this.available(agentId))return this.host.reportError('Presença controlada por plano/execução. Revise, conclua ou cancele pelo Núcleo.');
    const version=(this.observationVersions.get(agentId)||0)+1;this.observationVersions.set(agentId,version);
    let observed;
    try { observed=await this.adapter.observe(agent,presence); } catch(error) { return this.host.reportError(error instanceof Error?error.message:'Observação de presença indisponível.'); }
    if(this.observationVersions.get(agentId)!==version)return;
    if(!this.available(agentId))return this.host.reportError('O agente iniciou trabalho; observação não aplicada.');
    if(observed.agentId!==agentId||!presenceStates.includes(observed.presence))return this.host.reportError('Observação inválida ou de outro agente rejeitada.');
    this.host.updateCore(core=>{const a=core.agents.find(a=>a.id===agentId)!;a.presence=observed.presence;a.currentMissionId=undefined;});this.host.reportError();
  }
}
