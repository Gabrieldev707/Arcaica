import {chromium} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const out=process.argv[2],cycles=Number(process.argv[3]??40),baseUrl=process.argv[4]??'http://127.0.0.1:1421';if(!out)throw Error('New output directory required');await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-gpu','--enable-webgl','--enable-precise-memory-info','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']}),page=await browser.newPage({viewport:{width:1440,height:900}}),cdp=await page.context().newCDPSession(page),samples=[],errors=[];
page.on('pageerror',e=>errors.push(e.message));
// Drop historical diagnostic WeakRef records; no listener wrapping/store spy/allocation sampler.
await page.addInitScript(()=>{const records=[];records.push=()=>0;window.__memoryOwned=records;});
await page.addInitScript(()=>{
 const nativeAdd=EventTarget.prototype.addEventListener,targets=new WeakMap(),records=[];
 EventTarget.prototype.addEventListener=function(type,callback,options){
  let record=targets.get(this);if(!record){record={ref:new WeakRef(this),kind:this.constructor?.name??'EventTarget',tag:this instanceof Element?this.tagName:null};targets.set(this,record);records.push(record);}
  return nativeAdd.call(this,type,callback,options);
 };
 window.__listenerAuditTargets=()=>{const seen=new Set(),result=records.flatMap((r,i)=>{const target=r.ref.deref();if(!target)return[];seen.add(target);return[{id:i,kind:r.kind,tag:r.tag,target}];});for(const target of document.querySelectorAll('*'))if(!seen.has(target))result.push({id:'dom-'+result.length,kind:target.constructor.name,tag:target.tagName,target});return result;};
});
let peak=0;const listenerAudits=[];
async function auditTargets(stage,dom){
 const group='listener-audit',evaluated=await cdp.send('Runtime.evaluate',{expression:'window.__listenerAuditTargets()',objectGroup:group}),props=await cdp.send('Runtime.getProperties',{objectId:evaluated.result.objectId,ownProperties:true}),targets=[];
 try{for(const p of props.result){if(!/^\d+$/.test(p.name)||!p.value?.objectId)continue;
  const fields=(await cdp.send('Runtime.getProperties',{objectId:p.value.objectId,ownProperties:true})).result,field=name=>fields.find(f=>f.name===name)?.value;
  const target=field('target');if(!target?.objectId)continue;
  const actual=await cdp.send('DOMDebugger.getEventListeners',{objectId:target.objectId}),types={},handles=new Set();for(const l of actual.listeners){types[l.type]=(types[l.type]??0)+1;if(l.handler?.objectId)handles.add(l.handler.objectId);if(l.originalHandler?.objectId)handles.add(l.originalHandler.objectId);}for(const objectId of handles)await cdp.send('Runtime.releaseObject',{objectId});
  if(actual.listeners.length)targets.push({id:field('id')?.value,kind:field('kind')?.value,tag:field('tag')?.value,count:actual.listeners.length,types});
 }}finally{await cdp.send('Runtime.releaseObjectGroup',{objectGroup:group});}
 listenerAudits.push({stage,dom,targets,totalActualNativeListeners:targets.reduce((n,t)=>n+t.count,0)});await writeFile(out+'/listener-audits.json',JSON.stringify(listenerAudits,null,2));
}
await page.exposeBinding('__recordMemoryControl',async(_,stage)=>{
 await cdp.send('HeapProfiler.collectGarbage');const heap=await cdp.send('Runtime.getHeapUsage'),dom=await cdp.send('Memory.getDOMCounters');
 const {result}=await cdp.send('Runtime.evaluate',{expression:'window.__readMemoryControl()',returnByValue:true,awaitPromise:true});
 if(result.subtype==='error')throw Error('Control reporter failed');samples.push({stage,heap,dom,...result.value}); if(stage==='cycle-0'||stage.startsWith('settle-')||dom.jsEventListeners>peak){await auditTargets(stage,dom);peak=Math.max(peak,dom.jsEventListeners);}
 await writeFile(out+'/partial.json',JSON.stringify({cycles,samples,errors},null,2));console.log(JSON.stringify({stage,heapMiB:heap.usedSize/1048576}));
});
try{
 await page.goto(baseUrl+'/?memoryCase=A');await page.getByTestId('tag-room-0').waitFor({timeout:60000});await page.waitForTimeout(4000);
 await page.evaluate(async()=>{
  let roots,__memoryRegistryStats,__memoryQaStats;
  if(window.__memoryControlRoot){roots=new Map([[null,{store:{getState:()=>window.__memoryControlRoot()}}]]);__memoryRegistryStats=window.__memoryControlRegistry;__memoryQaStats=()=>({entries:window.__ARCADIA_CHARACTER_LIFE_QA__.getSnapshot().actors.length,keys:window.__ARCADIA_CHARACTER_LIFE_QA__.getSnapshot().actors.map(a=>a.key)});}
  else{const url=performance.getEntriesByType('resource').find(e=>e.name.includes('/@react-three_fiber.js')).name;roots=(await import(url))._roots;__memoryRegistryStats=(await import('/src/world/characterLife/lifeRegistry.ts')).__memoryRegistryStats;__memoryQaStats=(await import('/src/world/characterLife/qaBridge.ts')).__memoryQaStats;}
  window.__readMemoryControl=()=>{const result=[];for(const [,entry]of roots){const {gl,scene,internal}=entry.store.getState(),materials=new Set(),geometries=new Set();scene.traverse(o=>{if(o.isMesh){geometries.add(o.geometry.uuid);for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m.uuid);}});result.push({geometries:gl.info.memory.geometries,textures:gl.info.memory.textures,programs:gl.info.programs.length,sceneMaterials:materials.size,sceneGeometries:geometries.size,subscribers:internal.subscribers.length,registry:__memoryRegistryStats(scene),qa:__memoryQaStats(scene)});}return{timeOrigin:performance.timeOrigin,time:performance.now(),roots:result};};
 });
 // One navigation function compiled once; only a tiny fixed reporter expression per sample.
 await page.evaluate(async cycles=>{
  const actions=window.__memoryControlActions??(await import('/src/core/store.ts')).actions,wait=ms=>new Promise(r=>setTimeout(r,ms));await window.__recordMemoryControl('initial');
  for(let cycle=0;cycle<cycles;cycle++){
   for(const graphics of ['HIGH','BALANCED','PERFORMANCE']){actions.settings({graphics});await wait(600);}
   actions.focusRoom('room-1');await wait(650);actions.enterRoom();await wait(750);actions.back();await wait(400);actions.navigate('agents',cycle%2===0?'agent-0':'support-drone');await wait(800);
   actions.navigate('home');await wait(600);actions.settings({worldTheme:'CAMPUS'});await wait(600);actions.settings({worldTheme:'VESSEL'});await wait(650);await window.__recordMemoryControl('cycle-'+cycle);
  }
  actions.settings({graphics:'BALANCED'});for(let i=0;i<4;i++){await wait(15000);await window.__recordMemoryControl('settle-'+(i+1)*15);}
 },cycles);
 assert.deepEqual(errors,[]);assert.equal(samples.filter(s=>s.stage.startsWith('cycle-')).length,cycles);assert.equal(new Set(samples.map(s=>s.timeOrigin)).size,1);
 await writeFile(out+'/result.json',JSON.stringify({completed:true,baseUrl,cycles,samples,errors,instrument:'CDP major-GC heap/renderer/DOM; single compiled navigation function; no allocation sampler, per-mount historical WeakRef ledger, DOM listener wrapper or store-subscription spy. Identical actions/waits/population to A. Private production only exposes existing action methods/root and actor inspection; no overrides.'},null,2));
}catch(e){errors.push(e.stack??String(e));process.exitCode=1;await writeFile(out+'/result.json',JSON.stringify({completed:false,cycles,samples,errors},null,2));}finally{await browser.close();}
