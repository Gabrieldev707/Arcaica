import { useEffect, useRef, useState } from 'react';
import { Activity, ArrowRight, Check, CheckCheck, ChevronDown, ChevronRight, CircleCheck, Clock3, FileText, Folder, Link, LockKeyhole, OctagonPause, Orbit, Pause, Play, Send, ShieldCheck, Sparkles, Square, Target, TriangleAlert, X } from 'lucide-react';
import { actions, commandEngine, useArcadia } from '../core/store';
import type { ExecutionRun, IntentInput, PermissionRequest } from './contracts';
import { defaultIntent, exampleIntents, intentModes } from './fixtures';
import './nucleus.css';

const statusLabels: Record<ExecutionRun['status'], string> = { STARTING: 'Iniciando', RUNNING: 'Em execução', WAITING: 'Aguardando', PAUSED: 'Pausada', READY_TO_COMPLETE: 'Revisar resultado', COMPLETED: 'Concluída', FAILED: 'Falhou', CANCELLED: 'Cancelada', INTERRUPTED: 'Interrompida' };
const effectLabels = { READ: 'Leitura local', LOCAL_WRITE: 'Gravação local', EXTERNAL: 'Ação externa', DESTRUCTIVE: 'Destrutiva' };
function Count({children}:{children:React.ReactNode}) { return <span className="cc-count">{children}</span>; }

