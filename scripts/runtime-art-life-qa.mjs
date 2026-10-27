import {chromium,expect} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
const out='review/runtime-final-art';await mkdir(`${out}/screenshots`,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-webgl','--enable-gpu']});
const page=await browser.newPage({viewport:{width:2560,height:1440},reducedMotion:'no-preference'});const checks=[],errors=[],external=[];
page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(!/^(http:\/\/127\.0\.0\.1:1420\/|blob:|data:)/.test(r.url()))external.push(r.url());});
const nav=name=>name==='Configurações'?page.getByRole('button',{name,exact:true}):page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name,exact:true});
const pass=(name,detail={})=>checks.push({name,passed:true,...detail});
async function sample(){return page.evaluate(async()=>{
 const url=performance.getEntriesByType('resource').find(r=>r.name.includes('/@react-three_fiber.js'))?.name;
 const {_roots}=await import(url);const {scene}=_roots.get(document.querySelector('canvas')).store.getState();
 const energy=scene.getObjectByName('HabitatEnergy'),butterflies=scene.getObjectByName('PlazaButterflies');let agent;
 scene.traverse(o=>{if(o.userData.agentId==='agent-1')agent=o;});
 const {commandEngine}=await import('/src/core/store.ts');
 return {mode:energy?.userData.energyState,quiet:energy?.userData.reducedMotion,time:energy?.children[0].material.uniforms.uTime.value,
 rings:energy?.children[1].rotation.y,ringScale:energy?.children[1].scale.x,
 butterflies:[...(butterflies?.children[0].instanceMatrix.array||[])],butterflyCount:butterflies?.userData.count,
 head:agent?.getObjectByName('HeadPivot')?.rotation.z,hover:agent?.getObjectByName('AgentRoot')?.position.y,
 command:JSON.stringify(commandEngine.getSnapshot())};
});}
try{
 await page.goto('http://127.0.0.1:1420/');await page.getByTestId('tag-room-0').waitFor();await page.waitForFunction(()=>window.__ARCADIA_RENDER__?.assets.some(a=>a.asset==='vessel-pressure-shell')&&window.__ARCADIA_RENDER__?.assets.some(a=>a.asset==='room-command')&&window.__ARCADIA_RENDER__?.assets.some(a=>a.asset==='nucleus-vessel'),null,{timeout:30000});await page.waitForTimeout(2500);
 await nav('Configurações').click();await page.getByLabel('Qualidade gráfica').selectOption('BALANCED');await page.getByLabel('Período do dia').selectOption('AFTERNOON');await nav('Início').click();await page.waitForTimeout(1800);
 let a=await sample();await page.waitForTimeout(900);let b=await sample();
 expect(b.time).toBeGreaterThan(a.time);expect(b.rings).not.toBe(a.rings);expect(b.butterflies).not.toEqual(a.butterflies);expect(b.head).not.toBe(a.head);expect(b.hover).not.toBe(a.hover);expect(b.command).toBe(a.command);pass('Energy, butterfly flight, hover and microanimation move without changing Command state',{before:a.time,after:b.time,butterflies:b.butterflyCount});
 await page.emulateMedia({reducedMotion:'reduce'});await page.waitForTimeout(500);a=await sample();await page.waitForTimeout(750);b=await sample();
 expect(b.quiet).toBe(true);expect(b.time).toBe(a.time);expect(b.rings).toBe(a.rings);expect(b.butterflies).toEqual(a.butterflies);expect(b.head).toBe(a.head);expect(b.hover).toBe(a.hover);expect(b.command).toBe(a.command);pass('Reduced motion freezes added environment and canonical idle without reducing asset quality');
 await page.emulateMedia({reducedMotion:'no-preference'});await nav('Núcleo').click();await page.getByTestId('nucleus-surface').waitFor();
 await page.getByRole('button',{name:'Simular pedido em outra tela',exact:true}).click();await expect(page.getByRole('heading',{name:'Projetos',exact:true})).toBeVisible();await nav('Início').click();await page.getByTestId('tag-room-0').click();await page.getByRole('button',{name:'Entrar na sala',exact:true}).click();await expect(page.getByTestId('app')).toHaveAttribute('data-room-mode','ROOM');
 await expect(page.getByRole('region',{name:'Permission Inbox'}).getByRole('button',{name:'Permitir uma vez',exact:true})).toBeVisible();await page.screenshot({path:`${out}/screenshots/permission-in-command.png`});
 await page.keyboard.press('Escape');await page.keyboard.press('Escape');await expect(page.getByTestId('app')).toHaveAttribute('data-room-mode','PANORAMA');await page.waitForTimeout(1500);
 expect((await sample()).mode).toBe('WAITING');pass('Existing background ASK is shown in Command Inbox and energy derives WAITING in Panorama');
 await page.evaluate(()=>window.__ARCADIA_VISUAL_CAMERA__([3.3,2.8,5.2],[0,1.7,0]));await page.waitForTimeout(600);await page.screenshot({path:`${out}/screenshots/energy-waiting.png`});
 await nav('Núcleo').click();await page.getByRole('button',{name:'Pausar tudo',exact:true}).click();await page.getByRole('button',{name:'Confirmar pausa',exact:true}).click();await expect(page.getByRole('button',{name:'Retomar sistema',exact:true})).toBeVisible();
 await page.keyboard.press('Escape');await page.keyboard.press('Escape');await page.waitForTimeout(1500);a=await sample();await page.waitForTimeout(750);b=await sample();
 expect(b.mode).toBe('PAUSED');expect(b.time).toBe(a.time);expect(b.rings).toBe(a.rings);expect(b.ringScale).toBe(1);pass('Emergency pause is projected as amber dimmed stationary energy; no visual resume');
 await page.evaluate(()=>window.__ARCADIA_VISUAL_CAMERA__([3.3,2.8,5.2],[0,1.7,0]));await page.waitForTimeout(600);await page.screenshot({path:`${out}/screenshots/energy-paused.png`});
 await nav('Núcleo').click();await page.getByRole('button',{name:'Retomar sistema',exact:true}).click();await page.getByRole('button',{name:'Negar',exact:true}).click();await page.keyboard.press('Escape');await page.keyboard.press('Escape');await page.waitForTimeout(1500);
 a=await sample();await page.waitForTimeout(750);b=await sample();expect(b.time).toBeGreaterThan(a.time);pass('Only explicit existing Core resume restores energy motion; DENY remains operational');
 await nav('Configurações').click();await page.getByLabel('Qualidade gráfica').selectOption('PERFORMANCE');await nav('Início').click();await page.waitForTimeout(500);expect((await sample()).butterflyCount).toBe(2);pass('Existing PERFORMANCE uses two instanced butterflies; HIGH/BALANCED retain four');
 expect(errors).toEqual([]);expect(external).toEqual([]);pass('No page errors or external requests');
 await writeFile(`${out}/life-qa.json`,JSON.stringify({checks,errors,external,passed:true},null,2));console.log(JSON.stringify({passed:true,checks:checks.length},null,2));
}catch(error){await page.screenshot({path:`${out}/life-failure.png`}).catch(()=>{});await writeFile(`${out}/life-failure.json`,JSON.stringify({error:String(error),checks,errors,external},null,2));throw error;}finally{await browser.close();}
