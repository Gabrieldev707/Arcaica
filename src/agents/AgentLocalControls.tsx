import {useEffect,useRef,useState} from 'react';
import {arcadiaApi} from '../backend/arcadiaApi';import type {IntentContext,MemoryReadOutcome} from '../backend/arcadiaApi';
import type {BackendAgent,BootstrapDto} from '../backend/types';import {actions,useArcadia} from '../core/store';
import {PendingMemoryReads} from '../backend/pendingMemoryReads.mjs';
const pendingReads=new PendingMemoryReads();
async function readAgentContext(agentId:string){
 const [value,snapshot]=await Promise.all([arcadiaApi.agents.get(agentId),arcadiaApi.bootstrap()]);
 if(value.projectId&&!snapshot.projects.some(p=>p.id===value.projectId))snapshot.projects.push(await arcadiaApi.projects.get(value.projectId));
 return [value,snapshot] as const;
}
export function AgentLocalControls({agentId,identity=false}:{agentId:string;identity?:boolean}){
 const {core}=useArcadia();const [a,setAgent]=useState<BackendAgent>(),[data,setData]=useState<BootstrapDto>();
 const [name,setName]=useState(''),[role,setRole]=useState(''),[project,setProject]=useState(''),[home,setHome]=useState('');
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState(''),[pending,setPending]=useState<IntentContext>(),[pendingId,setPendingId]=useState('');
 const active=useRef(agentId);active.current=agentId;
 async function load(){const [value,snapshot]=await readAgentContext(agentId);if(active.current!==agentId)return;setAgent(value);setData(snapshot);setName(value.name);setRole(value.role);setProject(value.projectId||'');setHome(value.homeRoomId||'')}
 useEffect(()=>{setBusy(false);let live=true;void readAgentContext(agentId).then(([value,snapshot])=>{if(!live)return;setAgent(value);setData(snapshot);setName(value.name);setRole(value.role);setProject(value.projectId||'');setHome(value.homeRoomId||'');const receipt=pendingReads.get(agentId,value.runtimeState);setPending(receipt?.context);setPendingId(receipt?.request.id||'');setMessage('');setError('')}).catch(()=>{if(live)setError('Não foi possível carregar o Agent.')});return()=>{live=false}},[agentId]);
 async function mutate(fn:()=>Promise<unknown>){if(busy)return;const id=agentId;setBusy(true);setError('');setMessage('');try{await fn();await actions.refreshBackend();if(active.current!==id)return;await load();setMessage(existing=>existing||'Alteração confirmada nos dados locais.')}catch(cause){if(active.current!==id)return;setError((cause as {code?:string}).code==='CONFLICT'?'Este Agent foi alterado. Recarregue os dados antes de salvar.':(cause as {message?:string}).message||'Não foi possível concluir a operação.')}finally{if(active.current===id)setBusy(false)}}
 function clearPending(){pendingReads.clear(agentId);if(active.current===agentId)setPending(undefined)}
 function outcome(result:MemoryReadOutcome){if(result.status==='PENDING')pendingReads.remember(agentId,result.data);else pendingReads.clear(agentId);if(active.current!==agentId)return;if(result.status==='PENDING'){setPending(result.data.context);setPendingId(result.data.request.id);setMessage('Leitura aguardando sua aprovação.')}else{setPending(undefined);setMessage(result.status==='READ'?`${result.data.length} notas lidas localmente.`:'Leitura não autorizada.')}}
 async function resolvePending(approve:boolean){
  if(!pending)return;
  try{await arcadiaApi.permissions.resolve(pendingId,pending.operationId,pending.contextToken,approve)}
  catch(cause){
   if((cause as {code?:string})?.code!=='CONFLICT')throw cause;
   outcome(await arcadiaApi.runtime.resume(pending));
   return;
  }
  if(approve)outcome(await arcadiaApi.runtime.resume(pending));else{clearPending();setMessage('Leitura negada.');}
 }
 const current=core.agents.find(x=>x.id===agentId),rooms=project?data?.rooms.filter(r=>data.projects.find(p=>p.id===project)?.roomIds.includes(r.id)):data?.rooms;
 useEffect(()=>{if(current?.runtimeState&&current.runtimeState!=='WAITING'){pendingReads.clear(agentId);setPending(undefined)}},[agentId,current?.runtimeState]);
 if(!a||a.id!==agentId)return <p role="status">Carregando controles locais…</p>;
 if(!identity)return <section className="local-agent-panel" aria-label="Runtime do Agent"><div className="button-row"><button disabled={busy||current?.status!=='ENABLED'||current.runtimeState!=='STOPPED'} onClick={()=>void mutate(()=>arcadiaApi.runtime.start(agentId))}>Iniciar Runtime</button><button disabled={busy||current?.runtimeState==='STOPPED'} onClick={()=>void mutate(async()=>{await arcadiaApi.runtime.stop(agentId);clearPending()})}>Parar Runtime</button><button disabled={busy||current?.runtimeState!=='READY'} onClick={()=>void mutate(async()=>outcome(await arcadiaApi.runtime.read(agentId)))}>Ler memória local</button></div>
 {pending&&<div className="as-contract"><strong>Aprovação de leitura local</strong><p>Somente esta operação, para este Agent.</p><div className="button-row"><button disabled={busy} onClick={()=>void mutate(()=>resolvePending(true))}>Aprovar e ler uma vez</button><button disabled={busy} onClick={()=>void mutate(()=>resolvePending(false))}>Negar leitura</button></div></div>}
 {error&&<p role="alert" className="form-error">{error}</p>}{message&&<p role="status">{message}</p>}</section>;
 return <section className="local-agent-panel" aria-label="Editar identidade"><label>Nome<input value={name} maxLength={120} onChange={e=>setName(e.target.value)}/></label><label>Papel<input value={role} maxLength={120} onChange={e=>setRole(e.target.value)}/></label><label>Project<select value={project} onChange={e=>{setProject(e.target.value);setHome('')}}><option value="">Sem Project</option>{data?.projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><label>home Room<select value={home} onChange={e=>setHome(e.target.value)}><option value="">Sem Room atribuída</option>{rooms?.map(r=><option key={r.id} value={r.id}>{r.displayName}</option>)}</select></label>
 <div className="button-row"><button className="primary" disabled={busy||!name.trim()} onClick={()=>void mutate(()=>arcadiaApi.agents.update({agentId,name,role,projectId:project||undefined,homeRoomId:home||undefined,expectedUpdatedAt:a.updatedAt}))}>Salvar identidade</button><button disabled={busy} onClick={()=>void load().then(()=>setError(''))}>Recarregar identidade</button></div>
 <div className="button-row"><button disabled={busy} onClick={()=>void mutate(()=>arcadiaApi.agents.status(a,a.status==='DISABLED'?'ENABLED':'DISABLED'))}>{a.status==='DISABLED'?'Habilitar Agent':'Desabilitar Agent'}</button><button disabled={busy} onClick={()=>void mutate(async()=>{await arcadiaApi.agents.archive(a);if(active.current===agentId)actions.navigate('agents')})}>Arquivar Agent</button></div>
 <div className="button-row"><button disabled={busy} onClick={()=>void mutate(()=>arcadiaApi.agents.ensureBody(agentId))}>Garantir corpo canônico</button>{current?.embodimentId&&<button disabled={busy} onClick={()=>void mutate(()=>arcadiaApi.agents.bodyEnabled(agentId,!current.embodimentEnabled))}>{current.embodimentEnabled?'Ocultar corpo':'Mostrar corpo'}</button>}</div>
 {error&&<p role="alert" className="form-error">{error}</p>}{message&&<p role="status">{message}</p>}</section>;
}
