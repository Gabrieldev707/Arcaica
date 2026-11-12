import type { Agent, CoreState, Presence, Room } from '../core/types';
import type { CommandState } from '../nucleus/contracts';

export const presenceStates: Presence[] = ['OFFLINE','IDLE','THINKING','WORKING','WAITING','BLOCKED','ALERT','SUCCESS','EXHAUSTED'];
export type FaceExpression = 'neutral' | 'thinking' | 'focused' | 'waiting' | 'error' | 'alert' | 'smile' | 'tired' | 'off';
export interface AgentVisual {
  agentId: string; presence: Presence; label: string; led: string; expression: FaceExpression;
  intensity: number; floatAmplitude: number; floatSpeed: number; tilt: number; armAngle: number;
}
export interface PresenceEvent {
  id: string; type: 'AGENT_STATUS_CHANGED' | 'AGENT_MOVED' | 'WORLD_STATE_UPDATED'; timestamp: string;
  source: {type: 'mock-runtime' | 'presence-manager'; id: string}; entity: {type: 'agent' | 'world'; id: string};
  payload: {from?: Presence; to?: Presence; roomId?: string; revision: number; simulated: true};
}
export interface PresenceWorldState { revision: number; agents: Record<string,AgentVisual>; events: PresenceEvent[] }
export type RoomOperation = 'OBSERVE' | 'PERMISSION' | 'BLOCKED';
export interface PresenceObservation {agentId: string; presence: Presence; reason: string}
export interface PresenceAdapter { observe(agent: Readonly<Agent>, presence: Presence): Promise<PresenceObservation> }
export interface RoomHost {
  readCore(): CoreState; readCommand(): CommandState;
  updateCore(mutate: (core: CoreState) => void): void;
  reportError(message?: string): void;
}
export interface RoomContext {
  room: Room; projectId?:string; projectIds:string[]; agentIds: string[]; missionIds: string[]; taskIds: string[]; permissionIds: string[];
  artifactIds: string[]; findingIds: string[]; blockers: string[]; runIds: string[]; goalId?: string;
}
