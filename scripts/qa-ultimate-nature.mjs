import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync,existsSync} from 'node:fs';
import path from 'node:path';

const option=(name,fallback)=>process.argv.find(v=>v.startsWith(`--${name}=`))?.slice(name.length+3)??fallback;
const cdp=option('cdp',''),url=option('url','http://127.0.0.1:1420'),out=option('out',`review/ultimate-nature/${cdp?'native':'web'}`),cycles=Number(option('cycles','8'));
if(!Number.isInteger(cycles)||cycles<8||cycles>20)throw Error('cycles must be 8..20');
mkdirSync(out,{recursive:true});
const report={at:new Date().toISOString(),runtime:cdp?'native-webview2':'chromium-headless',status:'RUNNING',pageErrors:[],assetFailures:[],consoleErrors:[],views:[],rooms:[],cycles:[],checks:[],limits:['No before/after FPS comparison; resource counts are observed in this session.','Source provenance and geometry clearance are checked by ultimate-nature-tests.mjs.']};
const executablePath=['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
const browser=cdp?await chromium.connectOverCDP(cdp):await chromium.launch({headless:true,executablePath,args:['--enable-gpu','--enable-webgl','--enable-precise-memory-info']});
const context=cdp?browser.contexts()[0]:await browser.newContext({viewport:{width:1440,height:900},deviceScaleFactor:1});
const page=cdp?(context.pages().find(p=>p.url().includes('1420'))??context.pages()[0]):await context.newPage();
page.on('pageerror',error=>report.pageErrors.push(error.message));
page.on('console',message=>{if(message.type()==='error')report.consoleErrors.push(message.text());});
page.on('response',response=>{if(response.status()>=400&&new URL(response.url()).pathname.startsWith('/assets/'))report.assetFailures.push({url:response.url(),status:response.status()});});
page.on('requestfailed',request=>{if(new URL(request.url()).pathname.startsWith('/assets/')&&!request.failure()?.errorText.includes('ERR_ABORTED'))report.assetFailures.push({url:request.url(),error:request.failure()?.errorText});});
let before;
const save=()=>writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
async function settle(){await page.evaluate(()=>new Promise(resolve=>{let n=0;const next=()=>++n>=4?resolve():requestAnimationFrame(next);requestAnimationFrame(next);}));await page.waitForTimeout(250);}
async function ready(world){
 await page.waitForFunction(world=>{
  const perf=window.__ARCADIA_PERF__;if(!perf?.scene)return false;
  const root=perf.scene.getObjectByName('UltimateNature-'+world);if(!root)return false;
  let batches=0,ready=true;root.traverse(o=>{if(o.isInstancedMesh){batches++;ready&&=o.count>0&&!!o.boundingSphere;}});if(!batches||!ready)return false;
  if(world==='CAMPUS'){let scenery=0;perf.scene.traverse(o=>{if(/^(ReinoLand|ReinoMarket|Reino_(castle|tower|forge|arena|guild))$/.test(o.name))scenery++;});return scenery>=7;}
  let shells=0,command=0,nucleus=0;perf.scene.traverse(o=>{if(o.name==='AlphaRoomShell')shells++;if(o.userData.asset==='room-command')command++;if(o.userData.asset==='nucleus-vessel')nucleus++;});return shells>=4&&command>=1&&nucleus>=1;
 },world,{timeout:180000});await settle();
}
async function configure(world,graphics='BALANCED',phase='AFTERNOON'){
 await page.evaluate(async({world,graphics,phase})=>{const m=await import('/src/core/store.ts');m.actions.settings({worldTheme:world,graphics,timeMode:phase});m.actions.navigate('home');},{world,graphics,phase});await ready(world);
}
const cachedGeometry=new Map(),cachedMaterials=new Map();
async function inventory(world){
 const result=await page.evaluate(async world=>{
  const perf=window.__ARCADIA_PERF__,root=perf.scene.getObjectByName('UltimateNature-'+world),layout=await import('/src/world/nature/natureLayout.ts'),store=await import('/src/core/store.ts'),state=store.getArcadiaSnapshot();
  const placements=layout.naturePlacements(world,state.settings.graphics),expected={};for(const p of placements)expected[p.asset]=(expected[p.asset]??0)+layout.naturePack.models[p.asset].primitives;
  const batches=[];root.traverse(o=>{if(!o.isInstancedMesh)return;const materials=Array.isArray(o.material)?o.material:[o.material],hits=[];let raycastDisabled=false;try{raycastDisabled=o.raycast(undefined,hits)===null&&hits.length===0;}catch{/* default mesh raycast requires a raycaster */}
   batches.push({asset:o.userData.sourceAsset,count:o.count,geometry:o.geometry.uuid,materials:materials.map(m=>m.uuid),castShadow:o.castShadow,expectedShadow:o.userData.shadow,finite:o.instanceMatrix.array.every(Number.isFinite),version:o.instanceMatrix.version,raycastDisabled,triangles:(o.geometry.index?.count??o.geometry.attributes.position.count)/3*o.count});});
  const info=perf.info(),canvas=document.querySelector('.world-canvas canvas');
  return {prototypePrimitives:Object.fromEntries(Object.entries(layout.naturePack.models).map(([asset,model])=>[asset,model.primitives])),world,graphics:state.settings.graphics,timeMode:state.settings.timeMode,worldPhase:state.worldPhase,expected,placements:placements.length,batches,render:{calls:perf.sample.calls,triangles:perf.sample.triangles,geometries:info.geometries,textures:info.textures,programs:info.programs,canvas:canvas?[canvas.width,canvas.height]:null,renderer:info.renderer,camera:info.camera,visible:!document.hidden,focused:document.hasFocus()},agents:state.core.agents.length};
 },world);
 const actual={};for(const batch of result.batches){assert.ok(batch.finite,'nonfinite matrix '+batch.asset);assert.ok(batch.raycastDisabled,'nature intercepts picking '+batch.asset);assert.equal(batch.castShadow,batch.expectedShadow);actual[batch.asset]=(actual[batch.asset]??0)+batch.count;
  const materialKey=batch.geometry,materialIds=batch.materials.join(',');if(cachedMaterials.has(materialKey))assert.equal(cachedMaterials.get(materialKey),materialIds,'shared geometry changed material owner');else cachedMaterials.set(materialKey,materialIds);
 }
 for(const asset of Object.keys(actual)){const ids=[...new Set(result.batches.filter(batch=>batch.asset===asset).map(batch=>batch.geometry))].sort();assert.ok(ids.length<=result.prototypePrimitives[asset],'unbounded prototype geometry');const signature=ids.join(',');if(cachedGeometry.has(asset))assert.equal(cachedGeometry.get(asset),signature,'cached prototype geometry was replaced for '+asset);else cachedGeometry.set(asset,signature);}
 assert.deepEqual(actual,result.expected,'rendered instance count differs from immutable layout');assert.ok(result.render.visible);assert.ok(Number.isFinite(result.render.geometries)&&Number.isFinite(result.render.textures));
 return result;
}
try{
 if(!cdp)await page.goto(url,{waitUntil:'domcontentloaded',timeout:90000});
 await page.bringToFront();await page.getByTestId('app').waitFor({timeout:90000});
 if(cdp)assert.equal(await page.evaluate(()=>window.__TAURI_INTERNALS__.invoke('plugin:app|identifier')),'local.arcadia.masterloopqa');
 before=await page.evaluate(async()=>({...((await import('/src/core/store.ts')).getArcadiaSnapshot().settings)}));
 for(const world of ['CAMPUS','VESSEL'])for(const graphics of ['PERFORMANCE','BALANCED','HIGH'])for(const phase of ['MORNING','AFTERNOON','NIGHT']){
  await configure(world,graphics,phase);const sample=await inventory(world);const versions=sample.batches.map(b=>[b.asset,b.geometry,b.version,b.count]);await settle();const after=await inventory(world);assert.deepEqual(after.batches.map(b=>[b.asset,b.geometry,b.version,b.count]),versions,'static decoration updates matrices every frame');
  report.views.push(sample);if(graphics==='BALANCED'||phase==='AFTERNOON')await page.screenshot({path:path.join(out,`${world}-${graphics}-${phase}.png`)});console.log('PASS view',world,graphics,phase,'placements',sample.placements,'batches',sample.batches.length);save();
 }
 report.checks.push('18 profile/time/world combinations load complete scenery, keep static instance matrices and share geometry/material owners');
 for(const world of ['CAMPUS','VESSEL']){
  await configure(world);const rooms=await page.evaluate(async()=>((await import('/src/core/store.ts')).getArcadiaSnapshot().core.rooms.map(r=>({id:r.id,template:r.template}))));assert.equal(rooms.length,5);
  for(const room of rooms){await configure(world);if(world==='CAMPUS'){await page.evaluate(()=>window.__ARCADIA_VISUAL_CAMERA__([0,34,43],[0,1,-8]));await settle();}await page.getByTestId('tag-'+room.id).click({timeout:30000});await page.waitForFunction(id=>window.__ARCADIA_PERF__.info().navigation.roomId===id,room.id);await page.evaluate(async()=>{(await import('/src/core/store.ts')).actions.enterRoom();});await ready(world);const snapshot=await inventory(world);assert.equal(await page.evaluate(()=>window.__ARCADIA_PERF__.info().navigation.mode),'ROOM');report.rooms.push({world,...room,...snapshot.render});await page.screenshot({path:path.join(out,`${world}-ROOM-${room.template}.png`)});}
 }
 report.checks.push('five existing Room tags remain clickable in each world and enter ROOM mode with imported decoration present');
 await configure('CAMPUS');await page.evaluate(()=>window.__ARCADIA_VISUAL_CAMERA__([-20,8,16],[-35,6,15]));await settle();await page.screenshot({path:path.join(out,'CAMPUS-forest-detail.png')});
 await configure('VESSEL');await page.evaluate(async()=>{const m=await import('/src/core/store.ts');m.actions.focusRoom(m.getArcadiaSnapshot().core.rooms[0].id);});await settle();await page.evaluate(()=>window.__ARCADIA_VISUAL_CAMERA__([6,2.8,19],[3.83,.7,14.4]));await settle();await page.screenshot({path:path.join(out,'VESSEL-planter-detail.png')});
 for(let cycle=0;cycle<cycles;cycle++)for(const world of ['CAMPUS','VESSEL']){
  await configure(world);await page.evaluate(async cycle=>{const m=await import('/src/core/store.ts');const room=m.getArcadiaSnapshot().core.rooms[cycle%5];m.actions.focusRoom(room.id);m.actions.enterRoom();},cycle);await ready(world);await page.evaluate(async()=>{(await import('/src/core/store.ts')).actions.navigate('tasks');});await page.waitForTimeout(100);await page.evaluate(async()=>{(await import('/src/core/store.ts')).actions.navigate('home');});await ready(world);const sample=await inventory(world);report.cycles.push({cycle,world,...sample.render});console.log('PASS reentry',world,cycle,sample.render.geometries,sample.render.textures);save();
 }
 for(const world of ['CAMPUS','VESSEL']){const samples=report.cycles.filter(s=>s.world===world&&s.cycle>=3),first=samples[0],last=samples.at(-1);assert.ok(last.geometries<=first.geometries+5,world+' geometry leak');assert.ok(last.textures<=first.textures+2,world+' texture leak');}
 report.checks.push('eight world/page/room reentries per world stabilize renderer resources after warmup (geometry +5, texture +2 maximum)');
 assert.deepEqual(report.pageErrors,[]);assert.deepEqual(report.assetFailures,[]);assert.ok(!report.consoleErrors.some(error=>/shader error|invalid_operation|context lost/i.test(error)),report.consoleErrors.join('\n'));
 report.checks.push('no page errors, asset load failures, shader errors or WebGL context loss');report.status='PASS';console.log('PASS ultimate nature QA',out);
}catch(error){report.status='FAIL';report.error=String(error.stack??error);console.error(report.error);process.exitCode=1;try{await page.screenshot({path:path.join(out,'failure.png')});}catch{/* preserve original error */}}
finally{
 if(before)await page.evaluate(async settings=>{const m=await import('/src/core/store.ts');m.actions.settings(settings);m.actions.navigate('home');},before).catch(()=>{});
 report.completedAt=new Date().toISOString();save();await browser.close();
}
