import {chromium} from '@playwright/test';
import {writeFile} from 'node:fs/promises';
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-webgl','--enable-gpu']});
const results=[];
try{
 for(const [width,height,preset] of [[1440,900,'PERFORMANCE'],[1440,900,'BALANCED'],[1440,900,'HIGH'],[2560,1440,'BALANCED'],[2560,1440,'HIGH']]){
  const page=await browser.newPage({viewport:{width,height},reducedMotion:'no-preference'});await page.goto('http://127.0.0.1:1420/');await page.getByTestId('tag-room-0').waitFor();await page.waitForFunction(()=>window.__ARCADIA_RENDER__?.assets.some(a=>a.asset==='vessel-pressure-shell')&&window.__ARCADIA_RENDER__?.assets.some(a=>a.asset==='room-command')&&window.__ARCADIA_RENDER__?.assets.some(a=>a.asset==='nucleus-vessel'),null,{timeout:30000});
  await page.getByRole('button',{name:'Configurações',exact:true}).click();await page.getByLabel('Qualidade gráfica').selectOption(preset);await page.getByRole('button',{name:'Início',exact:true}).click();
  for(const mode of ['PANORAMA','ROOM']){
   if(mode==='ROOM'){await page.getByTestId('tag-room-0').click();await page.getByRole('button',{name:'Entrar na sala',exact:true}).click();}
   await page.waitForTimeout(3000);
   const result=await page.evaluate(()=>new Promise(resolve=>{
    const frames=[],draws=[],triangles=[];let last,warm=20,calls=0,tri=0;
    const gl=document.querySelector('canvas').getContext('webgl2'),original={};
    // Measurement harness only: count actual GL submissions, including shadow
    // and planar reflection passes. No renderer/Core/controller source changes.
    for(const method of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){original[method]=gl[method];gl[method]=function(...args){calls++;const count=args[method.startsWith('drawElements')?1:2],instances=method.endsWith('Instanced')?args[method.startsWith('drawElements')?4:3]:1;tri+=(args[0]===4?Math.floor(count/3):[5,6].includes(args[0])?Math.max(0,count-2):0)*instances;return original[method].apply(this,args);};}
    function tick(now){if(last!==undefined){if(warm--<=0){frames.push(now-last);draws.push(calls);triangles.push(tri);}}calls=tri=0;last=now;if(frames.length<300){requestAnimationFrame(tick);return;}
     const ext=gl.getExtension('WEBGL_debug_renderer_info');const sorted=[...frames].sort((a,b)=>a-b),mean=frames.reduce((a,b)=>a+b)/frames.length;
     for(const method of Object.keys(original))gl[method]=original[method];draws.sort((a,b)=>a-b);triangles.sort((a,b)=>a-b);
     resolve({samples:frames.length,meanMs:mean,meanFps:1000/mean,medianMs:sorted[150],p95Ms:sorted[285],fullFrameMedianDrawCalls:draws[150],fullFrameMedianTriangles:triangles[150],backend:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],jsHeapMiB:performance.memory?.usedJSHeapSize/1048576,renderer:window.__ARCADIA_RENDER__});
    }requestAnimationFrame(tick);
   }));results.push({width,height,preset,mode,...result});
  }
  await page.close();
 }
 await writeFile((process.env.ARCADIA_REVIEW_OUT||'review/checkpoint-visual')+'/performance.json',JSON.stringify({scope:'Chrome headless, GPU auto; 300 frames per view, active idle, no concurrent browser QA. Not native Tauri qualification.',memory:'Geometry attribute bytes + RGBA texture estimates including mipmaps. Not total VRAM; environment/render targets/driver/shadow overhead excluded. Full-frame GL submissions counted separately from Three renderer.info.',results},null,2));
 console.log(JSON.stringify(results.map(({width,preset,mode,meanFps,p95Ms,renderer})=>({width,preset,mode,meanFps,p95Ms,calls:renderer.calls,triangles:renderer.triangles,materials:renderer.uniqueMaterials,textureMiB:renderer.approxTextureMiB})),null,2));
}finally{await browser.close();}
