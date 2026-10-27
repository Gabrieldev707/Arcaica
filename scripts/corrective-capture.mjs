import {chromium} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const option=(n,d)=>process.argv.includes('--'+n)?process.argv[process.argv.indexOf('--'+n)+1]:d;
const out=option('out','review/corrective-visual/before');
await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-gpu','--enable-webgl']});
const page=await browser.newPage({viewport:{width:1920,height:1080}}),errors=[],captures=[];
page.on('pageerror',e=>errors.push(e.message));
page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
async function state(){return page.evaluate(async()=>{const {getArcadiaSnapshot}=await import('/src/core/store.ts');return getArcadiaSnapshot();});}
async function action(method,...args){await page.evaluate(async({method,args})=>{const {actions}=await import('/src/core/store.ts');actions[method](...args);},{method,args});}
async function capture(name){await page.waitForTimeout(1700);await page.screenshot({path:`${out}/${name}.png`});captures.push(name);}
try{
 await page.goto('http://127.0.0.1:1420/');await page.getByTestId('tag-room-0').waitFor({state:'attached',timeout:45000});
 await action('settings',{graphics:'HIGH'});await action('navigate','home');
 await page.waitForFunction(()=>window.__ARCADIA_RENDER__?.assets.some(a=>a.asset==='alpha-final-plaza-v3'),null,{timeout:60000});await capture('panorama');
 const snapshot=await state();
 for(const room of snapshot.core.rooms){await action('focusRoom',room.id);await capture(`${room.id}-focus`);await action('enterRoom');await capture(`${room.id}-interior`);}
 await action('navigate','agents');await capture('agent-bay');
 for(const bot of snapshot.core.supportBots){await action('navigate','agents',bot.id);await capture(bot.id);}
 assert.deepEqual(errors,[]);
 await writeFile(`${out}/capture-index.json`,JSON.stringify({viewport:[1920,1080],profile:'HIGH',captures,errors,coreRooms:snapshot.core.rooms.map(r=>({id:r.id,template:r.template,position:r.position}))},null,2));
 console.log(JSON.stringify({out,captures:captures.length,errors}));
}finally{await browser.close();}
