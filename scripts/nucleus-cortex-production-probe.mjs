import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {writeFileSync,readFileSync,readdirSync} from 'node:fs';
const browser=await chromium.connectOverCDP('http://127.0.0.1:9357');
const page=browser.contexts()[0].pages()[0];
const invoke=(command,args={})=>page.evaluate(({command,args})=>window.__TAURI_INTERNALS__.invoke(command,args),{command,args});
await page.goto('http://127.0.0.1:1420/');
assert.equal(await invoke('plugin:app|identifier'),'local.arcadia.cortexqa');
const reports=[];
async function inspect(label){
 await page.getByTestId('cortex-scene').waitFor();
 await page.waitForTimeout(1000);
 const result=await page.evaluate(()=>{
  const host=document.querySelector('.cortex-scene'),canvas=host.querySelector('canvas');
  const chain=[];for(let e=canvas;e&&chain.length<6;e=e.parentElement){const s=getComputedStyle(e),b=e.getBoundingClientRect();chain.push({tag:e.tagName,class:e.className,width:b.width,height:b.height,display:s.display,visibility:s.visibility,opacity:s.opacity,position:s.position,transform:s.transform})}
  return{chain,buffer:{width:canvas.width,height:canvas.height},breathing:host.dataset.breathing,focused:document.hasFocus(),visibility:document.visibilityState};
 });reports.push({label,...result});writeFileSync('review/nucleo-cortex-v1/production-render-probe.json',JSON.stringify(reports,null,2));console.log(label,result);
}
await page.getByRole('button',{name:'Núcleo',exact:true}).click();
await inspect('dev');
const assets=new Set(readdirSync('dist/assets'));
await page.route('**/assets/**',route=>{const name=new URL(route.request().url()).pathname.slice('/assets/'.length);if(!assets.has(name))return route.continue();return route.fulfill({body:readFileSync('dist/assets/'+name),contentType:name.endsWith('.css')?'text/css':'text/javascript'})});
await page.route('**/__qa-production.html',route=>route.fulfill({body:readFileSync('dist/index.html'),contentType:'text/html'}));
await page.goto('http://127.0.0.1:1420/__qa-production.html');
await page.getByRole('button',{name:'Núcleo',exact:true}).click();
await inspect('production');
writeFileSync('review/nucleo-cortex-v1/production-render-probe.json',JSON.stringify(reports,null,2));
console.log(JSON.stringify(reports,null,2));await browser.close();
