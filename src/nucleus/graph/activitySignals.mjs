const kinds=new Set(['SOURCE_READ','INDEX_STARTED','INDEX_PROGRESS','INDEX_COMPLETE','MEMORY_CONFIRMED']);
export function createActivitySignals({maxPending=32,maxSeen=1024,ttlMs=30000,durationMs=1800}={}){
 let pending=[],seen=new Set(),disposed=false;
 const empty=()=>({active:false,ids:[],edgeIds:[],progress:1,receipt:undefined,expiresAt:undefined});
 return{
  accept(r,snapshot,now){
   if(disposed||!snapshot||!r||!kinds.has(r.kind)||seen.has(r.eventId)||typeof r.eventId!=='string')return false;
   const stamp=Date.parse(r.occurredAt);if(!Number.isFinite(stamp)||stamp>now||now-stamp>ttlMs)return false;
   const nodes=new Map(snapshot.nodes.map(n=>[n.id,n])),ids=[];
   if(r.kind==='SOURCE_READ'){
    const document=nodes.get('document:'+r.documentId);
    if(!document||document.sourceRef?.sourceId!==r.sourceId||document.sourceRef?.revisionId!==r.revisionId)return false;
   }
   for(const[prefix,id]of [['source',r.sourceId],['document',r.documentId],['personal-memory',r.memoryId],['project',r.projectId],['agent',r.agentId]])if(id&&nodes.has(prefix+':'+id))ids.push(prefix+':'+id);
   if(!ids.length)return false;
   const edgeIds=snapshot.edges.filter(e=>ids.includes(e.from)&&ids.includes(e.to)).map(e=>e.id);
   seen.add(r.eventId);if(seen.size>maxSeen)seen.delete(seen.values().next().value);
   pending=pending.filter(e=>now-e.at<=durationMs);if(pending.length>=maxPending)pending.shift();
   pending.push({ids,edgeIds,at:now,receipt:r,revision:snapshot.revision});return true;
  },
  sample(now){pending=pending.filter(e=>now-e.at<=durationMs);if(!pending.length)return empty();const current=pending.at(-1);return{active:true,ids:[...new Set(pending.flatMap(e=>e.ids))],edgeIds:[...new Set(pending.flatMap(e=>e.edgeIds))],progress:Math.max(0,Math.min(1,(now-current.at)/durationMs)),receipt:current.receipt,expiresAt:Math.min(...pending.map(e=>e.at+durationMs))}},
  invalidate(){pending=[]},dispose(){pending=[];seen.clear();disposed=true},stats(){return{pending:pending.length,seen:seen.size}}
 };
}
