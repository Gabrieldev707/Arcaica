import {chromium} from '@playwright/test';
import {writeFile} from 'node:fs/promises';
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-webgl','--enable-gpu']});
const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
try{
 await page.goto('http://127.0.0.1:1420/');await page.getByTestId('tag-room-0').waitFor();await page.getByRole('button',{name:'Configurações',exact:true}).click();await page.getByLabel('Qualidade gráfica').selectOption('BALANCED');await page.getByLabel('Período do dia').selectOption('AFTERNOON');await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Início',exact:true}).click();await page.waitForTimeout(3000);
 const result=await page.evaluate(async()=>{
  // Test-only access to installed R3F root. Never add a probe controller to product/Core.
  const fiberUrl=performance.getEntriesByType('resource').find(r=>r.name.includes('/@react-three_fiber.js'))?.name;if(!fiberUrl)throw new Error('Installed R3F resource unavailable');const {_roots}=await import(fiberUrl);
  const canvas=document.querySelector('canvas');const {scene,gl}= _roots.get(canvas).store.getState();
  const meshes=[],lights=[],maps=[];
  scene.traverse(o=>{
   if(o.isMesh){const material=o.material;meshes.push({o,visible:o.visible,name:material.name});if(['HabitatMineral','HabitatWalkway','HabitatWood'].includes(material.name)&&!maps.some(m=>m.material===material))maps.push({material,normalMap:material.normalMap,roughnessMap:material.roughnessMap});}
   if(o.isPointLight)lights.push({o,intensity:o.intensity,visible:o.visible});
  });
  const restore=()=>{meshes.forEach(({o,visible})=>{o.visible=visible;});lights.forEach(({o,intensity,visible})=>{o.intensity=intensity;o.visible=visible;});maps.forEach(({material,normalMap,roughnessMap})=>{material.normalMap=normalMap;material.roughnessMap=roughnessMap;material.needsUpdate=true;});};
  const original={};let calls=0,triangles=0;
  for(const method of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){original[method]=gl.getContext()[method];gl.getContext()[method]=function(...args){calls++;const count=args[method.startsWith('drawElements')?1:2],instances=method.endsWith('Instanced')?args[method.startsWith('drawElements')?4:3]:1;triangles+=(args[0]===4?Math.floor(count/3):[5,6].includes(args[0])?Math.max(0,count-2):0)*instances;return original[method].apply(this,args);};}
  const sample=()=>new Promise(resolve=>{const frames=[],draws=[],tris=[];let last,warm=70;const tick=now=>{if(last!==undefined&&warm--<=0){frames.push(now-last);draws.push(calls);tris.push(triangles);}calls=triangles=0;last=now;if(frames.length<240){requestAnimationFrame(tick);return;}const sorted=[...frames].sort((a,b)=>a-b);draws.sort((a,b)=>a-b);tris.sort((a,b)=>a-b);resolve({frames:frames.length,meanFps:1000/(frames.reduce((a,b)=>a+b)/frames.length),p95Ms:sorted[228],medianDraws:draws[120],medianTriangles:tris[120]});};requestAnimationFrame(tick);});
  const results=[];
  try{
   for(const mode of ['FULL','NO_FOLIAGE','NO_HABITAT_GLASS','NO_POINT_LIGHTS','NO_SURFACE_NORMAL_ROUGHNESS','FULL_RESTORED']){
    restore();let affected=0;
    if(mode==='NO_FOLIAGE')meshes.forEach(({o,name})=>{if(['HabitatLeaf','HabitatLeafLight','HabitatStem'].includes(name)){o.visible=false;affected++;}});
    if(mode==='NO_HABITAT_GLASS')meshes.forEach(({o,name})=>{if(['HabitatGlass','CoreGlass'].includes(name)){o.visible=false;affected++;}});
    if(mode==='NO_POINT_LIGHTS'){lights.forEach(({o})=>{o.intensity=0;o.visible=false;});affected=lights.length;}
    if(mode==='NO_SURFACE_NORMAL_ROUGHNESS'){maps.forEach(({material})=>{material.normalMap=null;material.roughnessMap=null;material.needsUpdate=true;});affected=maps.length;}
    results.push({mode,affected,...await sample()});
   }
  }finally{restore();for(const method of Object.keys(original))gl.getContext()[method]=original[method];}
  return {results,foliageMeshes:meshes.filter(m=>['HabitatLeaf','HabitatLeafLight','HabitatStem'].includes(m.name)).length,glassMeshes:meshes.filter(m=>['HabitatGlass','CoreGlass'].includes(m.name)).length,pointLights:lights.length,materialsWithMaps:maps.length};
 });
 if(result.foliageMeshes<4||result.glassMeshes<2||result.materialsWithMaps<4)throw new Error('Ablation must actually affect the new asset surfaces');
 await writeFile('review/integrated-refinement/ablation.json',JSON.stringify({scope:'Chrome GPU auto, 1440×900 BALANCED Panorama AFTERNOON. One 240-frame ablation per case, 70-frame warmup. Visual-only, restored; no Core writes. Order/load variation prevents causal percentage claims.',...result},null,2));console.log(JSON.stringify(result,null,2));
}finally{await browser.close();}
