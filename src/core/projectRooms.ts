import type {CoreState, Room} from './types';

/** Room ↔ Project link, from either side: demo data stores Room.projectId, the desktop backend stores
 * Project.roomIds. Every "where does this project live" question goes through here. */
export function roomOfProject(core: Pick<CoreState, 'rooms' | 'projects'>, projectId: string): Room | undefined {
  const byRoom = core.rooms.find(r => r.projectId === projectId && !r.archived);
  if (byRoom) return byRoom;
  const ids = core.projects.find(p => p.id === projectId)?.roomIds ?? [];
  return ids.map(id => core.rooms.find(r => r.id === id && !r.archived)).find((r): r is Room => !!r);
}
export function projectOfRoom(core: Pick<CoreState, 'projects'>, room: Room): string | undefined {
  return room.projectId ?? core.projects.find(p => p.roomIds.includes(room.id) && p.status !== 'ARCHIVED')?.id;
}
