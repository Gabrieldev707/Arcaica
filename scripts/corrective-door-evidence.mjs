import {chromium} from '@playwright/test';
import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const out='review/corrective-visual/human-review',browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-gpu']});
const context=await browser.newContext({viewport:{width:1920,height:1080},recordVideo:{dir:out+'/raw-video',size:{width:1920,height:1080}}}),page=await context.newPage(),epoch=Date.now(),samples=[],errors=[];page.on('pageerror',e=>errors.push(e.message));
try{
 await page.goto('http://127.0.0.1:1420/');await page.waitForFunction(()=>window.__ARCADIA_RENDER__?.assets.some(a=>a.asset==='alpha-final-plaza-v3'),null,{timeout:60000});
 await page.evaluate(async()=>{const {actions}=await import('/src/core/store.ts');actions.settings({graphics:'HIGH'});});await page.addStyleTag({content:'.app>:not(.world-canvas){display:none!important}.world-labels{display:none!important}'});
 await page.evaluate(async()=>{const url=performance.getEntriesByType('resource').find(e=>e.name.includes('/@react-three_fiber.js')).name;const {controls}=(await import(url))._roots.get(document.querySelector('canvas')).store.getState();controls.minDistance=.5;controls.maxDistance=120;controls.minPolarAngle=0;controls.maxPolarAngle=Math.PI;window.__ARCADIA_VISUAL_CAMERA__?.([16.3,3.4,18.6],[13.62,1.2,15.53]);});
 let closedFirst=false,opened=false,clipStart=null,clipEnd=null;
 for(let i=0;i<600;i++){
  const p=await page.evaluate(async()=>{const url=performance.getEntriesByType('resource').find(e=>e.name.includes('/@react-three_fiber.js')).name;const {scene}=(await import(url))._roots.get(document.querySelector('canvas')).store.getState();let door;scene.traverse(o=>{if(o.userData.openness&&!door)door=o.userData;});return {open:door?.proximityOpen[0],amount:door?.openness[0],time:scene.getObjectByName('Circulation-agent-1')?.userData.presentationTime};});p.videoSeconds=(Date.now()-epoch)/1000;samples.push(p);
  if(!p.open&&p.amount<.025)closedFirst=true;
  if(closedFirst&&p.open&&!opened){opened=true;clipStart=p.videoSeconds-3;await page.waitForTimeout(400);await page.screenshot({path:out+'/screenshots/door-open.png'});}
  if(opened&&!p.open&&p.amount<.025){await page.screenshot({path:out+'/screenshots/door-closed.png'});await page.waitForTimeout(2000);clipEnd=(Date.now()-epoch)/1000;break;}
  await page.waitForTimeout(250);
 }
 assert.ok(closedFirst&&opened&&clipEnd!==null,'Natural CLOSED→OPEN→CLOSED must be recorded');assert.deepEqual(errors,[]);
 const video=page.video();await context.close();await video.saveAs(out+'/video/door-open-close.webm');const capture=JSON.parse(await readFile(out+'/capture.json','utf8'));capture.clips.push({name:'door-open-close',raw:'video/door-open-close.webm',clipStart,clipEnd,samples,scope:'Fixed inspection camera; continuous CLOSED→OPEN→CLOSED after natural Agent passage. No clock/pose changes.'});await writeFile(out+'/capture.json',JSON.stringify(capture,null,2));console.log('Dedicated natural CLOSED→OPEN→CLOSED captured');
}finally{await browser.close();}
