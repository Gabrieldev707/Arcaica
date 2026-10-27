import {chromium,expect} from '@playwright/test';
import {mkdir,writeFile,copyFile} from 'node:fs/promises';
const out=process.env.ARCADIA_REVIEW_OUT||'review/checkpoint-visual';await mkdir(`${out}/screenshots`,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-webgl','--enable-gpu']});
const page=await browser.newPage({viewport:{width:2560,height:1440},reducedMotion:'reduce'});page.setDefaultTimeout(60000);
const errors=[],external=[],shots=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(!/^(http:\/\/127\.0\.0\.1:1420\/|data:|blob:)/.test(r.url()))external.push(r.url());});
async function shot(name){await page.waitForTimeout(2000);await page.screenshot({path:`${out}/screenshots/${name}.png`});shots.push({name,renderer:await page.evaluate(()=>window.__ARCADIA_RENDER__)});}
async function camera(eye,target){await page.evaluate(({eye,target})=>window.__ARCADIA_VISUAL_CAMERA__(eye,target),{eye,target});}
try{
 await page.goto('http://127.0.0.1:1420/');await page.getByTestId('tag-room-0').waitFor();await page.waitForFunction(()=>window.__ARCADIA_RENDER__?.assets.some(a=>a.asset==='vessel-habitat'));
 await page.getByRole('button',{name:'Configurações',exact:true}).click();await page.getByLabel('Qualidade gráfica').selectOption('HIGH');await page.getByRole('button',{name:'Início',exact:true}).click();await shot('panorama-2560');
 await camera([7,5.7,10],[0,1.35,0]);await shot('plaza-2560');
 await page.getByTestId('tag-room-0').click();await shot('focus-2560');await page.getByRole('button',{name:'Entrar na sala',exact:true}).click();await shot('command-2560');
 await camera([-6,3.0,3.7],[-6,1.35,-3.4]);await shot('command-front-2560');
 await camera([-3.25,2.25,.72],[-5.3,1.1,-3.65]);await shot('command-materials-2560');
 await page.getByLabel('Observar agente').selectOption('agent-1');await camera([-4.9,1.18,-.92],[-4.28,.87,-1.8]);await shot('agent-idle-2560');
 const agent=await page.evaluate(()=>window.__ARCADIA_RENDER__.assets.find(a=>a.agentId==='agent-1'));expect(agent.visibleFace).toBe(true);
 await page.emulateMedia({reducedMotion:'no-preference'});await page.waitForTimeout(1200);const first=await page.evaluate(()=>window.__ARCADIA_RENDER__.assets.find(a=>a.agentId==='agent-1').hoverPosition[1]);await page.waitForFunction(y=>Math.abs(window.__ARCADIA_RENDER__?.assets.find(a=>a.agentId==='agent-1')?.hoverPosition[1]-y)>.0001,first);await shot('agent-idle-motion-2560');
 await page.getByLabel('Observar agente').selectOption('agent-0');await camera([-5.25,1.30,.12],[-5.8,.97,-1.05]);await shot('agent-working-2560');
 await page.keyboard.press('Escape');await page.keyboard.press('Escape');await expect(page.getByTestId('app')).toHaveAttribute('data-room-mode','PANORAMA');await shot('panorama-return-2560');
 expect(errors).toEqual([]);expect(external).toEqual([]);await writeFile(`${out}/browser-qa.json`,JSON.stringify({viewport:'2560x1440',preset:'HIGH',shots,errors,external,inspection:'Dev-only camera framing; actual app renderer and approved UI. No Core writes.'},null,2));
 await copyFile('review/visual-pass/assets-qa.json',`${out}/assets-qa.json`);console.log(JSON.stringify({screenshots:shots.length,errors,external}));
}catch(error){await page.screenshot({path:`${out}/failure.png`});throw error;}finally{await browser.close();}
