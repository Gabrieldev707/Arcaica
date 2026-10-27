import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import ts from 'typescript';
for(const file of ['core/types','core/fixtures','nucleus/contracts','nucleus/adapters','nucleus/fixtures','nucleus/engine','rooms/contracts','rooms/presence','rooms/context','rooms/adapters','rooms/controller']){
 const result=ts.transpileModule(await readFile(`src/${file}.ts`,'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022,verbatimModuleSyntax:true}}).outputText.replace(/from (['"])(\.[^'"]+)\1/g,(_,q,p)=>`from ${q}${p}.mjs${q}`);const dest=`review/character-life-motion-2026-10-07/regressions/after-2026-10-10/regressions/unit/block-03/${file}.mjs`;await mkdir(dest.slice(0,dest.lastIndexOf('/')),{recursive:true});await writeFile(dest,result);
}
const {fixtures}=await import('../review/character-life-motion-2026-10-07/regressions/after-2026-10-10/regressions/unit/block-03/core/fixtures.mjs');
const {CommandEngine}=await import('../review/character-life-motion-2026-10-07/regressions/after-2026-10-10/regressions/unit/block-03/nucleus/engine.mjs');
const {MockRuntimeAdapter}=await import('../review/character-life-motion-2026-10-07/regressions/after-2026-10-10/regressions/unit/block-03/nucleus/adapters.mjs');
const {MockPresenceAdapter,RoomCortexAdapter}=await import('../review/character-life-motion-2026-10-07/regressions/after-2026-10-10/regressions/unit/block-03/rooms/adapters.mjs');
const {RoomController}=await import('../review/character-life-motion-2026-10-07/regressions/after-2026-10-10/regressions/unit/block-03/rooms/controller.mjs');
const {projectPresence,projectAgent}=await import('../review/character-life-motion-2026-10-07/regressions/after-2026-10-10/regressions/unit/block-03/rooms/presence.mjs');
const {presenceStates}=await import('../review/character-life-motion-2026-10-07/regressions/after-2026-10-10/regressions/unit/block-03/rooms/contracts.mjs');
const {roomContext}=await import('../review/character-life-motion-2026-10-07/regressions/after-2026-10-10/regressions/unit/block-03/rooms/context.mjs');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function until(check){for(let i=0;i<200;i++){if(check())return;await wait(5);}assert.fail('Timed out');}
function setup(adapter=new MockPresenceAdapter()){
 let core=structuredClone(fixtures),command,world=projectPresence(undefined,core),error;const navigations=[];
 const commit=next=>{world=projectPresence(core,next,world);core=next;};
 const engine=new CommandEngine({readCore:()=>core,publish:(next,state)=>{command=next;commit(state);},navigate:(page,id)=>navigations.push({page,id})},new RoomCortexAdapter(),new MockRuntimeAdapter());command=engine.getSnapshot();engine.constructorOptions={stepDelayMs:12,backgroundDelayMs:12};
 const controller=new RoomController({readCore:()=>core,readCommand:()=>command,updateCore:mutate=>{const next=structuredClone(core);mutate(next);commit(next);},reportError:message=>{error=message;}},engine,adapter);
 return {engine,controller,core:()=>core,state:()=>command,world:()=>world,error:()=>error,navigations};
}
test('nine canonical states project distinct expressions and finite motion; projection never mutates Core',()=>{
 const core=structuredClone(fixtures);const original=structuredClone(core);const results=presenceStates.map(p=>projectAgent({...core.agents[4],presence:p}));assert.equal(new Set(results.map(v=>v.expression)).size,9);assert.equal(results.find(v=>v.presence==='OFFLINE').floatAmplitude,0);for(const v of results){assert.ok(Number.isFinite(v.floatSpeed));assert.ok(v.led.startsWith('#'));}assert.deepEqual(core,original);
});
test('committed state emits correlated presence events before World projection; unchanged state emits none',()=>{
 const core=structuredClone(fixtures),next=structuredClone(core);next.agents[4].presence='THINKING';const first=projectPresence(undefined,core);const second=projectPresence(core,next,first);assert.equal(second.events[0].type,'AGENT_STATUS_CHANGED');assert.equal(second.events[0].payload.to,'THINKING');assert.equal(second.events[1].type,'WORLD_STATE_UPDATED');assert.equal(second.agents['agent-4'].presence,'THINKING');assert.equal(projectPresence(next,next,second).events.length,2);
});
test('room context includes associated mission, goal, tasks, findings and blockers without leaking another room',()=>{
 const h=setup();const command=roomContext(h.core(),h.state(),'room-0');assert.equal(command.goalId,'goal-0');assert.ok(command.missionIds.includes('mission-0'));assert.deepEqual(command.taskIds,['task-0','task-1']);assert.deepEqual(command.findingIds,['finding-0']);assert.equal(command.blockers.length,0);const lab=roomContext(h.core(),h.state(),'room-1');assert.ok(lab.blockers.some(b=>b.includes('BLOCKED')));assert.ok(lab.blockers.some(b=>b.includes('DEGRADED')));assert.equal(lab.taskIds.includes('task-1'),false);assert.equal(roomContext(h.core(),h.state(),'missing'),undefined);
});
test('IDLE → THINKING → WORKING → SUCCESS uses the Nucleus engine; preview is inert, observation creates no mission',async()=>{
 const h=setup();assert.equal(h.core().agents[4].presence,'IDLE');await h.controller.prepare('room-4','agent-4','OBSERVE');assert.equal(h.core().agents[4].presence,'THINKING');assert.equal(h.core().missions.length,3);assert.equal(h.state().budget.used,0);h.controller.start('room-4');await until(()=>h.core().agents[4].presence==='WORKING');assert.equal(h.world().agents['agent-4'].expression,'focused');await until(()=>h.core().agents[4].presence==='SUCCESS');assert.equal(h.core().missions.length,3);assert.equal(h.state().budget.used,120);assert.deepEqual(h.world().events.filter(e=>e.type==='AGENT_STATUS_CHANGED').map(e=>e.payload.to),['THINKING','WORKING','SUCCESS']);await h.controller.observe('agent-4','IDLE');assert.equal(h.core().agents[4].presence,'IDLE');
});
test('external permission is tied to the room and waits before execution; denial reflects BLOCKED everywhere',async()=>{
 const h=setup();await h.controller.prepare('room-4','agent-4','PERMISSION');h.controller.start('room-4');await until(()=>h.state().permissions.length);const request=h.state().permissions[0];assert.equal(h.core().agents[4].presence,'WAITING');assert.equal(h.state().budget.used,120);const context=roomContext(h.core(),h.state(),'room-4');assert.equal(context.permissionIds[0],request.id);assert.equal(roomContext(h.core(),h.state(),'room-0').permissionIds.length,0);assert.equal(h.navigations.length,0);h.engine.decidePermission(request.id,'DENY');assert.equal(h.world().agents['agent-4'].presence,'BLOCKED');assert.ok(roomContext(h.core(),h.state(),'room-4').blockers.length);await h.engine.cancelRun(request.executionId);
});
test('permission approved from Room preserves artifact and requires explicit mission completion',async()=>{
 const h=setup();await h.controller.prepare('room-4','agent-4','PERMISSION');h.controller.start('room-4');await until(()=>h.state().permissions.length);const p=h.state().permissions[0];h.engine.decidePermission(p.id,'ALLOW_ONCE');await until(()=>h.state().runs[0].status==='READY_TO_COMPLETE');assert.equal(h.state().artifacts[0].state,'PARTIAL');assert.equal(roomContext(h.core(),h.state(),'room-4').artifactIds.length,1);h.engine.completeRun(p.executionId);assert.equal(h.state().artifacts[0].state,'FINAL');assert.equal(h.core().missions.find(m=>m.id===p.missionId).status,'COMPLETED');assert.equal(h.navigations.length,0);
});
test('destructive action remains DENY and never alters project reference',async()=>{
 const h=setup();await h.controller.prepare('room-4','agent-4','BLOCKED');h.controller.start('room-4');await until(()=>h.state().runs[0].blockedReason==='POLICY');assert.equal(h.core().agents[4].presence,'BLOCKED');assert.equal(h.core().projects[4].status,'ACTIVE');assert.equal(h.state().permissions.length,0);assert.equal(h.state().budget.used,120);await h.engine.cancelRun(h.state().runs[0].id);
});
test('visual focus/context reads do not interrupt background work, even before a room is opened',async()=>{
 const h=setup();await h.controller.prepare('room-4','agent-4','OBSERVE');h.controller.start('room-4');const id=h.state().runs[0].id;for(let i=0;i<10;i++){roomContext(h.core(),h.state(),i%2?'room-0':'room-1');}await until(()=>h.state().runs[0].status==='COMPLETED');assert.equal(h.state().runs[0].id,id);assert.equal(h.world().agents['agent-4'].presence,'SUCCESS');assert.equal(h.navigations.length,0);
});
test('reserved agents and cross-room assignments cannot be overwritten by simulation',async()=>{
 const h=setup();await h.controller.prepare('room-0','agent-0','OBSERVE');assert.match(h.error(),/disponível/);assert.equal(h.core().agents[0].presence,'WORKING');await h.controller.prepare('room-0','agent-4','OBSERVE');assert.equal(h.state().preview,undefined);await h.controller.prepare('room-4','agent-4','OBSERVE');h.controller.start('room-4');await h.controller.observe('agent-4','OFFLINE');assert.match(h.error(),/controlada/);await until(()=>h.state().runs[0].status==='COMPLETED');assert.equal(h.world().agents['agent-4'].presence,'SUCCESS');
});
test('invalid or mismatched observation is rejected; disconnected adapter produces an explicit error',async()=>{
 const h=setup({observe:async()=>({agentId:'other',presence:'WORKING',reason:'Wrong agent'})});await h.controller.observe('agent-4','OFFLINE');assert.match(h.error(),/inválida/);assert.equal(h.core().agents[4].presence,'IDLE');const failed=setup({observe:async()=>{throw new Error('Adapter offline');}});await failed.controller.observe('agent-4','IDLE');assert.equal(failed.error(),'Adapter offline');
});
test('emergency gate prevents new Room operations and grants during pause stay inert',async()=>{
 const h=setup();await h.engine.emergencyPause();await h.controller.prepare('room-4','agent-4','OBSERVE');assert.match(h.error(),/emergência/);assert.equal(h.state().preview,undefined);await h.engine.resumeSystem();await h.controller.prepare('room-4','agent-4','PERMISSION');h.controller.start('room-4');await until(()=>h.state().permissions.length);const p=h.state().permissions[0];await h.engine.emergencyPause();const used=h.state().budget.used;h.engine.decidePermission(p.id,'ALLOW_ONCE');await wait(30);assert.equal(h.state().budget.used,used);assert.equal(h.core().agents[4].presence,'WAITING');await h.engine.cancelRun(p.executionId);
});

