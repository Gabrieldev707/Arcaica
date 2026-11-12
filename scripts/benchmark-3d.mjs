import {chromium} from '@playwright/test';
import {mkdirSync,writeFileSync,existsSync} from 'node:fs';
const option=(key,fallback)=>process.argv.find(v=>v.startsWith(`--${key}=`))?.slice(key.length+3)??fallback;
const cdp=option('cdp',''),label=option('label','baseline'),seconds=Number(option('seconds','6'));
if(!Number.isFinite(seconds)||seconds<2||seconds>60)throw Error('seconds must be 2..60');
const out=option('out',`review/master-loop/${label}.json`);mkdirSync(out.slice(0,out.lastIndexOf('/'))||'.',{recursive:true});
const executablePath=['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
const browser=cdp?await chromium.connectOverCDP(cdp):await chromium.launch({headless:true,executablePath,args:['--enable-gpu','--enable-webgl','--enable-precise-memory-info']});
const context=cdp?browser.contexts()[0]:await browser.newContext({viewport:{width:1440,height:900}});
const page=cdp?context.pages().find(p=>p.url().includes('1420'))??context.pages()[0]:await context.newPage();
const errors=[];page.on('pageerror',error=>errors.push(error.message));
if(!cdp)await page.goto('http://127.0.0.1:1420');
await page.getByTestId('app').waitFor({timeout:90000});
if(cdp){const id=await page.evaluate(()=>window.__TAURI_INTERNALS__.invoke('plugin:app|identifier'));if(id!=='local.arcadia.masterloopqa')throw Error('Benchmark requires the isolated QA application');}
const before=await page.evaluate(async()=>({...((await import('/src/core/store.ts')).getArcadiaSnapshot().settings)}));
const report={label,at:new Date().toISOString(),runtime:cdp?'native-webview2':'chromium-headless',errors,results:[]};
try{
 for(let repeat=0;repeat<Number(option('repeats','1'));repeat++)for(const world of ['CAMPUS','VESSEL'].filter(w=>!option('world','')||w===option('world','')))for(const [graphics,view] of [['BALANCED','panorama'],['HIGH','panorama'],['BALANCED','room']].filter(([g,v])=>(!option('graphics','')||g===option('graphics',''))&&(!option('view','')||v===option('view','')))){
  await page.evaluate(async({world,graphics,view})=>{const m=await import('/src/core/store.ts');m.actions.settings({worldTheme:world,graphics,timeMode:'AFTERNOON'});m.actions.navigate('home');if(view==='room'){const room=m.getArcadiaSnapshot().core.rooms[0];if(!room)throw Error('No room in benchmark');m.actions.focusRoom(room.id);m.actions.enterRoom();}},{world,graphics,view});
  await page.waitForFunction(()=>window.__ARCADIA_RENDER__?.frames>20,null,{timeout:90000});await page.evaluate(()=>new Promise((resolve,reject)=>{let count=0;const timeout=setTimeout(()=>reject(Error('Warmup frames unavailable')),90000);function tick(){if(++count>=120){clearTimeout(timeout);resolve()}else requestAnimationFrame(tick)}requestAnimationFrame(tick)}));await page.waitForTimeout(Number(option('warmup','5'))*1000);
  const profiler=option('profile','')?await context.newCDPSession(page):undefined;if(profiler){await profiler.send('Profiler.enable');await profiler.send('Profiler.start');}
  const result=await page.evaluate(async seconds=>{
   const canvas=document.querySelector('.world-canvas canvas'),gl=canvas?.getContext('webgl2');
   const ext=gl?.getExtension('WEBGL_debug_renderer_info');const renderer=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl?.getParameter(gl.RENDERER);
   const reflectionStart={...window.__ARCADIA_REFLECTION_STATS__};
   const deltas=[];let last=performance.now();const started=last;
   await new Promise((resolve,reject)=>{let request;const timeout=setTimeout(()=>{cancelAnimationFrame(request);reject(Error('No visible frames within benchmark deadline'))},seconds*3000);function tick(now){deltas.push(now-last);last=now;if(now-started<seconds*1000)request=requestAnimationFrame(tick);else{clearTimeout(timeout);resolve()}}request=requestAnimationFrame(tick)});
   const values=deltas.slice(5).sort((a,b)=>a-b),mean=values.reduce((a,b)=>a+b,0)/values.length;
   const p=q=>values[Math.min(values.length-1,Math.floor(values.length*q))];
   const counters=window.__ARCADIA_RENDER__??{};
   return{reflectionUpdates:(window.__ARCADIA_REFLECTION_STATS__?.updates??0)-(reflectionStart.updates??0),reflectionSkips:(window.__ARCADIA_REFLECTION_STATS__?.skipped??0)-(reflectionStart.skipped??0),frames:values.length,fpsMean:1000/mean,frameP50:p(.5),frameP95:p(.95),frameP99:p(.99),framesOver50Ms:values.filter(v=>v>50).length,renderer,visible:!document.hidden,focused:document.hasFocus(),window:[innerWidth,innerHeight],canvas:canvas?[canvas.width,canvas.height]:null,heapBytes:performance.memory?.usedJSHeapSize,cpuMs:window.__ARCADIA_CPU_MS__,quality:{...window.__ARCADIA_QUALITY__},calls:counters.calls,triangles:counters.triangles,geometries:counters.geometries,textures:counters.textures,geometryMiB:counters.approxGeometryMiB,textureMiB:counters.approxTextureMiB};
  },seconds);
  if(profiler){const {profile}=await profiler.send('Profiler.stop');const counts=new Map();for(const id of profile.samples??[])counts.set(id,(counts.get(id)??0)+1);result.cpuProfile=profile.nodes.map(n=>({name:n.callFrame.functionName,url:n.callFrame.url,samples:counts.get(n.id)??0})).sort((a,b)=>b.samples-a.samples).slice(0,20);await profiler.detach();}
  if(!result.frames||!result.visible)throw Error('Invalid frame sample');report.results.push({repeat,world,graphics,view,...result});console.log(world,graphics,view,JSON.stringify(result));writeFileSync(out,JSON.stringify(report,null,2));
 }
 await page.screenshot({path:out.replace(/\.json$/,'.png')});
}finally{
 await page.evaluate(async settings=>{const m=await import('/src/core/store.ts');m.actions.settings(settings);m.actions.navigate('home')},before).catch(()=>{});
 writeFileSync(out,JSON.stringify(report,null,2));await browser.close();
}
if(errors.length)process.exitCode=1;
