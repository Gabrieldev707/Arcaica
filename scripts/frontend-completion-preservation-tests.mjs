import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdir,mkdtemp,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
const baseline=await import('./frontend-completion-baseline.mjs').catch(()=>null);
const preservation=await import('./frontend-completion-preservation.mjs').catch(()=>null);
test('protected byte mutation is detected in a real temporary tree',async()=>{
 assert.ok(baseline?.snapshotFiles&&preservation?.verifyProtectedFiles,'Missing preservation implementation');
 const parent='review/frontend-completion-2026-10-06/regressions/fixtures';await mkdir(parent,{recursive:true});const dir=await mkdtemp(join(parent,'preservation-'));
 await mkdir(join(dir,'src/core'),{recursive:true});await writeFile(join(dir,'src/core/types.ts'),'protected');
 const before=await baseline.snapshotFiles(dir,['src/core/types.ts']);
 assert.equal((await preservation.verifyProtectedFiles(dir,before)).passed,true);
 await writeFile(join(dir,'src/core/types.ts'),'protecteD');
 const report=await preservation.verifyProtectedFiles(dir,before);assert.equal(report.passed,false);assert.deepEqual(report.protectedChanges,['src/core/types.ts']);
});
test('missing protected file does not become a passing comparison',async()=>{
 assert.ok(preservation?.verifyProtectedFiles,'Missing preservation implementation');
 const report=await preservation.verifyProtectedFiles('review/frontend-completion-2026-10-06/regressions/fixtures',[{path:'missing.glb',sha256:'a',bytes:1}]);assert.equal(report.passed,false);
});
test('new files cannot smuggle a Core mutation outside the approved allowlist',async()=>{
 assert.ok(preservation.classifyNewFiles,'Missing additive classification');const dir=await mkdtemp('review/frontend-completion-2026-10-06/regressions/fixtures/classification-');await mkdir(join(dir,'src/core'),{recursive:true});await writeFile(join(dir,'src/core/extra.ts'),'new Core');const report=await preservation.classifyNewFiles(dir,[]);assert.equal(report.passed,false);assert.deepEqual(report.unapproved,['src/core/extra.ts']);
});