function IntentCortex() {
  const { core, command } = useArcadia();
  const [input, setInput] = useState<IntentInput>(defaultIntent);
  const [editing,setEditing]=useState(false);
  const compact=command.preview&&command.preview.status!=='DISCARDED'&&!editing;
  const textRef = useRef<HTMLTextAreaElement>(null);
  const project = core.projects.find(p => p.id === input.projectId);
  return <section className="cc-module cc-intent" data-cc-section="intent" aria-label="Intent / Cortex">
    <div className="cc-section-heading"><div><Sparkles size={18}/><h2>Intent / Cortex</h2></div><span className="cc-caption">Interpretador local · sem LLM</span></div>
    {compact?<div className="cc-intent-summary"><p>{command.preview?.intent.text}</p><div><span className="cc-caption">{core.projects.find(p=>p.id===command.preview?.intent.projectId)?.name} · {command.preview?.kind==='MISSION'?'Plano de missão':'Ação rápida'}</span><button className="cc-text-button" onClick={()=>{if(command.preview)setInput(command.preview.intent);setEditing(true);}}>Editar e replanejar<ChevronRight size={14}/></button></div></div>:<><form onSubmit={e => { e.preventDefault(); setEditing(false); void commandEngine.interpret(input); }}>
      <div className="cc-intent-context"><label>Intenção<select aria-label="Tipo de intenção" value={input.kind} onChange={e => setInput({ ...input, kind: e.target.value as IntentInput['kind'] })}>{intentModes.map(mode => <option value={mode.value} key={mode.value}>{mode.label}</option>)}</select></label><label>Projeto<select aria-label="Projeto da intenção" value={input.projectId} onChange={e => { const projectId = e.target.value; setInput({ ...input, projectId, contextRefs: [`project:${projectId}`] }); }}>{core.projects.filter(p => p.status !== 'ARCHIVED').map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label></div>
      <textarea ref={textRef} aria-label="Descreva sua intenção" placeholder="O que você quer realizar? O Núcleo prepara um plano para revisão." value={input.text} maxLength={1000} onChange={e => setInput({ ...input, text: e.target.value })}/>
      <div className="cc-context-chips"><span><Folder size={12}/>{project?.name}</span><span><LockKeyhole size={12}/>Contexto local</span><span>Simulador local</span></div>
      <div className="cc-composer-footer"><label>Capacidade<select aria-label="Capacidade da intenção" disabled={['ASK','MONITOR','NAVIGATE','OPEN'].includes(input.kind)} value={input.capability} onChange={e => setInput({ ...input, capability: e.target.value as IntentInput['capability'] })}><option value="local.report">Relatório local</option><option value="github.publish">Publicar no GitHub · simulado</option><option value="project.archive">Arquivar referência · DENY</option></select></label><button className="primary cc-button" type="submit" disabled={!input.text.trim() || command.planning}>{command.planning ? 'Interpretando…' : 'Preparar plano'}<ArrowRight size={15}/></button></div>
    </form>
    <div className="cc-examples">{exampleIntents.map(example => <button key={example.label} onClick={() => { setInput({ ...input, text: example.text, kind: example.kind, capability: example.capability }); textRef.current?.focus(); }}>{example.label}</button>)}</div>
    <p className="cc-microcopy">A intenção prepara um plano. Nenhuma ação começa sem revisão e verificação de permissão.</p></>}
  </section>;
}

function PlanPreviewPanel() {
  const { core, command } = useArcadia();
  const plan = command.preview;
  if (!plan || plan.status === 'DISCARDED') return null;
  const accepted = plan.status === 'REVIEWED';
  return <section className="cc-module cc-plan" aria-label="Plan Preview" data-testid="plan-preview">
    <div className="cc-section-heading"><div><FileText size={18}/><h2>Plan Preview</h2></div><span className="cc-state">{accepted ? 'Revisado' : 'Aguardando revisão'} · v{plan.revision}</span></div>
    <h3>{plan.title}</h3>{plan.intent.kind==='ACT'&&plan.kind==='MISSION'&&<p className="cc-inline-warning">Esta ação tem múltiplas etapas. Aprovar este plano confirma sua conversão em missão.</p>}<p className="cc-caption">{core.projects.find(p => p.id === plan.intent.projectId)?.name} · {plan.steps.length} ações · {plan.estimatedTokens} tokens fictícios estimados</p>
    <ol className="cc-plan-steps">{plan.steps.map(step => <li key={step.id}><span className="cc-step-dot"/><div><strong>{step.objective}</strong><small>{effectLabels[step.effect]} · {step.target}</small></div><span className={`cc-policy cc-policy-${step.permission.toLowerCase()}`}>{step.permission}</span></li>)}</ol>
    <div className="cc-boundary"><ShieldCheck size={15}/><p>Execução: simulador local. Destinos externos são apenas alvos do plano; nenhum serviço será chamado. “Sempre permitir” se limita ao escopo exibido e a esta sessão.</p></div>
    <div className="cc-action-row">{!accepted ? <><button className="cc-button" onClick={() => commandEngine.discardPreview()}>Descartar plano</button><button className="primary cc-button" onClick={() => commandEngine.startPreview()} disabled={command.emergency !== 'CLEAR'}><Check size={15}/>{plan.intent.kind==='ACT'&&plan.kind==='MISSION'?'Aprovar conversão e iniciar':'Aprovar plano e iniciar'}</button></> : <span className="cc-caption"><CheckCheck size={14}/>Plano revisado. Acompanhe a execução e as permissões abaixo.</span>}</div>
  </section>;
}

function PermissionCard({request}:{request:PermissionRequest}) {
  const { core, command } = useArcadia();
  const paused = command.emergency !== 'CLEAR';
  return <article className="cc-permission" data-testid={`permission-${request.id}`}>
    <div className="cc-permission-title"><LockKeyhole size={16}/><strong>{request.action.objective}</strong><span className="cc-policy cc-policy-ask">ASK</span></div>
    <dl><div><dt>Projeto</dt><dd>{core.projects.find(p => p.id === request.projectId)?.name}</dd></div><div><dt>Efeito</dt><dd>{effectLabels[request.action.effect]}</dd></div><div><dt>Destino</dt><dd>{request.action.target}</dd></div><div><dt>Executor</dt><dd>Simulador local · plano v{request.planRevision}</dd></div></dl>
    <p className="cc-microcopy">A ação está suspensa. {request.action.effect === 'EXTERNAL' ? 'Nenhum envio externo foi feito.' : 'Nenhuma gravação desta ação foi feita.'}</p>
    {paused && <p className="cc-inline-warning">Sistema pausado: conceder permissão não retoma a execução.</p>}
    <div className="cc-permission-actions"><button className="primary cc-button" onClick={() => commandEngine.decidePermission(request.id, 'ALLOW_ONCE')}>Permitir uma vez</button><button className="cc-button" onClick={() => commandEngine.decidePermission(request.id, 'DENY')}>Negar</button></div>
    <button className="cc-scoped-allow" onClick={() => commandEngine.decidePermission(request.id, 'ALWAYS_ALLOW')}>Sempre permitir este escopo na simulação</button>
    <small className="cc-caption">Projeto + capability + destino + efeito + adapter. Não autoriza integrações reais.</small>
  </article>;
}
function PermissionInbox() {
  const { command, navigation } = useArcadia(); const pending = command.permissions.filter(p => p.status === 'PENDING');
  const [history, setHistory] = useState(false); const ref = useRef<HTMLElement>(null);
  const selectedRequest = navigation.entityId === 'permissions' || command.permissions.some(p => p.id === navigation.entityId);
  useEffect(() => { if (selectedRequest) ref.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, [navigation.entityId, selectedRequest]);
  return <section ref={ref} className="cc-module cc-inbox" data-cc-section="permissions" aria-label="Permission Inbox">
    <div className="cc-section-heading"><div><LockKeyhole size={18}/><h2>Permission Inbox</h2></div><Count>{pending.length}</Count></div>
    {pending.length ? pending.map(request => <PermissionCard request={request} key={request.id}/>) : <div className="cc-empty"><ShieldCheck size={24}/><strong>Nenhuma permissão pendente</strong><p>Solicitações aparecem aqui e acompanham você em qualquer tela.</p></div>}
    <button className="cc-history-toggle" onClick={() => setHistory(!history)}>Decisões ({command.permissions.filter(p => p.status !== 'PENDING').length})<ChevronDown size={14}/></button>
    {history && <div className="cc-decision-history">{command.permissions.filter(p => p.status !== 'PENDING').map(p => <div key={p.id}><strong>{p.action.objective}</strong><small>{p.status === 'GRANTED' ? 'Permitida' : p.status === 'DENIED' ? 'Negada' : 'Expirada'} · {p.decision || 'Escopo encerrado'}</small></div>)}</div>}
  </section>;
}

function MissionCard({run}:{run:ExecutionRun}) {
  const { core, command } = useArcadia(); const tasks = core.tasks.filter(t => run.missionId&&t.missionId===run.missionId); const done = run.missionId ? tasks.filter(t => t.status === 'DONE').length : run.currentStep;
  const [confirmCancel, setConfirmCancel] = useState(false); const [detail, setDetail] = useState(false);
  const ended = ['COMPLETED','CANCELLED','FAILED','INTERRUPTED'].includes(run.status);
  const ready = run.status === 'READY_TO_COMPLETE';
  return <article className="cc-mission" data-testid={`run-${run.id}`} data-status={run.status}>
    <div className="cc-mission-top"><span className={`cc-run-status cc-status-${run.status.toLowerCase()}`}><i/>{run.status==='PAUSED'&&run.pauseAcknowledged===false?'Pausa solicitada':statusLabels[run.status]}</span><small>{core.projects.find(p => p.id === run.plan.intent.projectId)?.name} · {done}/{run.missionId?tasks.length:run.plan.steps.length} {run.missionId?'tarefas':'ações'}</small></div>
    <h3>{run.plan.title}</h3>
    <div className="progress"><i style={{width:`${done/(run.missionId?tasks.length:run.plan.steps.length||1)*100}%`}}/></div>
    {run.blockedReason && <p className="cc-inline-warning">{run.blockedReason === 'PERMISSION' ? 'Aguardando decisão na Permission Inbox.' : run.blockedReason === 'DENIED' ? 'Permissão negada. Retomar não contorna a decisão.' : run.blockedReason === 'POLICY' ? 'Política DENY: operação bloqueada.' : run.blockedReason === 'BUDGET' ? 'Orçamento simulado insuficiente.' : 'Simulador offline. A retomada requer revalidação.'}</p>}
    {run.origin === 'SNAPSHOT' && <p className="cc-microcopy">Snapshot do Bloco 01. A navegação mantém esta execução; nenhuma progressão automática foi iniciada.</p>}
    <div className="cc-action-row"><button className="cc-text-button" onClick={() => setDetail(!detail)}>{detail ? 'Ocultar tarefas' : 'Tarefas e resultado'}<ChevronDown size={14}/></button>{!ended && !ready && <><button className="cc-button" disabled={command.emergency !== 'CLEAR' || (run.status==='PAUSED'&&run.pauseAcknowledged!==true) || ['DENIED','POLICY'].includes(run.blockedReason || '')} onClick={() => { if (run.status === 'PAUSED' || (run.status === 'WAITING' && run.blockedReason !== 'PERMISSION')) void commandEngine.resumeRun(run.id); else void commandEngine.pauseRun(run.id); }}>{run.status === 'PAUSED' || (run.status === 'WAITING' && run.blockedReason !== 'PERMISSION') ? <><Play size={13}/>Retomar</> : <><Pause size={13}/>Pausar</>}</button><button className="cc-icon-action" aria-label={`Cancelar ${run.plan.title}`} onClick={() => setConfirmCancel(true)}><Square size={13}/></button></>}</div>
    {detail && <div className="cc-task-detail">{tasks.map(t => <div key={t.id}><span>{t.status === 'DONE' ? <Check size={13}/> : <Clock3 size={13}/>}</span><strong>{t.objective}</strong><small>{t.status}</small></div>)}{run.output.map((output,i) => <p key={i}>{output}</p>)}</div>}
    {ready && <div className="cc-completion"><CircleCheck size={20}/><div><strong>Resultado pronto para revisão</strong><p>{done} tarefas concluídas. Resultado simulado; nenhuma chamada externa.</p><button className="primary cc-button" onClick={() => commandEngine.completeRun(run.id)}>Confirmar conclusão</button></div></div>}
    {ended && <p className="cc-microcopy">{run.missionId?'Histórico preservado.':'Ação rápida concluída; nenhuma missão criada.'} {command.artifacts.filter(a => a.executionId === run.id).length} artifact(s) {run.status === 'COMPLETED' ? 'FINAL' : 'PARTIAL'}. Para continuar, prepare uma nova intenção.</p>}
    {confirmCancel && <div className="cc-cancel-confirm" role="alertdialog" aria-label="Confirmar cancelamento"><strong>Cancelar esta execução simulada?</strong><p>Tarefas incompletas serão canceladas. Resultados parciais e histórico serão preservados.</p><div className="cc-action-row"><button className="cc-button" onClick={() => setConfirmCancel(false)}>Manter execução</button><button className="cc-button cc-danger" onClick={() => { setConfirmCancel(false); void commandEngine.cancelRun(run.id); }}>Confirmar cancelamento</button></div></div>}
  </article>;
}
function ActiveMissions() {
  const { core, command } = useArcadia(); const [history, setHistory] = useState(false);
  const runs = command.runs.filter(r => r.missionId).filter(r => history ? ['COMPLETED','FAILED','CANCELLED','INTERRUPTED'].includes(r.status) : !['COMPLETED','FAILED','CANCELLED','INTERRUPTED'].includes(r.status));
  return <section className="cc-module" data-cc-section="missions" aria-label="Missões do Núcleo"><div className="cc-section-heading"><div><Target size={18}/><h2>{history ? 'Histórico de missões' : 'Missões ativas'}</h2></div><button className="cc-text-button" onClick={() => setHistory(!history)}>{history ? 'Ativas' : 'Histórico'}<ChevronRight size={14}/></button></div>{runs.map(run => <MissionCard run={run} key={run.id}/>)}{!history && core.missions.filter(m => m.status === 'PAUSED' && !command.runs.some(r => r.missionId === m.id)).map(m => <div className="cc-unmanaged-mission" key={m.id}><Pause size={15}/><div><strong>{m.title}</strong><small>Pausada · snapshot local · conector degradado</small></div><button className="cc-text-button" onClick={() => actions.navigate('missions',m.id)}>Abrir</button></div>)}{history && core.missions.filter(m => m.status === 'COMPLETED' && !command.runs.some(r => r.missionId === m.id)).map(m => <div className="cc-unmanaged-mission" key={m.id}><Check size={16}/><div><strong>{m.title}</strong><small>Concluída · histórico do Bloco 01</small></div></div>)}{!runs.length && !history && <p className="cc-caption">Prepare uma intenção para iniciar uma nova missão.</p>}</section>;
}
function RuntimeActivity() {
  const {command}=useArcadia(); const [filter,setFilter]=useState('all');const [events,setEvents]=useState(true);
  const list=command.events.filter(e=>filter==='all'||e.entity?.id===filter).slice(-40).reverse();
  return <section className="cc-module" data-cc-section="runtime" aria-label="Runtime Activity"><div className="cc-section-heading"><div><Activity size={18}/><h2>Runtime Activity</h2></div><button className="cc-text-button" onClick={()=>setEvents(!events)}>{events?'Ver outputs':'Ver eventos'}</button></div>{command.runs.filter(r=>!r.missionId).map(r=><MissionCard run={r} key={r.id}/>)}<select className="cc-runtime-filter" aria-label="Filtrar execução" value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">Todas as execuções</option>{command.runs.map(r=><option value={r.id} key={r.id}>{r.plan.title}</option>)}</select>{events?<div className="cc-event-list" role="log" aria-label="Eventos do runtime">{list.length?list.map(e=><div key={e.id}><span className="cc-event-marker"/><div><strong>{e.type}</strong><p>{e.message}</p></div><time>{new Date(e.timestamp).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',second:'2-digit'})}</time></div>):<p className="cc-caption">Eventos aparecem quando você prepara, aprova ou controla uma execução. Nenhum evento de execução real foi recebido.</p>}</div>:<div className="cc-outputs">{command.runs.filter(r=>filter==='all'||r.id===filter).map(r=><article key={r.id}><strong>{r.plan.title}</strong>{r.output.length?r.output.map((line,i)=><p key={i}>{line}</p>):<p>Ainda sem output; nenhuma ação concluída.</p>}</article>)}</div>}</section>;
}
function BudgetAndModels() {
  const {command}=useArcadia();const [limit,setLimit]=useState(String(command.budget.limit));const remaining=Math.max(0,command.budget.limit-command.budget.used);
  return <section className="cc-module" aria-label="Budget / Model status"><div className="cc-section-heading"><div><Orbit size={18}/><h2>Budget / Models</h2></div><span className="cc-caption">Simulação</span></div><div className="cc-model"><strong>Simulador determinístico</strong><span className="green">Sem LLM</span><p>Luna e OpenRouter não configurados. Uso, custo e quota reais indisponíveis.</p></div><div className="cc-budget-readout"><div><small>Consumido</small><strong data-testid="budget-used">{command.budget.used.toLocaleString('pt-BR')}</strong></div><div><small>Saldo fictício</small><strong>{remaining.toLocaleString('pt-BR')}</strong></div></div><form className="cc-budget-form" onSubmit={e=>{e.preventDefault();commandEngine.setBudget(Number(limit));}}><label>Limite de tokens fictícios<input aria-label="Limite do orçamento simulado" type="number" min="0" max="1000000" step="1" required value={limit} onChange={e=>setLimit(e.target.value)}/></label><button className="cc-button" type="submit">Aplicar</button></form><small className="cc-caption">O limite bloqueia novas ações. Não representa crédito ou quota de provider.</small></section>;
}
function Connections() {
  const {command,core}=useArcadia();const [expanded,setExpanded]=useState(false);const local=command.adapters.find(a=>a.id==='local-simulator')!;
  return <section className="cc-module" data-cc-section="connections" aria-label="Conexões do Núcleo"><div className="cc-section-heading"><div><Link size={18}/><h2>Connections</h2></div><button className="cc-text-button" onClick={()=>setExpanded(!expanded)}>{expanded?'Recolher':'Destinos'}<ChevronDown size={14}/></button></div><div className="cc-connection"><span className={local.status==='CONNECTED'?'green':'amber'}>●</span><div><strong>{local.name}</strong><small>{local.status==='CONNECTED'?'Conectado · simulado':'Offline · simulado'}</small></div><button className="cc-text-button" onClick={()=>commandEngine.connection(local.status!=='CONNECTED')}>{local.status==='CONNECTED'?'Simular offline':'Restaurar simulador'}</button></div><button className="cc-degraded-link" onClick={()=>actions.navigate('connections','connector-1')}><TriangleAlert size={15}/>SWA MCP degradado · snapshot<ChevronRight size={15}/></button>{expanded&&<div className="cc-adapter-list">{command.adapters.filter(a=>a.id!=='local-simulator').map(a=><div key={a.id}><strong>{a.name}<small>{a.role}</small></strong><span>Não configurado</span></div>)}<p className="cc-caption">Contratos preparados; não há credenciais, SDKs de provider, processo externo ou cliente de rede neste bloco.</p><p className="cc-caption">{core.connectors.length} conexões de exemplo no workspace.</p></div>}</section>;
}

export function Nucleus() {
  const { command } = useArcadia(); const local=command.adapters.find(a=>a.id==='local-simulator');
  return <section className="content-panel glass cc-center" aria-label="Command Center da Arcádia" data-testid="nucleus">
    <div className="cc-toolbar"><header className="cc-header"><div><div className="cc-title-line"><Orbit size={27}/><h1>Núcleo</h1><span className="cc-state">Command Center</span></div><p>Intenção, execução e controle do seu ecossistema.</p></div><button className={`cc-button ${command.emergency==='CLEAR'?'cc-emergency':'cc-resume-system'}`} disabled={command.emergency==='PAUSING'} onClick={()=>{if(command.emergency==='CLEAR')void commandEngine.emergencyPause();else void commandEngine.resumeSystem();}}>{command.emergency==='CLEAR'?<><OctagonPause size={18}/>Pausar tudo</>:command.emergency==='PAUSING'?<>Confirmando pausa…</>:<><Play size={17}/>Retomar sistema</>}</button></header>
    <div className="cc-operational-strip"><span className={command.emergency==='CLEAR'?'green':'amber'}>● {command.emergency==='CLEAR'?'Gate operacional aberto':command.emergency==='PAUSING'?'Gate fechado · aguardando confirmação':'Pausa de emergência confirmada'}</span><span>{command.runs.filter(r=>r.status==='RUNNING').length} em execução</span><span>{command.permissions.filter(p=>p.status==='PENDING').length} permissões pendentes</span><span>Runtime simulado · estado desta sessão</span></div><nav className="cc-section-nav" aria-label="Seções do Núcleo">{[{label:'Intenção e plano',id:'intent'},{label:'Missões',id:'missions'},{label:'Permissões',id:'permissions'},{label:'Runtime',id:'runtime'},{label:'Conexões',id:'connections'}].map(item=><button key={item.id} onClick={()=>document.querySelector(`[data-cc-section=${item.id}]`)?.scrollIntoView({block:'start',behavior:'smooth'})}>{item.label}</button>)}</nav></div>
    {command.error&&<div className="cc-error" role="alert"><TriangleAlert size={18}/><p>{command.error}</p><button aria-label="Fechar erro do Núcleo" className="icon-button" onClick={()=>commandEngine.clearError()}><X size={17}/></button></div>}
    <div className="cc-layout"><div className="cc-main-column"><IntentCortex/><PlanPreviewPanel/><ActiveMissions/><RuntimeActivity/></div><aside className="cc-control-column"><PermissionInbox/><BudgetAndModels/><Connections/><section className="cc-module cc-demo"><div className="cc-section-heading"><div><Send size={17}/><h2>Pedido em outra tela</h2></div></div><p>Vá a Projetos. Um pedido de publicação simulado chegará em segundo plano, sem alterar seu foco.</p><button className="cc-button" disabled={command.backgroundDemo==='SCHEDULED'||command.emergency!=='CLEAR'||local?.status!=='CONNECTED'||command.budget.limit-command.budget.used<180} onClick={()=>commandEngine.scheduleBackgroundPermission()}>Simular pedido em outra tela<ArrowRight size={15}/></button></section></aside></div>
  </section>;
}

export function CommandNotice() {
  const {command,navigation}=useArcadia();
  const pending=command.permissions.filter(p=>p.status==='PENDING').length;
  if(navigation.page==='nucleus'||(!command.notice&&command.emergency==='CLEAR'))return null;
  return <aside className="glass cc-global-notice" role="status" aria-live="polite" aria-label="Aviso operacional"><div className="cc-notice-icon">{command.emergency!=='CLEAR'?<OctagonPause size={24}/>:<LockKeyhole size={24}/>}</div><div><strong>{command.emergency==='PAUSING'?'Pausa solicitada':command.emergency==='PAUSED'?'Execuções pausadas':command.notice?.title}</strong><p>{command.emergency==='PAUSING'?'Gate global fechado. Aguardando confirmação do runtime.':command.emergency==='PAUSED'?'Gate global fechado. Retome explicitamente pelo Núcleo.':command.notice?.message}</p><small>{pending?`${pending} permissão pendente · nenhuma ação liberada automaticamente`:'Runtime simulado · histórico preservado'}</small><button className="cc-text-button" onClick={()=>actions.navigate('nucleus',command.notice?.permissionId||'permissions')}>Revisar no Núcleo<ChevronRight size={14}/></button></div>{command.emergency==='CLEAR'&&<button aria-label="Fechar aviso operacional" className="icon-button" onClick={()=>commandEngine.dismissNotice()}><X size={17}/></button>}</aside>;
}
