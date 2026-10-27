import {useEffect,useRef,useState} from 'react';
import {actions} from '../core/store';
import {arcadiaApi} from '../backend/arcadiaApi';
import type {IntentContext,ReadToolDefinition,ReadToolItem,ReadToolResult} from '../backend/arcadiaApi';
import type {BackendApproval} from '../backend/types';

type Pending={context:IntentContext;approval:BackendApproval};
const pendingByAgent=new Map<string,Pending>();
const errorText=(cause:unknown)=>(cause as {message?:string})?.message||'Não foi possível concluir a consulta local.';

export function AgentReadToolsPanel({agentId,projectId,runtimeState}:{agentId:string;projectId?:string;runtimeState:string}){
 const [tools,setTools]=useState<ReadToolDefinition[]>([]);
 const [key,setKey]=useState('');
 const [decision,setDecision]=useState<'ALLOW'|'ASK'|'DENY'>('DENY');
 const [effective,setEffective]=useState('DENY');
 const [pending,setPending]=useState<Pending>();
 const [items,setItems]=useState<ReadToolItem[]>([]);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [message,setMessage]=useState('');
 const active=useRef(agentId);active.current=agentId;

 useEffect(()=>{
  let live=true;
  const receipt=pendingByAgent.get(agentId);
  setPending(receipt);setItems([]);setMessage('');setError('');setKey(receipt?.context.capabilityKey||'');
  void arcadiaApi.tools.list().then(value=>{if(!live)return;setTools(value);setKey(current=>current||value[0]?.key||'')}).catch(cause=>{if(live)setError(errorText(cause))});
  return()=>{live=false};
 },[agentId]);
 useEffect(()=>{
  if(runtimeState==='STOPPED'){
   pendingByAgent.delete(agentId);setPending(undefined);setItems([]);
  }else if(runtimeState==='WAITING')setPending(pendingByAgent.get(agentId));
 },[agentId,runtimeState]);

 useEffect(()=>{
  if(!key)return;
  let live=true;
  void Promise.all([arcadiaApi.permissions.check(agentId,projectId,key),arcadiaApi.permissions.listRules(agentId,projectId)])
   .then(([value,rules])=>{if(!live)return;setEffective(value);setDecision(rules.find(rule=>rule.agentId===agentId&&rule.capabilityKey===key&&rule.scopeKey==='')?.decision||value)})
   .catch(cause=>{if(live)setError(errorText(cause))});
  return()=>{live=false};
 },[agentId,projectId,key]);

 function accept(result:ReadToolResult){
  if(result.status==='PENDING'&&result.context&&result.approval){
   const receipt={context:result.context,approval:result.approval};
   pendingByAgent.set(agentId,receipt);setPending(receipt);setItems([]);setMessage('Aguardando aprovação para esta operação.');
  }else{
   pendingByAgent.delete(agentId);setPending(undefined);setItems(result.items);
   setMessage(result.status==='READ'?`${result.items.length} resultado(s) da consulta local.`:'Consulta não autorizada.');
  }
 }
 async function run(){
  if(busy||!key||runtimeState!=='READY')return;
  const id=agentId;setBusy(true);setError('');setItems([]);
  try{const result=await arcadiaApi.tools.run(id,key);if(active.current===id){accept(result);await actions.refreshBackend()}}
  catch(cause){if(active.current===id)setError(errorText(cause))}
  finally{if(active.current===id)setBusy(false)}
 }
 async function resolve(approve:boolean){
  if(busy||!pending)return;
  const id=agentId,receipt=pending;setBusy(true);setError('');
  try{
   await arcadiaApi.permissions.resolve(receipt.approval.id,receipt.context.operationId,receipt.context.contextToken,approve);
   if(approve){const result=await arcadiaApi.tools.resume(receipt.context);if(active.current===id)accept(result)}
   else if(active.current===id){pendingByAgent.delete(id);setPending(undefined);setMessage('Consulta negada.');}
   if(active.current===id)await actions.refreshBackend();
  }catch(cause){
   if(active.current!==id)return;
   if((cause as {code?:string})?.code==='CONFLICT'){
    try{accept(await arcadiaApi.tools.resume(receipt.context));await actions.refreshBackend();return}
    catch{ /* Keep the original safe error and receipt for a later retry. */ }
   }
   setError(errorText(cause));
  }
  finally{if(active.current===id)setBusy(false)}
 }
 async function saveRule(){
  if(busy||!key)return;
  setBusy(true);setError('');
  try{await arcadiaApi.permissions.setRule({agentId,capabilityKey:key,scopeKey:'',decision});setEffective(await arcadiaApi.permissions.check(agentId,projectId,key));setMessage('Permissão atualizada.');await actions.refreshBackend()}
  catch(cause){setError(errorText(cause))}finally{setBusy(false)}
 }

 return <section className="as-read-tools" aria-label="Ferramentas de leitura local">
  <p className="as-kicker">FERRAMENTAS LOCAIS</p>
  <p className="as-note">Consultas acionadas por você. Dados do Agent e do Project atual, sujeitos à permissão.</p>
  <label>Ferramenta<select value={key} disabled={busy||Boolean(pending)} onChange={event=>{setKey(event.target.value);setItems([]);setMessage('')}}>{tools.map(tool=><option key={tool.key} value={tool.key}>{tool.key} · {tool.description}</option>)}</select></label>
  <p className="as-note">Permissão efetiva: {effective}</p>
  <label>Regra deste Agent<select value={decision} disabled={busy||Boolean(pending)} onChange={event=>setDecision(event.target.value as typeof decision)}><option value="DENY">DENY</option><option value="ASK">ASK</option><option value="ALLOW">ALLOW</option></select></label>
  <div className="button-row"><button disabled={busy||!key||Boolean(pending)} onClick={()=>void saveRule()}>Salvar permissão</button><button className="primary" disabled={busy||!key||Boolean(pending)||runtimeState!=='READY'} onClick={()=>void run()}>Consultar</button></div>
  {pending&&<div className="as-contract" role="status"><strong>Aprovação necessária</strong><p>Ferramenta: {pending.context.capabilityKey}<br/>Alvo: {pending.context.target}<br/>Escopo: {pending.context.projectId?'Project atual':'Agent atual'}. Válida somente para esta operação.</p><div className="button-row"><button disabled={busy} onClick={()=>void resolve(true)}>Permitir uma vez</button><button disabled={busy} onClick={()=>void resolve(false)}>Negar</button></div></div>}
  {items.length>0&&<ol className="as-tool-results" aria-label="Resultados locais">{items.map((item,index)=><li key={item.id||index}><strong>{item.name||item.kind||'Registro'}</strong><p>{item.content||item.status||''}</p>{item.source&&<small>{item.source}</small>}</li>)}</ol>}
  {runtimeState==='STOPPED'&&<p className="as-note">Inicie o Runtime para consultar.</p>}
  {message&&<p role="status">{message}</p>}{error&&<p role="alert" className="form-error">{error}</p>}
 </section>;
}
