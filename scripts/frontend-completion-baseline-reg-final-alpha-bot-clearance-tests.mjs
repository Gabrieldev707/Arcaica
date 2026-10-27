import test from 'node:test';import assert from 'node:assert/strict';import ts from 'typescript';import {readFile,writeFile,mkdir} from 'node:fs/promises';
const out='review/frontend-completion-2026-10-06/regressions/baseline/unit';await mkdir(out,{recursive:true});
for(const [n,path] of [['commandPresentation','world/commandPresentation'],['roomOccupationPresentation','world/roomOccupationPresentation'],['worldPresentation','support/worldPresentation'],['fixtures','support/fixtures']])await writeFile(`${out}/${n}.mjs`,ts.transpileModule(await readFile(`src/${path}.ts`,'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replaceAll("'./commandPresentation'","'./commandPresentation.mjs'"));
const {roomOccupationSample}=await import(`../${out}/roomOccupationPresentation.mjs`),{supportPatrolPose}=await import(`../${out}/worldPresentation.mjs`),{createSupportBots}=await import(`../${out}/fixtures.mjs`);
test('Command route keeps its body clear of Git Bot and current authored furniture',()=>{
 const git=createSupportBots().find(b=>b.kind==='GIT').location.anchor,anchor=[git[0]+8.827619,git[2]+6.811435];let min=Infinity;
 // Current Blender spacing: two retained/repositioned strategy chairs; others removed.
 const fixtures=[{x:0,z:0,r:1.10},{x:-.83,z:-1.35,r:.37},{x:.83,z:-1.35,r:.37},{x:-2.45,z:-.32,r:.82},{x:2.45,z:-.32,r:.82},{x:2.72,z:1.32,r:.42},{x:-2.8,z:1.2,r:.42}];
 for(let t=0;t<104;t+=.01)for(const lane of [0,1]){const p=roomOccupationSample('COMMAND',lane,t,'IDLE');min=Math.min(min,Math.hypot(p.x-anchor[0],p.z-anchor[1]));for(const f of fixtures)assert.ok(Math.hypot(p.x-f.x,p.z-f.z)-f.r>.28,`Command lane ${lane} furniture ${JSON.stringify(f)} at ${t}`);}assert.ok(min>.60,`Git clearance ${min}`);console.log('Minimum Git body separation',min);
});
test('Workshop Agent and settled Maintenance stay separated over the full 312-second phase combination',()=>{
 const bot=createSupportBots().find(b=>b.kind==='MAINTENANCE'),origin=[bot.location.anchor[0]+10.516353,bot.location.anchor[2]-3.705243];let x=origin[0],z=origin[1],min=Infinity;
 for(let t=0;t<624;t+=1/60){const p=supportPatrolPose('MAINTENANCE',t),weight=1-Math.exp(-2.8/60);x+=(origin[0]+p.position[0]-x)*weight;z+=(origin[1]+p.position[2]-z)*weight;for(const i of [0,1]){const a=roomOccupationSample('WORKSHOP',i,t,'IDLE');min=Math.min(min,Math.hypot(a.x-x,a.z-z));}}assert.ok(min>.65,`Maintenance clearance ${min}`);console.log('Minimum Maintenance body separation',min);
});
