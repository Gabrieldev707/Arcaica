import {chromium} from '@playwright/test';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';
import {classifyDrawBudget,validateCameraPair} from './character-life-performance-report.mjs';
export async function measureMatrix(options={}){
function option(name, fallback) {
  const alias={'base-url':'baseUrl',views:'views',profiles:'profiles',repeats:'repeats',out:'out'}[name]??name; if(options[alias]!==undefined)return Array.isArray(options[alias])?options[alias].join(','):String(options[alias]); if(name==='frames'&&options.warmFrames!==undefined)return `${options.warmFrames},${options.measuredFrames}`;
  const index = process.argv.indexOf(`--${name}`);
  return index < 0 ? fallback : process.argv[index + 1];
}
const roomOption = option('views', 'panorama,room-0,room-1,room-2,room-3,room-4');
const stage=option('stage','before');const repeats=Number(option('repeats','2'));
const rooms = roomOption === 'all' ? ['room-0', 'room-1', 'room-2', 'room-3', 'room-4'] : roomOption.split(',');
const profiles = option('profiles', 'HIGH,BALANCED,PERFORMANCE').split(',');
const viewports = process.argv.flatMap((arg, i) => arg === '--viewport' ? [process.argv[i + 1]] : []).map((value) => value.split('x').map(Number));
const selectedViewports = viewports.length ? viewports : [[1440, 900]];
const [warmFrames, measuredFrames] = option('frames', '120,360').split(',').map(Number);
const baseUrl = option('base-url', process.env.ARCADIA_BASE_URL ?? 'http://127.0.0.1:1420');
const out=option('out',`review/character-life-motion-2026-10-07/performance/${stage}`);
const diagnostic=option('effect','none'),mask=JSON.parse(option('mask','{}')),characterMask=JSON.parse(option('character-mask','{}'));
const phaseSeconds=Number(option('phase-seconds','0'));
const pairedBaseline=JSON.parse(await readFile(options.baselinePath??option('baseline','review/frontend-completion-2026-10-06/performance/before/measurements.json'),'utf8'));
await mkdir(out,{recursive:true});
const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--enable-webgl', '--enable-gpu'] });
const results = [];

try {
  for(let trial=0;trial<repeats;trial++) for (const roomId of rooms) {
    for (const [width, height] of selectedViewports) {
      for (const profile of profiles) {
        const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1, reducedMotion: 'no-preference' });
        const errors=[];page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
        try {
          await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
          await page.getByTestId('tag-room-0').waitFor({ state:'attached', timeout:45000 });await page.waitForFunction(()=>window.__ARCADIA_CHARACTER_LIFE_QA__?.getSnapshot().actors.some(a=>a.family==='AGENT'),{},{timeout:45000});
          await page.getByRole('button', { name: 'Configurações', exact: true }).click();
          await page.getByLabel('Qualidade gráfica').selectOption(profile);
          await page.getByRole('button', { name: 'Início', exact: true }).click();
          if(roomId!=='panorama') await page.getByTestId(`tag-${roomId}`).click();
          if (roomId!=='panorama' && await page.getByRole('button', { name: 'Entrar na sala', exact: true }).count()) await page.getByRole('button', { name: 'Entrar na sala', exact: true }).click();
          if(roomId!=='panorama') await page.waitForSelector(`[data-testid="room-interior"][data-room-id="${roomId}"]`, { timeout: 15000 });
          await page.waitForTimeout(900);
          if(pairedBaseline){
            const paired=pairedBaseline.results.find(r=>r.roomId===roomId&&r.profile===profile&&r.trial===trial&&r.width===width&&r.height===height);
            if(!paired?.camera)throw Error(`Missing paired camera ${roomId}/${profile}/${trial}`);
            await page.evaluate(camera=>window.__ARCADIA_VISUAL_CAMERA__(camera.eye,camera.target),paired.camera);
            await page.waitForTimeout(650);
          }
          const context=await page.evaluate(async({mask,diagnostic,characterMask})=>{
            const url=performance.getEntriesByType('resource').find(e=>e.name.includes('/@react-three_fiber.js')).name;
            const {scene,gl}=(await import(url))._roots.get(document.querySelector('canvas')).store.getState();
            const {getArcadiaSnapshot}=await import('/src/core/store.ts');
            window.__ARCADIA_CHARACTER_LIFE_QA__?.setMask(characterMask);window.__ARCADIA_COMPLETION_QA__?.setMask(mask);window.__ARCADIA_COMPLETION_QA__?.resetSessionForMeasurement(10403);
            if(diagnostic==='shadows'){gl.shadowMap.enabled=false;scene.traverse(o=>{if(o.isLight)o.castShadow=false;});}
            if(diagnostic==='environment')scene.environment=null;
            if(diagnostic==='scan')scene.getObjectByName('DroneOpticalScan')?.traverse(o=>o.layers.disableAll());
            if(diagnostic==='context-props')for(const name of ['GitActivityProjection','MascotPlayActivity'])scene.getObjectByName(name)?.traverse(o=>o.layers.disableAll());
            if(diagnostic==='ao'&&window.__ARCADIA_ART_EFFECTS__)window.__ARCADIA_ART_EFFECTS__.ao.enabled=false;
            if(diagnostic==='bloom'&&window.__ARCADIA_ART_EFFECTS__)window.__ARCADIA_ART_EFFECTS__.bloom.enabled=false;
            if(['glass','vegetation','shared'].includes(diagnostic))scene.traverse(o=>{const name=o.material?.name??'';if((diagnostic==='glass'&&/Glass|Glazing/.test(name))||(diagnostic==='vegetation'&&/Leaf/.test(name))||(diagnostic==='shared'&&/RoomThreshold|PlazaInfrastructure/.test(o.name)))o.visible=false;});
            return{worldPhase:getArcadiaSnapshot().worldPhase,diagnostic,mask,characterMask,seed:10403};
          },{mask,diagnostic,characterMask});
          const camera=await page.evaluate(async()=>{const url=performance.getEntriesByType('resource').find(e=>e.name.includes('/@react-three_fiber.js')).name;const {_roots}=await import(url);const {camera,controls}=_roots.get(document.querySelector('canvas')).store.getState();return{eye:camera.position.toArray(),target:controls.target.toArray()};});
          await page.screenshot({path:`${out}/${roomId}-${profile}-trial-${trial}.png`});
          const sample = await page.evaluate(({ warmFrames, measuredFrames,phaseSeconds }) => new Promise((resolve,reject) => {
            const gl = document.querySelector('canvas').getContext('webgl2');
            if (!gl) { resolve({ error: 'WebGL2 context unavailable' }); return; }
            const frames = [];
            const drawCalls = [];
            const submittedTriangles = [];
            const originals = {};
            let frameCalls = 0;
            let frameTriangles = 0;
            let meteorActiveFrames=0;
            let ready=phaseSeconds===0,phaseReset=false,measurementStart=null;
            for (const method of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
              originals[method] = gl[method];
              gl[method] = function (...args) {
                frameCalls += 1;
                const isElements = method.startsWith('drawElements');
                const count = args[isElements ? 1 : 2];
                const instances = method.endsWith('Instanced') ? args[isElements ? 4 : 3] : 1;
                frameTriangles += (args[0] === 4 ? Math.floor(count / 3) : [5, 6].includes(args[0]) ? Math.max(0, count - 2) : 0) * instances;
                return originals[method].apply(this, args);
              };
            }
            const restore=()=>{for(const method of Object.keys(originals))gl[method]=originals[method];};
            let done=false;
            const timeout=setTimeout(()=>{done=true;restore();reject(Error('GPU measurement timeout; GL hooks restored'));},120000);
            let previous;
            let warm = warmFrames;
            function frame(now) {
              if(done)return;
              try {
              if (previous !== undefined) {
                if (warm > 0) warm -= 1;
                else if(!ready){if(!phaseReset){window.__ARCADIA_COMPLETION_QA__?.resetSessionForMeasurement(10403);phaseReset=true;}const f=window.__ARCADIA_COMPLETION_QA__?.getSnapshot();if(f?.time>=phaseSeconds){ready=true;measurementStart=f;}}
                else { frames.push(now - previous); drawCalls.push(frameCalls); submittedTriangles.push(frameTriangles);if(window.__ARCADIA_COMPLETION_QA__?.getSnapshot().meteor.active)meteorActiveFrames++; }
              }
              frameCalls = 0;
              frameTriangles = 0;
              previous = now;
              if (frames.length < measuredFrames) { requestAnimationFrame(frame); return; }
              done=true;clearTimeout(timeout);restore();
              const sortedFrames = [...frames].sort((a, b) => a - b);
              const sortedCalls = [...drawCalls].sort((a, b) => a - b);
              const sortedTriangles = [...submittedTriangles].sort((a, b) => a - b);
              const renderer = window.__ARCADIA_RENDER__;
              const extension = gl.getExtension('WEBGL_debug_renderer_info');
              resolve({
                samples: frames.length,
                warmFrames,
                meanMs: frames.reduce((sum, value) => sum + value, 0) / frames.length,
                meanFps: 1000 / (frames.reduce((sum, value) => sum + value, 0) / frames.length),
                medianMs: sortedFrames[Math.floor(sortedFrames.length * .5)],
                p95Ms: sortedFrames[Math.floor(sortedFrames.length * .95)],
                medianDrawCalls: sortedCalls[Math.floor(sortedCalls.length * .5)],
                meanDrawCalls:drawCalls.reduce((sum,n)=>sum+n,0)/drawCalls.length,minDrawCalls:sortedCalls[0],maxDrawCalls:sortedCalls.at(-1),
                meanSubmittedTriangles:submittedTriangles.reduce((sum,n)=>sum+n,0)/submittedTriangles.length,meteorActiveFrames,
                measurementStart,
                medianSubmittedTriangles: sortedTriangles[Math.floor(sortedTriangles.length * .5)],
                backend: extension ? gl.getParameter(extension.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
                drawingBuffer: [gl.drawingBufferWidth, gl.drawingBufferHeight],
                jsHeapMiB: performance.memory ? performance.memory.usedJSHeapSize / 1048576 : null,
                rendererSnapshot: renderer ? { calls: renderer.calls, triangles: renderer.triangles, geometries: renderer.geometries, textures: renderer.textures, uniqueMaterials: renderer.uniqueMaterials, uniqueTextureObjects: renderer.uniqueTextureObjects, approxGeometryMiB: renderer.approxGeometryMiB, approxTextureMiB: renderer.approxTextureMiB } : null,
                mainRenderDiagnostic:window.__ARCADIA_MAIN_RENDER__??null,
                ambientFrame:window.__ARCADIA_COMPLETION_QA__?.getSnapshot()??null,
              });
              }catch(error){done=true;clearTimeout(timeout);restore();reject(error);}
            }
            requestAnimationFrame(frame);
          }), { warmFrames, measuredFrames,phaseSeconds });
          if (sample.samples !== measuredFrames) throw new Error(`${roomId}/${profile}/${width}: expected ${measuredFrames} frame samples, received ${sample.samples ?? sample.error}`);
          if(errors.length){await writeFile(`${out}/${roomId}-${profile}-trial-${trial}-errors.json`,JSON.stringify(errors,null,2));throw new Error(`${roomId}/${profile}: browser errors recorded; sample invalid`);}
          results.push({ roomId, width, height, profile, mode: roomId==='panorama'?'PANORAMA':'ROOM', trial, camera,context, capturedAt: new Date().toISOString(), ...sample });
          await writeFile(`${out}/partial.json`,JSON.stringify({stage,results},null,2));
          console.log(JSON.stringify({ trial,roomId, width, height, profile, fps: sample.meanFps, p95Ms: sample.p95Ms, draws: sample.medianDrawCalls, triangles: sample.medianSubmittedTriangles }));
          if(process.argv.includes('--early-budget')&&roomId!=='panorama'){
            const before=pairedBaseline?.results.find(row=>row.roomId===roomId&&row.profile===profile&&row.trial===trial&&row.width===width&&row.height===height);
            if(!before)throw Error('Early budget requires an actual paired baseline');
            validateCameraPair(before.camera,camera);
            const budget=classifyDrawBudget(before.medianDrawCalls,sample.medianDrawCalls);
            if(budget.gate==='VISUAL_EXCEPTION_REQUIRED'){
              await writeFile(`${out}/budget-failure.json`,JSON.stringify({passed:false,partialCases:results.length,roomId,profile,trial,beforeDraws:before.medianDrawCalls,afterDraws:sample.medianDrawCalls,...budget},null,2));
              throw Error(`Actual Room budget exceeded at ${roomId}/${profile}; partial evidence retained, no PASS`);
            }
          }
        } finally {
          await page.close();
        }
      }
    }
  }
  await mkdir(out, { recursive: true });
  const report = { createdAt: new Date().toISOString(), baseUrl, browser: 'Chrome headless with GPU enabled', stage,repeats,scope: 'Actual R3F app. GL submissions include complete frame passes. Geometry/texture values are renderer estimates, not VRAM. No concurrent browser QA.', warmFrames, measuredFrames, results };
  await writeFile(`${out}/measurements.json`, JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ datasetComplete: results.length === repeats * rooms.length * selectedViewports.length * profiles.length, samples: results.length, output: `${out}/measurements.json` }, null, 2));
} finally {
  await browser.close();
}

}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)await measureMatrix();
