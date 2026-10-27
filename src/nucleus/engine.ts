import type { CoreState, Mission, Task } from '../core/types';
import type { CommandHost, CommandState, CortexAdapter, ExecutionRun, IntentInput, PermissionRequest, PlannedAction, RuntimeAdapter } from './contracts';
import { initialCommandState } from './fixtures';

const terminal = new Set(['COMPLETED', 'CANCELLED', 'FAILED', 'INTERRUPTED']);
const now = () => new Date().toISOString();
const uuid = () => crypto.randomUUID();

/** Mock Core controller: permission gates and lifecycle live here, never in JSX/R3F. */
export class CommandEngine {
  private state: CommandState;
  private timers = new Map<string, ReturnType<typeof setTimeout>>();
  private interpretation = 0;
  constructorOptions = { stepDelayMs: 1600, backgroundDelayMs: 1400 };
  constructor(private host: CommandHost, private cortex: CortexAdapter, private runtime: RuntimeAdapter) {
    this.state = initialCommandState(host.readCore());
  }
  getSnapshot() { return this.state; }
  private change(mutate: (state: CommandState, core: CoreState) => void) {
    const next = structuredClone(this.state);
    const core = structuredClone(this.host.readCore());
    mutate(next, core);
    this.state = next;
    this.host.publish(next, core);
  }
  private event(state: CommandState, type: string, message: string, run?: ExecutionRun, source: 'mock-cortex' | 'mock-runtime' | 'permission-service' | 'command-center' = 'command-center') {
    const action = run?.plan.steps[run.currentStep];
    const request = run && state.permissions.find(p => p.executionId === run.id && p.action.id === action?.id);
    state.events.push({ id: uuid(), type, timestamp: now(), source: { type: source, id: source === 'mock-runtime' ? this.runtime.id : undefined }, entity: run ? { type: 'execution', id: run.id } : undefined, payload: { executionId: run?.id, missionId: run?.missionId, planId: run?.plan.id, planRevision: run?.plan.revision, actionId: action?.id, permissionId: request?.id, decision: request?.decision, simulated: true }, message });
  }
  private error(message: string) { this.change(state => { state.error = message; }); }
  clearError() { this.change(state => { state.error = undefined; }); }
  private stopTimer(id: string) { const timer = this.timers.get(id); if (timer) clearTimeout(timer); this.timers.delete(id); }
  private notify(state: CommandState, core: CoreState, title: string, message: string, run: ExecutionRun, permissionId?: string) {
    const id = uuid();
    core.notifications.unshift({ id, title, message, type: permissionId ? 'ACTION_REQUIRED' : 'INFO', state: 'UNREAD', linkedEntityType: permissionId ? 'permission' : run.missionId ? 'mission' : 'execution', linkedEntityId: permissionId || run.missionId || run.id, createdAt: now() });
    state.notice = { id, title, message, permissionId };
    this.event(state, 'NOTIFICATION_CREATED', title, run);
  }
  dismissNotice() { this.change(state => { state.notice = undefined; }); }

  async interpret(input: IntentInput) {
    const sequence = ++this.interpretation;
    this.change(state => { state.planning = true; state.error = undefined; state.preview = undefined; });
    try {
      const intent = { ...input, text: input.text.trim(), id: uuid(), createdAt: now() };
      const plan = await this.cortex.interpret(intent, this.host.readCore());
      if (sequence !== this.interpretation) return;
      this.change(state => { state.planning = false; state.preview = plan; this.event(state, 'INTENT_INTERPRETED', 'Intenção interpretada pelo Cortex local; nenhuma execução iniciada.', undefined, 'mock-cortex'); this.event(state, 'PLAN_PREVIEW_CREATED', `Plano preparado: ${plan.steps.length} ações para revisão.`, undefined, 'mock-cortex'); });
    } catch (error) {
      if (sequence !== this.interpretation) return;
      this.change(state => { state.planning = false; state.error = error instanceof Error ? error.message : 'Não foi possível interpretar a intenção.'; });
    }
  }
  discardPreview() { ++this.interpretation; this.change(state => { if (state.preview) state.preview.status = 'DISCARDED'; state.planning = false; this.event(state, 'PLAN_PREVIEW_DISCARDED', 'Plano descartado antes da execução.'); }); }

