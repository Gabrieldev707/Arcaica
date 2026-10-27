import {useEffect, useState} from 'react';
import {listen} from '@tauri-apps/api/event';
import {useArcadia} from '../core/store';
import {arcadiaApi} from './arcadiaApi';
import type {AgentMessageDto} from './types';

/** "Correio dos agentes": every message between the Agents of different projects, as a log the user reads. A
 * message is data and never runs anything; an Agent set to "aprovar antes" has each message held here first. */
const STATUS: Record<AgentMessageDto['status'], string> = {PENDING_APPROVAL: 'aguardando você', SENT: 'entregue', READ: 'lida', ANSWERED: 'respondida', DENIED: 'negada'};
const when = (iso: string) => new Date(iso).toLocaleString('pt-BR', {day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'});

export function AgentMailPanel() {
  const agents = useArcadia().core.agents.filter(a => a.projectId && a.status !== 'ARCHIVED');
  const [mail, setMail] = useState<AgentMessageDto[]>([]);
  const [askFirst, setAskFirst] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(''), [error, setError] = useState('');
  const agentIds = agents.map(a => a.id).join(',');

  useEffect(() => {
    let live = true; const stops: (() => void)[] = [];
    const reload = () => arcadiaApi.mail.list().then(m => {if (live) setMail(m);}).catch(() => undefined);
    void reload();
    void listen('arcadia://agent-message-changed', () => void reload()).then(stop => {if (live) stops.push(stop); else stop();});
    const poll = window.setInterval(() => void reload(), 4000);   // Agents write from their conversations
    return () => {live = false; window.clearInterval(poll); stops.forEach(s => s());};
  }, []);
  useEffect(() => {
    let live = true;
    void Promise.all(agents.map(a => arcadiaApi.permissions.listRules(a.id).then(rules => [a.id, rules.some(r => r.capabilityKey === 'agent.message' && r.decision === 'ASK')] as const).catch(() => [a.id, false] as const)))
      .then(entries => {if (live) setAskFirst(Object.fromEntries(entries));});
    return () => {live = false;};
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agentIds]);

  async function act(key: string, op: () => Promise<unknown>) {
    if (busy) return; setBusy(key); setError('');
    try {await op(); setMail(await arcadiaApi.mail.list());}
    catch (e) {setError((e as {message?: string})?.message || 'Não foi possível concluir.');}
    finally {setBusy('');}
  }
  const toggle = (agentId: string, ask: boolean) => act(`rule:${agentId}`, async () => {
    await arcadiaApi.permissions.setRule({agentId, capabilityKey: 'agent.message', scopeKey: '', decision: ask ? 'ASK' : 'ALLOW'});
    setAskFirst(v => ({...v, [agentId]: ask}));
  });

  if (!agents.length && !mail.length) return null;
  const held = mail.filter(m => m.status === 'PENDING_APPROVAL');
  return <section className="backend-form glass agent-mail" aria-label="Correio dos agentes">
    <h2>Correio dos agentes</h2>
    <p className="as-note">Os agentes de projetos diferentes conversam por aqui. Toda mensagem fica registrada. Uma mensagem nunca roda nada: se um agente quiser rodar um comando, o pedido cai na caixa de aprovação do projeto dele.</p>
    {held.map(m => <div key={m.id} className="command-approval" role="alertdialog" aria-label={`Aprovar mensagem de ${m.fromAgentName}`}>
      <strong>{m.fromAgentName} quer escrever para {m.toAgentName}</strong>
      <blockquote className="mail-body">{m.body}</blockquote>
      <div className="button-row">
        <button className="primary" disabled={!!busy} onClick={() => void act(m.id, () => arcadiaApi.mail.resolve(m.id, true))}>Enviar</button>
        <button disabled={!!busy} onClick={() => void act(m.id, () => arcadiaApi.mail.resolve(m.id, false))}>Negar</button>
      </div>
    </div>)}
    {mail.length === 0 && <p className="as-note">Nenhuma mensagem ainda.</p>}
    {mail.length > 0 && <ol className="mail-log" aria-label="Registro de mensagens">
      {mail.filter(m => m.status !== 'PENDING_APPROVAL').slice(0, 40).map(m => <li key={m.id} data-status={m.status}>
        <div className="mail-head"><strong>{m.fromAgentName}</strong><span aria-hidden>→</span><strong>{m.toAgentName}</strong><small>{m.replyToId ? 'resposta · ' : ''}{STATUS[m.status]} · {when(m.createdAt)}</small></div>
        <p className="mail-body">{m.body}</p>
      </li>)}
    </ol>}
    {agents.length > 0 && <details className="mail-rules"><summary>Quem precisa da sua aprovação para escrever</summary>
      {agents.map(a => <label key={a.id} className="check-row"><input type="checkbox" checked={!!askFirst[a.id]} disabled={!!busy} onChange={e => void toggle(a.id, e.target.checked)}/>{a.name}: aprovar cada mensagem antes de enviar</label>)}
    </details>}
    {error && <p role="alert" className="form-error">{error}</p>}
  </section>;
}
