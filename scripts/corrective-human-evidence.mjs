import {chromium} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';

// Evidence only: private contexts, unchanged runtime, no accelerated clock or pose overrides.
const out='review/corrective-visual/human-review';
await mkdir(out+'/screenshots',{recursive:true});await mkdir(out+'/video',{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-gpu']});
const receipts={createdAt:new Date().toISOString(),profile:'HIGH',viewport:[1920,1080],visualAcceptance:'PENDING_HUMAN_REVIEW',clips:[],errors:[]};
async function start(){
 const context=await browser.newContext({viewport:{width:1920,height:1080},recordVideo:{dir:out+'/raw-video',size:{width:1920,height:1080}},reducedMotion:'no-preference'});
 const page=await context.newPage(),epoch=Date.now();page.on('pageerror',e=>receipts.errors.push(e.message));
 await page.goto('http://127.0.0.1:1420/');await page.waitForFunction(()=>window.__ARCADIA_RENDER__?.assets.some(a=>a.asset==='alpha-final-plaza-v3'),null,{timeout:60000});
 await page.evaluate(async()=>{const {actions}=await import('/src/core/store.ts');actions.settings({graphics:'HIGH'});});
 await page.addStyleTag({content:'.app>:not(.world-canvas){display:none!important}.world-labels{display:none!important}'});
 await page.evaluate(async()=>{const url=performance.getEntriesByType('resource').find(e=>e.name.includes('/@react-three_fiber.js')).name;const {controls}=(await import(url))._roots.get(document.querySelector('canvas')).store.getState();controls.minDistance=.5;controls.maxDistance=120;controls.minPolarAngle=0;controls.maxPolarAngle=Math.PI;});
 return {context,page,epoch};
}
async function finish(s,name,metadata){const video=s.page.video();await s.context.close();await video.saveAs(out+'/video/'+name+'.webm');receipts.clips.push({name,raw: 'video/'+name+'.webm',...metadata});await writeFile(out+'/capture.json',JSON.stringify(receipts,null,2));}
async function sample(page,follow){return page.evaluate(async follow=>{
 const url=performance.getEntriesByType('resource').find(e=>e.name.includes('/@react-three_fiber.js')).name;const {scene}=(await import(url))._roots.get(document.querySelector('canvas')).store.getState();
 const actor=scene.getObjectByName('Circulation-agent-1'),doors=[];scene.traverse(o=>{if(o.userData.openness)doors.push(o.userData);});
 if(follow&&actor){const [x,y,z]=actor.position.toArray();window.__ARCADIA_VISUAL_CAMERA__?.([x+3.6,y+3.4,z+5.3],[x,y+.9,z]);}
 return {time:actor?.userData.presentationTime,position:actor?.position.toArray(),segment:actor?.userData.segment,door:doors[0]?.openness?.[0],open:doors[0]?.proximityOpen?.[0]};
},follow);}
try{
 let s=await start();await s.page.waitForTimeout(700);let first=await sample(s.page,true);assert.ok(Number.isFinite(first.time));const samples=[],clipStart=(Date.now()-s.epoch)/1000,wallStart=Date.now();let doorStart=null,doorEnd=null,opened=false,last=first;
 for(let n=0;n<650;n++){
  const p=await sample(s.page,true);const seconds=(Date.now()-s.epoch)/1000;samples.push({...p,videoSeconds:seconds});last=p;
  if(p.open&&!opened){opened=true;doorStart=seconds;await s.page.screenshot({path:out+'/screenshots/door-open.png'});}
  if(opened&&!p.open&&p.door<.025&&doorEnd===null){doorEnd=seconds;await s.page.screenshot({path:out+'/screenshots/door-closed.png'});}
  if(n===3)await s.page.screenshot({path:out+'/screenshots/agent-circulation.png'});
  if(p.time-first.time>=96.4)break;
  if(Date.now()-wallStart>160000)throw new Error('Full natural presentation cycle did not complete in 160s');
  await s.page.waitForTimeout(250);
 }
 assert.ok(last.time-first.time>=96.4);assert.ok(doorStart!==null&&doorEnd!==null);assert.deepEqual([...new Set(samples.map(p=>p.segment))].sort(),[0,1,2,3]);
 await finish(s,'agent-full-route',{clipStart,clipEnd:(Date.now()-s.epoch)/1000,presentationElapsed:last.time-first.time,segments:[0,1,2,3],doorStart,doorEnd,samples,scope:'One complete natural cycle; camera follows only. No clock/position manipulation.'});
 console.log('Natural Agent cycle and doors captured');

 s=await start();await s.page.evaluate(async()=>{const {actions}=await import('/src/core/store.ts');actions.focusRoom('room-2');actions.enterRoom();});await s.page.waitForTimeout(1700);
 await s.page.evaluate(()=>window.__ARCADIA_VISUAL_CAMERA__?.([-11.9,2.5,7.4],[-11.6,.95,3.7]));await s.page.waitForTimeout(500);const armStart=(Date.now()-s.epoch)/1000;
 async function arm(){return s.page.evaluate(async()=>{const url=performance.getEntriesByType('resource').find(e=>e.name.includes('/@react-three_fiber.js')).name;const {scene}=(await import(url))._roots.get(document.querySelector('canvas')).store.getState();const interior=scene.getObjectByName('WorkshopInterior'),nodes=[];interior?.traverse(o=>{if(o.isMesh||/arm|repair/i.test(o.name))nodes.push({name:o.name,matrix:o.matrix.toArray()});});return nodes;});}
 const before=await arm();await s.page.screenshot({path:out+'/screenshots/workshop-arm.png'});await s.page.waitForTimeout(8000);const after=await arm();
 assert.ok(before.length>0);const moving=JSON.stringify(before)!==JSON.stringify(after);
 await finish(s,'workshop-arm-inspection',{clipStart:armStart,clipEnd:(Date.now()-s.epoch)/1000,moving,inspectedNodes:before.length,status:moving?'OBSERVED_TRANSFORM_MOTION':'PENDING_STATIC_ARM',scope:'Inspection of current actual asset. Static equipment is not reported as a working arm.'});console.log('Workshop arm inspection: '+(moving?'motion':'static'));

 s=await start();await s.page.evaluate(async()=>{const {actions}=await import('/src/core/store.ts');actions.supportEvent({id:'human-review-drone',botId:'support-drone',timestamp:new Date().toISOString(),presence:'WORKING',action:'PATROL',taskLabel:'Revisão visual local'});});await s.page.waitForTimeout(500);const droneStart=(Date.now()-s.epoch)/1000,poses=[];
 for(let i=0;i<65;i++){
  const p=await s.page.evaluate(async()=>{const url=performance.getEntriesByType('resource').find(e=>e.name.includes('/@react-three_fiber.js')).name;const {scene}=(await import(url))._roots.get(document.querySelector('canvas')).store.getState();const o=scene.getObjectByName('Support-support-drone'),v=o.position;window.__ARCADIA_VISUAL_CAMERA__?.([v.x+3.2,v.y+1.7,v.z+4.6],[v.x,v.y,v.z]);return {position:v.toArray(),time:o.userData.presentationTime};});poses.push(p);if(i===8)await s.page.screenshot({path:out+'/screenshots/drone-patrol.png'});await s.page.waitForTimeout(250);
 }
 assert.notDeepEqual(poses[0].position,poses.at(-1).position);await finish(s,'drone-hover-patrol',{clipStart:droneStart,clipEnd:(Date.now()-s.epoch)/1000,poses,scope:'Existing Core PATROL event in an isolated QA context; unchanged world route.'});console.log('Drone patrol captured');

 s=await start();const botStart=(Date.now()-s.epoch)/1000;
 for(const [id,actions] of [['support-git',['ANALYZE','PRESENT']],['support-maintenance',['INSPECT','REPAIR']],['support-drone',['SCAN','PATROL']],['support-mascot',['PLAY','GREET']]]){
  for(const action of actions){await s.page.evaluate(async({id,action})=>{const {actions}=await import('/src/core/store.ts');actions.supportEvent({id:'review-'+id+'-'+action,botId:id,timestamp:new Date().toISOString(),presence:action==='ANALYZE'?'THINKING':'WORKING',action,taskLabel:'Revisão visual / '+action});actions.navigate('agents',id);},{id,action});await s.page.waitForTimeout(2300);}
  await s.page.screenshot({path:out+'/screenshots/'+id+'-action.png'});
  await s.page.evaluate(async id=>{const {actions}=await import('/src/core/store.ts');actions.supportEvent({id:'review-'+id+'-success',botId:id,timestamp:new Date().toISOString(),presence:'SUCCESS',action:'PRESENT',taskLabel:'Revisão visual / confirmação'});},id);await s.page.waitForTimeout(1700);
 }
 await finish(s,'bots-actions-expressions',{clipStart:botStart,clipEnd:(Date.now()-s.epoch)/1000,scope:'Existing actions and Presence states through local adapter events. Bay previews, no real integrations.'});assert.deepEqual(receipts.errors,[]);console.log('Bot actions captured; human acceptance pending');
}catch(error){receipts.failure=String(error);await writeFile(out+'/capture.json',JSON.stringify(receipts,null,2));throw error;}finally{await browser.close();}
