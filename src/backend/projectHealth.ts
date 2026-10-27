import {useSyncExternalStore} from 'react';
import {arcadiaApi, isTauri} from './arcadiaApi';
import type {ProjectSourceDto} from './types';

/** Linked repositories (.arcadia/project.json) and their last health observation, refreshed every 30 s on the
 * desktop. Read by the Projects page and by the world (room tags). Observation only. */
let sources: ProjectSourceDto[] = [];
const listeners = new Set<() => void>();
const publish = (next: ProjectSourceDto[]) => {sources = next; listeners.forEach(l => l());};
let timer: ReturnType<typeof setInterval> | undefined;
export async function refreshProjectHealth() {
  if (!isTauri()) return sources;
  try {publish(await arcadiaApi.manifests.health());} catch {/* backend not ready yet */}
  return sources;
}
function start() {
  if (timer || !isTauri()) return;
  void refreshProjectHealth();
  timer = setInterval(() => void refreshProjectHealth(), 30_000);
}
export function useProjectSources() {
  start();
  return useSyncExternalStore(l => {listeners.add(l); return () => {listeners.delete(l);};}, () => sources);
}
/** Health of the repositories living in a room (by backend room key). Worst wins: MISSING > OFFLINE > ONLINE > UNKNOWN. */
export function roomHealth(all: ProjectSourceDto[], roomKey: string) {
  const here = all.filter(s => s.roomKey === roomKey);
  if (!here.length) return undefined;
  const rank = {MISSING: 3, OFFLINE: 2, ONLINE: 1, UNKNOWN: 0} as const;
  return here.reduce((a, b) => rank[b.healthStatus] > rank[a.healthStatus] ? b : a);
}
