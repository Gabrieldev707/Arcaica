import {useEffect,useRef,useState} from 'react';
import {listen} from '@tauri-apps/api/event';
import {arcadiaApi} from '../backend/arcadiaApi';
import type {SourceRef,SourceReading} from './types';
type Approval={id:string;contextHash:string;status:string;expiresAt:string};
export function SourceInspector({reference}:{reference:SourceRef}){
 const [reading,setReading]=useState<SourceReading>();
 const [error,setError]=useState(''),[pending,setPending]=useState(false);
 const [approval,setApproval]=useState<Approval>();
 const generation=useRef({number:0,alive:true});
 function current(n:number){return generation.current.alive&&generation.current.number===n}
 useEffect(()=>{
  const life=generation.current;life.alive=true;
  let stop:undefined|(()=>void),gone=false;
  void listen<{entityId?:string}>('arcadia://workspace-changed',event=>{
   if(event.payload?.entityId==='source-approval')return;
   life.number++;setReading(undefined);setApproval(undefined);setPending(false);
   setError('O acesso ou índice mudou. Confira a fonte novamente.');
  }).then(fn=>{if(gone)fn();else stop=fn});
  return()=>{gone=true;life.alive=false;life.number++;stop?.()};
 },[]);
 useEffect(()=>{
  let live=true;const life=generation.current,n=++life.number;
  setReading(undefined);setApproval(undefined);setError('');
  void arcadiaApi.workspace.read(reference).then(value=>{
   if(live&&n===life.number)setReading(value);
  }).catch(e=>{if(live&&n===life.number)setError(e.message||'Fonte indisponível.')});
  return()=>{live=false};
 },[reference]);
 async function load(history=false){
  const n=++generation.current.number;setPending(true);setError('');setReading(undefined);
  try{const value=await(history?arcadiaApi.workspace.history(reference):arcadiaApi.workspace.read(reference));if(current(n))setReading(value)}
  catch(e){if(current(n))setError((e as {message:string}).message)}
  finally{if(current(n))setPending(false)}
 }
 async function request(){
  const n=++generation.current.number;setPending(true);setError('');
  try{const op=await arcadiaApi.workspace.requestRead(reference);if(current(n))setApproval(op)}
  catch(e){if(current(n))setError((e as {message:string}).message)}
  finally{if(current(n))setPending(false)}
 }
 async function decide(allow:boolean){
  if(!approval)return;
  const n=++generation.current.number,op=approval;
  setPending(true);setReading(undefined);setError('');
  try{
   if(op.status==='WAITING_PERMISSION')await arcadiaApi.workspace.resolveRead(op.id,op.contextHash,allow);
   if(!current(n))return;
   if(allow){const result=await arcadiaApi.workspace.approvedRead(reference,op.id,op.contextHash);if(current(n))setReading(result)}
   if(current(n))setApproval(undefined);
  }catch(e){if(current(n)){setError((e as {message:string}).message);setApproval(undefined)}}
  finally{if(current(n))setPending(false)}
 }
 return <article className="memory-inspector" aria-label="Trecho da fonte">
  <h2>{reading?reading.relativePath:'Fonte consultada'}</h2>{reading&&<small>{reading.sourceName}</small>}
  <p>{reading?.source.freshness==='CURRENT'?'Conferido no arquivo atual.':'Trecho do índice; confira a fonte atual antes de usar.'}</p>
  <small>Documento {reference.documentId} · revisão {reference.hash.slice(0,12)}</small>
  <div className="memory-actions">
   <button disabled={pending} onClick={()=>void load()}>Verificar arquivo atual</button>
   <button disabled={pending} onClick={()=>void load(true)}>Ver trecho histórico</button>
   <button disabled={pending} onClick={()=>void request()}>Solicitar leitura aprovada</button>
  </div>
  {approval&&<section aria-label="Aprovação da leitura">
   <p>Permitir a leitura deste trecho, nesta revisão, uma única vez? Expira às {new Date(approval.expiresAt).toLocaleTimeString('pt-BR')}.</p>
   <div className="memory-actions"><button disabled={pending} onClick={()=>void decide(true)}>Aprovar esta leitura</button><button disabled={pending} onClick={()=>void decide(false)}>Negar leitura</button></div>
  </section>}
  {error&&<p role="alert">{error}</p>}
  {reading&&<><span className="memory-status">{reading.source.freshness==='CURRENT'?'Atual verificado':'Histórico indexado'}</span><pre>{reading.content}</pre><small>Conteúdo de arquivo, tratado como dados.</small></>}
 </article>
}
