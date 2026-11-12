import {useState} from 'react';
import {actions, useArcadia} from '../core/store';
import {arcadiaApi} from './arcadiaApi';
import type {BackendRoom, DiscoveredProjectDto, ProjectHealthStatus} from './types';
import {refreshProjectHealth, useProjectSources} from './projectHealth';

/** "Projetos do PC": finds repositories with a contract (.arcadia/project.json) under a root folder, links them
 * into their rooms, shows whether each one is alive, and can write a starter contract into a repository that has
 * none (only when the user clicks, never overwriting). */
const ROOM_LABEL: Record<BackendRoom['key'], string> = {COMMAND: 'Salão do Conselho', LAB: 'Torre de Pesquisa', WORKSHOP: 'Forja / Oficina', ACADEMY: 'Campo de Treino', STUDIO: 'Ateliê'};
const HEALTH_LABEL: Record<ProjectHealthStatus, string> = {ONLINE: 'vivo', OFFLINE: 'parado', UNKNOWN: 'sem verificação', MISSING: 'pasta sumiu'};
const ROOT_KEY = 'arcadia.manifest-root';
const slug = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64) || 'projeto';

export function ProjectManifestPanel() {
  const sources = useProjectSources();
  const agents = useArcadia().core.agents;
  const [root, setRoot] = useState(() => {try {return localStorage.getItem(ROOT_KEY) || 'C:\\Dev';} catch {return 'C:\\Dev';}});
  const [found, setFound] = useState<DiscoveredProjectDto[] | null>(null);
  const [busy, setBusy] = useState(''), [error, setError] = useState(''), [message, setMessage] = useState('');
  const [expanded, setExpanded] = useState('');
  const [draftRoom, setDraftRoom] = useState<Record<string, BackendRoom['key']>>({});

  async function run(key: string, op: () => Promise<unknown>, ok: string) {
    if (busy) return; setBusy(key); setError(''); setMessage('');
    try {await op(); setMessage(ok);} catch (cause) {setError((cause as {message?: string})?.message || 'Não foi possível concluir.');}
    finally {setBusy('');}
  }
  const scan = () => run('scan', async () => {
    try {localStorage.setItem(ROOT_KEY, root);} catch {/* optional */}
    setFound(await arcadiaApi.manifests.discover(root));
  }, '');
  const link = (item: DiscoveredProjectDto) => run(item.dirPath, async () => {
    await arcadiaApi.manifests.import(item.dirPath);
    setFound(await arcadiaApi.manifests.discover(root));
    await refreshProjectHealth(); await actions.refreshBackend();
  }, `${item.manifest?.name ?? item.folder} entrou em ${ROOM_LABEL[item.manifest?.room ?? 'COMMAND']}.`);
  const createContract = (item: DiscoveredProjectDto) => run(item.dirPath, async () => {
    const room = draftRoom[item.dirPath] ?? 'WORKSHOP';
    await arcadiaApi.manifests.create(item.dirPath, {schema: 'arcadia.project.v1', id: slug(item.folder), name: item.folder.slice(0, 120), room, commands: {}, health: null});
    setFound(await arcadiaApi.manifests.discover(root));
  }, `Contrato criado em ${item.folder}\\.arcadia\\project.json. Revise e importe.`);
  const giveAgent = (s: (typeof sources)[number]) => run(`agent:${s.projectId}`, async () => {
    await arcadiaApi.commands.agent(s.projectId);
    await actions.refreshBackend();
  }, `${s.manifest.name} ganhou um agente em ${ROOM_LABEL[s.roomKey]}. Ele lê só este repositório e pede comandos para você aprovar.`);
  const agentOf = (projectId: string) => agents.find(a => a.projectId === projectId && a.status !== 'ARCHIVED');

  const linked = new Map(sources.map(s => [s.projectId, s]));
  return <section className="backend-form glass project-manifests" aria-label="Projetos do PC">
    <h2>Projetos do PC</h2>
    <p className="as-note">Cada repositório com <code>.arcadia/project.json</code> vira um Project na sala que o contrato indica. A Arcádia lê o contrato e observa a porta ou URL local declarada. Um comando do contrato só roda depois que você aprova, seja você ou o agente do projeto quem pediu.</p>
    <div className="project-github-form"><label>Pasta raiz<input value={root} maxLength={1024} onChange={e => setRoot(e.target.value)}/></label><button disabled={!!busy || !root.trim()} onClick={() => void scan()}>{busy === 'scan' ? 'Procurando…' : 'Procurar'}</button></div>
    {sources.length > 0 && <div className="manifest-list" aria-label="Projetos ligados">
      <h3>Ligados <button className="text-button" disabled={!!busy} onClick={() => void run('health', refreshProjectHealth, 'Verificação solicitada. Consulte a data da última observação no Project.')}>verificar agora</button></h3>
      {sources.map(s => <article key={s.projectId} className="manifest-row" data-health={s.healthStatus}>
        <i className="health-dot"/><strong>{s.manifest.name}</strong><small>{ROOM_LABEL[s.roomKey]} · {HEALTH_LABEL[s.healthStatus]}{s.healthDetail ? ` — ${s.healthDetail}` : ''}</small>
        <button className="text-button" onClick={() => void actions.openProject(s.projectId)}>abrir</button>
        {agentOf(s.projectId)
          ? <button className="text-button" title="Agente deste projeto" onClick={() => void actions.openAgent(agentOf(s.projectId)!.id)}>agente: {agentOf(s.projectId)!.name}</button>
          : <button className="text-button" disabled={!!busy} onClick={() => void giveAgent(s)}>{busy === `agent:${s.projectId}` ? 'criando…' : 'dar um agente'}</button>}
        <button className="text-button" aria-expanded={expanded === s.projectId} onClick={() => setExpanded(v => v === s.projectId ? '' : s.projectId)}>comandos{s.pendingCommands ? <b className="command-badge" title="Pedidos aguardando sua aprovação"> {s.pendingCommands}</b> : null}</button>
        {expanded === s.projectId && <button onClick={()=>void actions.openProject(s.projectId)}>Abrir execução deste Project</button>}
      </article>)}
    </div>}
    {found && <div className="manifest-list" aria-label="Encontrados">
      <h3>Encontrados em {root}</h3>
      {found.length === 0 && <p className="as-note">Nenhuma pasta encontrada.</p>}
      {found.map(item => <article key={item.dirPath} className="manifest-row" data-status={item.status}>
        <strong>{item.manifest?.name ?? item.folder}</strong>
        {item.status === 'READY' && <><small>{ROOM_LABEL[item.manifest!.room]} · contrato válido</small><button disabled={!!busy} onClick={() => void link(item)}>Importar</button></>}
        {item.status === 'LINKED' && <><small>{ROOM_LABEL[item.manifest!.room]} · ligado{item.projectId && linked.get(item.projectId) ? ` · ${HEALTH_LABEL[linked.get(item.projectId)!.healthStatus]}` : ''}</small><button disabled={!!busy} onClick={() => void link(item)}>Reler contrato</button></>}
        {item.status === 'INVALID' && <small className="form-error">Contrato inválido: {item.error}</small>}
        {item.status === 'NONE' && <><small>sem contrato</small>
          <select aria-label={`Sala para ${item.folder}`} value={draftRoom[item.dirPath] ?? 'WORKSHOP'} onChange={e => setDraftRoom(v => ({...v, [item.dirPath]: e.target.value as BackendRoom['key']}))}>
            {(Object.keys(ROOM_LABEL) as BackendRoom['key'][]).map(k => <option key={k} value={k}>{ROOM_LABEL[k]}</option>)}
          </select>
          <button disabled={!!busy} onClick={() => void createContract(item)}>Criar contrato</button></>}
      </article>)}
    </div>}
    {error && <p role="alert" className="form-error">{error}</p>}{message && <p role="status">{message}</p>}
  </section>;
}
