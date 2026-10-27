import {chromium} from '@playwright/test';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
const root='review/frontend-completion-2026-10-06',out=`${root}/iterations/draw-budget-diagnostic`;
await mkdir(out,{recursive:true});
const baseline=JSON.parse(await readFile(`${root}/performance/before/measurements.json`));
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-webgl','--enable-gpu']});
try {for(const id of ['room-1','room-4']){
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 await page.goto('http://127.0.0.1:1420');await page.getByTestId('tag-room-0').waitFor({timeout:60000});
 await page.getByRole('button',{name:'Configurações',exact:true}).click();await page.getByLabel('Qualidade gráfica').selectOption('PERFORMANCE');await page.getByRole('button',{name:'Início',exact:true}).click();await page.getByTestId(`tag-${id}`).click();await page.getByRole('button',{name:'Entrar na sala',exact:true}).click();
 await page.evaluate(c=>window.__ARCADIA_VISUAL_CAMERA__(c.eye,c.target),baseline.results.find(r=>r.roomId===id&&r.profile==='PERFORMANCE'&&r.trial===0).camera);await page.waitForTimeout(1500);
 const data=await page.evaluate(async()=>{
  const url=performance.getEntriesByType('resource').find(e=>e.name.includes('/@react-three_fiber.js')).name;
  const {scene,gl,camera}=(await import(url))._roots.get(document.querySelector('canvas')).store.getState();
  const rows=[];scene.traverse(o=>{if(!o.isMesh)return;const original=o.onBeforeRender;let calls=0;o.onBeforeRender=function(...args){calls++;original.apply(this,args);};rows.push({o,get calls(){return calls;},original});});
  const measure=async()=>{for(const row of rows)row.start=row.calls;await new Promise(r=>{let n=0;const f=()=>{if(++n===60)r();else requestAnimationFrame(f);};requestAnimationFrame(f);});return rows.filter(r=>r.calls>r.start).map(r=>({path:(()=>{const p=[];for(let o=r.o;o;o=o.parent)p.unshift(o.name||o.type);return p.join('/');})(),material:Array.isArray(r.o.material)?r.o.material.map(m=>m.name):r.o.material.name,calls:(r.calls-r.start)/60,transparent:r.o.material.transparent,doubleSided:r.o.material.side===2,instances:r.o.count??1})).sort((a,b)=>b.calls-a.calls);};
  const full=await measure();window.__ARCADIA_COMPLETION_QA__.setMask({population:false});const masked=await measure();
  rows.forEach(r=>r.o.onBeforeRender=r.original);return {full,masked,renderer:gl.info.render,camera:camera.position.toArray()};
 });await writeFile(`${out}/${id}.json`,JSON.stringify(data,null,2));console.log(JSON.stringify({id,full:data.full.reduce((s,r)=>s+r.calls,0),masked:data.masked.reduce((s,r)=>s+r.calls,0),rows:data.full}));await page.close();
}}finally{await browser.close();}
