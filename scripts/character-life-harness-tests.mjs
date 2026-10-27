import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile} from 'node:fs/promises';
let harness;try{harness=await import('./character-life-test-loader.mjs');}catch{/* explicit RED before loader exists */}
test('loader preserves TS source and compiles relative closure into its requested new destination',async()=>{
 assert.ok(harness,'Character-life loader missing');
 const root='review/character-life-motion-2026-10-07/regressions/loader';await mkdir(root,{recursive:true});
 const dir=await mkdtemp(root+'/case-');await writeFile(dir+'/dep.ts','export const n:number=40;');
 const file=dir+'/fixture.ts';await writeFile(file,"import {n} from './dep'; export const answer:number=n+2;");
 const before=await readFile(file);const m=await harness.loadLifeModules([file],{outRoot:dir+'/compiled'});
 assert.equal(m.fixture.answer,42);assert.deepEqual(await readFile(file),before);
 assert.ok((await readFile(dir+'/compiled/fixture.mjs','utf8')).includes('./dep.mjs'));
});
