import {chromium,expect} from '@playwright/test';
import {writeFile} from 'node:fs/promises';
const root='review/alpha-refinement',checks=[],errors=[];
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
const page=await browser.newPage({viewport:{width:1440,height:900}});
page.on('pageerror',e=>errors.push(e.message));
async function state(){return page.evaluate(async()=>{const url=performance.getEntriesByType('resource').find(r=>r.name.includes('/@react-three_fiber.js')).name;const {camera,controls,scene}=(await import(url))._roots.get(document.querySelector('canvas')).store.getState();return {enabled:controls.enabled,distance:camera.position.distanceTo(controls.target),polar:controls.getPolarAngle(),min:controls.minDistance,max:controls.maxDistance,base:scene.getObjectByName('StudioSupportPreview')?.position.y};});}
try{
 await page.goto('http://127.0.0.1:1420/');await page.getByTestId('tag-room-0').waitFor();
 await page.evaluate(async()=>{const {actions}=await import('/src/core/store.ts');actions.navigate('agents','support-drone');});
 await expect(page.getByTestId('support-showcase')).toBeVisible();await expect.poll(async()=>(await state()).enabled,{timeout:15000}).toBe(true);
 expect((await state()).base).toBe(.73);
 for(const width of [1000,1920,1440]){
  await page.setViewportSize({width,height:900});await page.waitForTimeout(1600);const s=await state();expect(s.enabled).toBe(true);expect(s.distance).toBeLessThanOrEqual(7);expect(s.polar).toBeLessThanOrEqual(Math.PI/2.3);
 }
 checks.push('Auxiliary Drone resize retains orbit bounds and view calibration');
 await page.mouse.move(700,450);await page.mouse.wheel(0,-9000);await page.waitForTimeout(1200);let s=await state();expect(s.distance).toBeGreaterThanOrEqual(s.min-.01);
 await page.mouse.wheel(0,9000);await page.waitForTimeout(1200);s=await state();expect(s.distance).toBeLessThanOrEqual(s.max+.01);
 await page.mouse.down();await page.mouse.move(790,500,{steps:15});await page.mouse.up();await page.waitForTimeout(800);expect((await state()).enabled).toBe(true);
 checks.push('Extreme zoom and drag do not escape preview limits or lose selection');
 const frames=await page.evaluate(()=>new Promise(resolve=>{const times=[];let last;function tick(t){if(last!==undefined)times.push(t-last);last=t;if(times.length<300)requestAnimationFrame(tick);else resolve(times);}requestAnimationFrame(tick);}));
 expect(errors).toEqual([]);await writeFile(root+'/checks/support-preview.json',JSON.stringify({passed:true,checks,errors,resolution:[1440,900],samples:frames.length,meanFps:1000/(frames.reduce((a,b)=>a+b)/frames.length),scope:'Auxiliary Drone preview after camera-only adjustment; default user graphics, no automatic fallback'},null,2));
 console.log('Auxiliary preview resize/zoom: PASS');
}finally{await browser.close();}
