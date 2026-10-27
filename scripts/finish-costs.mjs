import {chromium,expect} from '@playwright/test';
import {writeFile} from 'node:fs/promises';
const out='review/alpha-finish';const results=[];
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-webgl','--enable-gpu']});
const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'no-preference'});const errors=[];
page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
try{
 await page.goto('http://127.0.0.1:1420/');await page.getByTestId('tag-room-0').waitFor();await page.waitForFunction(()=>window.__ARCADIA_RENDER__?.assets.some(a=>a.asset==='vessel-pressure-shell')&&window.__ARCADIA_RENDER__?.assets.some(a=>a.asset==='room-command')&&window.__ARCADIA_RENDER__?.assets.some(a=>a.asset==='nucleus-vessel'),null,{timeout:30000});
 await page.getByRole('button',{name:'Configurações',exact:true}).click();await page.getByLabel('Qualidade gráfica').selectOption('HIGH');await page.getByRole('button',{name:'Início',exact:true}).click();await page.waitForTimeout(3500);
 for(const effect of ['FULL','GLASS','SHADOWS','AO','BLOOM','ENVIRONMENT','VEGETATION','SHADERS','PARTICLES','PROPULSION','ANIMATION','REFLECTIONS','FULL_REPEAT']){
  if(effect==='ANIMATION')await page.emulateMedia({reducedMotion:'reduce'});const result=await page.evaluate(async effect=>{
   const url=performance.getEntriesByType('resource').find(r=>r.name.includes('/@react-three_fiber.js')).name;
   const {_roots}=await import(url);const {scene,gl}=_roots.get(document.querySelector('canvas')).store.getState();const pipe=window.__ARCADIA_ART_EFFECTS__;
   const {commandEngine}=await import('/src/core/store.ts');const coreBefore=JSON.stringify(commandEngine.getSnapshot());
   const previous=[];const change=(o,k,v)=>{const old=o[k];previous.push(()=>{o[k]=old;});o[k]=v;};let hidden=0;
   if(effect==='AO')change(pipe.ao,'enabled',false);if(effect==='BLOOM')change(pipe.bloom,'enabled',false);
   if(effect==='SHADOWS'){change(gl.shadowMap,'enabled',false);gl.shadowMap.needsUpdate=true;}
   if(effect==='ENVIRONMENT')change(scene,'environment',null);
   scene.traverse(o=>{
    const names=(Array.isArray(o.material)?o.material:[o.material]).filter(Boolean).map(m=>m.name||'').join(' ');
    const hide=effect==='REFLECTIONS'&&o.material?.constructor?.name==='MeshReflectorMaterial'||effect==='PARTICLES'&&o.name==='NucleusParticles'||effect==='PROPULSION'&&o.name==='HoverWake'||effect==='GLASS'&&/Glass/.test(names)||effect==='VEGETATION'&&(/Leaf|Botanical|Stem/.test(names)||o.name==='GalleryBotanicals')||effect==='SHADERS'&&['HabitatEnergy','HoverWake','PlazaButterflies','AgentContact'].includes(o.name);
    if(hide&&o.visible){change(o,'visible',false);hidden++;}
   });
   try{
    for(let i=0;i<35;i++)await new Promise(requestAnimationFrame);
    const frames=[];let last;for(let i=0;i<181;i++){const t=await new Promise(requestAnimationFrame);if(last!==undefined)frames.push(t-last);last=t;}
    const sorted=[...frames].sort((a,b)=>a-b),mean=frames.reduce((a,b)=>a+b)/frames.length;
    return {effect,samples:frames.length,meanMs:mean,meanFps:1000/mean,p95Ms:sorted[171],hidden,commandUnchanged:JSON.stringify(commandEngine.getSnapshot())===coreBefore};
   }finally{for(const restore of previous.reverse())restore();gl.shadowMap.needsUpdate=true;}
  },effect);if(effect==='ANIMATION')await page.emulateMedia({reducedMotion:'no-preference'});expect(result.commandUnchanged).toBe(true);results.push(result);console.log(JSON.stringify(result));
 }
 expect(errors).toEqual([]);await writeFile(`${out}/effect-costs.json`,JSON.stringify({scope:'Sequential HIGH 1440×900 Panorama, 180 frames after 35 warm-up frames. Remove one effect at a time; not an additive or GPU-isolated timing. ANIMATION uses reduced-motion and includes all affected visuals; REFLECTIONS hides managed planar reflector meshes but does not remove environment reflections. Glass cost includes changed visibility and transmission-buffer passes. Repeated baseline shows drift.',results,errors},null,2));
}finally{await browser.close();}
