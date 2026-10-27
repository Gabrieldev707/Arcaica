import {chromium} from '@playwright/test';import {mkdir,writeFile} from 'node:fs/promises';import assert from 'node:assert/strict';
const root='review/room-decoration-2026-10-06',browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-gpu','--enable-webgl']});
await mkdir(`${root}/final`,{recursive:true});const report={visualStatus:'WAITING_FOR_GABRIEL_REVIEW',errors:[],externalRequests:[],screenshots:[],rooms:[]};
try{const page=await browser.newPage({viewport:{width:1920,height:1080}});page.on('pageerror',e=>report.errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith('http://127.0.0.1:1420'))report.externalRequests.push(r.url());});
await page.goto('http://127.0.0.1:1420/');await page.waitForFunction(()=>window.__ARCADIA_RENDER__?.assets.some(a=>a.asset==='room-command'),null,{timeout:60000});
await page.evaluate(async()=>{const {actions}=await import('/src/core/store.ts');actions.settings({graphics:'HIGH'});});
await page.waitForTimeout(1000);const thresholds=await page.evaluate(()=>window.__ARCADIA_RENDER__.assets.filter(a=>a.asset==='room-threshold'));
assert.equal(thresholds.length,5,'Missing five render-only room thresholds');
async function shot(name){await page.screenshot({path:`${root}/final/${name}.png`});report.screenshots.push({name,file:`final/${name}.png`,width:1920,height:1080,source:'Live app, HIGH, default camera unless detail'});}
await shot('panorama-overview');
for(let i=0;i<5;i++){
 await page.getByTestId(`tag-room-${i}`).click();await page.getByRole('button',{name:'Entrar na sala',exact:true}).click();await page.waitForTimeout(1800);await shot(`room-${i}-interior`);
 const data=await page.evaluate(()=>({camera:window.__ARCADIA_RENDER__.camera,assets:window.__ARCADIA_RENDER__.assets}));report.rooms.push({roomId:`room-${i}`,camera:data.camera});
 await page.getByRole('button',{name:'Voltar ao foco Esc'}).click();await page.getByRole('button',{name:'Voltar ao panorama Esc'}).click();await page.waitForTimeout(700);
}
assert.deepEqual(report.errors,[]);assert.deepEqual(report.externalRequests,[]);report.technicalPass=true;
}catch(e){report.failure=String(e);throw e;}finally{await writeFile(`${root}/regressions/visual-qa.json`,JSON.stringify(report,null,2));await browser.close();}
console.log({screenshots:report.screenshots.length,status:report.visualStatus});
