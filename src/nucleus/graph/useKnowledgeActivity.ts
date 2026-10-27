import {useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {listen} from '@tauri-apps/api/event';
import {arcadiaApi,isTauri} from '../../backend/arcadiaApi';
import {createActivitySignals} from './activitySignals.mjs';
import {watchActivity} from './activityWatch.mjs';
import type {GraphRequest,GraphSnapshot,KnowledgeReceipt} from './types';
export function useKnowledgeActivity(request:GraphRequest,snapshot:GraphSnapshot|undefined){
 const signals=useMemo(()=>createActivitySignals(),[]),current=useRef(snapshot),watch=useRef<{stop:()=>void;wake:()=>void}|undefined>(undefined);
 const [version,setVersion]=useState(0),[error,setError]=useState(false),[latest,setLatest]=useState<KnowledgeReceipt>();
 const key=JSON.stringify(request);const [retry,setRetry]=useState(0);
 const scope=snapshot?JSON.stringify([snapshot.nodes.map(n=>[n.id,n.state,n.sourceRef?.revisionId]),snapshot.edges.map(e=>[e.id,e.state])]):undefined;
 useLayoutEffect(()=>{current.current=snapshot;if(snapshot)watch.current?.wake()},[snapshot]);
 useLayoutEffect(()=>{signals.invalidate();setLatest(undefined);setVersion(v=>v+1)},[scope,signals]);
 useEffect(()=>{
  let gone=false,expiry:ReturnType<typeof setTimeout>|undefined;const abort=new AbortController();
  const reset=()=>{signals.invalidate();clearTimeout(expiry);if(!gone){setVersion(v=>v+1);setLatest(undefined)}};
  setError(false);
  if(isTauri())void watchActivity({signal:abort.signal,baseline:arcadiaApi.knowledge.activityCursor,subscribe:(channel,wake)=>listen(channel,wake),fetchPage:arcadiaApi.knowledge.activity,projectId:(JSON.parse(key) as GraphRequest).projectId,
   snapshot:()=>current.current,onReset:reset,onError:()=>{if(!gone)setError(true)},onReceipt:(receipt,data)=>{if(!gone&&signals.accept(receipt,data,Date.now())){setVersion(v=>v+1);setLatest(receipt);clearTimeout(expiry);expiry=setTimeout(()=>{setVersion(v=>v+1);setLatest(undefined)},1801)}}
  }).then(value=>{if(gone)value.stop();else watch.current=value});
  return()=>{gone=true;abort.abort();watch.current?.stop();watch.current=undefined;clearTimeout(expiry);signals.invalidate()};
 },[key,retry,signals]);
 return{signals,version,latest,error,retry:()=>setRetry(v=>v+1)};
}
