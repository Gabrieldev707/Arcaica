import {loadGLB,worldBodyBounds,furnitureBounds,signedBoxClearance} from './frontend-completion-geometry.mjs';
import {loadCompletionModules} from './character-life-test-loader.mjs';
import test from 'node:test';import assert from 'node:assert/strict';import ts from 'typescript';import {readFile,writeFile,mkdir} from 'node:fs/promises';
const out='review/character-life-motion-2026-10-07/regressions/after-2026-10-10/unit';await mkdir(out,{recursive:true});
for(const n of ['commandPresentation','roomOccupationPresentation'])await writeFile(`${out}/${n}.mjs`,ts.transpileModule(await readFile(`src/world/${n}.ts`,'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext}}).outputText.replaceAll("'./commandPresentation'","'./commandPresentation.mjs'"));
const {roomOccupationSample}=(await loadCompletionModules(['world/roomOccupationPresentation']))['world/roomOccupationPresentation'];
for(const template of ['COMMAND','LAB','WORKSHOP','ACADEMY','STUDIO'])test(`${template} visits two stations while clearing furniture and returns to access`,async()=>{
 const states=[];let old=roomOccupationSample(template,0,0,'IDLE');
 const cycle=old.cycle;const asset={COMMAND:'v3-command',LAB:'v7-lab',WORKSHOP:'v5-workshop',ACADEMY:'v6-academy',STUDIO:'v10-atelier'}[template],body=await loadGLB('public/assets/arcadia/decor-agent.glb'),parts=furnitureBounds(await loadGLB('public/assets/arcadia/completion-'+asset+'.glb'));
 for(let t=0;t<cycle;t+=.05){const s=roomOccupationSample(template,0,t,'IDLE');states.push(s);assert.ok(Math.hypot(s.x-old.x,s.z-old.z)<.07);assert.ok(Math.hypot(s.x,s.z)<(template==='COMMAND'?3.2:2.462));old=s;}
 assert.ok(new Set(states.map(s=>s.station)).size>=2,'two different physical stations');
 const first=states[0],last=roomOccupationSample(template,0,cycle,'IDLE');assert.ok(first.z>=2.2,'starts at actual front access');assert.ok(Math.hypot(first.x-last.x,first.z-last.z)<.001);
 for(const s of states){const actual=worldBodyBounds({...s,y:(template==='COMMAND'?.45:.49)+s.y,scale:2.703},body);for(const part of parts)assert.ok(signedBoxClearance(actual,part.box)>=.05,template+' actual furniture '+part.name);}
});
