import {actions, getArcadiaSnapshot} from '../core/store';
import {arcadiaApi} from '../backend/arcadiaApi';
import type {GithubBinding, GithubPublicItem} from '../backend/types';
import {roomPosition} from '../world/sectorAlphaLayout';
import {roomOfProject} from '../core/projectRooms';
import {visualRoomId} from '../backend/mappers';

/** Real GitHub activity → Git Bot. When a Project's public repository is synchronised (the backend command
 * `sync_project_github`), the Git Bot is sent to that Project's room (Core location event), works while the sync
 * runs, then presents what arrived: the new issues, pull requests and commits since the previous sync.
 * Only facts from the backend reach the Core; the report below is a read-only cache for the world to display. */

export type GithubReport = {
  projectId: string; roomId?: string; repo: string; at: number;
  counts: {ISSUE: number; PULL_REQUEST: number; COMMIT: number};
  items: GithubPublicItem[];          // newest first, the ones that arrived with this sync
  status: 'SYNCING' | 'DONE' | 'FAILED'; error?: string;
};

const GIT_BOT = 'support-git';
let report: GithubReport | null = null, lastRealAt = 0;
const listeners = new Set<() => void>();
const publish = (next: GithubReport | null) => {report = next; listeners.forEach(l => l());};
export const githubReport = () => report;
export const onGithubReport = (l: () => void) => {listeners.add(l); return () => {listeners.delete(l);};};
/** The local demo cycle leaves the Git Bot alone for a while after real activity. */
export const githubActivityRecent = (ms = 90_000) => Date.now() - lastRealAt < ms;

/** Nave anchor for a room: just in front of it on the side facing the centre (the Campus walks by roomId). */
function anchorFor(roomId?: string): [number, number, number] | undefined {
  const room = getArcadiaSnapshot().core.rooms.find(r => r.id === roomId); if (!room) return undefined;
  const [x, , z] = roomPosition(room, 'VESSEL', true), l = Math.hypot(x, z) || 1;
  return [x - x / l * 2.4, .334, z - z / l * 2.4];
}

function gitEvent(presence: 'WORKING' | 'SUCCESS' | 'IDLE' | 'BLOCKED', action: 'ANALYZE' | 'PRESENT' | 'IDLE' | 'WAIT', taskLabel: string, roomId?: string, failure?: string) {
  const bot = getArcadiaSnapshot().core.supportBots?.find(b => b.id === GIT_BOT); if (!bot) return;
  const anchor = anchorFor(roomId);
  lastRealAt = Date.now();
  actions.supportEvent({
    id: `github-${crypto.randomUUID()}`, botId: GIT_BOT, timestamp: new Date().toISOString(), presence, action, taskLabel,
    ...(roomId && anchor ? {location: {kind: 'ROOM' as const, roomId, anchor}} : {}),
    ...(failure ? {interruption: {reason: 'FAILURE' as const, message: failure, nextAction: 'Tente atualizar de novo no painel GitHub do projeto.', important: false}} : {}),
  });
}

/** Sync one binding and let the Git Bot carry the result. Returns the backend receipt. */
type GithubApi = Pick<typeof arcadiaApi.github, 'items' | 'sync'>;

/** The project's room: from the loaded Core when possible; on the desktop the project may sit on a page that is not
 * loaded, so ask the backend (project room ids → backend room keys → the world's room). */
async function projectRoomId(projectId: string): Promise<string | undefined> {
  const local = roomOfProject(getArcadiaSnapshot().core, projectId);
  if (local || getArcadiaSnapshot().dataSource !== 'SQLITE') return local?.id;
  try {
    const [project, boot] = await Promise.all([arcadiaApi.projects.get(projectId), arcadiaApi.bootstrap()]);
    const key = project.roomIds.map(id => boot.rooms.find(r => r.id === id)?.key).find(Boolean);
    return key ? visualRoomId(key) : undefined;
  } catch {return undefined;}
}
export async function syncProjectGithub(projectId: string, binding: GithubBinding, api: GithubApi = arcadiaApi.github) {
  const room = {id: await projectRoomId(projectId)};
  const repo = `${binding.owner}/${binding.repo}`;
  publish({projectId, roomId: room?.id, repo, at: Date.now(), counts: {ISSUE: 0, PULL_REQUEST: 0, COMMIT: 0}, items: [], status: 'SYNCING'});
  gitEvent('WORKING', 'ANALYZE', `Sincronizando ${repo}`, room?.id);
  try {
    const before = new Set((await api.items(projectId, binding.id).catch(() => [] as GithubPublicItem[])).map(i => i.externalId));
    const receipt = await api.sync(binding.id);
    const after = await api.items(projectId, binding.id);
    const arrived = after.filter(i => !before.has(i.externalId)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    const counts = {ISSUE: 0, PULL_REQUEST: 0, COMMIT: 0}; arrived.forEach(i => {counts[i.kind] += 1;});
    const label = arrived.length
      ? `${repo}: ${arrived.length} novidade${arrived.length > 1 ? 's' : ''} — ${counts.ISSUE} issue${counts.ISSUE === 1 ? '' : 's'}, ${counts.PULL_REQUEST} PR${counts.PULL_REQUEST === 1 ? '' : 's'}, ${counts.COMMIT} commit${counts.COMMIT === 1 ? '' : 's'}`
      : `${repo}: nada novo desde a última sincronização`;
    publish({projectId, roomId: room?.id, repo, at: Date.now(), counts, items: arrived, status: 'DONE'});
    gitEvent('SUCCESS', 'PRESENT', label, room?.id);
    return receipt;
  } catch (cause) {
    const message = (cause as {message?: string})?.message || 'Não foi possível consultar o GitHub público.';
    publish({projectId, roomId: room?.id, repo, at: Date.now(), counts: {ISSUE: 0, PULL_REQUEST: 0, COMMIT: 0}, items: [], status: 'FAILED', error: message});
    gitEvent('BLOCKED', 'WAIT', `${repo}: falha na sincronização`, room?.id, message);
    throw cause;
  }
}

if (import.meta.env.DEV) Object.assign(window, {__GITHUB_BRIDGE__: {syncProjectGithub, gitBot: () => getArcadiaSnapshot().core.supportBots?.find(b => b.id === GIT_BOT), rooms: () => getArcadiaSnapshot().core.rooms.map(r => [r.id, r.projectId, r.template])}});
