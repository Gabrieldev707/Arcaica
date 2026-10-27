import test from 'node:test';import assert from 'node:assert/strict';import ts from 'typescript';import {readFile,writeFile,mkdir} from 'node:fs/promises';
const out='review/frontend-completion-2026-10-06/regressions/baseline/unit';await mkdir(out,{recursive:true});
for(const n of ['commandPresentation','roomOccupationPresentation'])await writeFile(`${out}/${n}.mjs`,ts.transpileModule(await readFile(`src/world/${n}.ts`,'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext}}).outputText.replaceAll("'./commandPresentation'","'./commandPresentation.mjs'"));
const {roomOccupationSample}=await import(`../${out}/roomOccupationPresentation.mjs`);
for(const template of ['COMMAND','LAB','WORKSHOP','ACADEMY','STUDIO'])test(`${template} visits two stations while clearing furniture and returns to access`,()=>{
 const states=[];let old=roomOccupationSample(template,0,0,'IDLE');
 const cycle=['LAB','STUDIO'].includes(template)?40:52;
 for(let t=0;t<cycle;t+=.05){const s=roomOccupationSample(template,0,t,'IDLE');states.push(s);assert.ok(Math.hypot(s.x-old.x,s.z-old.z)<.07);assert.ok(s.x>=-1.100001&&s.x<=(template==='COMMAND'?2.150001:1.600001)&&s.z>=-.650001&&s.z<=2.350001);old=s;}
 assert.ok(new Set(states.map(s=>s.station)).size>=2,'two different physical stations');
 const first=states[0],last=roomOccupationSample(template,0,cycle,'IDLE');assert.ok(first.z>=2.2,'starts at actual front access');assert.ok(Math.hypot(first.x-last.x,first.z-last.z)<.001);
 for(const s of states){if(template==='LAB')assert.ok(!(s.x>-.84-.25&&s.x<.84+.25&&s.z>-.76-.25&&s.z<.18+.25));if(template==='STUDIO')assert.ok(!(s.x>-.64-.25&&s.x<1.08+.25&&s.z>-.18-.25&&s.z<.74+.25));if(template==='WORKSHOP')assert.ok(!(s.x>-1.2&&s.x<1.2&&s.z>-1.0&&s.z<.38));}
});
