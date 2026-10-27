import {useEffect,useRef,useState} from 'react';
import {listen} from '@tauri-apps/api/event';
import {arcadiaApi} from '../backend/arcadiaApi';
import type {AgentConversation,AgentMessage,AppErrorDto,ChatNotice,ModelProviderDefinition,AgentTurnView} from '../backend/types';
import {applyChatNotice,emptyChatStream,reconcileChatStream} from './chatEvents.mjs';

const errorText=(error:unknown)=>{
 const value=error as Partial<AppErrorDto>;
 return value?.message||'Não foi possível concluir esta operação.';
};

export function AgentConversationPanel({agentId,runtimeState}:{agentId:string;runtimeState:string}){
 const [conversations,setConversations]=useState<AgentConversation[]>([]);
 const [conversationId,setConversationId]=useState('');
 const [messages,setMessages]=useState<AgentMessage[]>([]);
 const [modelStatus,setModelStatus]=useState('');
 const [providers,setProviders]=useState<ModelProviderDefinition[]>([]);
 const [provider,setProvider]=useState('');
 const [model,setModel]=useState('');
 const [draft,setDraft]=useState('');
 const [stream,setStream]=useState(emptyChatStream);
 const [busy,setBusy]=useState(false);
 const [listenersReady,setListenersReady]=useState(false);
 const [error,setError]=useState('');
 const [turn,setTurn]=useState<AgentTurnView|null>(null);
 const [approvalBusy,setApprovalBusy]=useState(false);
 const reloadRef=useRef<()=>Promise<void>>(async()=>{});
 const keyRef=useRef<HTMLInputElement>(null);
 const scopeRef=useRef('');
 scopeRef.current=`${agentId}:${conversationId}`;

 useEffect(()=>{
  let live=true;
  setConversationId('');setMessages([]);setStream(emptyChatStream());setError('');setModelStatus('');
  void Promise.all([arcadiaApi.chat.conversations(agentId),arcadiaApi.chat.modelStatus(agentId),arcadiaApi.chat.providers()]).then(([items,status,available])=>{
   if(!live)return;
   setConversations(items);setConversationId(items[0]?.id||'');setModelStatus(status);setProviders(available);setProvider('');
  }).catch(cause=>{if(live)setError(errorText(cause))});
  return()=>{live=false};
 },[agentId]);

 useEffect(()=>{
  setMessages([]);setTurn(null);setStream(emptyChatStream());setListenersReady(false);
  if(!conversationId)return;
  let live=true,version=0;
  const scope={agentId,conversationId};
  const reload=async()=>{const current=++version;try{const [items,view]=await Promise.all([arcadiaApi.chat.messages(agentId,conversationId),arcadiaApi.chat.turn(agentId,conversationId)]);if(!live||version!==current)return;setMessages(items);setTurn(view);setStream(previous=>reconcileChatStream(previous,view,scope))}catch(cause){if(live&&version===current)setError(errorText(cause))}};
  reloadRef.current=reload;
  const unlisten:(()=>void)[]=[];
  void (async()=>{try{
   for(const name of ['arcadia://chat-started','arcadia://chat-round','arcadia://chat-delta','arcadia://chat-state','arcadia://chat-finished'] as const){
    const stop=await listen<ChatNotice>(name,event=>{const notice=event.payload;if(!live||notice.agentId!==agentId||notice.conversationId!==conversationId)return;setStream(previous=>applyChatNotice(previous,name,notice,scope));if(['arcadia://chat-started','arcadia://chat-state','arcadia://chat-finished'].includes(name))void reload()});if(live)unlisten.push(stop);else stop();
   }
   const stop=await listen('arcadia://conversation-changed',()=>{if(live)void reload()});if(live)unlisten.push(stop);else stop();
   if(live){setListenersReady(true);await reload()}
  }catch{if(live)setError('Não foi possível acompanhar a conversa em tempo real.')}})();
  return()=>{live=false;version++;unlisten.forEach(stop=>stop());reloadRef.current=async()=>{}};
 },[agentId,conversationId]);
 const turnActive=turn?.turn.state==='GENERATING'||turn?.turn.state==='WAITING';
 useEffect(()=>{if(!conversationId||(!busy&&!stream.active&&!turnActive))return;const timer=window.setInterval(()=>{void reloadRef.current()},1500);return()=>window.clearInterval(timer)},[conversationId,busy,stream.active,turnActive]);

 async function create(){
  if(busy)return;
  setBusy(true);setError('');
  try{
   const value=await arcadiaApi.chat.create(agentId,'Nova conversa');
   setConversations(items=>[value,...items]);setConversationId(value.id);
  }catch(cause){setError(errorText(cause))}finally{setBusy(false)}
 }
 async function configure(){
  const key=keyRef.current?.value||'';
  if(busy||!provider||!model.trim()||!key)return;
  setBusy(true);setError('');
  if(keyRef.current)keyRef.current.value='';
  try{setModelStatus(await arcadiaApi.chat.configure(agentId,provider,model.trim(),1024,key))}
  catch(cause){setError(errorText(cause))}finally{setBusy(false)}
 }
 async function send(){
  const content=draft.trim();
  if(busy||!listenersReady||!conversationId||!content||runtimeState!=='READY')return;
  const scope=scopeRef.current;
  setBusy(true);setError('');setDraft('');
  try{await arcadiaApi.chat.send(agentId,conversationId,content);const items=await arcadiaApi.chat.messages(agentId,conversationId);if(scopeRef.current===scope)setMessages(items)}
  catch(cause){if(scopeRef.current===scope){setError(errorText(cause));setDraft(content);setMessages(await arcadiaApi.chat.messages(agentId,conversationId).catch(()=>[]))}}
  finally{setBusy(false)}
 }
 async function retry(messageId:string){
  if(busy||!listenersReady||runtimeState!=='READY')return;
  const scope=scopeRef.current;
  setBusy(true);setError('');
  try{await arcadiaApi.chat.retry(agentId,messageId);const items=await arcadiaApi.chat.messages(agentId,conversationId);if(scopeRef.current===scope)setMessages(items)}
  catch(cause){if(scopeRef.current===scope)setError(errorText(cause))}
  finally{setBusy(false)}
 }
 async function cancel(){
  const requestId=stream.requestId||turn?.turn.requestId;if(!requestId)return;
  try{if(await arcadiaApi.chat.cancel(agentId,requestId)){setStream(previous=>applyChatNotice(previous,'arcadia://chat-finished',{agentId,conversationId,requestId,messageId:stream.messageId||turn?.turn.messageId||''},{agentId,conversationId}));await reloadRef.current()}}catch(cause){setError(errorText(cause))}
 }

 async function resolve(approve:boolean){const pending=turn?.pending;if(approvalBusy||!pending?.approval)return;setApprovalBusy(true);setError('');try{await arcadiaApi.permissions.resolve(pending.approval.id,pending.context.operationId,pending.context.contextToken,approve);await reloadRef.current()}catch(cause){setError(errorText(cause))}finally{setApprovalBusy(false)}}

 return <section className="as-chat" aria-label="Conversa do Agent">
  <p className="as-kicker">CONVERSA LOCAL</p>
  <p className="as-note">Mensagens são persistidas neste Agent. O modelo só responde após iniciar o Runtime e configurar uma credencial.</p>
  {modelStatus!=='CONFIGURED'&&<div className="as-chat-setup"><strong>Configurar modelo</strong><p className="as-note">{modelStatus==='DISABLED'?'Provedor desabilitado.':'Provedor não configurado.'} A chave fica no armazenamento seguro do Windows.</p><label>Provedor<select value={provider} onChange={event=>setProvider(event.target.value)}><option value="">Selecione um provider</option>{providers.map(item=><option key={item.key} value={item.key}>{item.name}</option>)}</select></label><label>Modelo<input value={model} maxLength={128} placeholder="ID do modelo" onChange={event=>setModel(event.target.value)}/></label><label>API key<input ref={keyRef} type="password" autoComplete="off" placeholder="Cole a chave"/></label><button disabled={busy||!provider||!model.trim()} onClick={()=>void configure()}>Salvar credencial</button></div>}
  {modelStatus==='CONFIGURED'&&<p role="status" className="as-note">Credencial configurada neste dispositivo. A disponibilidade do provedor será verificada ao enviar.</p>}
  <div className="as-chat-toolbar"><label>Conversa<select value={conversationId} disabled={busy} onChange={event=>setConversationId(event.target.value)}><option value="">Selecione uma conversa</option>{conversations.map(item=><option key={item.id} value={item.id}>{item.title}</option>)}</select></label><button disabled={busy} onClick={()=>void create()}>Nova</button></div>
  {conversationId&&<><ol className="as-chat-messages" aria-label="Mensagens">{messages.map(message=><li key={message.id} className={message.role==='USER'?'user':'assistant'}><strong>{message.role==='USER'?'Você':'Agent'}</strong>{message.status==='COMPLETE'?<p>{message.content}</p>:<p className="as-note">{message.status==='FAILED'?'Falha na resposta.':message.status==='CANCELLED'?'Resposta cancelada.':'Respondendo…'}</p>}{message.status==='COMPLETE'&&message.role==='ASSISTANT'&&<small>Tentativa {message.attemptNumber} · {message.inputTokens??'—'} entrada / {message.outputTokens??'—'} saída · {message.modelKey||'Modelo não informado'}</small>}{message.errorCode&&<small>{message.errorCode}</small>}{['FAILED','CANCELLED'].includes(message.status)&&<button disabled={busy||runtimeState!=='READY'} onClick={()=>void retry(message.id)}>Tentar novamente</button>}</li>)}</ol>
   {(stream.active||turnActive)&&<div className="as-chat-stream" role="status"><strong>{turn?.turn.state==='WAITING'?'Aguardando sua aprovação':'Agent respondendo'}</strong><p>{stream.text||(turn?.turn.state==='WAITING'?'A tool está pausada; nenhuma leitura foi executada.':'Aguardando resposta…')}</p><button onClick={()=>void cancel()}>Cancelar resposta</button></div>}
   {turn&&<section className="as-turn-metadata" aria-label="Execução do turno"><p className="as-note">Contexto: {turn.selectedSources.length} fontes selecionadas · ~{turn.estimatedTokens} tokens estimados · {turn.turn.modelKey}</p>{turn.tools.length>0&&<ol aria-label="Atividade de tools">{turn.tools.map(tool=><li key={tool.callId}><strong>{tool.toolName.replaceAll('_','.')}</strong><span>{({READ:'Leitura concluída',DENIED:'Negada',WAITING:'Aguardando aprovação',CANCELLED:'Cancelada'} as Record<string,string>)[tool.state]||tool.state}</span></li>)}</ol>}{turn.pending&&<section className="as-turn-approval" aria-label="Aprovação da tool"><h3>Aprovar leitura?</h3><dl><dt>Agent</dt><dd>{agentId}</dd><dt>Project</dt><dd>{turn.turn.projectId||'Sem Project'}</dd><dt>Tool / capability</dt><dd>{turn.pending.context.capabilityKey}</dd><dt>Target</dt><dd>{turn.pending.context.target}</dd></dl><p className="as-note">Válida apenas para esta operação e este contexto. Expira em {turn.pending.approval?new Date(turn.pending.approval.expiresAt).toLocaleTimeString('pt-BR'):'—'}.</p>{turn.pending.approval?.status==='PENDING'&&<div className="as-actions"><button disabled={approvalBusy} onClick={()=>void resolve(false)}>Negar leitura</button><button className="primary" disabled={approvalBusy} onClick={()=>void resolve(true)}>Aprovar esta leitura</button></div>}</section>}</section>}
   <label>Mensagem<textarea aria-label="Mensagem do Agent" value={draft} maxLength={16384} rows={3} onChange={event=>setDraft(event.target.value)} onKeyDown={event=>{if(event.key==='Enter'&&!event.shiftKey){event.preventDefault();void send()}}}/></label>
   <button className="primary" disabled={busy||!listenersReady||!draft.trim()||runtimeState!=='READY'||modelStatus!=='CONFIGURED'} onClick={()=>void send()}>Enviar</button>
   {runtimeState!=='READY'&&<p className="as-note">Inicie o Runtime do Agent para conversar.</p>}
  </>}
  {error&&<p role="alert" className="form-error">{error}</p>}
 </section>;
}
