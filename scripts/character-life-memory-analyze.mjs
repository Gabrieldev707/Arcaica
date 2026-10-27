import {readFile,writeFile,readdir} from 'node:fs/promises';
const root=process.argv[2];if(!root)throw Error('Evidence directory required');
const range=values=>({min:Math.min(...values),max:Math.max(...values),range:Math.max(...values)-Math.min(...values)});
const regression=values=>{const mean=values.reduce((a,b)=>a+b,0)/values.length,mx=(values.length-1)/2;let n=0,d=0;values.forEach((y,x)=>{n+=(x-mx)*(y-mean);d+=(x-mx)**2;});return d?n/d:0;};
const results=[];
for(const entry of await readdir(root,{withFileTypes:true})){
 if(!entry.isDirectory())continue;let data;try{data=JSON.parse(await readFile(root+'/'+entry.name+'/result.json','utf8'));}catch{continue;}
 const samples=data.samples,cycles=samples.filter(s=>s.stage.startsWith('cycle-')),evaluation=cycles.slice(10),settle=samples.filter(s=>s.stage.startsWith('settle-'));
 const heaps=samples.map(s=>s.heap.usedSize/1048576),evalHeap=evaluation.map(s=>s.heap.usedSize/1048576);
 const renderer={};for(const field of ['geometries','textures','programs','sceneMaterials','sceneGeometries','subscribers','interaction','hovered','captured']){const values=evaluation.map(s=>s.roots[0]?.[field]).filter(Number.isFinite);renderer[field]=values.length?range(values):null;}
 const rootCounts={};for(const [name,get] of Object.entries({registry:s=>s.roots[0]?.registry.entries,registryOwned:s=>s.roots[0]?.registry.owned,qaActors:s=>s.roots[0]?.qa.entries,domListeners:s=>s.dom?.jsEventListeners,ownedMixers:s=>s.owned.mixers,ownedActions:s=>s.owned.actions,ownedActiveActions:s=>s.owned.activeActions,ownedMaterials:s=>s.owned.materials,ownedGeometries:s=>s.owned.geometries,ownedRenderTargets:s=>s.owned.renderTargets,liveOwners:s=>s.owned.liveOwners,retiredReachableOwners:s=>s.owned.retiredReachableOwners})){
  const values=evaluation.map(get).filter(Number.isFinite);rootCounts[name]=values.length?range(values):null;
 }
 const portals=samples.at(-1)?.storeSubscriptions??null;
 const checks={valid:data.completed&&data.errors.length===0&&cycles.length===40&&settle.length===4,portalSubscriptions:portals?.portalLive===0,heapRange:evaluation.length===30&&range(evalHeap).range<=6,heapSlope:evaluation.length===30&&Math.abs(regression(evalHeap))<=.03,boundedRenderer:Object.entries(renderer).every(([key,r])=>r&&r.range<=(key==='geometries'?6:key==='programs'?5:0)),boundedOwners:['registry','registryOwned','qaActors','ownedMixers','ownedActions','ownedMaterials','ownedGeometries','ownedRenderTargets','liveOwners'].every(k=>rootCounts[k]?.range===0),retiredBounded:rootCounts.retiredReachableOwners?.max<=8&&rootCounts.retiredReachableOwners?.range===0};
 const row={case:entry.name,completed:data.completed,cycles:cycles.length,completeHeapMiB:range(heaps),initialMiB:heaps[0],lastMiB:heaps.at(-1),evaluationHeapMiB:evalHeap.length?{...range(evalHeap),slopeMiBPerCycle:regression(evalHeap),samples:evaluation.length}:null,settleHeapMiB:settle.length?range(settle.map(s=>s.heap.usedSize/1048576)):null,renderer,rootCounts,portals,checks,gate:Object.values(checks).every(Boolean)?'NAVIGATION_SEQUENCE_VERIFIED':'OPEN_PENDING_ANALYSIS'};
 results.push(row);
}
await writeFile(root+'/analysis.json',JSON.stringify({instrument:'CDP major-GC samples; full-window analysis; fixed first10 warm-up only for post-fix40cycle trials',results},null,2));
console.log(JSON.stringify(results.map(r=>({case:r.case,gate:r.gate,evaluation:r.evaluationHeapMiB,portals:r.portals,failed:Object.keys(r.checks).filter(k=>!r.checks[k])})),null,2));
