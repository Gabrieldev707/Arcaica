import {chromium} from '@playwright/test';import assert from 'node:assert/strict';import {readFileSync,writeFileSync} from 'node:fs';
const out='review/nucleo-cortex-v1',browser=await chromium.connectOverCDP('http://127.0.0.1:9357'),page=browser.contexts()[0].pages()[0];
const report={status:'RUNNING',checks:[],scope:'visible native GNU debug QA, Vite dev frontend with same source, real SQLite/IPC; read-only R3F diagnostics'};
async function invoke(command,args={}){const r=await page.evaluate(({command,args})=>window.__TAURI_INTERNALS__.invoke(command,args).then(value=>({ok:true,value}),error=>({ok:false,error})),{command,args});if(!r.ok)throw Error(command+': '+(r.error?.code||'IPC')+' '+(r.error?.message||''));return r.value}
async function until(fn){for(let i=0;i<150;i++){if(await fn())return;await page.waitForTimeout(100)}throw Error('QA state timed out')}
const action=(name,...args)=>page.evaluate(async({name,args})=>(await import('/src/core/store.ts')).actions[name](...args),{name,args});
async function roots(){return page.evaluate(async()=>{const url=performance.getEntriesByType('resource').find(e=>e.name.includes('/@react-three_fiber.js'))?.name;if(!url)return[];return [...(await import(url))._roots].map(([canvas,entry])=>({kind:canvas.closest('.world-canvas')?'world':'cortex',mode:entry.store.getState().frameloop}))})}
async function sampleWorld(){return page.evaluate(async()=>{
 const url=performance.getEntriesByType('resource').find(e=>e.name.includes('/@react-three_fiber.js')).name,root=[...(await import(url))._roots].find(([canvas])=>canvas.closest('.world-canvas'))[1].store.getState(),actors=[],point=root.camera.position.clone();
 root.scene.traverse(o=>{if(actors.length<50&&(o.userData.ambientDoorProxy||o.userData.operationalActor||o.name.startsWith('Circulation-')))actors.push({id:o.userData.agentId||o.userData.renderKey||o.name,position:o.getWorldPosition(point).toArray()})});
 const state=(await import('/src/core/store.ts')).getArcadiaSnapshot();return {elapsed:root.clock.elapsedTime,mode:root.frameloop,camera:root.camera.position.toArray(),actors,navigation:state.navigation,selectedAgentId:state.selectedAgentId,heap:performance.memory?.usedJSHeapSize};
})}
async function attachProbe(kind){await page.evaluate(async kind=>{
 const url=performance.getEntriesByType('resource').find(e=>e.name.includes('/@react-three_fiber.js')).name,fiber=await import(url),entry=[...fiber._roots].find(([canvas])=>kind==='world'?canvas.closest('.world-canvas'):canvas.closest('.cortex-scene'))?.[1];if(!entry)throw Error('Missing root '+kind);
 window.__CORTEX_PROBES__??={};const metric={samples:[],cpu:[]};let start,seen=false;
 const stopFrame=entry.store.getState().internal.subscribe({current:(_,delta)=>{metric.samples.push(delta*1000);start=performance.now();seen=true}},-1001,entry.store);
 const stopAfter=fiber.addAfterEffect(()=>{if(seen){metric.cpu.push(performance.now()-start);seen=false}});
 window.__CORTEX_PROBES__[kind]={metric,stop:()=>{stopFrame();stopAfter()}};
},kind)}
const metric=kind=>page.evaluate(kind=>window.__CORTEX_PROBES__?.[kind]?.metric,kind);
async function stopProbe(kind){const result=await metric(kind);await page.evaluate(kind=>{window.__CORTEX_PROBES__?.[kind]?.stop()},kind);return result}
const summary=values=>{const sorted=values.slice(20).sort((a,b)=>a-b);return {samples:values.length,warmupFrames:20,p50Ms:sorted[Math.floor(sorted.length*.5)],p95Ms:sorted[Math.floor(sorted.length*.95)]}};
try{
 assert.equal(await invoke('plugin:app|identifier'),'local.arcadia.cortexqa');assert.equal(new URL(page.url()).origin,'http://127.0.0.1:1420');assert.equal(await page.evaluate(()=>document.visibilityState),'visible');
 await page.reload();await until(async()=>(await invoke('backend_health')).status==='READY');
 const fixture=JSON.parse(readFileSync(out+'/native-scale-fixture.json','utf8')),bootstrap=await invoke('get_bootstrap',{agentOffset:0,projectOffset:0}),room=bootstrap.rooms.find(r=>r.key==='LAB')||bootstrap.rooms[0];
 const project=await invoke('get_project',{projectId:fixture.project.id});await invoke('update_project',{input:{projectId:project.id,expectedUpdatedAt:project.updatedAt,name:project.name,roomIds:[...new Set([...project.roomIds,room.id])],defaultRoomId:room.id}});
 const agent=await invoke('create_agent',{input:{name:'Cortex Room lifecycle '+Date.now(),role:'QA',projectId:fixture.project.id,homeRoomId:room.id,withEmbodiment:true}});
 await page.evaluate(async()=>{await(await import('/src/core/store.ts')).actions.refreshBackend()});
 const roomId=await page.evaluate(async room=>{const state=(await import('/src/core/store.ts')).getArcadiaSnapshot();return state.core.rooms.find(r=>r.template===room.key).id},room);
 await action('focusRoom',roomId);await action('enterRoom');await action('selectAgent',agent.id);await page.waitForTimeout(3500);
 const before=await sampleWorld();assert.equal(before.navigation.roomId,roomId);assert.equal(before.selectedAgentId,agent.id);assert.ok(before.actors.length);await attachProbe('world');await invoke('start_agent',{agentId:agent.id});
 await action('navigate','nucleus');await page.getByTestId('cortex-scene').waitFor();await until(async()=>(await roots()).find(r=>r.kind==='world')?.mode==='never');
 const frozen=await sampleWorld(),worldFramesAtStart=(await metric('world')).samples.length;
 await page.waitForTimeout(15000);await attachProbe('cortex');await page.waitForTimeout(250);const installedFrames=(await metric('cortex')).samples.length,pulseBefore=await page.locator('.cortex-breathing-volume').evaluate(e=>getComputedStyle(e).transform);
 await page.waitForTimeout(15000);const pulseAfter=await page.locator('.cortex-breathing-volume').evaluate(e=>getComputedStyle(e).transform),idle=await stopProbe('cortex'),after=await sampleWorld();
 assert.equal((await metric('world')).samples.length,worldFramesAtStart);assert.equal(idle.samples.length-installedFrames,0);assert.deepEqual(after.actors,frozen.actors);assert.notEqual(pulseBefore,pulseAfter);assert.equal((await invoke('get_agent',{agentId:agent.id})).runtimeState,'READY');
 report.pause={seconds:30,worldFrames:0,cortexIdleFrames:0,probeInstallationFrames:installedFrames,actorCount:after.actors.length,pulseCompositorChanged:true,backendRuntime:'READY'};report.checks.push('30_second_world_pause_actor_positions_frozen_idle_demand_render_and_backend_runtime_continues');
 const count=(await metric('world')).samples.length;await page.locator('.cortex-header').getByRole('button',{name:'Voltar',exact:true}).click();await until(async()=>(await metric('world')).samples.length>count);
 const resumed=await sampleWorld(),deltas=(await metric('world')).samples.slice(count);assert.equal(resumed.navigation.roomId,roomId);assert.equal(resumed.selectedAgentId,agent.id);assert.ok(deltas[0]<1_000);assert.ok(resumed.elapsed-before.elapsed<2);
 let maxActorStep=0;for(const actor of resumed.actors){const old=before.actors.find(a=>a.id===actor.id);if(old)maxActorStep=Math.max(maxActorStep,Math.hypot(...actor.position.map((v,i)=>v-old.position[i])))}assert.ok(maxActorStep<1);await page.waitForTimeout(1500);const settled=await sampleWorld();assert.ok(Math.hypot(...settled.camera.map((v,i)=>v-before.camera[i]))<.1);
 report.resume={firstDeltaMs:deltas[0],elapsedAdvance:resumed.elapsed-before.elapsed,maxActorStep,cameraRestored:true,selectedAgentRestored:true};report.checks.push('Room_Agent_camera_and_presentation_clock_resume_without_30_second_jump');await stopProbe('world');await invoke('stop_agent',{agentId:agent.id});
 report.render=[];
 for(const [label,query]of [['node_ceiling',fixture.nodeQuery],['edge_ceiling',fixture.query]]){
  await action('navigate','nucleus','graph:'+encodeURIComponent(JSON.stringify(query)));await page.getByTestId('cortex-scene').waitFor();await until(async()=>(await roots()).some(r=>r.kind==='cortex'));await attachProbe('cortex');await page.waitForTimeout(3000);const result=await stopProbe('cortex');assert.ok(result.samples.length>20);
  const dto=await invoke('knowledge_request',{input:{action:'graph',query}});report.render.push({label,nodes:dto.nodes.length,edges:dto.edges.length,frame:summary(result.samples),cpu:summary(result.cpu),payloadBytes:Buffer.byteLength(JSON.stringify(dto))});
 }
 report.checks.push('native_visible_renderer_node_and_edge_ceiling_samples');
 await page.waitForTimeout(9000);await page.locator('.cortex-picker summary').click();await page.locator('.cortex-picker button').last().scrollIntoViewIfNeeded();await until(async()=>(await roots()).find(r=>r.kind==='cortex')?.mode==='never');await attachProbe('cortex');await page.waitForTimeout(1200);assert.equal((await stopProbe('cortex')).samples.length,0);await page.locator('.cortex-workspace').evaluate(e=>{e.scrollTop=0});await until(async()=>(await roots()).find(r=>r.kind==='cortex')?.mode==='demand');report.checks.push('offscreen_canvas_pauses_and_returns');
 await page.emulateMedia({reducedMotion:'reduce'});await until(async()=>await page.getByTestId('cortex-scene').getAttribute('data-breathing')==='false');await page.emulateMedia({reducedMotion:'no-preference'});report.checks.push('reduced_motion_pauses_breathing');
 const intervals=[];for(let i=0;i<25;i++){const at=performance.now();await invoke('knowledge_request',{input:{action:'graph',query:fixture.query}});intervals.push(performance.now()-at)}intervals.sort((a,b)=>a-b);report.largeQuery={p50Ms:intervals[12],p95Ms:intervals[23]};report.status='PASS';
}catch(error){report.status='FAIL';report.error=String(error?.stack||error);throw error}
finally{await page.evaluate(()=>Object.values(window.__CORTEX_PROBES__||{}).forEach(probe=>probe.stop())).catch(()=>{});writeFileSync(out+'/native-lifecycle.json',JSON.stringify(report,null,2));await browser.close()}
