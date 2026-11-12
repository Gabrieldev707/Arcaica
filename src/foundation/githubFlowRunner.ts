/** Dev-only end-to-end flows for the Git Bot ↔ GitHub bridge, run inside the native app (real Rust backend, real
 * public GitHub API) through scripts/vite-bench-bridge.mjs: POST {"githubFlows": true} to /__bench/request.
 * Bindings created here are disabled again at the end; existing bindings are left as they were. */
import {getArcadiaSnapshot} from '../core/store';
import {arcadiaApi} from '../backend/arcadiaApi';
import type {BackendProject, GithubBinding} from '../backend/types';
import {githubReport, syncProjectGithub} from '../support/githubBridge';
import {reinoSlots} from '../world/sectorAlphaLayout';
import {projectOfRoom} from '../core/projectRooms';
import {visualRoomId} from '../backend/mappers';

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
const gitBot = () => getArcadiaSnapshot().core.supportBots?.find(b => b.id === 'support-git');
type Check = {name: string; ok: boolean; detail?: unknown};

function gitBotWorld(): [number, number] | null {
  const scene = Reflect.get(window, '__REINO_SCENE__') as {getObjectByName(n: string): {getWorldPosition(v: unknown): {x: number; z: number}; position: {clone(): unknown}} | undefined} | undefined;
  const node = scene?.getObjectByName('ReinoSupport-support-git'); if (!node) return null;
  const v = node.getWorldPosition(node.position.clone()); return [+v.x.toFixed(2), +v.z.toFixed(2)];
}

