import {spawn} from 'node:child_process';
import {writeFile,readFile} from 'node:fs/promises';
import {reportPerformance} from './frontend-completion-performance-report.mjs';
const root='review/frontend-completion-2026-10-06',stage='after-spacious-v4-complete',results=[];
async function run(name,args){const child=spawn(process.execPath,args,{stdio:['ignore','pipe','pipe'],windowsHide:true});let log='';child.stdout.on('data',b=>{log+=b;process.stdout.write(b);});child.stderr.on('data',b=>{log+=b;process.stderr.write(b);});const status=await new Promise(r=>child.on('close',r));await writeFile(`${root}/regressions/budget-review-${name}.log`,log);results.push({name,args,status});await writeFile(`${root}/regressions/budget-review-capture.json`,JSON.stringify({results,scope:'Complete actual diagnostics and review evidence. Does not authorize budget exceptions or mark T14 complete.'},null,2));if(status!==0)throw Error(`${name}: actual failure`);}
await run('performance',['scripts/frontend-completion-performance.mjs','--stage',stage,'--paired-baseline','--views','room-1,room-4,room-0,room-3,room-2,panorama','--profiles','HIGH,BALANCED,PERFORMANCE','--viewport','1440x900','--frames','120,360','--repeats','2']);
const budget=await reportPerformance(stage);console.log(JSON.stringify({performanceGate:budget.exceptions.length?'EXCEPTION_PENDING':'WITHIN',exceptions:budget.exceptions.map(r=>({room:r.roomId,profile:r.profile,trial:r.trial,draws:r.medianDrawCalls,before:r.beforeDraws,delta:r.delta}))}));
await run('costs',['scripts/frontend-completion-effect-costs.mjs','--out',`${root}/performance/costs-spacious-v4-batched`,'--profiles','BALANCED']);
await run('census',['scripts/frontend-completion-scene-census.mjs']);
await run('inventory',['scripts/frontend-completion-report-assets.mjs']);
await run('historic-cost-report',['scripts/frontend-completion-cost-report.mjs']);
await run('current-cost-report',['scripts/frontend-completion-current-cost-report.mjs']);
await run('evidence',['scripts/frontend-completion-spacious-verification.mjs','--evidence-only']);
const latest=JSON.parse(await readFile(`${root}/performance/${stage}/budget.json`));console.log(JSON.stringify({evidenceComplete:true,budgetExceptions:latest.exceptions.length,visualStatus:'WAITING_FOR_GABRIEL_REVIEW',deliveryGate:'NOT_AUTOMATICALLY_APPROVED'}));
