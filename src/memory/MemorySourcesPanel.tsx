import {useCallback,useEffect,useState} from 'react';
import {listen} from '@tauri-apps/api/event';
import {FolderPlus,RefreshCw,Shield} from 'lucide-react';
import {arcadiaApi,isTauri} from '../backend/arcadiaApi';
import {useArcadia} from '../core/store';
import type {WorkspaceSource,IndexProgress,AccessSubject,SourceGrant} from './types';
import {DiscoveryPanel} from './DiscoveryPanel';
const USER='adca0000-0000-4000-8000-000000000001';
const labels:Record<string,string>={'workspace.discover':'Ver a fonte','workspace.index':'Indexar texto local','workspace.read':'Ler arquivos','context.export':'Enviar trechos para IA'};
const states:Record<string,string>={QUEUED:'Na fila',RUNNING:'Indexando',PAUSED:'Pausado · cobertura parcial',COMPLETE:'Varredura concluída',CANCELLED:'Cancelado · cobertura parcial',INTERRUPTED:'Interrompido · confira o acompanhamento ou retome',FAILED:'Falha · cobertura parcial'};
export function MemorySourcesPanel(){
 const {core,context}=useArcadia();
 const [sources,setSources]=useState<WorkspaceSource[]>([]),[jobs,setJobs]=useState<IndexProgress[]>([]),[subjects,setSubjects]=useState<AccessSubject[]>([]);
 const [name,setName]=useState(''),[path,setPath]=useState(''),[projects,setProjects]=useState<string[]>(context.projectId?[context.projectId]:[]);
 const [caps,setCaps]=useState(['workspace.discover','workspace.index','workspace.read']);
 const [error,setError]=useState(''),[busy,setBusy]=useState(false),[ready,setReady]=useState(false),[form,setForm]=useState(false);
 const [grantSource,setGrantSource]=useState<WorkspaceSource>(),[subject,setSubject]=useState(USER),[scope,setScope]=useState(''),[grants,setGrants]=useState<SourceGrant[]>([]);
 const refresh=useCallback(async()=>{if(!isTauri())return;try{const [s,j,u]=await Promise.all([arcadiaApi.workspace.list(),arcadiaApi.workspace.jobs(),arcadiaApi.workspace.subjects()]);setSources(s);setJobs(j);setSubjects(u);setReady(true)}catch(e){setReady(false);setError((e as {message:string}).message)}},[]);
 useEffect(()=>{void refresh();let stop:undefined|(()=>void),gone=false;if(isTauri())void listen('arcadia://workspace-changed',()=>void refresh()).then(fn=>{if(gone)fn();else stop=fn});return()=>{gone=true;stop?.()}},[refresh]);
 const running=jobs.some(j=>j.state==='RUNNING'||j.state==='QUEUED');
 useEffect(()=>{if(!running)return;const timer=setInterval(()=>void refresh(),1500);return()=>clearInterval(timer)},[running,refresh]);
 useEffect(()=>{let live=true;setGrants([]);if(grantSource)void arcadiaApi.workspace.grants(subject,grantSource.id,scope||undefined).then(v=>{if(live)setGrants(v)}).catch(e=>{if(live)setError(e.message)});return()=>{live=false}},[grantSource,subject,scope]);
 async function perform(fn:()=>Promise<unknown>){setBusy(true);setError('');try{await fn();await refresh()}catch(e){setError((e as {message:string}).message||'Não foi possível concluir.')}finally{setBusy(false)}}
 async function chooseSubject(value:string){setScope('');if(value.startsWith('agent:')){const s=await arcadiaApi.workspace.agentSubject(value.slice(6));setSubject(s.id);setSubjects(old=>[...old.filter(x=>x.id!==s.id),s]);const p=core.agents.find(a=>a.id===s.agentId)?.projectId;setScope(p||'')}else setSubject(value)}
 return <div className="memory-sources">
  <DiscoveryPanel/>
  <div className="memory-section-heading"><div><h2>Fontes do computador</h2><p>Escolha quais pastas a Arcádia pode conhecer.</p></div><button disabled={!ready||busy} onClick={()=>setForm(v=>!v)}><FolderPlus size={16}/>Adicionar pasta</button></div>
  {!isTauri()&&<p>Fontes locais estão disponíveis no aplicativo desktop.</p>}
  {form&&<form className="memory-form" onSubmit={e=>{e.preventDefault();void perform(async()=>{await arcadiaApi.workspace.register({displayName:name,selectedPath:path,projectIds:projects,capabilities:caps});setForm(false);setName('');setPath('')})}}>
   <label>Nome da fonte<input value={name} onChange={e=>setName(e.target.value)} maxLength={120} required/></label>
   <label>Caminho da pasta<input value={path} onChange={e=>setPath(e.target.value)} maxLength={1024} placeholder="Cole o caminho de uma pasta local" required autoComplete="off" spellCheck={false}/></label>
   <fieldset><legend>Relacionar a Projects</legend>{core.projects.map(p=><label key={p.id}><input type="checkbox" checked={projects.includes(p.id)} onChange={e=>setProjects(v=>e.target.checked?[...v,p.id]:v.filter(id=>id!==p.id))}/>{p.name}</label>)}</fieldset>
   <fieldset><legend>Seu acesso nesta fonte</legend>{Object.entries(labels).map(([key,label])=><label key={key}><input type="checkbox" checked={caps.includes(key)} onChange={e=>setCaps(v=>e.target.checked?[...v,key]:v.filter(c=>c!==key))}/>{label}</label>)}</fieldset>
   <small>Credenciais, builds e caches são excluídos. Nenhuma pasta é indexada antes de você iniciar. Companion e Agents precisam de concessões próprias.</small>
   <div className="memory-actions"><button disabled={busy||!ready} type="submit">Registrar fonte</button><button type="button" onClick={()=>setForm(false)}>Cancelar</button></div>
  </form>}
  <div className="memory-source-list">{sources.map(s=>{const j=jobs.find(v=>v.sourceId===s.id);return <article key={s.id}><div className="memory-section-heading"><h3>{s.displayName}</h3><span>{s.status==='ENABLED'?'Disponível para concessões':'Acesso revogado'}</span></div><p className="memory-path">{s.canonicalPath}</p><small>{s.projectIds.length} Project(s) vinculados</small>{j?<p role="status">{states[j.state]||j.state} · {j.indexed} indexados · {j.skipped} ignorados · {(j.derivedBytes/1024).toFixed(1)} KiB publicados{j.lastErrorCode&&' · confira os limites/acesso antes de retomar'}</p>:<p>Ainda não indexada.</p>}<div className="memory-actions">
   <button disabled={busy||!ready||s.status!=='ENABLED'||running} onClick={()=>void perform(()=>arcadiaApi.workspace.start(s.id))}><RefreshCw size={14}/>{j?'Reindexar':'Indexar agora'}</button>
   {j&&['RUNNING','QUEUED'].includes(j.state)&&<button disabled={busy} onClick={()=>void perform(()=>arcadiaApi.workspace.control(j.jobId,'PAUSED'))}>Pausar</button>}
   {j&&['PAUSED','INTERRUPTED'].includes(j.state)&&<button disabled={busy||running||s.status!=='ENABLED'} onClick={()=>void perform(()=>arcadiaApi.workspace.control(j.jobId,'QUEUED'))}>Retomar</button>}
   {j&&['RUNNING','QUEUED','PAUSED','INTERRUPTED'].includes(j.state)&&<button disabled={busy} onClick={()=>void perform(()=>arcadiaApi.workspace.control(j.jobId,'CANCELLED'))}>Cancelar indexação</button>}
   <button disabled={busy||s.status!=='ENABLED'} onClick={()=>{setGrantSource(s);setSubject(USER);setScope('')}}><Shield size={14}/>Permissões</button>
   <button disabled={busy||s.status!=='ENABLED'} onClick={()=>void perform(()=>arcadiaApi.workspace.disable(s.id,s.policyRevision))}>Revogar acesso</button>
  </div><details><summary>Exclusões e limites</summary><p>Texto UTF-8 até 2 MiB; até 50 mil entradas por varredura e 256 MiB de índice. Duas revisões de conteúdo por documento. Outros formatos não são interpretados.</p><p>{s.exclusions.join(', ')}</p></details></article>})}</div>
  {ready&&!sources.length&&<p className="memory-empty">Nenhuma pasta cadastrada. Sua cobertura começa pelas fontes que você escolher.</p>}
  {grantSource&&<section className="memory-form" aria-label="Permissões da fonte"><div className="memory-section-heading"><h3>Acesso a {grantSource.displayName}</h3><button onClick={()=>setGrantSource(undefined)}>Fechar</button></div>
   <label>Quem pode acessar<select value={subject} onChange={e=>void perform(()=>chooseSubject(e.target.value))}>{subjects.map(s=><option key={s.id} value={s.id}>{s.kind==='USER'?'Você':s.kind==='COMPANION'?'Companion':core.agents.find(a=>a.id===s.agentId)?.name||s.kind}</option>)}{core.agents.filter(a=>!subjects.some(s=>s.agentId===a.id)).map(a=><option key={a.id} value={'agent:'+a.id}>{a.name}</option>)}</select></label>
   <label>Contexto<select value={scope} onChange={e=>setScope(e.target.value)}><option value="">Pessoal</option>{grantSource.projectIds.map(id=><option key={id} value={id}>{core.projects.find(p=>p.id===id)?.name||id}</option>)}</select></label>
   {Object.entries(labels).map(([key,label])=><label key={key}>{label}<select disabled={busy} aria-label={label} value={grants.find(g=>g.capability===key)?.decision||'DENY'} onChange={e=>{const decision=e.target.value;void perform(async()=>{await arcadiaApi.workspace.grant(subject,grantSource.id,key,decision,scope||undefined);setGrants(await arcadiaApi.workspace.grants(subject,grantSource.id,scope||undefined))})}}><option value="DENY">Negar</option><option value="ALLOW">Permitir</option><option value="ASK" disabled={key!=="workspace.read"}>Exigir aprovação por leitura</option></select></label>)}
   <small>ASK mantém a leitura direta bloqueada. Agents também precisam da permissão correspondente no Project; DENY do Agent sempre prevalece.</small>
  </section>}
  {error&&<p role="alert">{error}</p>}
 </div>
}

