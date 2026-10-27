import {readFile,writeFile} from 'node:fs/promises';
const root=process.argv[2];if(!root)throw Error('Root required');
const range=v=>({min:Math.min(...v),max:Math.max(...v),range:Math.max(...v)-Math.min(...v)});
const slope=v=>{const mx=(v.length-1)/2,my=v.reduce((a,b)=>a+b,0)/v.length;let n=0,d=0;v.forEach((y,x)=>{n+=(x-mx)*(y-my);d+=(x-mx)**2;});return n/d;};
const results=[];
for(const trial of [1,2]){
 const data=JSON.parse(await readFile(root+'/trial-'+trial+'/result.json','utf8')),cycles=data.samples.filter(s=>s.stage.startsWith('cycle-')),evaluation=cycles.slice(40),settle=data.samples.filter(s=>s.stage.startsWith('settle-')),heaps=evaluation.map(s=>s.heap.usedSize/1048576),renderer={};
 for(const key of ['geometries','textures','programs','sceneMaterials','sceneGeometries','subscribers'])renderer[key]=range(evaluation.map(s=>s.roots[0][key]));
 const registry=range(evaluation.map(s=>s.roots[0].registry.entries)),actors=range(evaluation.map(s=>s.roots[0].qa.entries)),listeners=range(evaluation.map(s=>s.dom.jsEventListeners)),settleHeap=range(settle.map(s=>s.heap.usedSize/1048576));
 const checks={valid:data.completed&&data.errors.length===0&&cycles.length===100&&settle.length===4&&new Set(data.samples.map(s=>s.timeOrigin)).size===1,heapRange:heaps.length===60&&range(heaps).range<=6,heapSlope:heaps.length===60&&Math.abs(slope(heaps))<=.03,settleRange:settleHeap.range<=2,boundedRenderer:Object.entries(renderer).every(([k,r])=>r.range<=(k==='geometries'?6:k==='programs'?5:0)),boundedRegistry:registry.range===0,boundedActors:actors.range===0,boundedDomListeners:listeners.range===0};
 results.push({trial,completeHeapMiB:range(data.samples.map(s=>s.heap.usedSize/1048576)),evaluationHeapMiB:{...range(heaps),slopeMiBPerCycle:slope(heaps),samples:heaps.length},halfWindows:[heaps.slice(0,30),heaps.slice(30)].map(v=>({...range(v),slopeMiBPerCycle:slope(v)})),settleHeapMiB:settleHeap,renderer,registry,actors,listeners,checks,gate:Object.values(checks).every(Boolean)?'EXTENDED_SEQUENCE_VERIFIED':'OPEN'});
}
const passed=results.length===2&&results.every(r=>r.gate==='EXTENDED_SEQUENCE_VERIFIED');await writeFile(root+'/analysis.json',JSON.stringify({passed,protocol:'Predeclared 100 cycles, first40 warm-up; ALL60 later cycles, both30-cycle halves reported, plus60s settle. Previous40-cycle FAILs preserved and not reclassified.',results},null,2));console.log(JSON.stringify({passed,results},null,2));
