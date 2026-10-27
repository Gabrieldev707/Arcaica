import type {Notification, Presence} from '../core/types';

export type SupportKind = 'GIT' | 'MAINTENANCE' | 'DRONE' | 'MASCOT';
export type SupportAction = 'IDLE' | 'ANALYZE' | 'PRESENT' | 'INSPECT' | 'REPAIR' | 'SCAN' | 'PATROL' | 'PLAY' | 'REST' | 'GREET' | 'WAIT';
export type SupportPolicy = 'ALLOW' | 'ASK' | 'DENY';
export type SupportInterruptionReason = 'FAILURE' | 'ALERT' | 'BLOCKED' | 'PERMISSION' | 'IMPORTANT';
export interface SupportLocation {
  kind: 'ROOM' | 'CORRIDOR' | 'DOME' | 'PLAZA';
  roomId?: string;
  /** World anchor supplied by Core; motion offsets never modify it. */
  anchor: [number, number, number];
}
export interface SupportInterruption {
  reason: SupportInterruptionReason;
  message: string;
  nextAction: string;
  incidentId?: string;
  important?: boolean;
}
export interface SupportBot {
  id: string;
  name: string;
  kind: SupportKind;
  presence: Presence;
  action: SupportAction;
  location: SupportLocation;
  startedAt: string;
  updatedAt: string;
  taskLabel: string;
  policy: SupportPolicy;
  interrupted?: SupportInterruption;
  /** Reducer-owned bookkeeping persists with the bot, never inside the renderer. */
  processedEventIds: string[];
  notifiedIncidentKey?: string;
}
export interface SupportEvent {
  id: string;
  botId: string;
  timestamp: string;
  presence: Presence;
  action: SupportAction;
  taskLabel?: string;
  location?: SupportLocation;
  interruption?: SupportInterruption;
}
export interface SupportResult {bots: readonly SupportBot[]; notification?: Notification}
export interface SupportAdapter {
  readonly source: 'LOCAL_SIMULATION';
  inspectLocal(bot: SupportBot, request: {id: string; timestamp: string}): SupportEvent;
}
export interface SupportMotion {offset: [number, number, number]; yaw: number}
