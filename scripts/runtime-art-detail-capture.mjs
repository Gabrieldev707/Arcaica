import {chromium,expect} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
const out='review/runtime-final-art';await mkdir(`${out}/motion`,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-webgl','--enable-gpu']});
const context=await browser.newContext({viewport:{width:2560,height:1440},reducedMotion:'no-preference',recordVideo:{dir:`${out}/motion`,size:{width:1280,height:720}}});const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
try{
 await page.goto('http://127.0.0.1:1420/');await page.getByTestId('tag-room-0').waitFor();await page.waitForFunction(()=>window.__ARCADIA_RENDER__?.assets.some(a=>a.asset==='vessel-pressure-shell')&&window.__ARCADIA_RENDER__?.assets.some(a=>a.asset==='room-command')&&window.__ARCADIA_RENDER__?.assets.some(a=>a.asset==='nucleus-vessel'),null,{timeout:30000});await page.waitForTimeout(2200);
 await page.getByRole('button',{name:'Configurações',exact:true}).click();await page.getByLabel('Qualidade gráfica').selectOption('HIGH');await page.getByLabel('Período do dia').selectOption('AFTERNOON');
 await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Início',exact:true}).click();await page.waitForTimeout(2200);
 await page.evaluate(()=>window.__ARCADIA_VISUAL_CAMERA__([3.3,2.8,5.2],[0,1.7,0]));await page.waitForTimeout(2200);await page.mouse.move(2500,50);await page.screenshot({path:`${out}/screenshots/butterflies-active.png`});
 await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Núcleo',exact:true}).click();await page.getByTestId('nucleus-surface').waitFor();await page.waitForTimeout(2200);
 const detail=await page.evaluate(async()=>{
  const fiberUrl=performance.getEntriesByType('resource').find(r=>r.name.includes('/@react-three_fiber.js')).name;const {_roots}=await import(fiberUrl);const state=_roots.get(document.querySelector('canvas')).store.getState();let agent;
  state.scene.traverse(o=>{if(o.userData.agentId==='agent-1')agent=o;});
  // Agent bounds from the real scene; the existing dev camera hook is view-only.
  const threeUrl=performance.getEntriesByType('resource').find(r=>/\/three\.js/.test(r.name))?.name;const {Box3,Vector3}=await import(threeUrl||'/node_modules/.vite/deps/three.js');
  const center=new Box3().setFromObject(agent).getCenter(new Vector3());const target=center.toArray();const eye=center.clone().add(new Vector3(.33,.32,1.72)).toArray();window.__ARCADIA_VISUAL_CAMERA__(eye,target);return {target,eye,agentId:'agent-1'};
 });
 await page.waitForTimeout(2600);await page.screenshot({path:`${out}/screenshots/agent-idle-close.png`});expect(errors).toEqual([]);
 await writeFile(`${out}/detail-qa.json`,JSON.stringify({detail,errors,preset:'HIGH',size:[2560,1440],videoSize:[1280,720],passed:true},null,2));
}finally{await context.close();await page.video()?.saveAs(`${out}/motion/habitat-life.webm`);await browser.close();}
