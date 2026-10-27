import type { CoreState } from '../core/types';
import type { AdapterDescriptor, CortexAdapter, IntentEnvelope, PlannedAction, PlanPreview, RuntimeAdapter } from './contracts';

export const adapterDescriptors: AdapterDescriptor[] = [
  { id: 'local-simulator', name: 'Simulador local', role: 'Intent + execução determinística', status: 'CONNECTED', mode: 'SIMULATED' },
  { id: 'luna', name: 'Luna', role: 'Modelo para Intent / Cortex', status: 'NOT_CONFIGURED', mode: 'UNCONFIGURED' },
  { id: 'openrouter', name: 'OpenRouter', role: 'Provider / modelos', status: 'NOT_CONFIGURED', mode: 'UNCONFIGURED' },
  { id: 'nodus', name: 'Nodus', role: 'Orquestração profunda opcional', status: 'NOT_CONFIGURED', mode: 'UNCONFIGURED' },
  { id: 'vscode', name: 'VS Code', role: 'Abrir contexto no editor', status: 'NOT_CONFIGURED', mode: 'UNCONFIGURED' },
  { id: 'github', name: 'GitHub', role: 'Repositórios e publicação', status: 'NOT_CONFIGURED', mode: 'UNCONFIGURED' },
  { id: 'browser', name: 'Browser', role: 'Navegação e ações externas', status: 'NOT_CONFIGURED', mode: 'UNCONFIGURED' },
];

export class MockCortexAdapter implements CortexAdapter {
  readonly id = 'local-simulator' as const;
  async interpret(intent: IntentEnvelope, core: Readonly<CoreState>): Promise<PlanPreview> {
    const project = core.projects.find(p => p.id === intent.projectId);
    if (!project || project.status === 'ARCHIVED') throw new Error('Selecione um projeto ativo para interpretar a intenção.');
    if (!intent.text.trim()) throw new Error('Descreva sua intenção antes de preparar um plano.');
    if (intent.executionAdapter !== this.id) throw new Error('Este bloco permite somente o simulador local.');
    const steps: PlannedAction[] = [{ id: crypto.randomUUID(), objective: `Ler o contexto local de ${project.name}`, capability: 'context.read', effect: 'READ', permission: 'ALLOW', target: project.name, estimatedTokens: 120 }];
    const observational = ['ASK', 'MONITOR', 'NAVIGATE', 'OPEN'].includes(intent.kind);
    if (!observational) {
      steps.push({ id: crypto.randomUUID(), objective: 'Preparar relatório de demonstração', capability: 'local.report', effect: 'LOCAL_WRITE', permission: 'ASK', target: `Memória local / ${project.name}`, estimatedTokens: 480 });
      if (intent.capability === 'github.publish') steps.push({ id: crypto.randomUUID(), objective: 'Simular publicação da revisão no GitHub', capability: 'github.publish', effect: 'EXTERNAL', permission: 'ASK', target: `GitHub / ${project.name} / revisão de demonstração`, estimatedTokens: 180 });
      if (intent.capability === 'project.archive') steps.push({ id: crypto.randomUUID(), objective: 'Simular arquivamento da referência do projeto', capability: 'project.archive', effect: 'DESTRUCTIVE', permission: 'DENY', target: `Referência Arcádia / ${project.name}`, estimatedTokens: 50 });
    }
    return { id: crypto.randomUUID(), revision: 1, intent, title: intent.text.trim().slice(0, 100), kind: observational ? 'QUICK_ACTION' : 'MISSION', projectIds: [project.id], participantAgentIds: observational ? [] : project.agentIds.filter(id => core.agents.find(a => a.id === id)?.presence === 'IDLE').slice(0, 1), steps, estimatedTokens: steps.reduce((sum, step) => sum + step.estimatedTokens, 0), status: 'DRAFT', navigationTarget: ['NAVIGATE', 'OPEN'].includes(intent.kind) ? { page: 'projects', entityId: project.id } : undefined };
  }
}

/** No fetch, subprocess, filesystem or provider client exists in this adapter. */
export class MockRuntimeAdapter implements RuntimeAdapter {
  readonly id = 'local-simulator' as const;
  readonly mode = 'SIMULATED' as const;
  connected = true;
  async health() { return this.connected ? 'CONNECTED' as const : 'OFFLINE' as const; }
  async start(run: Parameters<RuntimeAdapter['start']>[0]) {
    if (!this.connected) throw new Error('O simulador local está offline.');
    return { executionId: run.id, accepted: true, status: 'RUNNING' as const };
  }
  async advance(run: Parameters<RuntimeAdapter['advance']>[0], action: PlannedAction) {
    if (!this.connected) throw new Error('O simulador local está offline.');
    return { executionId: run.id, accepted: true, status: 'RUNNING' as const, output: `${action.objective}: resultado simulado. ${action.effect === 'EXTERNAL' ? 'Nenhuma solicitação externa foi enviada.' : action.effect === 'DESTRUCTIVE' ? 'Nenhum arquivo ou referência real foi removido.' : 'Somente dados em memória foram utilizados.'}` };
  }
  async pause(executionId: string) { return { executionId, accepted: true, status: 'PAUSED' as const }; }
  async resume(executionId: string) { if (!this.connected) throw new Error('O simulador local está offline.'); return { executionId, accepted: true, status: 'RUNNING' as const }; }
  async cancel(executionId: string) { return { executionId, accepted: true, status: 'CANCELLED' as const }; }
}
