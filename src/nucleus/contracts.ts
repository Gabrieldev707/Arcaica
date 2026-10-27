import type { CoreState, Page } from '../core/types';

export type PermissionPolicy = 'ALLOW' | 'ASK' | 'DENY';
export type IntentKind = 'ASK' | 'CREATE' | 'ACT' | 'NAVIGATE' | 'MONITOR' | 'OPEN';
export type ActionEffect = 'READ' | 'LOCAL_WRITE' | 'EXTERNAL' | 'DESTRUCTIVE';
export type CapabilityKey = 'local.report' | 'github.publish' | 'project.archive';
export type AdapterId = 'local-simulator' | 'luna' | 'openrouter' | 'nodus' | 'vscode' | 'github' | 'browser';

export interface IntentEnvelope {
  id: string;
  kind: IntentKind;
  text: string;
  projectId: string;
  contextRefs: string[];
  capability: CapabilityKey;
  executionAdapter: AdapterId;
  createdAt: string;
}
export type IntentInput = Omit<IntentEnvelope, 'id' | 'createdAt'>;
export interface PlannedAction {
  id: string;
  objective: string;
  capability: string;
  effect: ActionEffect;
  permission: PermissionPolicy;
  target: string;
  estimatedTokens: number;
}
export interface PlanPreview {
  id: string;
  revision: number;
  intent: IntentEnvelope;
  title: string;
  kind: 'MISSION' | 'QUICK_ACTION';
  projectIds: string[];
  participantAgentIds: string[];
  steps: PlannedAction[];
  estimatedTokens: number;
  status: 'DRAFT' | 'REVIEWED' | 'DISCARDED';
  navigationTarget?: { page: Page; entityId: string };
}
export interface PermissionRequest {
  id: string;
  executionId: string;
  missionId?: string;
  taskId?: string;
  projectId: string;
  action: PlannedAction;
  adapterId: AdapterId;
  planRevision: number;
  scopeKey: string;
  status: 'PENDING' | 'GRANTED' | 'DENIED' | 'EXPIRED';
  decision?: 'ALLOW_ONCE' | 'ALWAYS_ALLOW' | 'DENY';
  createdAt: string;
  decidedAt?: string;
}
export type ExecutionStatus = 'STARTING' | 'RUNNING' | 'WAITING' | 'PAUSED' | 'READY_TO_COMPLETE' | 'COMPLETED' | 'FAILED' | 'CANCELLED' | 'INTERRUPTED';
export interface ExecutionRun {
  id: string;
  plan: PlanPreview;
  missionId?: string;
  taskIds: string[];
  adapterId: AdapterId;
  status: ExecutionStatus;
  currentStep: number;
  grants: string[];
  epoch: number;
  origin: 'SNAPSHOT' | 'INTENT' | 'BACKGROUND_DEMO';
  pausedByEmergency: boolean;
  pauseAcknowledged?: boolean;
  blockedReason?: 'PERMISSION' | 'DENIED' | 'POLICY' | 'CONNECTION' | 'BUDGET';
  output: string[];
  createdAt: string;
  completedAt?: string;
}
export interface ArcadiaEvent<T = unknown> {
  id: string;
  type: string;
  timestamp: string;
  source: { type: 'mock-cortex' | 'mock-runtime' | 'permission-service' | 'command-center'; id?: string };
  entity?: { type: string; id: string };
  payload: T;
  message: string;
}
export interface LocalArtifact {
  id: string;
  executionId: string;
  missionId?: string;
  taskId?: string;
  title: string;
  content: string;
  state: 'PARTIAL' | 'FINAL';
  provenance: 'SIMULATED';
}
export interface AdapterDescriptor {
  id: AdapterId;
  name: string;
  role: string;
  status: 'CONNECTED' | 'OFFLINE' | 'NOT_CONFIGURED';
  mode: 'SIMULATED' | 'UNCONFIGURED';
}
export interface CommandState {
  planning: boolean;
  preview?: PlanPreview;
  runs: ExecutionRun[];
  permissions: PermissionRequest[];
  scopeRules: Record<string, PermissionPolicy>;
  events: ArcadiaEvent[];
  artifacts: LocalArtifact[];
  adapters: AdapterDescriptor[];
  emergency: 'CLEAR' | 'PAUSING' | 'PAUSED';
  budget: { unit: 'SIMULATED_TOKENS'; limit: number; used: number };
  error?: string;
  backgroundDemo: 'IDLE' | 'SCHEDULED' | 'DELIVERED';
  notice?: { id: string; title: string; message: string; permissionId?: string };
}
export interface CortexAdapter {
  readonly id: AdapterId;
  interpret(intent: IntentEnvelope, context: Readonly<CoreState>): Promise<PlanPreview>;
}
export interface RuntimeAcknowledgement {
  executionId: string;
  accepted: boolean;
  status: ExecutionStatus;
  output?: string;
}
export interface RuntimeAdapter {
  readonly id: AdapterId;
  readonly mode: 'SIMULATED' | 'LIVE';
  health(): Promise<'CONNECTED' | 'OFFLINE'>;
  start(run: Readonly<ExecutionRun>, action: Readonly<PlannedAction>): Promise<RuntimeAcknowledgement>;
  advance(run: Readonly<ExecutionRun>, action: Readonly<PlannedAction>): Promise<RuntimeAcknowledgement>;
  pause(executionId: string): Promise<RuntimeAcknowledgement>;
  resume(executionId: string): Promise<RuntimeAcknowledgement>;
  cancel(executionId: string): Promise<RuntimeAcknowledgement>;
}
export interface CommandHost {
  readCore(): CoreState;
  publish(command: CommandState, core: CoreState): void;
  navigate(page: Page, entityId?: string): void;
}
