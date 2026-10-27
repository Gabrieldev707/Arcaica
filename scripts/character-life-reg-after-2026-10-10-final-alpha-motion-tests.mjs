import {loadCompletionModules} from './character-life-test-loader.mjs';
import test from 'node:test';import assert from 'node:assert/strict';import ts from 'typescript';import {readFile,writeFile,mkdir} from 'node:fs/promises';
const out='review/character-life-motion-2026-10-07/regressions/after-2026-10-10/unit';await mkdir(out,{recursive:true});
await writeFile(`${out}/worldPresentation.mjs`,ts.transpileModule(await readFile('src/support/worldPresentation.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext}}).outputText);
const {supportPatrolPose}=(await loadCompletionModules(['support/worldPresentation']))['support/worldPresentation'];
test('Maintenance stops and faces equipment before inspecting, then leaves',()=>{
 const samples=Array.from({length:48},(_,i)=>supportPatrolPose('MAINTENANCE',i));
 assert.ok(samples.some(s=>s.phase==='INSPECT'),'route must contain a real station dwell');
 assert.ok(samples.some(s=>s.phase==='RETURN'),'route must contain departure');
 const dwell=samples.filter(s=>s.phase==='INSPECT');assert.ok(dwell.length>=3);
 assert.ok(dwell.every(s=>s.speed===0));
});
test('Maintenance stays in open aisle, never targets bench or wall',()=>{
 let old=supportPatrolPose('MAINTENANCE',0);
 for(let t=.01;t<96;t+=.01){const s=supportPatrolPose('MAINTENANCE',t);assert.ok(s.position[0]>=-.35&&s.position[0]<=1.18);assert.ok(s.position[2]>=-.29&&s.position[2]<=.42);assert.ok(Math.hypot(...s.position.map((x,i)=>x-old.position[i]))<.022);old=s;}
});
test('Drone includes controlled observation dwells without teleporting',()=>{
 let old=supportPatrolPose('DRONE',0),dwells=0;
 for(let t=.05;t<110;t+=.05){const s=supportPatrolPose('DRONE',t);assert.ok(Math.hypot(...s.position.map((x,i)=>x-old.position[i]))<.15);if(s.speed===0)dwells++;old=s;}
 assert.ok(dwells>30);
});
