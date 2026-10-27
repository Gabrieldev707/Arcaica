import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
const out='review/alpha-consolidation/unit-agent';await mkdir(out,{recursive:true});
await writeFile(`${out}/commandPresentation.mjs`,ts.transpileModule(await readFile('src/world/commandPresentation.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText);
const {presentationSample,commandObstacles,visualActions,travelEase,travelSpeed}=await import(`../${out}/commandPresentation.mjs`);
test('Agent travel leaves and arrives with zero speed and acceleration, preserving endpoints',()=>{
 assert.equal(travelEase(0),0);assert.equal(travelEase(1),1);assert.equal(travelSpeed(0),0);assert.equal(travelSpeed(1),0);
 let last=0;for(let t=0;t<=1;t+=.001){assert.ok(travelEase(t)>=last);last=travelEase(t);}
 assert.ok(travelSpeed(.001)<.00004);assert.ok(travelSpeed(.999)<.00004);
 for(const lane of [0,1]){const offset=lane?9:0;const depart=presentationSample(lane,5-offset,'IDLE'),arrive=presentationSample(lane,12-offset,'IDLE'),returning=presentationSample(lane,31-offset,'IDLE');assert.equal(depart.speed,0);assert.equal(arrive.speed,0);assert.ok(Math.hypot(depart.x-returning.x,depart.z-returning.z)<1e-8);}
});
test('Eased trajectories clear all furniture, the rail and the other Agent through two cycles',()=>{
 for(let t=0;t<92;t+=.02){const pair=[0,1].map(i=>presentationSample(i,t,'WORKING'));for(const s of pair){assert.ok(Math.hypot(s.x,s.z)<2.9);assert.ok(s.lean>=0&&s.lean<=.045);for(const o of commandObstacles)assert.ok(Math.hypot(s.x-o.x,s.z-o.z)>o.r+.28,`furniture at ${t}`);}assert.ok(Math.hypot(pair[0].x-pair[1].x,pair[0].z-pair[1].z)>.58,`separation at ${t}`);}
});
test('All presentation vocabulary remains available and immobile Presence never travels',()=>{
 const seen=new Set();for(let t=0;t<46;t+=.1)for(const lane of [0,1])seen.add(presentationSample(lane,t,'IDLE').action);assert.deepEqual([...seen].sort(),[...visualActions].sort());
 for(const p of ['OFFLINE','WAITING','BLOCKED','ALERT','EXHAUSTED'])for(const lane of [0,1])assert.deepEqual(presentationSample(lane,20,p),presentationSample(lane,0,p));
});
test('Locomotion faces the safe route instead of strafing toward the hologram',()=>{
 const s=presentationSample(0,8.5,'IDLE');assert.ok(s.moving);assert.ok(s.speed>0);const f=presentationSample(0,8.501,'IDLE');const tangent=Math.atan2(f.x-s.x,f.z-s.z);assert.ok(Math.abs(Math.atan2(Math.sin(s.yaw-tangent),Math.cos(s.yaw-tangent)))<.001);
});
