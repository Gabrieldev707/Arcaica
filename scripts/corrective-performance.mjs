import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';

function option(name, fallback) {
  const index = process.argv.indexOf(`--${name}`);
  return index < 0 ? fallback : process.argv[index + 1];
}
const roomOption = option('room', 'all');
const rooms = roomOption === 'all' ? ['panorama','room-0', 'room-1', 'room-2', 'room-3', 'room-4','agents'] : roomOption.split(',');
const profiles = option('profiles', 'HIGH,BALANCED,PERFORMANCE').split(',');
const viewports = process.argv.flatMap((arg, i) => arg === '--viewport' ? [process.argv[i + 1]] : []).map((value) => value.split('x').map(Number));
const selectedViewports = viewports.length ? viewports : [[1440, 900]];
const [warmFrames, measuredFrames] = option('frames', '20,300').split(',').map(Number);
const baseUrl = option('base-url', process.env.ARCADIA_BASE_URL ?? 'http://127.0.0.1:1420');
const out = option('out', 'review/corrective-visual/performance/profiles');
const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--enable-webgl', '--enable-gpu'] });
const results = [];

try {
  for (const roomId of rooms) {
    for (const [width, height] of selectedViewports) {
      for (const profile of profiles) {
        const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1, reducedMotion: 'no-preference' });
        try {
          await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
          await page.getByTestId('tag-room-0').waitFor({ timeout: 45000 });
          await page.getByRole('button', { name: 'Configurações', exact: true }).click();
          await page.getByLabel('Qualidade gráfica').selectOption(profile);
          await page.getByRole('button', { name: 'Início', exact: true }).click();
          await page.waitForFunction(()=>window.__ARCADIA_RENDER__?.assets.some(a=>a.asset==='alpha-final-plaza-v3')&&window.__ARCADIA_RENDER__?.assets.some(a=>a.asset==='room-command'),null,{timeout:60000});
          if(roomId==='panorama'||roomId==='agents'){await page.evaluate(async id=>{const {actions}=await import('/src/core/store.ts');actions.navigate(id==='agents'?'agents':'home');},roomId);await page.waitForFunction(id=>window.__ARCADIA_RENDER__?.assets.some(a=>a.asset===(id==='agents'?'corrective-agent-bay':'alpha-final-plaza-v3')),roomId,{timeout:60000});}else{await page.getByTestId(`tag-${roomId}`).click();
          if (await page.getByRole('button', { name: 'Entrar na sala', exact: true }).count()) await page.getByRole('button', { name: 'Entrar na sala', exact: true }).click();
          await page.waitForSelector(`[data-testid="room-interior"][data-room-id="${roomId}"]`, { timeout: 15000 });
          } await page.waitForTimeout(900);
          const sample = await page.evaluate(({ warmFrames, measuredFrames }) => new Promise((resolve) => {
            const gl = document.querySelector('canvas').getContext('webgl2');
            if (!gl) { resolve({ error: 'WebGL2 context unavailable' }); return; }
            const frames = [];
            const drawCalls = [];
            const submittedTriangles = [];
            const originals = {};
            let frameCalls = 0;
            let frameTriangles = 0;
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
            let previous;
            let warm = warmFrames;
            function frame(now) {
              if (previous !== undefined) {
                if (warm > 0) warm -= 1;
                else { frames.push(now - previous); drawCalls.push(frameCalls); submittedTriangles.push(frameTriangles); }
              }
              frameCalls = 0;
              frameTriangles = 0;
              previous = now;
              if (frames.length < measuredFrames) { requestAnimationFrame(frame); return; }
              for (const method of Object.keys(originals)) gl[method] = originals[method];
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
                medianSubmittedTriangles: sortedTriangles[Math.floor(sortedTriangles.length * .5)],
                backend: extension ? gl.getParameter(extension.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
                drawingBuffer: [gl.drawingBufferWidth, gl.drawingBufferHeight],
                jsHeapMiB: performance.memory ? performance.memory.usedJSHeapSize / 1048576 : null,
                rendererSnapshot: renderer ? { calls: renderer.calls, triangles: renderer.triangles, geometries: renderer.geometries, textures: renderer.textures, uniqueMaterials: renderer.uniqueMaterials, uniqueTextureObjects: renderer.uniqueTextureObjects, approxGeometryMiB: renderer.approxGeometryMiB, approxTextureMiB: renderer.approxTextureMiB } : null,
              });
            }
            requestAnimationFrame(frame);
          }), { warmFrames, measuredFrames });
          if (sample.samples !== measuredFrames) throw new Error(`${roomId}/${profile}/${width}: expected ${measuredFrames} frame samples, received ${sample.samples ?? sample.error}`);
          results.push({ roomId, width, height, profile, mode: roomId==='agents'?'AGENTS':roomId==='panorama'?'PANORAMA':'ROOM', capturedAt: new Date().toISOString(), ...sample });
          console.log(JSON.stringify({ roomId, width, height, profile, fps: sample.meanFps, p95Ms: sample.p95Ms, draws: sample.medianDrawCalls, triangles: sample.medianSubmittedTriangles }));
        } finally {
          await page.close();
        }
      }
    }
  }
  await mkdir(out, { recursive: true });
  const report = { createdAt: new Date().toISOString(), baseUrl, browser: 'Chrome headless with GPU enabled', scope: 'Actual R3F app. GL submissions include complete frame passes. Geometry/texture values are renderer estimates, not VRAM. No concurrent browser QA.', warmFrames, measuredFrames, results };
  await writeFile(`${out}/measurements.json`, JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ passed: results.length === rooms.length * selectedViewports.length * profiles.length, samples: results.length, output: `${out}/measurements.json` }, null, 2));
} finally {
  await browser.close();
}
