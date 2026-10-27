import {chromium,expect} from '@playwright/test';
import {writeFile} from 'node:fs/promises';
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-webgl','--enable-gpu']});
const page=await browser.newPage({viewport:{width:2560,height:1440},reducedMotion:'reduce'});const checks=[],errors=[],external=[];
page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});page.on('request',r=>{if(!/^(http:\/\/127\.0\.0\.1:1420\/|blob:|data:)/.test(r.url()))external.push(r.url());});
async function inspect(){return page.evaluate(async()=>{
 const url=performance.getEntriesByType('resource').find(r=>r.name.includes('/@react-three_fiber.js')).name;const {_roots}=await import(url);const {scene,gl}=_roots.get(document.querySelector('canvas')).store.getState();
 const {commandEngine}=await import('/src/core/store.ts');const plants=[];scene.getObjectByName('GalleryBotanicals')?.traverse(o=>{if(o.isInstancedMesh)plants.push({count:o.count,positions:Array.from({length:o.count},(_,i)=>Math.hypot(o.instanceMatrix.array[i*16+12],o.instanceMatrix.array[i*16+14]))});});
 const shell=scene.getObjectByName('HabitatBoundaryShell');return {plants,boundaryRadius:shell?.userData.boundaryRadius,frontVisible:scene.getObjectByName('DomeFront')?.visible,command:JSON.stringify(commandEngine.getSnapshot()),profile:window.__ARCADIA_ART__,geometries:gl.info.memory.geometries,textures:gl.info.memory.textures};
 });}
try{
 await page.goto('http://127.0.0.1:1420/');await page.getByTestId('tag-room-0').waitFor();await expect.poll(async()=>(await inspect()).boundaryRadius,{timeout:30000}).toBe(18.1);await page.waitForTimeout(1500);const initial=await inspect();expect(initial.boundaryRadius).toBe(18.1);expect(initial.frontVisible).toBe(true);checks.push({name:'Pressure shell encloses the full outer Nave boundary (36.2 m); not just its central plaza',passed:true});
 const samples=[];for(const profile of ['HIGH','BALANCED','PERFORMANCE','HIGH','BALANCED','PERFORMANCE','HIGH']){
  await page.getByRole('button',{name:'Configurações',exact:true}).click();await page.getByLabel('Qualidade gráfica').selectOption(profile);await page.getByRole('button',{name:'Início',exact:true}).click();await page.waitForTimeout(1300);const state=await inspect();
  expect(state.profile.profile).toBe(profile);expect(state.profile.ao).toBe(profile!=='PERFORMANCE');expect(state.command).toBe(initial.command);expect(state.plants.length).toBeGreaterThan(0);
  for(const mesh of state.plants){expect(mesh.count).toBe(12);expect(mesh.positions.every(r=>r>14.8&&r<15.1)).toBe(true);}samples.push({profile,geometries:state.geometries,textures:state.textures});
  if(samples.length<=3)await page.screenshot({path:`review/runtime-final-art/screenshots/profile-${profile.toLowerCase()}.png`});
 }
 await writeFile('review/runtime-final-art/profile-resources.json',JSON.stringify(samples,null,2));const high=samples.filter(s=>s.profile==='HIGH');expect(high.at(-1).geometries).toBeLessThanOrEqual(high[0].geometries+2);expect(high.at(-1).textures).toBeLessThanOrEqual(high[0].textures+1);
 checks.push({name:'Seven profile transitions retain plant instance transforms, reuse/dispose GPU resources, and leave Command state unchanged',passed:true,samples});
 await page.getByTestId('tag-room-0').click();await page.getByTestId('room-drawer').waitFor();await page.waitForTimeout(1000);expect((await inspect()).frontVisible).toBe(false);await page.screenshot({path:'review/runtime-final-art/screenshots/focus.png'});
 await page.getByRole('button',{name:'Entrar na sala',exact:true}).click();await expect(page.getByTestId('app')).toHaveAttribute('data-room-mode','ROOM');await page.waitForTimeout(1300);await page.screenshot({path:'review/runtime-final-art/screenshots/room.png'});expect((await inspect()).command).toBe(initial.command);
 await page.keyboard.press('Escape');await page.keyboard.press('Escape');await expect(page.getByTestId('app')).toHaveAttribute('data-room-mode','PANORAMA');expect((await inspect()).frontVisible).toBe(true);checks.push({name:'Front cutaway follows existing Focus/Room/Back, preserving execution and selection',passed:true});
 expect(errors).toEqual([]);expect(external).toEqual([]);await writeFile('review/runtime-final-art/runtime-contract-qa.json',JSON.stringify({checks,errors,external,passed:true},null,2));
}finally{await browser.close();}
