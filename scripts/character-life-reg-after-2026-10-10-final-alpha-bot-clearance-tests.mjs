import {loadCompletionModules} from './character-life-test-loader.mjs';
import test from 'node:test';import assert from 'node:assert/strict';import ts from 'typescript';import {readFile,writeFile,mkdir} from 'node:fs/promises';
const out='review/character-life-motion-2026-10-07/regressions/after-2026-10-10/unit';await mkdir(out,{recursive:true});
for(const [n,path] of [['commandPresentation','world/commandPresentation'],['roomOccupationPresentation','world/roomOccupationPresentation'],['worldPresentation','support/worldPresentation'],['fixtures','support/fixtures']])await writeFile(`${out}/${n}.mjs`,ts.transpileModule(await readFile(`src/${path}.ts`,'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replaceAll("'./commandPresentation'","'./commandPresentation.mjs'"));
const {roomOccupationSample}=(await loadCompletionModules(['world/roomOccupationPresentation']))['world/roomOccupationPresentation'],{supportPatrolPose}=(await loadCompletionModules(['support/worldPresentation']))['support/worldPresentation'],{createSupportBots}=(await loadCompletionModules(['support/fixtures']))['support/fixtures'];
test('Command route keeps complete bodies clear of protected Git and current authored furniture',async()=>{
 const {loadGLB,worldBodyBounds,furnitureBounds,signedBoxClearance}=await import('./frontend-completion-geometry.mjs');
 const body=await loadGLB('public/assets/arcadia/decor-agent.glb'),git=await loadGLB('public/assets/arcadia/identity-user-v2-git.glb'),parts=furnitureBounds(await loadGLB('public/assets/arcadia/completion-v3-command.glb'));
 const anchor=createSupportBots().find(b=>b.kind==='GIT').location.anchor;
 const official=worldBodyBounds({x:anchor[0]+8.827619,y:anchor[1],z:anchor[2]+6.811435,yaw:-2.22,scale:3.25},git);let min=Infinity;
 for(let t=0;t<roomOccupationSample('COMMAND',0,0,'IDLE').cycle;t+=.05)for(const lane of [0,1]){const p=roomOccupationSample('COMMAND',lane,t,'IDLE'),actual=worldBodyBounds({...p,y:.45,scale:2.703},body);min=Math.min(min,signedBoxClearance(actual,official));for(const part of parts)assert.ok(signedBoxClearance(actual,part.box)>=.05,'Command furniture '+part.name+' at '+t);}
 assert.ok(min>=.08,'Actual protected Git body gap '+min);console.log('Minimum full-body Git gap',min);
});

test('Workshop Agent and settled Maintenance stay separated over the full 312-second phase combination',()=>{
 const bot=createSupportBots().find(b=>b.kind==='MAINTENANCE'),origin=[bot.location.anchor[0]+10.516353,bot.location.anchor[2]-3.705243];let x=origin[0],z=origin[1],min=Infinity;
 for(let t=0;t<624;t+=1/60){const p=supportPatrolPose('MAINTENANCE',t),weight=1-Math.exp(-2.8/60);x+=(origin[0]+p.position[0]-x)*weight;z+=(origin[1]+p.position[2]-z)*weight;for(const i of [0,1]){const a=roomOccupationSample('WORKSHOP',i,t,'IDLE');min=Math.min(min,Math.hypot(a.x-x,a.z-z));}}assert.ok(min>.65,`Maintenance clearance ${min}`);console.log('Minimum Maintenance body separation',min);
});
