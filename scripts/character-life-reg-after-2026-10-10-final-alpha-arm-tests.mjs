import test from 'node:test';import assert from 'node:assert/strict';import ts from 'typescript';import {readFile,writeFile} from 'node:fs/promises';
const out='review/character-life-motion-2026-10-07/regressions/after-2026-10-10/unit';
await writeFile(`${out}/workshopArmPresentation.mjs`,ts.transpileModule(await readFile('src/world/workshopArmPresentation.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext}}).outputText.replaceAll("'./commandPresentation'","'./commandPresentation.mjs'"));
const {workshopArmPose}=await import(`../${out}/workshopArmPresentation.mjs`);
test('Repair gripper stays on held component through the complete working cycle',()=>{
 let previous=workshopArmPose(0);
 for(let t=.01;t<40;t+=.01){const p=workshopArmPose(t);assert.ok([p.yaw,p.shoulder,p.elbow,p.wrist].every(Number.isFinite));assert.ok(Math.abs(p.yaw-previous.yaw)<.025);
  const x=-.52*Math.sin(p.shoulder)+.43*Math.cos(p.shoulder+p.elbow)+.11,y=.738+.52*Math.cos(p.shoulder)+.43*Math.sin(p.shoulder+p.elbow)-.19;
  const tip=[-1.70+Math.cos(p.yaw)*x,y,.18-Math.sin(p.yaw)*x];
  if(p.held)assert.ok(Math.hypot(...tip.map((v,i)=>v-p.part[i]))<.002,`component floats away at ${t}: ${tip} != ${p.part}`);previous=p;
 }
});
