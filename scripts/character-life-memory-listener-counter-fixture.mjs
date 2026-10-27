import {chromium} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const out='review/character-life-memory-command-2026-10-11/memory/listener-counter-fixture';await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'}),page=await browser.newPage(),cdp=await page.context().newCDPSession(page),samples=[];
try{
 await page.goto('about:blank');await cdp.send('HeapProfiler.collectGarbage');samples.push({stage:'baseline',dom:await cdp.send('Memory.getDOMCounters')});
 await page.evaluate(()=>{window.__counterButtons=Array.from({length:41},()=>{const b=document.createElement('button');b.onclick=()=>{};document.body.append(b);return b;});});samples.push({stage:'registered41',dom:await cdp.send('Memory.getDOMCounters')});
 await page.evaluate(()=>{for(const b of window.__counterButtons)b.onclick=null;});samples.push({stage:'removed41-before-gc',dom:await cdp.send('Memory.getDOMCounters')});
 let active=0;for(let i=0;i<41;i++){const obj=await cdp.send('Runtime.evaluate',{expression:'window.__counterButtons['+i+']',objectGroup:'counter-fixture'}),listeners=await cdp.send('DOMDebugger.getEventListeners',{objectId:obj.result.objectId});active+=listeners.listeners.length;}await cdp.send('Runtime.releaseObjectGroup',{objectGroup:'counter-fixture'});
 await cdp.send('HeapProfiler.collectGarbage');samples.push({stage:'removed41-after-gc',dom:await cdp.send('Memory.getDOMCounters')});
 const base=samples[0].dom.jsEventListeners;assert.equal(samples[1].dom.jsEventListeners-base,41);assert.equal(active,0);assert.equal(samples[2].dom.jsEventListeners-base,41,'Native wrapper lifetime differs from active registrations');assert.equal(samples[3].dom.jsEventListeners,base);
 await writeFile(out+'/result.json',JSON.stringify({passed:true,browser:await browser.version(),samples,actualActiveAfterRemove:active,scope:'Actual installed Chrome DOM handler wrappers; no Arcadia source, Core or quality mutation. Native count remains41 after removal with zero active handlers, returning to baseline at GC. This proves counter semantics, not identity of every transient object in the app.'},null,2));console.log(JSON.stringify({passed:true,samples,active}));
}catch(e){await writeFile(out+'/result.json',JSON.stringify({passed:false,samples,error:String(e)},null,2));throw e;}finally{await browser.close();}
