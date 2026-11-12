import './projectConnection.css';
import {useCallback,useEffect,useRef,useState} from 'react';
import {listen} from '@tauri-apps/api/event';
import {arcadiaApi,isTauri} from './arcadiaApi';
import {createRefreshQueue,projectEventApplies,type ProjectEventNotice} from './projectRefresh.mjs';
import type {BackendProject,ProjectConnectionDto} from './types';
import {actions} from '../core/store';
import {ProjectMemoryPanel} from '../memory/ProjectMemoryPanel';
import {IndexCoverageBadge} from '../memory/IndexCoverageBadge';

const healthLabels:Record<string,string>={ONLINE:'respondeu',OFFLINE:'sem resposta',UNKNOWN:'sem verificação',MISSING:'pasta ou contrato indisponível'};

/** Projects exposes one backend snapshot; folder consent and command approval keep their own flows. */
export function ProjectConnectionPanel({project}:{project:BackendProject}){
 const [data,setData]=useState<ProjectConnectionDto>(),[loading,setLoading]=useState(false),[error,setError]=useState(''),[connecting,setConnecting]=useState(false);
 const queue=useRef<ReturnType<typeof createRefreshQueue>|undefined>(undefined);
 const refresh=useCallback(()=>queue.current?.refresh()??Promise.resolve(),[]);
 useEffect(()=>{
  let gone=false;const stops:(()=>void)[]=[];
  setData(undefined);setError('');
  const reads=createRefreshQueue(async()=>{
   if(gone)return;
   if(project.status==='ARCHIVED'){setData(undefined);setError('');setLoading(false);return;}
   setLoading(true);
   try{const next=await arcadiaApi.projects.connection(project.id);if(!gone){setData(next);setError('');}}
   catch{if(!gone){setData(undefined);setError('Não foi possível consultar a conexão deste Project.');}}
   finally{if(!gone)setLoading(false);}
  });
  queue.current=reads;
  const changed=()=>{void reads.refresh();};
  if(isTauri())for(const event of ['arcadia://workspace-changed','arcadia://index-status-changed','arcadia://project-changed','arcadia://project-command-changed','arcadia://project-health-changed'])void listen<ProjectEventNotice>(event,({payload})=>{if(projectEventApplies(payload,project.id,event==='arcadia://project-changed'))changed();}).then(stop=>{if(gone)stop();else stops.push(stop);}).catch(()=>{/* Manual refresh and polling remain available. */});
  window.addEventListener('focus',changed);changed();
  return()=>{gone=true;reads.dispose();if(queue.current===reads)queue.current=undefined;stops.forEach(stop=>stop());window.removeEventListener('focus',changed);};
 },[project.id,project.status]);
 const pending=!!data&&(!!data.coverage?.monitoredSources||data.activeCommands>0||data.pendingCommands>0);
 useEffect(()=>{if(!pending)return;const timer=setInterval(()=>{if(document.visibilityState==='visible')void refresh();},3000);return()=>clearInterval(timer);},[pending,refresh]);
 return <section className="project-overview project-connection" aria-label="Conexão do Project" aria-busy={loading} data-project-id={project.id}>
  <h3>Conexão do Project</h3>
  {project.status==='ARCHIVED'?<p>Project arquivado. As ações de conexão estão desativadas.</p>:<>
   {(data?.projectId===project.id?data.projectStatus:project.status)==='PAUSED'&&<p role="status">Project pausado. A execução de comandos está bloqueada.</p>}
   {loading&&!data&&<p role="status">Consultando pastas, índice e comandos…</p>}
   {error&&<p role="alert">{error}</p>}
   {data?.projectId===project.id&&<>
    <p><strong>Arquivos:</strong> {data.sourceCount} pasta(s) cadastrada(s) · {data.readableSourceCount} com leitura autorizada.</p>
    <IndexCoverageBadge coverage={data.coverage||undefined} details/>
    {!data.sourceCount&&<p>Conecte uma pasta para pesquisar os arquivos deste Project.</p>}
    <p><strong>Execução:</strong> {data.contract.state==='NOT_REGISTERED'?'sem contrato cadastrado':data.contract.state==='INVALID'?'contrato cadastrado inválido':'contrato cadastrado'}.</p>
    {data.contract.dirPath&&<p className="project-memory-path">{data.contract.dirPath}</p>}
    {data.contract.commandKeys.length>0&&<p>Comandos declarados: {data.contract.commandKeys.join(', ')}.</p>}
    <p>{data.pendingCommands} aguardando aprovação · {data.activeCommands} em preparação ou execução.</p>
    {data.contract.healthCheckedAt&&<small>Última observação do serviço: {healthLabels[data.contract.healthStatus||'']||'estado indisponível'} · {new Date(data.contract.healthCheckedAt).toLocaleString('pt-BR')}.</small>}
   </>}
   <p>Conectar arquivos autoriza leitura e indexação locais. Executar comandos exige contrato e aprovação própria; o contrato é revalidado antes da execução.</p>
   <div className="button-row"><button onClick={()=>setConnecting(true)}>Conectar ou gerenciar pasta</button><button disabled={loading} onClick={()=>void refresh()}>Atualizar conexão</button></div>
  </>}
  {connecting&&project.status!=='ARCHIVED'&&<ProjectMemoryPanel projectId={project.id} initialPath={data?.contract.dirPath||undefined} close={()=>setConnecting(false)} connected={id=>{if(id===project.id)void refresh();else void actions.openProject(id).catch(()=>setError('Pasta conectada. Selecione o Project na lista para continuar.'));}} explore={id=>actions.navigate('nucleus','project:'+id)}/>}
 </section>;
}
