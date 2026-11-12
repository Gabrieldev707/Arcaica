import {useCallback,useEffect,useRef,useState} from 'react';
import {listen} from '@tauri-apps/api/event';
import {X,Link2,FolderTree,ArrowRight,RefreshCw} from 'lucide-react';
import {arcadiaApi,isTauri} from '../backend/arcadiaApi';
import {actions,useArcadia} from '../core/store';
import {useDismissLayer} from '../usability/dismissal';
import {IndexCoverageBadge} from './IndexCoverageBadge';
import {connectionError,projectSourceView,type SourceAction} from './projectMemoryView.mjs';
import type {ProjectMemorySource,ProjectMemoryStatus} from './types';
import './projectMemory.css';
const actionLabels:Record<SourceAction,string>={check:'Verificar agora',pause:'Pausar',resume:'Retomar',retry:'Reiniciar indexação',cancel:'Cancelar indexação',revoke:'Revogar acesso',watch:'Acompanhar e indexar'};
export function ProjectMemoryPanel({projectId,initialPath,close,connected,explore}:{projectId?:string;initialPath?:string;close:()=>void;connected:(id:string)=>void;explore:(id:string)=>void}){
 const {core}=useArcadia();const [target,setTarget]=useState(projectId||''),[name,setName]=useState(''),[path,setPath]=useState(initialPath||''),[consent,setConsent]=useState(false);
 const [status,setStatus]=useState<ProjectMemoryStatus>(),[loading,setLoading]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[loadError,setLoadError]=useState(''),[notice,setNotice]=useState(''),[revoke,setRevoke]=useState<string>(),[detach,setDetach]=useState<string>();
 const live=useRef(true),generation=useRef(0),first=useRef<HTMLInputElement>(null);
 const invalidate=useCallback(()=>{generation.current++},[]);
 useDismissLayer({priority:65,selector:'.project-memory-panel',close});
 useEffect(()=>{live.current=true;first.current?.focus();return()=>{live.current=false;invalidate()}},[invalidate]);
 const refresh=useCallback(async()=>{const ticket=++generation.current;if(!target){setStatus(undefined);setLoadError('');setLoading(false);return}setLoading(true);try{const data=await arcadiaApi.workspace.projectMemory(target);if(live.current&&ticket===generation.current){setStatus(data);setLoadError('')}}catch(e){if(live.current&&ticket===generation.current){setStatus(undefined);setLoadError(connectionError((e as {code?:string}).code))}}finally{if(live.current&&ticket===generation.current)setLoading(false)}},[target]);
 useEffect(()=>{setStatus(undefined);setRevoke(undefined);setDetach(undefined);void refresh();let gone=false,stop:(()=>void)|undefined;const changed=()=>{setStatus(undefined);void refresh()};if(isTauri())void listen('arcadia://workspace-changed',changed).then(s=>{if(gone)s();else stop=s});window.addEventListener('focus',changed);return()=>{gone=true;invalidate();stop?.();window.removeEventListener('focus',changed)}},[refresh,invalidate]);
 const pending=status?.sources.some(s=>s.monitor?.enabled||['RUNNING','QUEUED'].includes(s.job?.state||''));
 useEffect(()=>{if(!pending)return;const timer=setInterval(()=>{if(document.visibilityState==='visible')void refresh()},2000);return()=>clearInterval(timer)},[pending,refresh]);
 async function connect(){
  if(busy)return;setBusy(true);setError('');setNotice('');
  try{const data=await arcadiaApi.workspace.connectProject({selectedPath:path.trim(),...(target?{projectId:target}:{projectName:name.trim()})});if(!live.current)return;setStatus(data);setTarget(data.project.id);setPath('');setConsent(false);setNotice('Pasta conectada. A indexação é local e o progresso aparece abaixo.');connected(data.project.id);void actions.refreshBackend().catch(()=>{if(live.current)setNotice('Conexão salva. Atualize a interface quando o backend estiver disponível.');});}
  catch(e){if(live.current)setError(connectionError((e as {code?:string}).code))}finally{if(live.current)setBusy(false)}
 }
 async function unlink(item:ProjectMemorySource){if(busy)return;setBusy(true);setError('');try{await arcadiaApi.workspace.detachProjectSource(target,item.source.id,item.source.updatedAt,item.source.policyRevision);if(live.current){setDetach(undefined);await refresh();setNotice('Pasta desvinculada deste Project. A fonte, o índice e as autorizações globais foram preservados.');connected(target);}}catch(e){if(live.current)setError((e as {code?:string}).code==='CONFLICT'?'A conexão mudou. Atualize o estado antes de desvincular.':connectionError((e as {code?:string}).code));}finally{if(live.current)setBusy(false);}}
 async function control(item:ProjectMemorySource,action:SourceAction){if(busy)return;setBusy(true);setError('');setNotice('');try{
  const id=item.source.id;
  if(action==='watch')await arcadiaApi.workspace.connectProject({selectedPath:item.source.canonicalPath,projectId:target});
  else if(action==='revoke')await arcadiaApi.workspace.disable(id,item.source.policyRevision);
  else if(action==='cancel'&&item.job)await arcadiaApi.workspace.control(item.job.jobId,'CANCELLED');
  else if(action==='retry'&&item.monitor)await arcadiaApi.workspace.retryMonitor(id,item.monitor.revision);
  else if(action==='pause'||action==='resume')await arcadiaApi.workspace.setMonitor(id,action==='resume');
  else await arcadiaApi.workspace.checkMonitor(id);
  if(live.current){setRevoke(undefined);await refresh();setNotice(action==='revoke'?'Acesso revogado nesta fonte e em todos os Projects vinculados. Os arquivos originais foram preservados.':action==='cancel'?'Indexação cancelada. Só reinicia quando você pedir.':action==='pause'?'Acompanhamento pausado. O índice existente foi preservado.':'Pedido registrado. O acompanhamento continua em segundo plano.');}
 }catch(e){if(live.current)setError(connectionError((e as {code?:string}).code))}finally{if(live.current)setBusy(false)}}
 return <aside className="project-memory-panel" aria-label="Conectar Project à memória"><header><div><small>MEMÓRIA LOCAL</small><h2>Conectar seu Project</h2></div><button aria-label="Fechar conexão do Project" onClick={close}><X size={18}/></button></header>
 <p>Vincule uma pasta ao Project. Seus arquivos passam a aparecer na busca e nas conexões do Córtex.</p>
 <form onSubmit={e=>{e.preventDefault();void connect()}}>
  <label>Project<select aria-label="Destino da pasta" disabled={busy} value={target} onChange={e=>{setTarget(e.target.value);setNotice('');setError('')}}><option value="">Criar e conectar um novo Project</option>{core.projects.filter(p=>p.status!=='ARCHIVED').map(p=><option key={p.id} value={p.id}>{p.name}</option>)}{target&&!core.projects.some(p=>p.id===target)&&<option value={target}>{status?.project.name||'Project selecionado'}</option>}</select></label>
  {!target&&<label>Nome do Project<input ref={first} value={name} onChange={e=>setName(e.target.value)} maxLength={120} required disabled={busy}/></label>}
  <label>Pasta local<input ref={target?first:undefined} aria-label="Pasta local do Project" value={path} onChange={e=>setPath(e.target.value)} placeholder="Cole o caminho, ex.: C:\Dev\MeuProjeto" autoComplete="off" spellCheck={false} required maxLength={1024} disabled={busy}/></label>
  <label className="project-memory-consent"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)} disabled={busy}/>Autorizo descobrir, indexar e consultar texto desta pasta localmente.</label>
  <small>Não envia arquivos para IA. Agents e Companion precisam de permissões próprias. Credenciais, builds e caches ficam excluídos. Texto UTF-8 até 2 MiB por arquivo; outros formatos podem ter cobertura parcial.</small>
  <button className="cortex-primary" type="submit" disabled={busy||!isTauri()||!consent||!path.trim()||(!target&&!name.trim())}><Link2 size={16}/>{busy?'Conectando…':target?'Conectar pasta ao Project':'Criar e conectar'}</button>
 </form>
 {loading&&!status&&<p role="status">Consultando o estado salvo…</p>}
 {(error||loadError)&&<div role="alert"><p>{error||loadError}</p>{target&&<button onClick={()=>{setError('');void refresh()}} disabled={busy}>Atualizar estado</button>}<button onClick={()=>actions.navigate('memory','sources')}>Revisar fontes e permissões</button></div>}
 {notice&&<p role="status" className="project-memory-notice">{notice}</p>}
 {status?.project.id===target&&<section aria-label="Pastas conectadas"><div className="project-memory-heading"><h3><FolderTree size={16}/>{status.project.name}</h3><button aria-label="Atualizar pastas conectadas" disabled={loading||busy} onClick={()=>void refresh()}><RefreshCw size={15}/></button></div>
 {!status.sources.length&&<p>Este Project ainda não tem pastas conectadas. Informe o caminho acima para começar.</p>}
 {status.sources.map(item=>{const view=projectSourceView(item);return <article key={item.source.id} data-source-id={item.source.id}><h4>{item.source.displayName}</h4><p className="project-memory-path">{item.source.canonicalPath}</p><strong role="status">{view.label}</strong><IndexCoverageBadge coverage={item.coverage||undefined} details/>
 {item.job&&<p>{item.job.indexed} indexados · {item.job.skipped} ignorados{item.job.lastErrorCode?' · confira acesso e limites':''}</p>}
 {item.monitor?.lastCheckedAt&&<small>Última checagem: {new Date(item.monitor.lastCheckedAt).toLocaleString('pt-BR')}</small>}
 <div className="project-memory-actions"><button disabled={busy} onClick={()=>{setRevoke(undefined);setDetach(item.source.id)}}>Desvincular deste Project</button>{view.actions.map(action=><button key={action} disabled={busy} onClick={()=>{setDetach(undefined);if(action==='revoke')setRevoke(item.source.id);else void control(item,action)}}>{actionLabels[action]}</button>)}</div>
 {detach===item.source.id&&<div className="project-memory-confirm" role="group" aria-label="Confirmar desvinculação"><p>Remover esta pasta somente deste Project? Os outros Projects, os arquivos, o índice e as autorizações globais da fonte continuam. Contratos e comandos têm autorizações próprias.</p><button disabled={busy} onClick={()=>void unlink(item)}>Confirmar desvinculação</button><button disabled={busy} onClick={()=>setDetach(undefined)}>Manter vínculo</button></div>}
 {revoke===item.source.id&&<div className="project-memory-confirm" role="group" aria-label="Confirmar revogação"><p>Revogar bloqueia esta fonte em todos os Projects vinculados e cancela sua indexação. Não apaga arquivos originais. Restaurar acesso exige revisão do cadastro.</p><button disabled={busy} onClick={()=>void control(item,'revoke')}>Confirmar revogação</button><button disabled={busy} onClick={()=>setRevoke(undefined)}>Manter acesso</button></div>}
 </article>})}
 <button disabled={busy} onClick={()=>explore(status.project.id)}>Explorar este Project no Córtex<ArrowRight size={16}/></button>
 </section>}
 <footer>Uma pasta nova só entra neste universo quando você a conecta. Para descobrir novos Projects numa área, use <button onClick={()=>actions.navigate('memory','sources')}>Fontes do computador</button>.</footer>
 </aside>;
}
