import type { CoreState } from '../core/types';
import { adapterDescriptors } from './adapters';
import type { CommandState, IntentInput, IntentKind } from './contracts';

export const intentModes: { value: IntentKind; label: string }[] = [
  { value: 'CREATE', label: 'Criar missão' }, { value: 'ASK', label: 'Perguntar' }, { value: 'ACT', label: 'Ação rápida' },
  { value: 'NAVIGATE', label: 'Navegar' }, { value: 'MONITOR', label: 'Monitorar' }, { value: 'OPEN', label: 'Abrir' },
];
export const exampleIntents = [
  { label: 'Revisar Sentinela', text: 'Revisar os controles do Sentinela e preparar um relatório local', kind: 'CREATE' as const, capability: 'local.report' as const },
  { label: 'Publicar uma revisão', text: 'Preparar e publicar uma revisão no GitHub', kind: 'CREATE' as const, capability: 'github.publish' as const },
  { label: 'Perguntar ao Núcleo', text: 'Qual é o estado do projeto selecionado?', kind: 'ASK' as const, capability: 'local.report' as const },
];
export const defaultIntent: IntentInput = { kind: 'CREATE', text: '', projectId: 'project-0', capability: 'local.report', executionAdapter: 'local-simulator', contextRefs: ['project:project-0'] };

export function initialCommandState(core: CoreState): CommandState {
  const mission = core.missions.find(m => m.id === 'mission-0')!;
  const task = core.tasks.find(t => t.id === 'task-1')!;
  const id = 'run-snapshot';
  const action = { id: 'snapshot-action', objective: task.objective, capability: 'context.read', effect: 'READ' as const, permission: 'ALLOW' as const, target: 'Sentinela', estimatedTokens: 100 };
  return {
    planning: false, runs: [{ id, missionId: mission.id, taskIds: [task.id], adapterId: 'local-simulator', status: 'RUNNING', currentStep: 0, grants: [], epoch: 0, origin: 'SNAPSHOT', pausedByEmergency: false, output: ['Snapshot do Bloco 01 carregado. A navegação não inicia nem conclui este trabalho.'], createdAt: '2026-10-03T12:00:00-03:00', plan: { id: 'plan-snapshot', revision: 1, title: mission.title, kind: 'MISSION', projectIds: mission.projectIds, participantAgentIds: mission.participantAgentIds, status: 'REVIEWED', steps: [action], estimatedTokens: 100, intent: { ...defaultIntent, id: 'intent-snapshot', text: mission.objective, createdAt: '2026-10-03T12:00:00-03:00' } } }],
    permissions: [], scopeRules: {}, events: [], artifacts: [], adapters: structuredClone(adapterDescriptors), emergency: 'CLEAR',
    budget: { unit: 'SIMULATED_TOKENS', limit: 12000, used: 0 }, backgroundDemo: 'IDLE',
  };
}
