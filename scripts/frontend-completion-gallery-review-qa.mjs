import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
const root='review/frontend-completion-2026-10-06',errors=[],cases=[];
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
try{
 const page=await browser.newPage();page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`);});
 for(const width of [1440,390]){
  await page.setViewportSize({width,height:900});await page.goto(`http://127.0.0.1:1420/${root}/comparison.html`);
  await page.getByText('VISUAL STATUS: WAITING_FOR_GABRIEL_REVIEW',{exact:true}).waitFor();
  const images=page.locator('img');for(let i=0;i<await images.count();i++){await images.nth(i).evaluate(n=>{n.loading='eager';});}
  await page.waitForFunction(()=>[...document.images].every(n=>n.complete&&n.naturalWidth>0));
  const videos=page.locator('video');for(let i=0;i<await videos.count();i++)await videos.nth(i).evaluate(n=>{n.preload='metadata';n.load();});
  await page.waitForFunction(()=>[...document.querySelectorAll('video')].every(n=>n.readyState>=1&&Number.isFinite(n.duration)&&n.duration>0));
  const actual=await page.evaluate(()=>({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,images:[...document.images].map(n=>({src:n.getAttribute('src'),width:n.naturalWidth,height:n.naturalHeight})),videos:[...document.querySelectorAll('video')].map(n=>({src:n.getAttribute('src'),duration:n.duration,width:n.videoWidth,height:n.videoHeight})),pending:document.body.innerText.includes('T14 permanece aberta')}));
  assert.ok(actual.scrollWidth<=actual.width+1,'Gallery must fit viewport');assert.ok(actual.pending);assert.equal(actual.videos.length,7);assert.ok(actual.images.length>=50);
  cases.push(actual);
 }
 assert.deepEqual(errors,[]);await writeFile(`${root}/gallery-browser-qa.json`,JSON.stringify({passed:true,cases,errors,scope:'Actual browser image decode/video metadata and responsive gallery. Does not assert visual approval or runtime performance.'},null,2));console.log(JSON.stringify({passed:true,viewports:cases.map(c=>c.width),images:cases[0].images.length,videos:cases[0].videos.length}));
}finally{await browser.close();}
