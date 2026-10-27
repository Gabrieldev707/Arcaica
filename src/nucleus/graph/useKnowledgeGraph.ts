import {useMemo,useEffect,useSyncExternalStore,useCallback,useState} from 'react';
import {listen} from '@tauri-apps/api/event';
import {arcadiaApi,isTauri} from '../../backend/arcadiaApi';
import {createGraphQuery,stateForRequest,prepareGraphWatch,graphChangeMode} from './query.mjs';
import type {GraphRequest} from './types';

export function useKnowledgeGraph(request:GraphRequest){
 const model=useMemo(()=>createGraphQuery(arcadiaApi.knowledge.graph),[]);
 const state=useSyncExternalStore(model.subscribe,model.getState);
 const [retry,setRetry]=useState(0);
 const key=JSON.stringify(request);
 useEffect(()=>{
  let gone=false,ready=false;let timer:ReturnType<typeof setTimeout>|undefined;
  const stops:(()=>void)[]=[];
  const refresh=()=>{if(!gone)void model.load(JSON.parse(key) as GraphRequest)};
  const statusChanged=()=>{if(!gone&&ready&&document.visibilityState==='visible'){clearTimeout(timer);timer=setTimeout(()=>{if(!gone)void model.refresh(JSON.parse(key) as GraphRequest)},120)}};
  const changed=()=>{if(gone)return;model.invalidate();clearTimeout(timer);if(ready)timer=setTimeout(refresh,120)};
  if(isTauri())void prepareGraphWatch((channel,callback)=>listen(channel,event=>graphChangeMode(channel,event.payload)==='REFRESH'?statusChanged():callback()),['arcadia://activity-created','arcadia://workspace-changed','arcadia://knowledge-changed','arcadia://project-changed','arcadia://agent-changed','arcadia://personal-changed','arcadia://index-status-changed','tauri://focus'],changed).then(stop=>{if(gone)stop();else{stops.push(stop);ready=true;refresh()}}).catch(()=>{if(!gone)model.fail(JSON.parse(key) as GraphRequest)});
  else{ready=true;refresh()}
  const visible=()=>{if(document.visibilityState==='visible')changed()};
  window.addEventListener('focus',changed);document.addEventListener('visibilitychange',visible);
  return()=>{gone=true;clearTimeout(timer);stops.forEach(stop=>stop());window.removeEventListener('focus',changed);document.removeEventListener('visibilitychange',visible);model.invalidate()};
 },[model,key,retry]);
 const current=stateForRequest(state,request);
 const indexing=current.snapshot?.nodes.some(node=>node.indexCoverage&&['INDEXING','QUEUED'].includes(node.indexCoverage.state));
 useEffect(()=>{if(!indexing)return;const timer=setInterval(()=>{if(document.visibilityState==='visible')void model.refresh(JSON.parse(key) as GraphRequest)},2000);return()=>clearInterval(timer)},[model,key,indexing]);
 const refresh=useCallback(async()=>{model.invalidate();setRetry(value=>value+1)},[model]);
 return {...current,refresh};
}
