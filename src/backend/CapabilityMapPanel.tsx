import {useEffect, useState} from 'react';
import {listen} from '@tauri-apps/api/event';
import {arcadiaApi} from './arcadiaApi';
import type {CapabilityCallDto, CapabilityLinkDto, CapabilityMapDto} from './types';

/** "Ligações entre projetos": what each linked repository needs and who provides it (from the contracts'
 * capabilities). A link is used only after the user approves it; each MCP call through it is approved again,
 * showing the exact tool, input and the server command that will start in the provider's folder. */
const LINK: Record<CapabilityLinkDto['status'], string> = {PROPOSED: 'proposta', APPROVED: 'aprovada', REJECTED: 'recusada', STALE: 'o contrato do fornecedor mudou'};
const CALL: Record<CapabilityCallDto['status'], string> = {PENDING_APPROVAL: 'aguardando você', APPROVED: 'aprovada', RUNNING: 'rodando', SUCCEEDED: 'concluída', FAILED: 'falhou', DENIED: 'negada', INTERRUPTED: 'interrompida'};
const key = (l: CapabilityLinkDto) => `${l.consumerProjectId}|${l.providerProjectId}|${l.capability}`;
const text = (r: unknown) => {
  const content = (r as {content?: {type?: string; text?: string}[]})?.content;
  if (Array.isArray(content)) return content.map(c => c.text ?? '').join('\n');
  return r == null ? '' : JSON.stringify(r, null, 2);
};

export function CapabilityMapPanel() {
  const [map, setMap] = useState<CapabilityMapDto | null>(null);
  const [busy, setBusy] = useState(''), [error, setError] = useState('');
  const [shown, setShown] = useState('');

  useEffect(() => {
    let live = true; const stops: (() => void)[] = [];
    const reload = () => arcadiaApi.capabilities.map().then(m => {if (live) setMap(m);}).catch(() => undefined);
    void reload();
    void listen('arcadia://capability-changed', () => void reload()).then(stop => {if (live) stops.push(stop); else stop();});
    const poll = window.setInterval(() => void reload(), 4000);   // Agents ask for calls from their conversations
    return () => {live = false; window.clearInterval(poll); stops.forEach(s => s());};
  }, []);

  async function act(id: string, op: () => Promise<unknown>) {
    if (busy) return; setBusy(id); setError('');
    try {await op(); setMap(await arcadiaApi.capabilities.map());}
    catch (e) {setError((e as {message?: string})?.message || 'Não foi possível concluir.');}
    finally {setBusy('');}
  }
  const decide = (l: CapabilityLinkDto, approve: boolean) => act(key(l), async () => {
    const out = await arcadiaApi.capabilities.decide(l.consumerProjectId, l.providerProjectId, l.capability, approve);
    if (out.error) throw {message: out.error};
  });

  if (!map || (!map.links.length && !map.unmet.length && !map.calls.length)) return <section className="backend-form glass capability-map" aria-label="Ligações entre projetos">
    <h2>Ligações entre projetos</h2>
    <p className="as-note">Nenhum contrato declara <code>capabilities.provides</code> ou <code>capabilities.needs</code> ainda. Exemplo: <code>{'"capabilities": {"needs": ["world.synthetic"]}'}</code>.</p>
  </section>;
  const pending = map.calls.filter(c => c.status === 'PENDING_APPROVAL');
  return <section className="backend-form glass capability-map" aria-label="Ligações entre projetos">
    <h2>Ligações entre projetos</h2>
    <p className="as-note">Os contratos dizem o que cada projeto oferece (<code>provides</code>) e precisa (<code>needs</code>). Uma ligação só vale depois que você aprova. Cada chamada pela ligação também espera você.</p>
    {pending.map(c => <div key={c.id} className="command-approval" role="alertdialog" aria-label={`Aprovar chamada ${c.tool}`}>
      <strong>{c.agentName} quer chamar “{c.tool}” do {c.providerName}</strong>
      <small>Capacidade {c.capability}. Entrada:</small>
      <pre className="command-output">{JSON.stringify(c.input, null, 2)}</pre>
      <small>Vai iniciar <code>{c.mcpCommand ?? '?'}</code> em {c.providerDir}, chamar só esta ferramenta e encerrar.</small>
      <div className="button-row">
        <button className="primary" disabled={!!busy} onClick={() => void act(c.id, () => arcadiaApi.capabilities.resolveCall(c.id, true))}>Aprovar e chamar</button>
        <button disabled={!!busy} onClick={() => void act(c.id, () => arcadiaApi.capabilities.resolveCall(c.id, false))}>Negar</button>
      </div>
    </div>)}
    <ol className="capability-links" aria-label="Ligações">
      {map.links.map(l => <li key={key(l)} data-status={l.status}>
        <div className="mail-head"><strong>{l.consumerName}</strong><span>precisa de</span><code>{l.capability}</code><span aria-hidden>←</span><strong>{l.providerName}</strong><small>{LINK[l.status]}{l.tools.length ? ` · ${l.tools.length} ferramentas MCP` : ''}</small></div>
        {l.status !== 'APPROVED' && l.status !== 'REJECTED' && <p className="as-note">{l.mcpCommand ? <>Aprovar inicia uma vez <code>{l.mcpCommand}</code> na pasta do {l.providerName} para listar as ferramentas (nenhuma é chamada).</> : <>O {l.providerName} não declara servidor MCP: a ligação deixa os agentes combinarem pelo correio.</>}</p>}
        {l.tools.length > 0 && <p className="capability-tools">{l.tools.map(t => <code key={t.name} title={t.description ?? ''}>{t.name}</code>)}</p>}
        <div className="button-row">
          {l.status !== 'APPROVED' && <button className="primary" disabled={!!busy} onClick={() => void decide(l, true)}>{busy === key(l) ? 'Conectando…' : l.status === 'STALE' ? 'Aprovar de novo' : 'Aprovar ligação'}</button>}
          {l.status !== 'REJECTED' && <button disabled={!!busy} onClick={() => void decide(l, false)}>{l.status === 'APPROVED' ? 'Desfazer' : 'Recusar'}</button>}
        </div>
      </li>)}
    </ol>
    {map.unmet.length > 0 && <p className="as-note">Ninguém fornece ainda: {map.unmet.map(u => `${u.capability} (${u.projectName})`).join(', ')}.</p>}
    {map.calls.filter(c => c.status !== 'PENDING_APPROVAL').length > 0 && <div className="command-history" aria-label="Chamadas recentes">
      {map.calls.filter(c => c.status !== 'PENDING_APPROVAL').slice(0, 12).map(c => <div key={c.id} className="capability-call" data-status={c.status}>
        <button className="text-button" aria-expanded={shown === c.id} onClick={() => setShown(v => v === c.id ? '' : c.id)}>{c.consumerName} → {c.providerName} · {c.tool} · {CALL[c.status]}</button>
        {shown === c.id && <pre className="command-output">{c.error ? `${c.error}\n` : ''}{text(c.result)}</pre>}
      </div>)}
    </div>}
    {error && <p role="alert" className="form-error">{error}</p>}
  </section>;
}