  startPreview() {
    const preview = this.state.preview;
    if (!preview || preview.status !== 'DRAFT' || this.state.planning) return;
    if (this.state.emergency !== 'CLEAR') return this.error('A pausa de emergência impede novas execuções. Retome o sistema explicitamente.');
    if (this.state.adapters.find(a => a.id === this.runtime.id)?.status !== 'CONNECTED') return this.error('Restaure o simulador local antes de iniciar.');
    if (preview.estimatedTokens > this.state.budget.limit - this.state.budget.used) return this.error('O plano excede o saldo do orçamento simulado. Ajuste o limite antes de iniciar.');
    const executionId = uuid();
    this.change((state, core) => {
      if (!state.preview || state.preview.status !== 'DRAFT') return;
      state.preview.status = 'REVIEWED';
      const plan = structuredClone(state.preview);
      const missionId = plan.kind === 'MISSION' ? uuid() : undefined;
      const taskIds = missionId ? plan.steps.map(() => uuid()) : [];
      const mission: Mission | undefined = missionId ? { id: missionId, title: plan.title, objective: plan.intent.text, status: 'DRAFT', projectIds: plan.projectIds, participantAgentIds: plan.participantAgentIds, taskIds, contextIds: plan.intent.contextRefs, artifactIds: [], findingIds: [] } : undefined;
      if (mission) core.missions.push(mission);
      const run: ExecutionRun = { id: executionId, plan, missionId, taskIds, adapterId: this.runtime.id, status: 'STARTING', currentStep: 0, grants: [], epoch: 0, origin: 'INTENT', pausedByEmergency: false, output: [], createdAt: now() };
      state.runs.unshift(run);
      if (missionId) plan.steps.forEach((step, i) => {
        const capabilityId = `capability-${step.id}`;
        core.capabilities.push({ id: capabilityId, name: step.objective, providerType: 'runtime', providerId: this.runtime.id, permissionLevel: step.permission, health: 'AVAILABLE' });
        core.tasks.push({ id: taskIds[i], missionId, objective: step.objective, status: i === 0 ? 'READY' : 'PENDING', assigneeAgentId: plan.participantAgentIds[0], capabilityId, dependencyIds: i ? [taskIds[i - 1]] : [], contextIds: plan.intent.contextRefs, artifactIds: [] });
      });
      if (mission) { this.event(state, 'MISSION_CREATED', 'Missão criada como DRAFT a partir do plano revisado.', run); mission.status = 'READY'; this.event(state, 'MISSION_READY', 'Plano revisado pelo usuário; ações ainda passam pelas permissões.', run); }
      this.event(state, 'EXECUTION_CREATED', 'Execução criada no simulador local.', run, 'mock-runtime');
      state.error = undefined;
    });
    void this.advance(executionId);
  }

