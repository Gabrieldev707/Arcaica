/** Navigation highlights never invent a relation between independent records. */
export function navigationSignal(snapshot,from,to){
 const ids=new Set(snapshot.nodes.slice(0,500).map(n=>n.id));if(!ids.has(to))return {ids:[],edgeIds:[]};
 if(!ids.has(from)||from===to)return {ids:[to],edgeIds:[]};
 const adjacency=new Map();for(const e of snapshot.edges.slice(0,1000)){if(e.state!=='RECORDED'||!ids.has(e.from)||!ids.has(e.to))continue;for(const [a,b]of [[e.from,e.to],[e.to,e.from]]){if(!adjacency.has(a))adjacency.set(a,[]);adjacency.get(a).push([b,e.id])}}
 const queue=[from],parent=new Map([[from,null]]);
 for(let cursor=0;cursor<queue.length&&cursor<500;cursor++){const id=queue[cursor];if(id===to)break;for(const [next,edge]of adjacency.get(id)||[])if(!parent.has(next)){parent.set(next,[id,edge]);queue.push(next)}}
 if(!parent.has(to))return {ids:[to],edgeIds:[]};
 const path=[],edges=[];for(let id=to;id!==null;){path.unshift(id);const step=parent.get(id);if(step){edges.unshift(step[1]);id=step[0]}else id=null}return {ids:path,edgeIds:edges};
}
export function searchGraphTarget(hit,snapshot){
 const prefix={PROJECT:'project',AGENT:'agent',MEMORY:'memory',KNOWLEDGE:'personal-memory',NOTE:'note',SOURCE:'document'}[hit.type];if(!prefix)return;
 const id=prefix+':'+hit.id;return hit.type==='PROJECT'||snapshot.nodes.some(n=>n.id===id)?id:undefined;
}