test('discarding a Room plan releases THINKING without executing or creating a mission',async()=>{
 const h=setup();await h.controller.prepare('room-4','agent-4','OBSERVE');h.controller.discard('room-0');assert.equal(h.state().preview.status,'DRAFT');h.controller.discard('room-4');assert.equal(h.state().preview.status,'DISCARDED');assert.equal(h.core().agents[4].presence,'IDLE');assert.equal(h.state().budget.used,0);assert.equal(h.core().missions.length,3);
});
test('late presence observation cannot overwrite a newer observation',async()=>{
 const pending=[];const h=setup({observe:async(agent,presence)=>new Promise(resolve=>pending.push(()=>resolve({agentId:agent.id,presence,reason:'Adapter observation'})))});const first=h.controller.observe('agent-4','OFFLINE');const second=h.controller.observe('agent-4','ALERT');pending[1]();await second;pending[0]();await first;assert.equal(h.core().agents[4].presence,'ALERT');assert.equal(h.world().agents['agent-4'].presence,'ALERT');
});

test('cancelled policy run remains history without falsely blocking the room',async()=>{
 const h=setup();await h.controller.prepare('room-4','agent-4','BLOCKED');h.controller.start('room-4');await until(()=>h.state().runs[0].blockedReason==='POLICY');await h.engine.cancelRun(h.state().runs[0].id);assert.equal(roomContext(h.core(),h.state(),'room-4').blockers.length,0);assert.equal(h.core().missions.at(-1).status,'CANCELLED');
});
