import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import ts from 'typescript';
// Compile only mock Core modules with the installed TS toolchain; no test-only runtime dependency.
for(const file of ['core/types','core/fixtures','nucleus/contracts','nucleus/adapters','nucleus/fixtures','nucleus/engine']){
 const source=await readFile(`src/${file}.ts`,'utf8');const result=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022,verbatimModuleSyntax:true}}).outputText.replace(/from (['"])(\.[^'"]+)\1/g,(_,quote,path)=>`from ${quote}${path}.mjs${quote}`);
 const dest=`review/character-life-motion-2026-10-07/regressions/after-2026-10-10/regressions/unit/block-02/${file}.mjs`;await mkdir(dest.slice(0,dest.lastIndexOf('/')),{recursive:true});await writeFile(dest,result);
}
const {CommandEngine}=await import('../review/character-life-motion-2026-10-07/regressions/after-2026-10-10/regressions/unit/block-02/nucleus/engine.mjs');
const {MockCortexAdapter,MockRuntimeAdapter}=await import('../review/character-life-motion-2026-10-07/regressions/after-2026-10-10/regressions/unit/block-02/nucleus/adapters.mjs');
const {fixtures}=await import('../review/character-life-motion-2026-10-07/regressions/after-2026-10-10/regressions/unit/block-02/core/fixtures.mjs');
const {defaultIntent}=await import('../review/character-life-motion-2026-10-07/regressions/after-2026-10-10/regressions/unit/block-02/nucleus/fixtures.mjs');
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(check){for(let i=0;i<200;i++){if(check())return;await pause(5);}assert.fail('Condition did not become true');}
function setup(runtime=new MockRuntimeAdapter()){
 let core=structuredClone(fixtures);let command;const navigations=[];
 const engine=new CommandEngine({readCore:()=>core,publish:(state,next)=>{command=state;core=next;},navigate:(page,id)=>navigations.push({page,id})},new MockCortexAdapter(),runtime);
 engine.constructorOptions={stepDelayMs:8,backgroundDelayMs:8};command=engine.getSnapshot();
 return {engine,runtime,core:()=>core,state:()=>command,navigations};
}
async function plan(h,capability='local.report',kind='CREATE'){await h.engine.interpret({...defaultIntent,text:'Intenção de teste',capability,kind});assert.equal(h.state().preview.status,'DRAFT');h.engine.startPreview();return h.state().runs[0].id;}
const run=(h,id)=>h.state().runs.find(r=>r.id===id);
const pending=h=>h.state().permissions.find(p=>p.status==='PENDING');

test('preview is inert; repeated start creates only one mission; ASK gates writes; confirmation preserves history',async()=>{
 const h=setup();await h.engine.interpret({...defaultIntent,text:'Revisar'});assert.equal(h.core().missions.length,3);assert.equal(h.state().budget.used,0);
 h.engine.startPreview();const id=h.state().runs[0].id;h.engine.startPreview();assert.equal(h.core().missions.length,4);
 await until(()=>pending(h));assert.equal(run(h,id).status,'WAITING');assert.equal(h.state().artifacts.length,0);assert.equal(h.state().budget.used,120);
 h.engine.decidePermission(pending(h).id,'ALLOW_ONCE');await until(()=>run(h,id).status==='READY_TO_COMPLETE');assert.equal(h.core().missions.find(m=>m.id===run(h,id).missionId).status,'ACTIVE');assert.equal(h.state().artifacts[0].state,'PARTIAL');
 h.engine.completeRun(id);h.engine.completeRun(id);assert.equal(run(h,id).status,'COMPLETED');assert.equal(h.state().artifacts[0].state,'FINAL');assert.equal(h.state().events.filter(e=>e.type==='MISSION_COMPLETED').length,1);
 assert.equal(h.state().events.filter(e=>e.type==='MISSION_STARTED'&&e.entity?.id===id).length,1);const approval=h.state().events.find(e=>e.type==='APPROVAL_GRANTED');assert.equal(approval.payload.permissionId,h.state().permissions[0].id);assert.equal(approval.payload.decision,'ALLOW_ONCE');
});
test('external action cannot run without its own approval; denial cannot be resumed',async()=>{
 const h=setup();const id=await plan(h,'github.publish');await until(()=>pending(h));h.engine.decidePermission(pending(h).id,'ALLOW_ONCE');await until(()=>pending(h)?.action.effect==='EXTERNAL');assert.equal(h.state().budget.used,600);
 h.engine.decidePermission(pending(h).id,'DENY');await h.engine.resumeRun(id);await pause(20);assert.equal(h.state().budget.used,600);assert.equal(run(h,id).blockedReason,'DENIED');assert.equal(h.core().tasks.find(t=>t.id===run(h,id).taskIds[2]).status,'BLOCKED');
});
test('hard DENY blocks destructive action; prior grants do not authorize another effect',async()=>{
 const h=setup();const id=await plan(h,'project.archive');await until(()=>pending(h));h.engine.decidePermission(pending(h).id,'ALWAYS_ALLOW');await until(()=>run(h,id).blockedReason==='POLICY');assert.equal(h.state().budget.used,600);assert.equal(h.core().projects[0].status,'ACTIVE');assert.equal(h.state().permissions.length,1);
});
test('once-grant cannot authorize a new plan; always-grant is scoped to project/capability/destination',async()=>{
 const h=setup();let id=await plan(h);await until(()=>pending(h));h.engine.decidePermission(pending(h).id,'ALLOW_ONCE');await until(()=>run(h,id).status==='READY_TO_COMPLETE');h.engine.completeRun(id);
 id=await plan(h);await until(()=>pending(h));h.engine.decidePermission(pending(h).id,'ALWAYS_ALLOW');await until(()=>run(h,id).status==='READY_TO_COMPLETE');h.engine.completeRun(id);
 id=await plan(h);await until(()=>run(h,id).status==='READY_TO_COMPLETE');assert.equal(h.state().permissions.length,2);h.engine.completeRun(id);
 await h.engine.interpret({...defaultIntent,text:'Outro projeto',projectId:'project-3',contextRefs:['project:project-3']});h.engine.startPreview();await until(()=>pending(h));assert.equal(pending(h).projectId,'project-3');await h.engine.cancelRun(h.state().runs[0].id);
});
test('cancelling pending permission expires it and prevents replay; partial results survive',async()=>{
 const h=setup();const id=await plan(h,'github.publish');await until(()=>pending(h));h.engine.decidePermission(pending(h).id,'ALLOW_ONCE');await until(()=>pending(h)?.action.effect==='EXTERNAL');const requestId=pending(h).id;await h.engine.cancelRun(id);h.engine.decidePermission(requestId,'ALLOW_ONCE');await pause(20);
 assert.equal(run(h,id).status,'CANCELLED');assert.equal(h.state().permissions.find(p=>p.id===requestId).status,'EXPIRED');assert.equal(h.state().artifacts.length,1);assert.equal(h.state().artifacts[0].state,'PARTIAL');assert.equal(h.state().budget.used,600);
});
test('emergency pause freezes all activity; approval during pause does not execute; explicit resume required',async()=>{
 const h=setup();const id=await plan(h);await until(()=>pending(h));await h.engine.emergencyPause();const used=h.state().budget.used;h.engine.decidePermission(pending(h).id,'ALLOW_ONCE');await pause(25);assert.equal(h.state().emergency,'PAUSED');assert.equal(run(h,id).status,'PAUSED');assert.equal(h.state().budget.used,used);
 await h.engine.resumeSystem();await until(()=>run(h,id).status==='READY_TO_COMPLETE');assert.equal(h.state().emergency,'CLEAR');
});
test('late runtime response cannot complete a paused task',async()=>{
 let resolveAdvance;class Delayed extends MockRuntimeAdapter {async advance(run){return new Promise(resolve=>{resolveAdvance=()=>resolve({executionId:run.id,accepted:true,status:'RUNNING',output:'Late mock output'});});}}
 const h=setup(new Delayed());const id=await plan(h);await until(()=>resolveAdvance);await h.engine.emergencyPause();resolveAdvance();await pause(15);assert.equal(run(h,id).currentStep,0);assert.equal(run(h,id).status,'PAUSED');assert.equal(h.state().budget.used,0);
});
test('refused pause is not reported as confirmed and resume stays gated',async()=>{
 class Refused extends MockRuntimeAdapter {async pause(id){return {executionId:id,accepted:false,status:'RUNNING'};}}
 const h=setup(new Refused());await h.engine.emergencyPause();assert.equal(h.state().emergency,'PAUSING');assert.equal(h.state().events.some(e=>e.type==='EMERGENCY_PAUSE_CONFIRMED'),false);await h.engine.resumeSystem();assert.equal(h.state().emergency,'PAUSING');
});
test('emergency pause cannot confirm an earlier unacknowledged manual pause',async()=>{
 class Refused extends MockRuntimeAdapter {async pause(id){return {executionId:id,accepted:false,status:'RUNNING'};}}
 const h=setup(new Refused());await h.engine.pauseRun('run-snapshot');await h.engine.emergencyPause();assert.equal(h.state().emergency,'PAUSING');assert.equal(h.state().events.some(e=>e.type==='EMERGENCY_PAUSE_CONFIRMED'),false);
});
test('budget and connection preflight fail closed; offline blocks resume and restoration does not auto-resume',async()=>{
 const h=setup();h.engine.setBudget(0);await h.engine.interpret({...defaultIntent,text:'Sem saldo'});h.engine.startPreview();assert.equal(h.core().missions.length,3);h.engine.setBudget(12000);h.engine.connection(false);h.engine.startPreview();assert.equal(h.core().missions.length,3);h.engine.connection(true);h.engine.startPreview();const id=h.state().runs[0].id;await until(()=>run(h,id).status==='RUNNING');h.engine.connection(false);await h.engine.resumeRun(id);assert.equal(run(h,id).blockedReason,'CONNECTION');h.engine.connection(true);await pause(20);assert.equal(run(h,id).status,'WAITING');await h.engine.cancelRun(id);
});
test('budget reduction during an action blocks result accounting',async()=>{
 const h=setup();const id=await plan(h);await until(()=>run(h,id).status==='RUNNING');h.engine.setBudget(0);await until(()=>run(h,id).blockedReason==='BUDGET');assert.equal(h.state().budget.used,0);await h.engine.cancelRun(id);
});
test('background permission arrives on another page and does not navigate back',async()=>{
 const h=setup();h.engine.scheduleBackgroundPermission();assert.equal(h.navigations[0].page,'projects');await until(()=>pending(h));assert.equal(h.navigations.length,1);assert.equal(pending(h).action.effect,'EXTERNAL');assert.equal(h.state().budget.used,0);await h.engine.cancelRun(pending(h).executionId);
});
test('ASK/NAVIGATE are quick actions, not missions; future adapters are rejected; discarded plan stays inert',async()=>{
 const h=setup();let id=await plan(h,'local.report','ASK');await until(()=>run(h,id).status==='COMPLETED');assert.equal(h.core().missions.length,3);assert.equal(run(h,id).missionId,undefined);
 id=await plan(h,'local.report','NAVIGATE');await until(()=>run(h,id).status==='COMPLETED');assert.equal(h.core().missions.length,3);assert.equal(h.navigations[0].page,'projects');
 await h.engine.interpret({...defaultIntent,text:'Luna',executionAdapter:'luna'});assert.equal(h.state().preview,undefined);assert.match(h.state().error,/somente o simulador/);
 await h.engine.interpret({...defaultIntent,text:'Descartar'});h.engine.discardPreview();h.engine.startPreview();assert.equal(h.core().missions.length,3);
});

test('background delivery during emergency waits for acknowledged pause and explicit resume',async()=>{
 const h=setup();h.engine.scheduleBackgroundPermission();await h.engine.emergencyPause();await until(()=>h.state().runs.some(r=>r.origin==='BACKGROUND_DEMO'&&r.pauseAcknowledged));const id=h.state().runs.find(r=>r.origin==='BACKGROUND_DEMO').id;assert.equal(run(h,id).status,'PAUSED');assert.equal(h.state().budget.used,0);await h.engine.resumeSystem();await until(()=>pending(h));assert.equal(pending(h).executionId,id);await h.engine.cancelRun(id);
});
test('failed cancellation stays interrupted, preserves results and does not fabricate acknowledgement',async()=>{
 class Refused extends MockRuntimeAdapter {async cancel(){throw new Error('Cancelamento indisponível');}}
 const h=setup(new Refused());const id=await plan(h);await until(()=>pending(h));await h.engine.cancelRun(id);assert.equal(run(h,id).status,'INTERRUPTED');assert.match(h.state().error,/Cancelamento indisponível/);assert.equal(h.state().events.some(e=>e.type==='EXECUTION_CANCELLED'),false);h.engine.decidePermission(pending(h).id,'ALLOW_ONCE');assert.equal(h.state().permissions[0].status,'EXPIRED');assert.equal(h.state().budget.used,120);
});
test('mismatched adapter receipt is rejected without completing or charging the action',async()=>{
 class Mismatched extends MockRuntimeAdapter {async advance(){return {executionId:'another-run',accepted:true,status:'RUNNING',output:'Invalid result'};}}
 const h=setup(new Mismatched());const id=await plan(h);await until(()=>run(h,id).status==='FAILED');assert.equal(h.state().budget.used,0);assert.equal(h.state().artifacts.length,0);
});
