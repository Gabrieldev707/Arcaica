import {chromium} from '@playwright/test';
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'}),page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
try{
 await page.goto('http://127.0.0.1:1420/review/corrective-visual/comparison.html');
 const cases=await page.locator('#scene option').evaluateAll(options=>options.map(o=>o.value));
 for(const id of cases){await page.selectOption('#scene',id);await page.waitForFunction(()=>['before','after'].every(id=>{const i=document.getElementById(id);return i.complete&&i.naturalWidth>0;}));}
 await page.selectOption('#scene','agent-bay');await page.click('#mode');assert.equal(await page.locator('#pair').isVisible(),false);assert.equal(await page.locator('#overlay').isVisible(),true);await page.locator('#range').evaluate(el=>{el.value='72';el.dispatchEvent(new Event('input',{bubbles:true}));});assert.match(await page.locator('#divider').getAttribute('style'),/72%/);await page.click('#mode');assert.equal(await page.locator('#pair').isVisible(),true);
 for(const v of await page.locator('video').all()){await v.evaluate(v=>{v.load();});await v.evaluate(v=>new Promise((resolve,reject)=>{if(v.readyState>=1){resolve();return;}v.onloadedmetadata=resolve;v.onerror=()=>reject(new Error('Video metadata unavailable'));}));assert.ok(await v.evaluate(v=>v.duration>0&&v.videoWidth>0));}
 assert.deepEqual(errors,[]);await page.screenshot({path:'review/corrective-visual/comparison-qa.png'});await writeFile('review/corrective-visual/comparison-qa.json',JSON.stringify({passed:true,cases:cases.length,videos:await page.locator('video').count(),checks:['before/after images all loaded','comparison modes and slider','three videos metadata playable','no page errors'],errors},null,2));console.log('Comparison artifact PASS');
}finally{await browser.close();}
