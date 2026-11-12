import {useCallback,useEffect,useRef,useState} from 'react';
import {listen} from '@tauri-apps/api/event';
import {arcadiaApi,isTauri} from './arcadiaApi';
import {projectEventApplies,type ProjectEventNotice} from './projectRefresh.mjs';
import {useArcadia} from '../core/store';
import type {CommandRunDto,ProjectExecutionDto,RunCursor,RunSummary} from './types';
import './projectExecution.css';

const status:Record<CommandRunDto['status'],string>={PENDING_APPROVAL:'Aguardando aprovação',APPROVED:'Em preparação',RUNNING:'Em execução',SUCCEEDED:'Concluído',FAILED:'Falhou',CANCELLED:'Cancelado',TIMED_OUT:'Tempo esgotado',DENIED:'Negado',INTERRUPTED:'Interrompido no fechamento'};
export function ProjectExecutionPanel({projectId}:{projectId:string}){
 const agents=useArcadia().core.agents;
 const [data,setData]=useState<ProjectExecutionDto>(),[detail,setDetail]=useState<CommandRunDto>(),[error,setError]=useState(''),[actionError,setActionError]=useState(''),[detailError,setDetailError]=useState(''),[loading,setLoading]=useState(false),[busy,setBusy]=useState(false);
 const [cursors,setCursors]=useState<(RunCursor|null)[]>([null]);const cursor=cursors[cursors.length-1];
 const alive=useRef(false),selection=useRef<string|undefined>(undefined),detailEpoch=useRef(0),mutating=useRef(false),refresh=useRef<()=>Promise<void>>(async()=>{});
 const invalidateDetail=useCallback(()=>{detailEpoch.current++;},[]);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;invalidateDetail();};},[invalidateDetail]);
 const loadDetail=useCallback(async(id:string)=>{
  const token=++detailEpoch.current;setDetailError('');
  try{const next=await arcadiaApi.commands.run(projectId,id);if(alive.current&&token===detailEpoch.current&&selection.current===id)setDetail(next);}
  catch{if(alive.current&&token===detailEpoch.current){setDetail(undefined);setDetailError('Não foi possível carregar este pedido. Atualize para tentar novamente.');}}
 },[projectId]);
 useEffect(()=>{
  let gone=false,inFlight=false,queued=false;const stops:(()=>void)[]=[];
  selection.current=undefined;detailEpoch.current++;setData(undefined);setDetail(undefined);
  const reload=async()=>{
   if(gone)return;if(inFlight){queued=true;return;}inFlight=true;setLoading(true);
   try{const next=await arcadiaApi.commands.execution(projectId,cursor);if(gone)return;setData(next);setError('');
    if(!selection.current){const first=next.openRuns.find(r=>r.status==='RUNNING')||next.openRuns[0]||next.history[0];selection.current=first?.id;}
    if(selection.current)await loadDetail(selection.current);
   }catch{if(!gone){setData(undefined);setDetail(undefined);setError('Não foi possível carregar a execução deste Project.');}}
   finally{inFlight=false;if(!gone){setLoading(false);if(queued){queued=false;void reload();}}}
  };
  refresh.current=reload;void reload();
  if(isTauri())for(const event of ['arcadia://project-command-changed','arcadia://project-changed'])void listen<ProjectEventNotice>(event,({payload})=>{if(projectEventApplies(payload,projectId,event==='arcadia://project-changed'))void reload();}).then(stop=>{if(gone)stop();else stops.push(stop);}).catch(()=>{/* Explicit refresh is always available. */});
  const focused=()=>void reload();window.addEventListener('focus',focused);
  return()=>{gone=true;invalidateDetail();stops.forEach(stop=>stop());window.removeEventListener('focus',focused);};
 },[projectId,cursor,loadDetail,invalidateDetail]);
 const pending=!!data?.openRuns.length;
 useEffect(()=>{if(!pending)return;const timer=setInterval(()=>{if(document.visibilityState==='visible')void refresh.current();},2000);return()=>clearInterval(timer);},[pending]);
 function choose(id:string){selection.current=id;setDetail(undefined);void loadDetail(id);}
 async function perform(op:()=>Promise<CommandRunDto|boolean>){
  if(mutating.current)return;mutating.current=true;setBusy(true);setActionError('');detailEpoch.current++;
  try{const result=await op();if(!alive.current)return;detailEpoch.current++;if(typeof result!=='boolean'){selection.current=result.id;setDetail(result);}else if(!result)setActionError('O processo já terminou ou ainda não iniciou. Atualize o estado.');await refresh.current();}
  catch(e){if(alive.current){setActionError((e as {code?:string}).code==='SOURCE_CHANGED'?'O contrato mudou. Negue este pedido e faça outro para revisar a nova linha.':(e as {message?:string}).message||'Não foi possível concluir a operação.');await refresh.current();}}
  finally{mutating.current=false;if(alive.current)setBusy(false);}
 }
 function page(next:boolean){selection.current=undefined;detailEpoch.current++;setDetail(undefined);setCursors(v=>next&&data?.nextCursor?[...v,data.nextCursor]:v.length>1?v.slice(0,-1):v);}
 const row=(run:RunSummary)=><button key={run.id} type="button" data-run-id={run.id} aria-pressed={detail?.id===run.id} onClick={()=>choose(run.id)}><strong>{run.commandKey}</strong><span>{status[run.status]}</span><small>{new Date(run.createdAt).toLocaleString('pt-BR')}</small></button>;
 return <section className="project-execution" aria-label="Execução do Project" aria-busy={loading} data-project-id={projectId}>
  <header><h3>Execução do Project</h3><button disabled={loading} onClick={()=>void refresh.current()}>Atualizar execução</button></header>
  {(actionError||error)&&<p role="alert">{actionError||error}</p>}{loading&&!data&&<p role="status">Carregando fila e histórico…</p>}
  {data&&<>
   {data.projectStatus!=='ACTIVE'&&<p role="status">Project {data.projectStatus==='PAUSED'?'pausado':'arquivado'}: novos comandos estão bloqueados. O histórico permanece disponível.</p>}
   <div className="button-row" aria-label="Comandos do Project">{data.contract.commandKeys.map(key=><button key={key} disabled={busy||data.projectStatus!=='ACTIVE'||data.openRuns.some(r=>r.commandKey===key)||(detail?.commandKey===key&&['PENDING_APPROVAL','APPROVED','RUNNING'].includes(detail.status))} onClick={()=>void perform(()=>arcadiaApi.commands.request(projectId,key))}>Pedir {key}</button>)}</div>
   {!data.contract.commandKeys.length&&<p>{data.contract.state==='INVALID'?'O contrato cadastrado é inválido. Revise e importe novamente.':'Sem comandos declarados no contrato deste Project.'}</p>}
   <h4>Fila de pedidos e execuções</h4><div className="execution-list" aria-label="Fila de comandos">{data.openRuns.length?data.openRuns.map(row):<p>Nenhum pedido aberto.</p>}</div>
   <h4>Histórico</h4><div className="execution-list" aria-label="Histórico de comandos">{data.history.length?data.history.map(row):<p>Nenhuma execução finalizada nesta página.</p>}</div>
   <div className="button-row"><button disabled={loading||cursors.length===1} onClick={()=>page(false)}>Mais recentes</button><button disabled={loading||!data.nextCursor} onClick={()=>page(true)}>Mais antigos</button></div>
  </>}
  {detailError&&<p role="alert">{detailError}</p>}
  {detail?.projectId===projectId&&<article className="execution-detail" data-status={detail.status} aria-label="Detalhes do pedido">
   <h4>{detail.commandKey} · {status[detail.status]}</h4><p>Pedido por {detail.requestedBy==='USER'?'você':agents.find(a=>a.id===detail.requestedBy)?.name||detail.requestedBy} · {new Date(detail.createdAt).toLocaleString('pt-BR')}</p>
   <small>{detail.resolvedAt&&<>Decisão: {new Date(detail.resolvedAt).toLocaleString('pt-BR')} · </>}{detail.startedAt&&<>Início: {new Date(detail.startedAt).toLocaleString('pt-BR')} · </>}{detail.finishedAt&&<>Encerramento: {new Date(detail.finishedAt).toLocaleString('pt-BR')}</>}</small><code>{detail.commandLine}</code><p>Pasta: {detail.dirPath}</p><small>Limite: {Math.round(detail.timeoutSecs/60)} min. O comando roda com suas permissões no computador. A linha é a que foi fixada neste pedido; o contrato é revalidado antes de executar.</small>
   {detail.status==='PENDING_APPROVAL'&&<div className="command-approval" role="group" aria-label={`Aprovar ${detail.commandKey}`}><p>Revise a linha e a pasta antes de aprovar.</p><div className="button-row"><button disabled={busy||data?.projectStatus!=='ACTIVE'||data?.contract.state!=='REGISTERED'} onClick={()=>void perform(()=>arcadiaApi.commands.resolve(detail.id,true))}>Aprovar e rodar</button><button disabled={busy} onClick={()=>void perform(()=>arcadiaApi.commands.resolve(detail.id,false))}>Negar pedido</button></div></div>}
   {detail.status==='RUNNING'&&<button disabled={busy} onClick={()=>void perform(()=>arcadiaApi.commands.stop(detail.id))}>Parar execução</button>}
   {detail.status==='INTERRUPTED'&&<p>A execução foi interrompida. Para tentar novamente, faça um novo pedido e revise a aprovação.</p>}
   {detail.exitCode!=null&&<p>Código de saída: {detail.exitCode}</p>}
   <small>Saída limitada aos últimos 64 KiB registrados.</small><pre aria-label="Saída do comando">{detail.outputTail||'Sem saída registrada.'}</pre>
  </article>}
 </section>;
}
