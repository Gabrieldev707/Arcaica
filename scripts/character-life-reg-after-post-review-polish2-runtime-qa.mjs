import {chromium} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const index=process.argv.indexOf('--out'),out=index<0?'review/character-life-motion-2026-10-07/regressions/after-post-review/runtime':process.argv[index+1];await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-gpu']});
const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[],checks=[];
page.on('pageerror',e=>errors.push(e.message));
async function inspect(){return page.evaluate(async()=>{
 const url=performance.getEntriesByType('resource').find(e=>e.name.includes('/@react-three_fiber.js'))?.name;
 if(!url)return {};const {_roots}=await import(url);const root=_roots.get(document.querySelector('canvas'));if(!root)return {};const {scene}=root.store.getState();
 const doors=[];scene.traverse(o=>{if(o.userData.openness)doors.push(o.userData);});
 const display=scene.getObjectByName('DisplayMotion-room-2');
 return {ring:!!scene.getObjectByName('DroneScanProjection'),drone:scene.getObjectByName('SupportModel-DRONE')?.userData,doors,circulation:scene.getObjectByName('Circulation-agent-1')?.userData,displayTime:display?.userData.presentationTime,butterflies:scene.getObjectByName('PlazaButterflies')?.userData.presentationTime};
});}
try{
 await page.goto('http://127.0.0.1:1420/');await page.getByTestId('tag-room-0').waitFor({state:'attached',timeout:45000});
 for(let i=0;i<60;i++){if((await inspect()).drone)break;await page.waitForTimeout(500);}
 await page.evaluate(async()=>{const {actions}=await import('/src/core/store.ts');actions.supportEvent({id:'qa-patrol',botId:'support-drone',timestamp:new Date().toISOString(),presence:'WORKING',action:'PATROL',taskLabel:'QA local'});});
 await page.waitForTimeout(100);const first=await inspect();assert.equal(first.drone?.action,'PATROL','real Drone model must project the requested patrol');assert.equal(first.ring,false,'PATROL must not attach a scan ring to the Drone belly');checks.push('no floating patrol scan ring');
 const traversal=[];let opened=false,closed=false;
 for(let i=0;i<1200;i++){const s=await inspect();const leaf=s.doors[0];traversal.push({time:s.circulation?.presentationTime,open:leaf?.proximityOpen[0],amount:leaf?.openness[0]});if(leaf?.proximityOpen[0])opened=true;if(opened&&!leaf?.proximityOpen[0]&&leaf?.openness[0]<.025){closed=true;break;}await page.waitForTimeout(350);}
 assert.ok(opened&&closed,'real circulating Agent opens the door, crosses and lets it close');checks.push('natural rendered traversal opens and closes the airlock');
 await page.evaluate(async()=>{const {actions}=await import('/src/core/store.ts');actions.navigate('agents');});await page.waitForTimeout(1800);
 const hidden=await inspect();assert.ok(hidden.doors.every(d=>d.proximityOpen.every(o=>!o)),'invisible world inhabitants cannot keep doors open');checks.push('hidden habitat closes doors');
 await page.screenshot({path:`${out}/bay.png`});
 await page.evaluate(async()=>{const {actions}=await import('/src/core/store.ts');actions.focusRoom('room-2');actions.enterRoom();});await page.waitForTimeout(1700);const a=await inspect();let b=await inspect();for(let i=0;i<60&&!(b.displayTime>a.displayTime);i++){await page.waitForTimeout(500);b=await inspect();}assert.ok(b.displayTime>a.displayTime,'Actual decorative sweep resumes within its declared19s cadence');assert.equal(b.butterflies,undefined);checks.push('schematic screen animates; rejected butterflies are absent');
 await page.emulateMedia({reducedMotion:'reduce'});await page.waitForTimeout(350);const c=await inspect();await page.waitForTimeout(650);const d=await inspect();assert.equal(d.displayTime,c.displayTime);assert.equal(d.butterflies,c.butterflies);assert.equal(d.drone.presentationTime,c.drone.presentationTime);checks.push('reduced motion freezes screen, butterflies and Drone animation');
 assert.deepEqual(errors,[]);await writeFile(`${out}/qa.json`,JSON.stringify({passed:true,checks,errors,traversal},null,2));console.log(JSON.stringify({passed:true,checks}));
}catch(e){await writeFile(`${out}/failure.json`,JSON.stringify({error:String(e),checks,errors},null,2));throw e;}finally{await browser.close();}
