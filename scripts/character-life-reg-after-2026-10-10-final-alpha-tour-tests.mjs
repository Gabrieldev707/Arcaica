import {loadGLB,worldBodyBounds,furnitureBounds,signedBoxClearance} from './frontend-completion-geometry.mjs';
import {loadCompletionModules} from './character-life-test-loader.mjs';
import test from 'node:test';import assert from 'node:assert/strict';import ts from 'typescript';import {readFile,writeFile,mkdir} from 'node:fs/promises';
const out='review/character-life-motion-2026-10-07/regressions/after-2026-10-10/unit';await mkdir(out,{recursive:true});
for(const n of ['commandPresentation','roomOccupationPresentation','circulationPresentation','inhabitedCirculationPresentation'])await writeFile(`${out}/${n}.mjs`,ts.transpileModule(await readFile(`src/world/${n}.ts`,'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replaceAll(/from '(\.\/[^']+)'/g,"from '$1.mjs'"));
const {inhabitedCirculationSample}=(await loadCompletionModules(['world/inhabitedCirculationPresentation']))['world/inhabitedCirculationPresentation'];
const {roomOccupationSample}=(await loadCompletionModules(['world/roomOccupationPresentation']))['world/roomOccupationPresentation'];
test('Existing body visits Lab, connecting aisle and Command without a teleport or Core operation',()=>{
 const start=inhabitedCirculationSample(0,0);let old=start;const phases=new Set(),stations=new Set();
 for(let t=0;t<start.cycle;t+=.05){const p=inhabitedCirculationSample(0,t);assert.ok(Math.hypot(p.x-old.x,p.z-old.z)<.15);assert.ok(Number.isFinite(p.speed)&&Number.isFinite(p.yaw));phases.add(p.visualPhase);if(p.station)stations.add(p.station);if(p.visualPhase==='CONNECTING_AISLE')assert.ok(Math.hypot(p.x,p.z)>3.8,'avoid central furniture');old=p;}
 assert.ok(phases.has('LAB')&&phases.has('COMMAND')&&phases.has('CONNECTING_AISLE'));assert.ok(stations.size>=4);const end=inhabitedCirculationSample(0,start.cycle);assert.ok(Math.hypot(start.x-end.x,start.z-end.z)<1e-6);
});
test('Visiting body clears the resident Agents and Lab furniture, in separate local lanes',async()=>{
 const body=await loadGLB('public/assets/arcadia/decor-agent.glb'),parts=furnitureBounds(await loadGLB('public/assets/arcadia/completion-v8-lab.glb'));
 for(let t=0;t<inhabitedCirculationSample(0,0).cycle;t+=.05){const p=inhabitedCirculationSample(0,t);if(!['LAB','COMMAND'].includes(p.visualPhase))continue;const origin=p.visualPhase==='LAB'?[8.827619,-6.811435]:[-8.827619,-6.811435],x=p.x-origin[0],z=p.z-origin[1];for(const i of p.visualPhase==='LAB'?[0,1]:[0]){const resident=roomOccupationSample(p.visualPhase,i,t-8,'IDLE');assert.ok(Math.hypot(x-resident.x,z-resident.z)>.58,`${p.visualPhase} resident separation at ${t}`);}if(p.visualPhase==='LAB'){const box=worldBodyBounds({...p,x,z,y:.49,scale:2.703},body);for(const part of parts)assert.ok(signedBoxClearance(box,part.box)>=.05,'actual scanner clearance '+part.name);assert.ok(x<-.49,'independent left aisle');}}
});
