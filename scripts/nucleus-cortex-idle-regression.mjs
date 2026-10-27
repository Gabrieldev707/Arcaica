import {chromium} from '@playwright/test';import assert from 'node:assert/strict';import {writeFileSync} from 'node:fs';
const browser=await chromium.connectOverCDP('http://127.0.0.1:9357'),page=browser.contexts()[0].pages()[0];
const result={scope:'native QA dev: unchanged graph, unrelated bootstrap refresh',status:'RUNNING'};
try{
 assert.equal(await page.evaluate(()=>window.__TAURI_INTERNALS__.invoke('plugin:app|identifier')),'local.arcadia.cortexqa');
 await page.evaluate(async()=>{(await import('/src/core/store.ts')).actions.navigate('nucleus')});await page.getByTestId('cortex-scene').waitFor();await page.waitForTimeout(10000);
 const read=()=>page.evaluate(async()=>{const url=performance.getEntriesByType('resource').find(e=>e.name.includes('/@react-three_fiber.js')).name,root=[...(await import(url))._roots].find(([canvas])=>canvas.closest('.cortex-scene'))[1].store.getState();return {frames:root.gl.info.render.frame,revisionGeometry:root.scene.children[0]?.uuid,mode:root.frameloop}});
 result.before=await read();await page.evaluate(async()=>{await(await import('/src/core/store.ts')).actions.refreshBackend()});await page.waitForTimeout(500);result.after=await read();
 assert.equal(result.after.revisionGeometry,result.before.revisionGeometry);assert.equal(result.after.frames,result.before.frames,'unrelated backend projection refresh must not redraw the unchanged idle graph');result.status='PASS';
}catch(error){result.status='FAIL';result.error=String(error?.message||error);throw error}
finally{writeFileSync('review/nucleo-cortex-v1/native-idle-regression.json',JSON.stringify(result,null,2));await browser.close()}
