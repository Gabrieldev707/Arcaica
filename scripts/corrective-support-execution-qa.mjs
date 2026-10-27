import {chromium,expect} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
const root='review/corrective-visual/regressions/support-execution';await mkdir(root,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'}),page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
try{
 await page.goto('http://127.0.0.1:1420/');await page.waitForFunction(()=>window.__ARCADIA_RENDER__?.assets.some(a=>a.asset==='room-command'),null,{timeout:60000});
 await page.evaluate(async()=>{const {commandEngine,actions}=await import('/src/core/store.ts');await commandEngine.interpret({kind:'ACT',text:'Git Bot: publicação simulada de QA',projectId:'project-0',capability:'github.publish',executionAdapter:'local-simulator',contextRefs:['support:support-git']});commandEngine.startPreview();actions.navigate('agents','support-git');});
 const state=()=>page.evaluate(async()=>{const s=(await import('/src/core/store.ts')).getArcadiaSnapshot();return {bot:s.core.supportBots[0],run:s.command.runs[0],permissions:s.command.permissions,notifications:s.core.notifications};});
 await expect.poll(async()=>(await state()).bot.presence,{timeout:15000}).toBe('WAITING');
 await page.evaluate(async()=>{const {commandEngine}=await import('/src/core/store.ts');commandEngine.decidePermission(commandEngine.getSnapshot().permissions.find(p=>p.status==='PENDING').id,'DENY');});
 await expect.poll(async()=>(await state()).bot.presence,{timeout:10000}).toBe('BLOCKED');
 const denied=await state();expect(denied.run.blockedReason).toBe('DENIED');expect(denied.bot.interrupted.reason).toBe('BLOCKED');expect(denied.bot.interrupted.message).toMatch(/permissão/);expect(denied.notifications[0].title).toContain('Git Bot');await page.screenshot({path:root+'/git-denied.png'});
 // Emergency pause must freeze actual World transforms and model presentation clocks.
 await page.evaluate(async()=>{await (await import('/src/core/store.ts')).commandEngine.emergencyPause();});await page.waitForTimeout(500);
 const pose=()=>page.evaluate(async()=>{const url=performance.getEntriesByType('resource').find(r=>r.name.includes('/@react-three_fiber.js')).name;const {scene}=(await import(url))._roots.get(document.querySelector('canvas')).store.getState();const result=[];scene.getObjectByName('SupportPopulation').traverse(o=>{if(o.userData.supportCharacter||o.name.startsWith('SupportModel-'))result.push({name:o.name,position:o.position.toArray(),rotation:o.rotation.toArray(),time:o.userData.presentationTime});});return result;});
 const frozen=await pose();await page.waitForTimeout(1200);expect(await pose()).toEqual(frozen);expect(errors).toEqual([]);await writeFile(root+'/qa.json',JSON.stringify({passed:true,checks:['DENY reaches the same Git Bot as BLOCKED; no action resumes','Important block has character, reason and next attention','Emergency pause freezes actual support transforms and presentation clocks'],errors},null,2));console.log('Support denial and emergency: PASS');
}catch(error){await writeFile(root+'/failure.json',JSON.stringify({error:String(error),errors},null,2));throw error;}finally{await browser.close();}