  private scopeKey(run: ExecutionRun, action: PlannedAction) {
    return JSON.stringify([this.runtime.mode, run.adapterId, run.plan.intent.projectId, action.capability, action.effect, action.target]);
  }
  private permission(run: ExecutionRun, action: PlannedAction) {
    // A hard DENY cannot be elevated by a cached grant or by a preview.
    if (action.permission === 'DENY') return 'DENY';
    return this.state.scopeRules[this.scopeKey(run, action)] || action.permission;
  }
  private block(id: string, reason: ExecutionRun['blockedReason'], message: string) {
    this.stopTimer(id);
    this.change((state, core) => {
      const run = state.runs.find(r => r.id === id);
      if (!run || terminal.has(run.status)) return;
      run.epoch++; run.status = 'WAITING'; run.blockedReason = reason;
      const task = core.tasks.find(t => t.id === run.taskIds[run.currentStep]); if (task && task.status !== 'DONE') task.status = 'BLOCKED';
      const mission = core.missions.find(m => m.id === run.missionId); if (mission) mission.status = 'PAUSED';
      this.setPresence(core, run, 'BLOCKED');
      this.event(state, reason === 'BUDGET' ? 'USAGE_LIMIT_REACHED' : reason === 'CONNECTION' ? 'CONNECTOR_DOWN' : 'EXECUTION_WAITING', message, run, 'mock-runtime');
      this.notify(state, core, 'Execução bloqueada', message, run);
    });
  }
  private setPresence(core: CoreState, run: ExecutionRun, presence: 'WORKING' | 'WAITING' | 'BLOCKED' | 'SUCCESS' | 'IDLE') {
    run.plan.participantAgentIds.forEach(id => { const agent = core.agents.find(a => a.id === id); if (agent) { agent.presence = presence; agent.currentMissionId = presence === 'IDLE' ? undefined : run.missionId; } });
  }
  private async advance(id: string) {
    const run = this.state.runs.find(r => r.id === id);
    if (!run || terminal.has(run.status) || run.status === 'READY_TO_COMPLETE' || run.status === 'PAUSED' || this.state.emergency !== 'CLEAR') return;
    if (run.blockedReason === 'DENIED' || run.blockedReason === 'POLICY') return;
    const action = run.plan.steps[run.currentStep];
    if (!action) return;
    if (this.state.adapters.find(a => a.id === run.adapterId)?.status !== 'CONNECTED') return this.block(id, 'CONNECTION', 'O simulador local está offline. Restaure a conexão e retome explicitamente.');
    if (this.state.budget.used + action.estimatedTokens > this.state.budget.limit) return this.block(id, 'BUDGET', 'Limite simulado atingido; nenhuma nova ação foi executada.');
    const policy = this.permission(run, action);
    if (policy === 'DENY') return this.block(id, 'POLICY', 'DENY: a operação destrutiva foi bloqueada pela política local.');
    if (policy === 'ASK' && !run.grants.includes(action.id)) {
      if (this.state.permissions.some(p => p.executionId === id && p.action.id === action.id && p.status === 'PENDING')) return;
      this.change((state, core) => {
        const current = state.runs.find(r => r.id === id)!;
        const request: PermissionRequest = { id: uuid(), executionId: id, missionId: current.missionId, taskId: current.taskIds[current.currentStep], projectId: current.plan.intent.projectId, action: structuredClone(action), adapterId: current.adapterId, planRevision: current.plan.revision, scopeKey: this.scopeKey(current, action), status: 'PENDING', createdAt: now() };
        state.permissions.unshift(request); current.status = 'WAITING'; current.blockedReason = 'PERMISSION';
        const task = core.tasks.find(t => t.id === request.taskId); if (task) task.status = 'WAITING';
        const mission = core.missions.find(m => m.id === current.missionId); if (mission && mission.status === 'READY') { mission.status = 'ACTIVE'; this.event(state, 'MISSION_STARTED', 'Missão ativa; primeira ação aguarda permissão.', current); }
        this.setPresence(core, current, 'WAITING');
        this.event(state, 'APPROVAL_REQUIRED', `ASK: ${action.objective}. A ação aguarda decisão.`, current, 'permission-service');
        if (task) this.event(state, 'TASK_WAITING', 'Task aguarda permissão; o adapter ainda não foi chamado.', current);
        this.notify(state, core, 'Permissão necessária', action.objective, current, request.id);
      });
      return;
    }
    const epoch = run.epoch;
    try {
      const ack = await this.runtime.start(structuredClone(run), structuredClone(action));
      const latest = this.state.runs.find(r => r.id === id);
      if (!latest || latest.epoch !== epoch || terminal.has(latest.status) || this.state.emergency !== 'CLEAR') return;
      if (!ack.accepted || ack.executionId !== id || ack.status !== 'RUNNING') throw new Error('O adapter não confirmou o início desta execução.');
      this.change((state, core) => {
        const current = state.runs.find(r => r.id === id)!;
        current.status = 'RUNNING'; current.blockedReason = undefined;
        const mission = core.missions.find(m => m.id === current.missionId); if (mission) { if (mission.status === 'READY') this.event(state, 'MISSION_STARTED', 'Missão em execução simulada.', current); mission.status = 'ACTIVE'; }
        const task = core.tasks.find(t => t.id === current.taskIds[current.currentStep]); if (task) task.status = 'WORKING';
        this.setPresence(core, current, 'WORKING');
        if (task) this.event(state, 'TASK_STARTED', action.objective, current);
        this.event(state, 'EXECUTION_STARTED', `${policy}: ação liberada para o simulador local.`, current, 'mock-runtime');
      });
      this.stopTimer(id);
      this.timers.set(id, setTimeout(() => { this.timers.delete(id); void this.finishStep(id, epoch); }, this.constructorOptions.stepDelayMs));
    } catch (error) { this.fail(id, error); }
  }
  private async finishStep(id: string, epoch: number) {
    const run = this.state.runs.find(r => r.id === id);
    if (!run || run.epoch !== epoch || run.status !== 'RUNNING' || this.state.emergency !== 'CLEAR') return;
    const step = run.plan.steps[run.currentStep];
    if (this.permission(run, step) === 'DENY' || (this.permission(run, step) === 'ASK' && !run.grants.includes(step.id))) return this.block(id, 'POLICY', 'A permissão não é mais válida para esta ação.');
    if (this.state.budget.used + step.estimatedTokens > this.state.budget.limit) return this.block(id, 'BUDGET', 'O orçamento foi reduzido; a ação simulada foi interrompida.');
    try {
      const ack = await this.runtime.advance(structuredClone(run), structuredClone(step));
      const latest = this.state.runs.find(r => r.id === id);
      if (!latest || latest.epoch !== epoch || latest.status !== 'RUNNING' || this.state.emergency !== 'CLEAR') return;
      if (!ack.accepted || ack.executionId !== id || ack.status !== 'RUNNING' || !ack.output) throw new Error('O adapter não retornou um resultado válido para esta execução.');
      if (this.state.budget.used + step.estimatedTokens > this.state.budget.limit) return this.block(id, 'BUDGET', 'O orçamento mudou durante a resposta simulada; resultado não contabilizado.');
      this.change((state, core) => {
        const current = state.runs.find(r => r.id === id)!;
        const task = core.tasks.find(t => t.id === current.taskIds[current.currentStep]);
        if (task) task.status = 'DONE'; current.output.push(ack.output!);
        state.budget.used += step.estimatedTokens;
        if (step.effect !== 'READ') {
          const artifact = { id: uuid(), executionId: current.id, missionId: current.missionId, taskId: task?.id, title: step.objective, content: ack.output!, state: 'PARTIAL' as const, provenance: 'SIMULATED' as const };
          state.artifacts.push(artifact); if (task) task.artifactIds.push(artifact.id);
          core.missions.find(m => m.id === current.missionId)?.artifactIds.push(artifact.id);
        }
        this.event(state, 'EXECUTION_OUTPUT', ack.output!, current, 'mock-runtime');
        if (task) this.event(state, 'TASK_COMPLETED', 'Resultado simulado validado; Task DONE.', current);
        this.event(state, 'USAGE_UPDATED', `${step.estimatedTokens} tokens fictícios contabilizados no orçamento simulado.`, current);
        current.currentStep++;
        if (current.currentStep === current.plan.steps.length) {
          current.status = current.missionId ? 'READY_TO_COMPLETE' : 'COMPLETED';
          if (!current.missionId) { current.completedAt = now(); state.artifacts.filter(a => a.executionId === current.id).forEach(a => { a.state = 'FINAL'; }); this.event(state, 'EXECUTION_COMPLETED', 'Ação rápida simulada concluída; nenhuma missão foi criada.', current, 'mock-runtime'); }
          this.setPresence(core, current, 'SUCCESS');
          if (current.missionId) { this.event(state, 'MISSION_READY_TO_COMPLETE', 'Todas as tarefas terminaram. A conclusão da missão aguarda confirmação.', current); this.notify(state, core, 'Resultado pronto para revisão', 'Confira o resumo e confirme a conclusão no Núcleo.', current); }
        } else {
          current.status = 'STARTING'; const next = core.tasks.find(t => t.id === current.taskIds[current.currentStep]); if (next) next.status = 'READY';
        }
      });
      const completed = this.state.runs.find(r => r.id === id);
      if (completed?.status === 'STARTING') void this.advance(id);
      else if (completed?.status === 'COMPLETED' && completed.plan.navigationTarget) this.host.navigate(completed.plan.navigationTarget.page, completed.plan.navigationTarget.entityId);
    } catch (error) { this.fail(id, error); }
  }
  private fail(id: string, error: unknown) {
    this.stopTimer(id);
    this.change((state, core) => {
      const run = state.runs.find(r => r.id === id); if (!run || terminal.has(run.status) || run.status === 'PAUSED' || state.emergency !== 'CLEAR') return;
      run.status = 'FAILED'; run.epoch++; const message = error instanceof Error ? error.message : 'Falha no adapter simulado.';
      run.output.push(message);
      const task = core.tasks.find(t => t.id === run.taskIds[run.currentStep]); if (task) task.status = 'FAILED';
      const mission = core.missions.find(m => m.id === run.missionId); if (mission) mission.status = 'FAILED';
      this.setPresence(core, run, 'BLOCKED'); this.event(state, 'EXECUTION_FAILED', message, run, 'mock-runtime'); this.notify(state, core, 'Falha no runtime simulado', message, run);
    });
  }

