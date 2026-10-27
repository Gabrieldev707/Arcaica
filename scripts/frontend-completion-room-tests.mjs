import test from 'node:test';import assert from 'node:assert/strict';import {loadCompletionModules} from './frontend-completion-test-loader.mjs';
let presentation;try{presentation=(await loadCompletionModules(['roomPresentation'])).roomPresentation;}catch{/* RED before module */}
test('Atelier resident visits creation and preparation and returns without discontinuity',()=>{
 assert.ok(presentation,'Missing completion choreography');const samples=Array.from({length:800},(_,i)=>presentation.completionRoomSample('STUDIO',0,i*.125));const stations=new Set(samples.map(s=>s.station));assert.ok(stations.has('CREATION_EASEL'));assert.ok(stations.has('PREPARATION_BENCH'));assert.ok(samples.every(s=>[s.x,s.y,s.z,s.yaw,s.speed].every(Number.isFinite)));for(let i=1;i<samples.length;i++)assert.ok(Math.hypot(samples[i].x-samples[i-1].x,samples[i].z-samples[i-1].z)<.07);const a=samples[0],b=presentation.completionRoomSample('STUDIO',0,a.cycle);assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<1e-8);
});
test('Lab resident reaches scanner and storage and keeps a continuous return',()=>{
 assert.ok(presentation,'Missing Room projection');const samples=Array.from({length:800},(_,i)=>presentation.completionRoomSample('LAB',0,i*.125));assert.ok(samples.some(s=>s.station==='ANALYSIS_SCANNER'));assert.ok(samples.some(s=>s.station==='SAMPLE_STORAGE'));for(let i=1;i<samples.length;i++)assert.ok(Math.hypot(samples[i].x-samples[i-1].x,samples[i].z-samples[i-1].z)<.07);
});
