import {writeFile} from 'node:fs/promises';

export async function takeSnapshot(cdp) {
  const chunks=[];
  const receive=({chunk})=>chunks.push(chunk);
  cdp.on('HeapProfiler.addHeapSnapshotChunk',receive);
  try {await cdp.send('HeapProfiler.takeHeapSnapshot',{reportProgress:false});}
  finally {cdp.off('HeapProfiler.addHeapSnapshotChunk',receive);}
  return JSON.parse(chunks.join(''));
}

function layout(snapshot) {
  const fields=snapshot.snapshot.meta.node_fields;
  const width=fields.length;
  const indexes=Object.fromEntries(fields.map((field,i)=>[field,i]));
  return {width,...indexes,types:snapshot.snapshot.meta.node_types[indexes.type]};
}

function census(snapshot) {
  const l=layout(snapshot),groups=new Map(),ids=new Set();
  for(let offset=0;offset<snapshot.nodes.length;offset+=l.width) {
    ids.add(snapshot.nodes[offset+l.id]);
    const type=l.types[snapshot.nodes[offset+l.type]];
    // String contents may contain application data. Only classify their node type.
    const rawName=snapshot.strings[snapshot.nodes[offset+l.name]];
    // Chrome names DOM native nodes using full HTML, including embedded image data.
    const safeName=type==='native'&&rawName.startsWith('<')?'DOM '+(rawName.match(/^<([a-zA-Z0-9]+)/)?.[1]??'element'):rawName;
    const name=['object','closure','native','synthetic'].includes(type)?safeName:type;
    const key=type+':'+name,entry=groups.get(key)??{count:0,bytes:0};
    entry.count++;entry.bytes+=snapshot.nodes[offset+l.self_size];groups.set(key,entry);
  }
  return {ids,groups};
}

export function baselineSnapshot(snapshot) {return census(snapshot);}

export async function reportGrowth(before,snapshot,out) {
  const after=census(snapshot),l=layout(snapshot),diff=[];
  for(const key of new Set([...before.groups.keys(),...after.groups.keys()])) {
    const a=after.groups.get(key)??{count:0,bytes:0},b=before.groups.get(key)??{count:0,bytes:0};
    diff.push({key,before:b,after:a,countDelta:a.count-b.count,bytesDelta:a.bytes-b.bytes});
  }
  diff.sort((a,b)=>b.bytesDelta-a.bytesDelta);
  const ef=snapshot.snapshot.meta.edge_fields,ew=ef.length,et=ef.indexOf('type'),en=ef.indexOf('name_or_index'),to=ef.indexOf('to_node'),types=snapshot.snapshot.meta.edge_types[et];
  const count=snapshot.nodes.length/l.width,starts=new Int32Array(count+1),parents=new Int32Array(count).fill(-1),edges=new Int32Array(count).fill(-1);
  for(let i=0;i<count;i++)starts[i+1]=starts[i]+snapshot.nodes[i*l.width+l.edge_count];
  // Traverse the complete strong graph from the GC root. No arbitrary 100k cap.
  const queue=new Int32Array(count);let head=0,tail=1;queue[0]=0;parents[0]=0;
  while(head<tail) {
    const parent=queue[head++];
    for(let e=starts[parent];e<starts[parent+1];e++) {
      const p=e*ew,kind=types[snapshot.edges[p+et]],child=snapshot.edges[p+to]/l.width;
      if(kind==='weak'||parents[child]!==-1)continue;
      parents[child]=parent;edges[child]=e;queue[tail++]=child;
    }
  }
  const wanted=new Set(diff.filter(r=>r.bytesDelta>1000&&r.key.startsWith('object:')).slice(0,12).map(r=>r.key.slice(7))),selected=new Map(),paths=[];
  for(let i=0;i<count;i++) {
    const offset=i*l.width,type=l.types[snapshot.nodes[offset+l.type]],name=snapshot.strings[snapshot.nodes[offset+l.name]];
    if(type!=='object'||!wanted.has(name)||before.ids.has(snapshot.nodes[offset+l.id])||(selected.get(name)??0)>=3)continue;
    selected.set(name,(selected.get(name)??0)+1);
    const path=[];let current=i;
    while(current!==0&&parents[current]!==-1) {
      const parent=parents[current],e=edges[current]*ew,kind=types[snapshot.edges[e+et]],label=kind==='element'?String(snapshot.edges[e+en]):snapshot.strings[snapshot.edges[e+en]];
      path.push({parent:snapshot.strings[snapshot.nodes[parent*l.width+l.name]],edge:label,kind,child:snapshot.strings[snapshot.nodes[current*l.width+l.name]]});current=parent;
    }
    paths.push({constructor:name,rootReached:current===0,containsConditionalWeakMapEdge:path.some(p=>p.edge?.includes('part of key')),path:path.reverse()});
  }
  const report={scope:'Actual heap snapshots at cycle 9 and after the complete 40-cycle sequence plus 60s settle. Stable heap node IDs distinguish new retained objects. GC-root paths exclude weak edges; conditional WeakMap edges are flagged and cannot alone prove a strong retainer. This diagnostic pauses rendering at snapshots and does not replace matched trials.',visitedStrongNodes:tail,totalNodes:count,delta:diff,paths};
  await writeFile(out+'/heap-growth.json',JSON.stringify(report,null,2));
  console.log(JSON.stringify(diff.slice(0,20),null,2));
}
