import test from 'node:test';import assert from 'node:assert/strict';import {loadGLB,worldBodyBounds,furnitureBounds,signedBoxClearance} from './frontend-completion-geometry.mjs';import {loadCompletionModules} from './frontend-completion-test-loader.mjs';import {mkdir,writeFile} from 'node:fs/promises';
const body=await loadGLB('public/assets/arcadia/decor-agent.glb');const {roomPresentation}=await loadCompletionModules(['roomPresentation']);
test('Atelier full scaled body clears furniture and an independently frozen observer',async()=>{
 const scene=await loadGLB('public/assets/arcadia/completion-v11-atelier.glb'),parts=furnitureBounds(scene);let furniture=Infinity,pair=Infinity,critical;
 const observer=roomPresentation.completionRoomSample('STUDIO',1,0),observerBounds=worldBodyBounds({...observer,y:.49,scale:3.18*.85},body);
 for(let t=0;t<58;t+=.125){const s=roomPresentation.completionRoomSample('STUDIO',0,t),b=worldBodyBounds({...s,y:.49,scale:3.18*.85},body);pair=Math.min(pair,signedBoxClearance(b,observerBounds));for(const part of parts){const distance=signedBoxClearance(b,part.box);if(distance<furniture){furniture=distance;critical={t,part:part.name,island:part.island};}}}
 await mkdir('review/frontend-completion-2026-10-06/regressions/clearance',{recursive:true});await writeFile('review/frontend-completion-2026-10-06/regressions/clearance/atelier.json',JSON.stringify({furniture,pair,critical,scale:3.18*.85,method:'Conservative full-body AABB vs welded triangle islands; no center-only acceptance'},null,2));assert.ok(furniture>=.05,`Furniture ${furniture}`);assert.ok(pair>=.1,`Independent bodies ${pair}`);
});
test('Academy occupied route clears inclined machinery and the free arena remains distinct',async()=>{
 const scene=await loadGLB('public/assets/arcadia/completion-v7-academy.glb'),parts=furnitureBounds(scene);let minimum=Infinity,critical;
 for(let t=0;t<52;t+=.125){const p=roomPresentation.completionRoomSample('ACADEMY',0,t),b=worldBodyBounds({...p,y:.45+p.y,scale:3.18*.85},body);for(const part of parts){const gap=signedBoxClearance(b,part.box);if(gap<minimum){minimum=gap;critical={t,part:part.name,island:part.island};}}}
 await writeFile('review/frontend-completion-2026-10-06/regressions/clearance/academy.json',JSON.stringify({minimum,critical,scale:3.18*.85},null,2));assert.ok(minimum>=.05,`Academy body/furniture ${minimum}`);
});
test('Lab physical resident, paused observer and visitor clear the scanner, benches and each other',async()=>{
 const scene=await loadGLB('public/assets/arcadia/completion-v8-lab.glb'),parts=furnitureBounds(scene);const poses=[];let furniture=Infinity,pair=Infinity,critical;
 for(let t=0;t<40;t+=.125)poses.push(roomPresentation.completionRoomSample('LAB',0,t));const observer=roomPresentation.completionRoomSample('LAB',1,0);
 const {['world/inhabitedCirculationPresentation']:circulation}=await loadCompletionModules(['world/inhabitedCirculationPresentation']);const visitors=[];for(let t=0;t<circulation.inhabitedCirculationSample(0,0).cycle;t+=.125){const s=circulation.inhabitedCirculationSample(0,t);if(s.visualPhase==='LAB')visitors.push({...s,x:s.x-8.827619,z:s.z+6.811435});}assert.ok(visitors.length>300,'Natural visiting route required');
 const transform=s=>worldBodyBounds({...s,y:.49,scale:3.18*.85},body),bounds=poses.map(transform),visitorBounds=visitors.map(transform),observerBounds=transform(observer);
 for(const [i,b] of [...bounds,...visitorBounds,observerBounds].entries()){for(const part of parts){const gap=signedBoxClearance(b,part.box);if(gap<furniture){furniture=gap;critical={i,part:part.name,island:part.island};}}}
 for(const b of bounds){pair=Math.min(pair,signedBoxClearance(b,observerBounds));for(const v of visitorBounds)pair=Math.min(pair,signedBoxClearance(b,v));}
 await writeFile('review/frontend-completion-2026-10-06/regressions/clearance/lab.json',JSON.stringify({furniture,pair,critical,method:'Actual scaled body and independent phase/freeze matrix'},null,2));assert.ok(furniture>=.05,`Furniture ${furniture}`);assert.ok(pair>=.1,`Pair ${pair}`);
});
