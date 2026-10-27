import {chromium} from '@playwright/test';
import {existsSync} from 'node:fs';
import {writeFile} from 'node:fs/promises';
const executablePath=['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
const gpuAuto=process.argv.includes('--gpu-auto');const performancePreset=process.argv.includes('--performance');
const sampleCount=process.argv.includes('--long')?120:24;
const browser=await chromium.launch({headless:true,executablePath,args:gpuAuto?['--enable-webgl','--enable-gpu']:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});page.setDefaultTimeout(60000);const results=[];
try{
 for(const stage of ['graybox','integrated']){
  await page.goto(`http://127.0.0.1:1420/?visual-stage=${stage}`);await page.getByTestId('tag-room-0').waitFor();
  await page.waitForTimeout(3000);
  if(performancePreset){await page.getByRole('button',{name:'Configurações',exact:true}).click();await page.getByLabel('Qualidade gráfica').selectOption('PERFORMANCE');await page.getByRole('button',{name:'Início',exact:true}).click();await page.waitForTimeout(1000);}
  for(const mode of ['PANORAMA','ROOM']){
   if(mode==='ROOM'){await page.getByTestId('tag-room-0').click();await page.getByRole('button',{name:'Entrar na sala',exact:true}).click();await page.waitForTimeout(2000);}
   // Samples collected in-page, without screenshots or Playwright polling during the window.
   const frames=await page.evaluate(count=>new Promise(resolve=>{
    const deltas=[];let previous,frames=0;
    function tick(now){if(previous!==undefined&&frames>8)deltas.push(now-previous);previous=now;frames++;if(deltas.length>=count){const sorted=deltas.sort((a,b)=>a-b);resolve({samples:deltas.length,medianMs:sorted[Math.floor(sorted.length*.5)],p95Ms:sorted[Math.floor(sorted.length*.95)],renderer:window.__ARCADIA_RENDER__});}else requestAnimationFrame(tick);}
    requestAnimationFrame(tick);
   }),sampleCount);
   const backend=await page.evaluate(()=>{const canvas=document.querySelector('canvas');const gl=canvas.getContext('webgl2')||canvas.getContext('webgl');const ext=gl.getExtension('WEBGL_debug_renderer_info');return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);});
   results.push({stage,mode,backend,...frames});
  }
 }
 await writeFile(`review/visual-pass/performance${gpuAuto?'-gpu-auto':performancePreset?'-preset':''}.json`,JSON.stringify({environment:`Chrome headless / ${gpuAuto?'auto backend':'SwiftShader'} / 1440x900 / ${performancePreset?'PERFORMANCE':'BALANCED'} / reduced motion`,results,physicalGpuQualified:false},null,2));console.log(JSON.stringify(results.map(({stage,mode,backend,medianMs,p95Ms,renderer})=>({stage,mode,backend,medianMs,p95Ms,calls:renderer.calls,triangles:renderer.triangles})),null,2));
}finally{await browser.close();}