  decidePermission(id: string, decision: 'ALLOW_ONCE' | 'ALWAYS_ALLOW' | 'DENY') {
    const request = this.state.permissions.find(p => p.id === id);
    if (!request || request.status !== 'PENDING') return;
    const run = this.state.runs.find(r => r.id === request.executionId);
    if (!run || terminal.has(run.status) || run.plan.revision !== request.planRevision || run.plan.steps[run.currentStep]?.id !== request.action.id) {
      this.change(state => { state.permissions.find(p => p.id === id)!.status = 'EXPIRED'; }); return;
    }
    this.change((state, core) => {
      const current = state.runs.find(r => r.id === request.executionId)!;
      const item = state.permissions.find(p => p.id === id)!;
      item.decision = decision; item.status = decision === 'DENY' ? 'DENIED' : 'GRANTED'; item.decidedAt = now();
      if (state.notice?.permissionId === id) state.notice = undefined;
      core.notifications = core.notifications.map(n => n.linkedEntityType === 'permission' && n.linkedEntityId === id ? { ...n, state: 'READ' } : n);
      if (decision === 'DENY') {
        current.epoch++; current.status = 'WAITING'; current.blockedReason = 'DENIED';
        const task = core.tasks.find(t => t.id === item.taskId); if (task) task.status = 'BLOCKED';
        const mission = core.missions.find(m => m.id === item.missionId); if (mission) mission.status = 'PAUSED'; this.setPresence(core, current, 'BLOCKED');
        this.event(state, 'APPROVAL_DENIED', 'Usuário negou a ação; nada foi enviado ao adapter.', current, 'permission-service');
      } else {
        current.grants.push(item.action.id); current.blockedReason = undefined;
        if (decision === 'ALWAYS_ALLOW') { state.scopeRules[item.scopeKey] = 'ALLOW'; this.event(state, 'PERMISSION_CHANGED', 'ALLOW salvo somente para este adapter simulado, projeto, capability, efeito e destino nesta sessão.', current, 'permission-service'); }
        this.event(state, 'APPROVAL_GRANTED', decision === 'ALLOW_ONCE' ? 'Permissão concedida uma vez para esta ação e revisão do plano.' : 'Permissão concedida para o escopo exibido.', current, 'permission-service');
      }
    });
    if (decision !== 'DENY' && this.state.emergency === 'CLEAR' && this.state.runs.find(r => r.id === run.id)?.status !== 'PAUSED') void this.advance(run.id);
  }
  async pauseRun(id: string, emergency = false) {
    const run = this.state.runs.find(r => r.id === id); if (!run || terminal.has(run.status) || run.status === 'READY_TO_COMPLETE') return true;
    if (run.status === 'PAUSED' && run.pauseAcknowledged) return true;
    this.stopTimer(id);
    this.change((state, core) => { const current = state.runs.find(r => r.id === id)!; current.epoch++; current.status = 'PAUSED'; current.pauseAcknowledged = false; current.pausedByEmergency = emergency; const task = core.tasks.find(t => t.id === current.taskIds[current.currentStep]); if (task && task.status !== 'DONE') task.status = 'WAITING'; this.setPresence(core, current, 'WAITING'); this.event(state, 'EXECUTION_PAUSE_REQUESTED', 'Pausa solicitada ao adapter; novas ações já estão suspensas.', current); });
    const epoch = this.state.runs.find(r => r.id === id)!.epoch;
    try { const ack = await this.runtime.pause(id); if (!ack.accepted || ack.executionId !== id || ack.status !== 'PAUSED') throw new Error('O adapter não confirmou a pausa.'); this.change((state,core) => { const current = state.runs.find(r => r.id === id)!; if (current.status === 'PAUSED' && current.epoch === epoch) { current.pauseAcknowledged = true; const mission=core.missions.find(m=>m.id===current.missionId);if(mission)mission.status='PAUSED';this.event(state, current.missionId ? 'MISSION_PAUSED' : 'EXECUTION_PAUSED', 'Pausa confirmada pelo adapter simulado.', current, 'mock-runtime'); } }); return true; } catch (error) { this.error(error instanceof Error ? error.message : 'Falha ao confirmar a pausa.'); return false; }
  }
  async emergencyPause() {
    if (this.state.emergency !== 'CLEAR') return;
    this.change(state => { state.emergency = 'PAUSING'; this.event(state, 'EMERGENCY_PAUSE_REQUESTED', 'Gate global fechado. Nenhuma nova ação pode iniciar.'); });
    const ids = this.state.runs.filter(r => !terminal.has(r.status) && r.status !== 'READY_TO_COMPLETE' && (r.status !== 'PAUSED' || r.pauseAcknowledged !== true)).map(r => r.id);
    const acknowledgements = await Promise.all(ids.map(id => this.pauseRun(id, true)));
    if (acknowledgements.every(Boolean)) this.change(state => { state.emergency = 'PAUSED'; this.event(state, 'EMERGENCY_PAUSE_CONFIRMED', 'Simulador confirmou pausa. Aprovações e resultados parciais permanecem disponíveis.'); });
  }
  async resumeRun(id: string) {
    const run = this.state.runs.find(r => r.id === id);
    if (!run || !['PAUSED', 'WAITING'].includes(run.status)) return;
    if (run.status === 'PAUSED' && run.pauseAcknowledged !== true) return this.error('RESUME_BLOCKED: o adapter ainda não confirmou a pausa.');
    if (this.state.emergency !== 'CLEAR') return this.error('Retome o sistema antes de retomar uma missão.');
    if (run.blockedReason === 'DENIED' || run.blockedReason === 'POLICY') return this.error('A ação foi negada. Cancele esta execução e prepare um novo plano; a negativa não pode ser contornada por Retomar.');
    if (await this.runtime.health() !== 'CONNECTED') return this.error('RESUME_BLOCKED: simulador offline.');
    if (this.state.budget.used + (run.plan.steps[run.currentStep]?.estimatedTokens || 0) > this.state.budget.limit) return this.error('RESUME_BLOCKED: orçamento simulado insuficiente.');
    if (this.state.permissions.some(p => p.executionId === id && p.status === 'PENDING')) return this.error('RESUME_BLOCKED: decida a permissão pendente antes de retomar.');
    const epoch = run.epoch;
    try {
      const ack = await this.runtime.resume(id); const current = this.state.runs.find(r => r.id === id);
      if (!ack.accepted || ack.executionId !== id || ack.status !== 'RUNNING') return this.error('O adapter não confirmou a retomada desta execução.');
      if (!current || current.epoch !== epoch || terminal.has(current.status) || this.state.emergency !== 'CLEAR') return;
      this.change(state => { const latest = state.runs.find(r => r.id === id)!; latest.status = 'STARTING'; latest.pausedByEmergency = false; latest.blockedReason = undefined; this.event(state, 'MISSION_RESUMED', 'Conexão, orçamento e permissões revalidados.', latest, 'mock-runtime'); state.error = undefined; });
      void this.advance(id);
    } catch (error) { this.error(error instanceof Error ? error.message : 'Falha ao retomar.'); }
  }
  async resumeSystem() {
    if (this.state.emergency !== 'PAUSED') return;
    if (await this.runtime.health() !== 'CONNECTED') return this.error('RESUME_BLOCKED: restaure o simulador antes de abrir o gate global.');
    const ids = this.state.runs.filter(r => r.pausedByEmergency).map(r => r.id);
    this.change(state => { state.emergency = 'CLEAR'; this.event(state, 'EMERGENCY_PAUSE_RELEASED', 'Gate global liberado pelo usuário; cada execução será revalidada.'); });
    for (const id of ids) await this.resumeRun(id);
  }
  async cancelRun(id: string) {
    const run = this.state.runs.find(r => r.id === id); if (!run || terminal.has(run.status)) return;
    this.stopTimer(id);
    this.change(state => { const current = state.runs.find(r => r.id === id)!; current.epoch++; current.status = 'INTERRUPTED'; this.event(state, 'EXECUTION_CANCEL_REQUESTED', 'Cancelamento confirmado pelo usuário e enviado ao simulador.', current); });
    try {
    const ack = await this.runtime.cancel(id);
    if (!ack.accepted || ack.status !== 'CANCELLED' || ack.executionId !== id) return this.error('O adapter não confirmou o cancelamento.');
    this.change((state, core) => { const current = state.runs.find(r => r.id === id)!; current.status = 'CANCELLED'; current.pausedByEmergency = false; const mission = core.missions.find(m => m.id === current.missionId); if (mission) mission.status = 'CANCELLED'; core.tasks.filter(t => run.taskIds.includes(t.id) && t.status !== 'DONE').forEach(t => { t.status = 'CANCELLED'; }); state.permissions.filter(p => p.executionId === id && p.status === 'PENDING').forEach(p => { p.status = 'EXPIRED'; }); this.setPresence(core, current, 'IDLE'); this.event(state, 'EXECUTION_CANCELLED', 'Cancelamento confirmado; artifacts parciais preservados.', current, 'mock-runtime'); if (mission) this.event(state, 'MISSION_CANCELLED', 'Missão preservada como CANCELLED.', current); });
    } catch (error) { this.error(error instanceof Error ? error.message : 'O adapter não confirmou o cancelamento.'); }
  }
  completeRun(id: string) {
    const run = this.state.runs.find(r => r.id === id); if (!run || !run.missionId || run.status !== 'READY_TO_COMPLETE') return;
    if (!this.host.readCore().tasks.filter(t => run.taskIds.includes(t.id)).every(t => t.status === 'DONE')) return this.error('Há tarefas obrigatórias ainda não concluídas.');
    this.change((state, core) => { const current = state.runs.find(r => r.id === id)!; current.status = 'COMPLETED'; current.completedAt = now(); const mission = core.missions.find(m => m.id === current.missionId); if (mission) mission.status = 'COMPLETED'; state.artifacts.filter(a => a.missionId === current.missionId).forEach(a => { a.state = 'FINAL'; }); this.setPresence(core, current, 'IDLE'); this.event(state, 'EXECUTION_COMPLETED', 'Execução simulada concluída e resultado preservado.', current, 'mock-runtime'); this.event(state, 'MISSION_COMPLETED', 'Conclusão confirmada pelo usuário; missão disponível no histórico.', current); this.notify(state, core, 'Missão concluída', current.plan.title, current); });
    if (run.plan.navigationTarget) this.host.navigate(run.plan.navigationTarget.page, run.plan.navigationTarget.entityId);
  }
  setBudget(limit: number) { if (!Number.isSafeInteger(limit) || limit < 0 || limit > 1000000) return this.error('Informe um limite inteiro entre 0 e 1.000.000 tokens fictícios.'); this.change(state => { state.budget.limit = limit; state.error = undefined; this.event(state, 'USAGE_UPDATED', 'Limite do orçamento simulado atualizado pelo usuário.'); }); }
  connection(online: boolean) {
    // Only the mock transport is mutable. Unconfigured adapters cannot be connected.
    if ('connected' in this.runtime) this.runtime.connected = online;
    this.change(state => { state.adapters.find(a => a.id === this.runtime.id)!.status = online ? 'CONNECTED' : 'OFFLINE'; this.event(state, online ? 'CONNECTOR_RECOVERED' : 'CONNECTOR_DOWN', online ? 'Simulador restaurado. Execuções aguardam retomada explícita.' : 'Simulador offline; gates de execução suspensos.'); });
    if (!online) this.state.runs.filter(r => r.status === 'RUNNING' || r.status === 'STARTING').forEach(r => this.block(r.id, 'CONNECTION', 'Conexão simulada interrompida. Nenhuma nova ação será executada.'));
  }
  scheduleBackgroundPermission() {
    if (this.state.backgroundDemo === 'SCHEDULED') return;
    this.change(state => { state.backgroundDemo = 'SCHEDULED'; state.error = undefined; });
    this.host.navigate('projects', 'project-0');
    setTimeout(() => {
      const id = uuid(); const missionId = uuid(); const taskId = uuid();
      const action: PlannedAction = { id: uuid(), objective: 'Simular push da revisão de Sentinela', capability: 'github.publish', effect: 'EXTERNAL', permission: 'ASK', target: `GitHub / Sentinela / branch demo-${id.slice(0,8)}`, estimatedTokens: 180 };
      this.change((state, core) => {
        state.backgroundDemo = 'DELIVERED';
        const plan = { id: uuid(), revision: 1, kind: 'MISSION' as const, title: 'Publicação solicitada em segundo plano', status: 'REVIEWED' as const, projectIds: ['project-0'], participantAgentIds: [], estimatedTokens: 180, steps: [action], intent: { id: uuid(), kind: 'ACT' as const, text: action.objective, projectId: 'project-0', contextRefs: ['project:project-0'], capability: 'github.publish' as const, executionAdapter: 'local-simulator' as const, createdAt: now() } };
        state.runs.unshift({ id, missionId, taskIds: [taskId], adapterId: this.runtime.id, status: 'STARTING', currentStep: 0, grants: [], epoch: 0, origin: 'BACKGROUND_DEMO', pausedByEmergency: false, output: [], plan, createdAt: now() });
        core.missions.push({ id: missionId, title: plan.title, objective: plan.intent.text, status: 'READY', projectIds: plan.projectIds, participantAgentIds: [], taskIds: [taskId], contextIds: plan.intent.contextRefs, artifactIds: [], findingIds: [] });
        const task: Task = { id: taskId, missionId, objective: action.objective, status: 'READY', dependencyIds: [], contextIds: plan.intent.contextRefs, artifactIds: [] }; core.tasks.push(task);
        this.event(state, 'MISSION_CREATED', 'Cenário de demonstração solicitado pelo usuário; nenhuma execução externa iniciada.', state.runs[0]);
      });
      if (this.state.emergency !== 'CLEAR') void this.pauseRun(id, true); else void this.advance(id);
    }, this.constructorOptions.backgroundDelayMs);
  }
}