export async function runGithubFlows(repos = {good: ['microsoft', 'vscode'], missing: ['arcadia-flow-test-0', 'repo-que-nao-existe-7f3k']}) {
  const log: {flow: string; checks: Check[]; notes?: unknown}[] = [];
  const created: {projectId: string; bindingId: string}[] = [];
  const core = getArcadiaSnapshot().core;
  // A project that lives in a room: the loaded Core first, then the backend's full project list.
  let room = core.rooms.find(r => !r.archived && reinoSlots[r.template] && projectOfRoom(core, r));
  let projectId = room && projectOfRoom(core, room);
  if (!projectId && getArcadiaSnapshot().dataSource === 'SQLITE') {
    const [projects, boot] = await Promise.all([arcadiaApi.projects.list(false, 100), arcadiaApi.bootstrap()]);
    for (const p of projects.filter(x => x.status === 'ACTIVE' && x.roomIds.length)) {
      const key = p.roomIds.map(id => boot.rooms.find(r => r.id === id)?.key).find(Boolean);
      const found = key && core.rooms.find(r => r.id === visualRoomId(key));
      if (found) {room = found; projectId = p.id; break;}
    }
  }
  // No project lives in a room yet: create a temporary one in the Campo de Treino and archive it at the end.
  let temporary: BackendProject | undefined;
  if ((!room || !projectId) && getArcadiaSnapshot().dataSource === 'SQLITE') {
    const boot = await arcadiaApi.bootstrap();
    const academy = boot.rooms.find(r => r.key === 'ACADEMY');
    if (academy) {
      temporary = await arcadiaApi.projects.create('Fluxo Git Bot (teste temporário)', [academy.id], academy.id);
      projectId = temporary.id; room = core.rooms.find(r => r.id === visualRoomId('ACADEMY'));
    }
  }
  if (!room || !projectId) {
    const all = getArcadiaSnapshot().dataSource === 'SQLITE' ? await arcadiaApi.projects.list(false, 100).catch(() => []) : [];
    return {error: 'Nenhuma sala com projeto encontrada.', backendProjects: all.length, withRoom: all.filter(x => x.roomIds.length).map(x => [x.name, x.status, x.roomIds]).slice(0, 10), dataSource: getArcadiaSnapshot().dataSource, rooms: core.rooms.map(r => [r.id, r.projectId, r.template]), projects: core.projects.map(p => [p.id, p.name, p.roomIds])};
  }
  const lot = reinoSlots[room.template];
  const distToLot = () => {const p = gitBotWorld(); return p ? +Math.hypot(p[0] - lot[0], p[1] - lot[2]).toFixed(2) : null;};

  // binding for the good repo: reuse an active one, otherwise create it
  const bindings = await arcadiaApi.github.bindings(projectId);
  let good = bindings.find(b => b.status === 'ACTIVE' && b.owner === repos.good[0] && b.repo === repos.good[1]);
  if (!good) {good = await arcadiaApi.github.bind(projectId, repos.good[0], repos.good[1]); created.push({projectId, bindingId: good.id});}

  // Flow 1 — first sync of a real repo: items arrive, the Git Bot is sent to the project's room and presents them.
  {
    const startDist = distToLot();
    const checks: Check[] = [];
    let error: unknown;
    try {await syncProjectGithub(projectId, good);} catch (e) {error = String((e as {message?: string})?.message ?? e);}
    const r = githubReport(), bot = gitBot();
    checks.push({name: 'sync sem erro', ok: !error, detail: error});
    checks.push({name: 'relatório DONE', ok: r?.status === 'DONE', detail: r?.status});
    checks.push({name: 'Git Bot na sala do projeto (Core)', ok: bot?.location.roomId === room.id, detail: bot?.location.roomId});
    checks.push({name: 'Git Bot SUCCESS/PRESENT', ok: bot?.presence === 'SUCCESS' && bot?.action === 'PRESENT', detail: [bot?.presence, bot?.action]});
    checks.push({name: 'rótulo com o repositório', ok: !!bot?.taskLabel.includes(`${repos.good[0]}/${repos.good[1]}`), detail: bot?.taskLabel});
    await sleep(20000);
    const endDist = distToLot();
    checks.push({name: 'Git Bot andou em direção ao lote (Campus)', ok: startDist === null || endDist === null || endDist < startDist || endDist < 4, detail: {startDist, endDist}});
    checks.push({name: 'quadro do relatório visível', ok: !!document.querySelector('.reino-git-report') || getArcadiaSnapshot().settings.worldTheme !== 'CAMPUS', detail: document.querySelector('.reino-git-report')?.textContent?.slice(0, 160)});
    log.push({flow: '1 · primeira sincronização de um repositório real', checks, notes: {repo: repos.good.join('/'), arrived: r?.items.length, counts: r?.counts, first: r?.items.slice(0, 3).map(i => `${i.kind} ${i.number} ${i.title}`)}});
  }

  // Flow 2 — immediate resync: nothing (or almost nothing) new; still a clean DONE.
  {
    const checks: Check[] = [];
    let error: unknown;
    try {await syncProjectGithub(projectId, good);} catch (e) {error = String((e as {message?: string})?.message ?? e);}
    const r = githubReport(), bot = gitBot();
    checks.push({name: 'sync sem erro', ok: !error, detail: error});
    checks.push({name: 'relatório DONE', ok: r?.status === 'DONE', detail: r?.status});
    checks.push({name: 'poucas ou nenhuma novidade', ok: (r?.items.length ?? 99) <= 5, detail: r?.items.length});
    checks.push({name: 'Git Bot SUCCESS', ok: bot?.presence === 'SUCCESS', detail: bot?.taskLabel});
    log.push({flow: '2 · ressincronização imediata (sem novidades)', checks});
  }

  // Flow 3 — repository that does not exist: failure is reported (BLOCKED + notification), then a good sync recovers.
  {
    const checks: Check[] = [];
    const firstNoteBefore = getArcadiaSnapshot().core.notifications[0]?.id;
    let missing: GithubBinding | undefined, bindError: unknown, error: unknown;
    try {missing = await arcadiaApi.github.bind(projectId, repos.missing[0], repos.missing[1]); created.push({projectId, bindingId: missing.id});}
    catch (e) {bindError = String((e as {message?: string})?.message ?? e);}
    if (missing) {try {await syncProjectGithub(projectId, missing);} catch (e) {error = String((e as {message?: string})?.message ?? e);}}
    const r = githubReport(), bot = gitBot(), notesAfter = getArcadiaSnapshot().core.notifications;
    if (bindError) checks.push({name: 'back-end recusou associar repositório inexistente', ok: true, detail: bindError});
    else {
      checks.push({name: 'sync falhou com erro legível', ok: !!error, detail: error});
      checks.push({name: 'relatório FAILED', ok: r?.status === 'FAILED', detail: r?.error});
      checks.push({name: 'Git Bot BLOCKED com interrupção', ok: bot?.presence === 'BLOCKED' && !!bot?.interrupted, detail: bot?.interrupted});
      checks.push({name: 'notificação criada', ok: notesAfter[0]?.id !== firstNoteBefore && /Git Bot/.test(notesAfter[0]?.title ?? ''), detail: notesAfter[0]?.title});
    }
    let recoverError: unknown;
    try {await syncProjectGithub(projectId, good);} catch (e) {recoverError = String((e as {message?: string})?.message ?? e);}
    const recovered = gitBot();
    checks.push({name: 'recupera com uma sincronização boa', ok: !recoverError && recovered?.presence === 'SUCCESS' && !recovered?.interrupted, detail: {recoverError, presence: recovered?.presence, interrupted: recovered?.interrupted}});
    log.push({flow: '3 · repositório inexistente → falha → recuperação', checks});
  }

  // cleanup: only what this run created
  for (const c of created) await arcadiaApi.github.disable(c.projectId, c.bindingId).catch(() => undefined);
  if (temporary) await arcadiaApi.projects.get(temporary.id).then(p => arcadiaApi.projects.status(p, 'ARCHIVED')).catch(() => undefined);
  return {project: {id: projectId, room: room.id, template: room.template, temporary: !!temporary}, created: created.length, log};
}
