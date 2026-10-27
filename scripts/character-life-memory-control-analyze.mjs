import {readFile,writeFile} from 'node:fs/promises';
const root=process.argv[2];if(!root)throw Error('Evidence root required');
const range=v=>({min:Math.min(...v),max:Math.max(...v),range:Math.max(...v)-Math.min(...v)});
const slope=v=>{const mean=v.reduce((a,b)=>a+b,0)/v.length,mx=(v.length-1)/2;let n=0,d=0;v.forEach((y,x)=>{n+=(x-mx)*(y-mean);d+=(x-mx)**2;});return n/d;};
const results=[];
for(const trial of [1,2]){let data;try{data=JSON.parse(await readFile(root+'/trial-'+trial+'/result.json','utf8'));}catch{continue;}
 const samples=data.samples,cycles=samples.filter(s=>s.stage.startsWith('cycle-')),evaluation=cycles.slice(10),settle=samples.filter(s=>s.stage.startsWith('settle-')),heaps=evaluation.map(s=>s.heap.usedSize/1048576),renderer={};
 for(const key of ['geometries','textures','programs','sceneMaterials','sceneGeometries','subscribers'])renderer[key]=range(evaluation.map(s=>s.roots[0][key]));
 const registry=range(evaluation.map(s=>s.roots[0].registry.entries)),actors=range(evaluation.map(s=>s.roots[0].qa.entries)),listeners=range(evaluation.map(s=>s.dom.jsEventListeners)),settleHeap=range(settle.map(s=>s.heap.usedSize/1048576));
 const checks={valid:data.completed&&data.errors.length===0&&cycles.length===40&&settle.length===4&&new Set(samples.map(s=>s.timeOrigin)).size===1,heapRange:heaps.length===30&&range(heaps).range<=6,heapSlope:heaps.length===30&&Math.abs(slope(heaps))<=.03,settleRange:settleHeap.range<=2,boundedRenderer:Object.entries(renderer).every(([k,r])=>r.range<=(k==='geometries'?6:k==='programs'?5:0)),boundedRegistry:registry.range===0,boundedActors:actors.range===0,boundedDomListeners:listeners.range===0};
 results.push({case:'trial-'+trial,completeHeapMiB:range(samples.map(s=>s.heap.usedSize/1048576)),evaluationHeapMiB:{...range(heaps),slopeMiBPerCycle:slope(heaps),samples:heaps.length},settleHeapMiB:settleHeap,renderer,registry,actors,listeners,checks,gate:Object.values(checks).every(Boolean)?'NAVIGATION_SEQUENCE_VERIFIED':'OPEN'});
}
const passed=results.length===2&&results.every(r=>r.gate==='NAVIGATION_SEQUENCE_VERIFIED');await writeFile(root+'/analysis.json',JSON.stringify({passed,scope:'Complete40cycle trials, first10 predefined warm-up; all30 subsequent cycles plus4settle samples. This is a lighter-observer diagnostic, not a reinterpretation of the failed instrumented trials.',results},null,2));console.log(JSON.stringify({passed,results},null,2));
