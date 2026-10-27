import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const out='review/character-life-motion-2026-10-07/regressions/after-2026-10-10/regressions/unit/runtime-art';await mkdir(out,{recursive:true});
await writeFile(`${out}/profiles.mjs`,ts.transpileModule(await readFile('src/world/artProfiles.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext}}).outputText);
const {artProfiles,artProfile}=await import(`../${out}/profiles.mjs`);
test('AUTO stays BALANCED; lower frame rate cannot change fidelity without user choice',()=>{assert.equal(artProfile('AUTO'),artProfiles.BALANCED);for(const key of Object.keys(artProfiles))assert.equal(artProfile(key),artProfiles[key]);});
test('presets bound screen-space allocations and emission while retaining environment in every profile',()=>{for(const p of Object.values(artProfiles)){assert.ok(p.aoScale>=0&&p.aoScale<=.5);assert.ok(p.bloom>=0&&p.bloom<.08);assert.ok(p.environment>0);assert.ok(p.shadow<=4096);}assert.equal(artProfiles.PERFORMANCE.aoScale,0);assert.equal(artProfiles.PERFORMANCE.bloom,0);assert.equal(artProfiles.HIGH.glass,'TRANSMISSION');});
test('all baseline Core, Room, UI and final source assets remain byte-identical outside the four declared visual files',async()=>{
 const baseline=JSON.parse(await readFile('review/runtime-final-art/baseline.json','utf8'));let checked=0;
 for(const e of baseline.files){if(/(?:src\\world\\(?:World|CanonicalAssets|HabitatLife)\.tsx|public\\assets\\arcadia\\manifest\.json)$/.test(e.path))continue;assert.equal(createHash('sha256').update(await readFile(e.path)).digest('hex'),e.sha256,e.path);checked++;}assert.ok(checked>=35);console.log(`Protected current-baseline files: ${checked}`);
});
