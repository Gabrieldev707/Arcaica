import {useEffect,useRef,useState} from 'react';
import {listen} from '@tauri-apps/api/event';
import {arcadiaApi} from './arcadiaApi';
import {actions,useArcadia} from '../core/store';
import {createRefreshQueue} from './projectRefresh.mjs';
import {hasUniqueProvider,scopeCapabilityMap} from './capabilityContext';
import type {CapabilityCallDto,CapabilityLinkDto,CapabilityMapDto} from './types';

const LINK:Record<CapabilityLinkDto['status'],string>={PROPOSED:'proposta',APPROVED:'aprovada',REJECTED:'recusada',STALE:'o contrato do fornecedor mudou'};
const CALL:Record<CapabilityCallDto['status'],string>={PENDING_APPROVAL:'aguardando você',APPROVED:'aprovada',RUNNING:'rodando',SUCCEEDED:'concluída',FAILED:'falhou',DENIED:'negada',INTERRUPTED:'interrompida'};
const key=(l:CapabilityLinkDto)=>`${l.consumerProjectId}|${l.providerProjectId}|${l.capability}`;
const text=(result:unknown)=>{
 const content=(result as {content?:{type?:string;text?:string}[]})?.content;
 return Array.isArray(content)?content.map(c=>c.text??'').join('\n'):result==null?'':JSON.stringify(result,null,2);
};
function RequestForm({link,busy,unique,onRequest,onStart}:{link:CapabilityLinkDto;busy:boolean;unique:boolean;onRequest:(agentId:string,tool:string,input:string)=>void;onStart:(agentId:string)=>void}){
 const {core}=useArcadia();const agents=core.agents.filter(a=>a.projectId===link.consumerProjectId&&a.status!=='ARCHIVED');
 const [agentId,setAgent]=useState(''),[tool,setTool]=useState(''),[input,setInput]=useState('{}'),[error,setError]=useState('');
 const agent=agents.find(a=>a.id===(agentId||(agents.length===1?agents[0].id:'')));
 const chosenTool=link.tools.find(t=>t.name===(tool||(link.tools.length===1?link.tools[0].name:'')));
 const ready=agent?.status==='ENABLED'&&agent.runtimeState==='READY';
 return <details className="capability-request"><summary>Solicitar ferramenta</summary><form aria-label={`Solicitar ferramenta de ${link.providerName}`} onSubmit={e=>{e.preventDefault();setError('');try{const parsed:unknown=JSON.parse(input);if(!parsed||Array.isArray(parsed)||typeof parsed!=='object')throw Error();if(agent&&chosenTool&&unique&&ready)onRequest(agent.id,chosenTool.name,JSON.stringify(parsed));}catch{setError('Informe um objeto JSON válido para a entrada.');}}}>
 <label>Agente solicitante<select aria-label="Agente solicitante" value={agent?.id||''} disabled={busy} onChange={e=>setAgent(e.target.value)}><option value="">Selecione um agente</option>{agents.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
 {!agents.length&&<p>Nenhum agente disponível neste projeto. Crie ou associe um agente em Projetos.</p>}
 {agent&&!ready&&<p>O agente precisa estar ativo.{agent.status==='ENABLED'&&agent.runtimeState==='STOPPED'&&<button type="button" disabled={busy} onClick={()=>onStart(agent.id)}>Ativar agente</button>}</p>}
 <label>Ferramenta<select aria-label="Ferramenta do fluxo" value={chosenTool?.name||''} disabled={busy} onChange={e=>setTool(e.target.value)}><option value="">Selecione uma ferramenta</option>{link.tools.map(t=><option key={t.name} value={t.name}>{t.name}</option>)}</select></label>
 {chosenTool?.description&&<p>{chosenTool.description}</p>}
 {chosenTool?.inputSchema!=null&&<details><summary>Formato da entrada</summary><pre className="command-output">{JSON.stringify(chosenTool.inputSchema,null,2)}</pre></details>}
 <label>Entrada da ferramenta<textarea aria-label="Entrada da ferramenta" value={input} maxLength={8000} rows={4} disabled={busy} onChange={e=>setInput(e.target.value)}/></label>
 {!unique&&<p role="status">Há mais de um fornecedor aprovado para esta capacidade. Mantenha uma ligação aprovada para solicitar por este fluxo.</p>}
 <p>O pedido aguarda sua aprovação antes de executar.</p>{error&&<p role="alert">{error}</p>}<button type="submit" className="primary" disabled={busy||!ready||!chosenTool||!unique}>Criar pedido</button>
 </form></details>;
}
export function CapabilityMapPanel({projectId}:{projectId?:string}){
 const [map,setMap]=useState<CapabilityMapDto|null>(null),[busy,setBusy]=useState(''),[error,setError]=useState(''),[loadError,setLoadError]=useState(''),[shown,setShown]=useState('');
 const alive=useRef(false),mutating=useRef(false),refresh=useRef<()=>Promise<void>>(async()=>{});
 useEffect(()=>{
  let live=true;alive.current=true;const stops:(()=>void)[]=[];
  const queue=createRefreshQueue(async()=>{try{const next=await arcadiaApi.capabilities.map();if(live){setMap(next);setLoadError('');}}catch(e){if(live)setLoadError((e as {message?:string})?.message||'Não foi possível carregar os fluxos.');}});
  refresh.current=queue.refresh;void queue.refresh();
  for(const event of ['arcadia://capability-changed','arcadia://project-changed'])void listen(event,()=>void queue.refresh()).then(stop=>{if(live)stops.push(stop);else stop();}).catch(()=>{});
  const poll=window.setInterval(()=>{if(!document.hidden)void queue.refresh();},4000);
  return()=>{live=false;alive.current=false;refresh.current=async()=>{};queue.dispose();window.clearInterval(poll);stops.forEach(stop=>stop());};
 },[]);
 async function act(id:string,operation:()=>Promise<unknown>){
  if(mutating.current)return;mutating.current=true;setBusy(id);setError('');
  try{await operation();await refresh.current();}catch(e){if(alive.current)setError((e as {message?:string})?.message||'Não foi possível concluir.');}finally{mutating.current=false;if(alive.current)setBusy('');}
 }
 const decide=(l:CapabilityLinkDto,approve:boolean)=>void act(key(l),async()=>{const out=await arcadiaApi.capabilities.decide(l.consumerProjectId,l.providerProjectId,l.capability,approve);if(out.error)throw {message:out.error};});
 const request=(l:CapabilityLinkDto,agentId:string,tool:string,input:string)=>void act(key(l),async()=>{
  // Recheck current registry before asking; the backend still authorizes both request and exact-call approval.
  const latest=await arcadiaApi.capabilities.map();if(!hasUniqueProvider(latest,l))throw {message:'Os fornecedores mudaram. Atualize e revise a ligação.'};
  const result=await arcadiaApi.tools.run(agentId,'capability.call',{capability:l.capability,tool,input});
  const item=result.items.find((i:unknown)=>(i as {kind?:string}).kind==='CAPABILITY_CALL');
  if(!item)throw {message:(result.items[0] as {reason?:string})?.reason||'O pedido foi bloqueado pela política do agente.'};
 });
 const visible=map?scopeCapabilityMap(map,projectId):null;
 return <section className="backend-form glass capability-map" aria-label="Ligações entre projetos" data-project-id={projectId}>
 <div className="panel-heading"><h2>Fluxos entre projetos</h2><button className="text-button" disabled={!!busy} onClick={()=>void refresh.current()}>Atualizar fluxos</button></div>
 {!map&&!loadError&&<p role="status">Carregando fluxos…</p>}{(error||loadError)&&<p role="alert" className="form-error">{error||loadError}</p>}
 {visible&&<><p className="as-note">Acompanhe solicitações, aprovações e resultados de entrada e saída deste contexto.</p>
 {!visible.links.length&&!visible.calls.length&&!visible.unmet.length&&<p>Nenhum fluxo associado a este projeto. Importe contratos com capacidades em Projetos para conectar um fornecedor.</p>}
 {visible.calls.filter(c=>c.status==='PENDING_APPROVAL').map(c=><div key={c.id} className="command-approval" data-call-id={c.id} role="group" aria-label={`Aprovar chamada ${c.tool}`}>
 <strong>{c.agentName} solicita “{c.tool}”</strong><p>{c.consumerName} → {c.providerName}</p><small>Capacidade {c.capability}</small><pre className="command-output">{JSON.stringify(c.input,null,2)}</pre>
 <small>Executará <code>{c.mcpCommand??'?'}</code> em {c.providerDir}. A aprovação vale para esta chamada.</small><div className="button-row"><button className="primary" disabled={!!busy} onClick={()=>void act(c.id,()=>arcadiaApi.capabilities.resolveCall(c.id,true))}>Aprovar e chamar</button><button disabled={!!busy} onClick={()=>void act(c.id,()=>arcadiaApi.capabilities.resolveCall(c.id,false))}>Negar chamada</button></div></div>)}
 <ol className="capability-links" aria-label="Ligações">{visible.links.map(l=><li key={key(l)} data-status={l.status} data-consumer={l.consumerProjectId} data-provider={l.providerProjectId}>
 <strong>{l.consumerName} → {l.providerName}</strong><p><code>{l.capability}</code> · {LINK[l.status]}</p>
 {l.status!=='APPROVED'&&l.status!=='REJECTED'&&<p>{l.mcpCommand?<>Aprovar inicia <code>{l.mcpCommand}</code> para listar as ferramentas, sem chamá-las.</>:'Sem ferramenta disponível; use o correio dos agentes para conversar.'}</p>}
 <div className="button-row">{l.status!=='APPROVED'&&<button className="primary" disabled={!!busy} onClick={()=>decide(l,true)}>{l.status==='STALE'?'Aprovar de novo':'Aprovar ligação'}</button>}{l.status!=='REJECTED'&&<button disabled={!!busy} onClick={()=>decide(l,false)}>{l.status==='APPROVED'?'Desfazer ligação':'Recusar ligação'}</button>}</div>
 {l.status==='APPROVED'&&l.tools.length>0&&(!projectId||projectId===l.consumerProjectId)&&<RequestForm link={l} busy={!!busy} unique={hasUniqueProvider(map!,l)} onRequest={(agent,tool,input)=>request(l,agent,tool,input)} onStart={agent=>void act(agent,async()=>{await arcadiaApi.runtime.start(agent);await actions.refreshBackend();})}/>}
 </li>)}</ol>
 {visible.unmet.length>0&&<p>Sem fornecedor: {visible.unmet.map(u=>`${u.capability} (${u.projectName})`).join(', ')}.</p>}
 {visible.calls.filter(c=>c.status!=='PENDING_APPROVAL').length>0&&<div className="command-history" aria-label="Chamadas recentes">{visible.calls.filter(c=>c.status!=='PENDING_APPROVAL').map(c=><div key={c.id} className="capability-call" data-call-id={c.id} data-status={c.status}>
 <button className="text-button" aria-expanded={shown===c.id} onClick={()=>setShown(v=>v===c.id?'':c.id)}>{c.consumerName} → {c.providerName} · {c.tool} · {CALL[c.status]}</button>{shown===c.id&&<><small>Chamada {c.id} · {new Date(c.createdAt).toLocaleString('pt-BR')}</small><pre className="command-output">{c.error?c.error+'\n':''}{text(c.result)||'Aguardando resultado.'}</pre></>}</div>)}</div>}
 </>}
 </section>;
}
