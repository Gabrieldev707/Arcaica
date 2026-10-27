import {useEffect, useState} from 'react';
import {listen} from '@tauri-apps/api/event';
import {arcadiaApi} from './arcadiaApi';
import {useArcadia} from '../core/store';
import type {CommandRunDto, ProjectSourceDto} from './types';

/** The commands a project's contract declares (.arcadia/project.json "commands"). Each run is a request the user
 * approves on screen, seeing the exact command and folder; then the output follows live and the run can be stopped. */
const STATUS: Record<CommandRunDto['status'], string> = {
  PENDING_APPROVAL: 'aguardando sua aprovação', APPROVED: 'aprovado', RUNNING: 'rodando', SUCCEEDED: 'concluído', FAILED: 'falhou',
  CANCELLED: 'parado', TIMED_OUT: 'estourou o tempo', DENIED: 'negado', INTERRUPTED: 'interrompido (o app fechou)',
};
const open = (s: CommandRunDto['status']) => s === 'PENDING_APPROVAL' || s === 'APPROVED' || s === 'RUNNING';

export function ProjectCommandsPanel({source}: {source: ProjectSourceDto}) {
  const commands = Object.entries(source.manifest.commands ?? {}).filter((e): e is [string, string] => !!e[1]);
  const [runs, setRuns] = useState<CommandRunDto[]>([]);
  const [busy, setBusy] = useState(''), [error, setError] = useState('');
  const [shown, setShown] = useState<string>();
  const agents = useArcadia().core.agents;
  const who = (r: CommandRunDto) => r.requestedBy === 'USER' ? 'você' : `o agente ${agents.find(a => a.id === r.requestedBy)?.name ?? 'do projeto'}`;

  useEffect(() => {
    let live = true; const stops: (() => void)[] = [];
    const reload = () => arcadiaApi.commands.list(source.projectId).then(r => {if (live) setRuns(r);}).catch(() => undefined);
    void reload();
    void listen('arcadia://project-command-changed', () => void reload()).then(stop => {if (live) stops.push(stop); else stop();});
    const poll = window.setInterval(() => void reload(), 4000);   // the project's Agent can ask from a conversation
    stops.push(() => window.clearInterval(poll));
    return () => {live = false; stops.forEach(s => s());};
  }, [source.projectId]);

  async function act(key: string, op: () => Promise<unknown>) {
    if (busy) return; setBusy(key); setError('');
    try {await op(); setRuns(await arcadiaApi.commands.list(source.projectId));}
    catch (e) {setError((e as {message?: string})?.message || 'Não foi possível concluir.');}
    finally {setBusy('');}
  }
  if (!commands.length) return <p className="as-note">O contrato deste projeto não declara comandos.</p>;
  const pending = runs.filter(r => r.status === 'PENDING_APPROVAL');
  const current = runs.find(r => r.id === shown) ?? runs.find(r => open(r.status)) ?? runs[0];
  return <div className="project-commands">
    <div className="button-row">{commands.map(([key, line]) => {
      const active = runs.find(r => r.commandKey === key && open(r.status));
      return <button key={key} title={line} disabled={!!busy || !!active} onClick={() => void act(key, async () => {const r = await arcadiaApi.commands.request(source.projectId, key); setShown(r.id);})}>
        {active ? `${key} · ${STATUS[active.status]}` : `Rodar ${key}`}
      </button>;
    })}</div>
    {pending.map(r => <div key={r.id} className="command-approval" role="alertdialog" aria-label={`Aprovar ${r.commandKey}`}>
      <strong>Rodar “{r.commandKey}” em {source.manifest.name}?</strong>
      <small>Pedido por {who(r)}.</small>
      <code>{r.commandLine}</code>
      <small>Pasta: {r.dirPath} · limite {Math.round(r.timeoutSecs / 60)} min. O comando vem do contrato do projeto e roda com as suas permissões no Windows.</small>
      <div className="button-row">
        <button className="primary" disabled={!!busy} onClick={() => void act(r.id, () => arcadiaApi.commands.resolve(r.id, true).then(x => setShown(x.id)))}>Aprovar e rodar</button>
        <button disabled={!!busy} onClick={() => void act(r.id, () => arcadiaApi.commands.resolve(r.id, false))}>Negar</button>
      </div>
    </div>)}
    {current && current.status !== 'PENDING_APPROVAL' && <div className="command-run" data-status={current.status}>
      <div className="command-run-head">
        <strong>{current.commandKey}</strong><small>pedido por {who(current)} · {STATUS[current.status]}{current.exitCode != null ? ` · código ${current.exitCode}` : ''}</small>
        {current.status === 'RUNNING' && <button disabled={!!busy} onClick={() => void act(current.id, () => arcadiaApi.commands.stop(current.id))}>Parar</button>}
      </div>
      <pre className="command-output" aria-label="Saída do comando">{current.outputTail || (current.status === 'RUNNING' ? 'Rodando…' : 'Sem saída.')}</pre>
      {runs.length > 1 && <div className="command-history">{runs.slice(0, 8).map(r => <button key={r.id} className="text-button" data-active={r.id === current.id} onClick={() => setShown(r.id)}>{r.commandKey} · {STATUS[r.status]}</button>)}</div>}
    </div>}
    {error && <p role="alert" className="form-error">{error}</p>}
  </div>;
}
