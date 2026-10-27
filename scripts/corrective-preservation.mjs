import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const json=async p=>JSON.parse((await readFile(p,'utf8')).replace(/^\uFEFF/,''));
const baseline=await json('review/corrective-visual/before/hashes.json');
const allowed=new Set(['src/world/circulationPresentation.ts','src/world/AlphaPresentation.tsx','src/world/AlphaConsolidation.tsx','src/world/PlazaButterflyLife.tsx','src/world/LabRoomArt.tsx','src/world/OperationalRoomArt.tsx','src/world/visualAssets.ts','src/world/room-asset-selection.mjs','src/support/worldPresentation.ts','src/support/SupportActionProps.tsx','src/support/modelPresentation.ts','src/support/SupportBotModel.tsx','src/support/SupportWorld.tsx','src/agents/AgentTechnicalBay.tsx','src/agents/AgentStudioScene.tsx','public/assets/arcadia/manifest.json','scripts/corrective-capture.mjs']);
const changes=[],protectedFiles=[];
for(const entry of baseline){const p=entry.path.replaceAll('\\','/'),hash=createHash('sha256').update(await readFile(entry.path)).digest('hex').toUpperCase();if(hash===entry.hash)protectedFiles.push(p);else{assert.ok(allowed.has(p),`Unexpected baseline mutation: ${p}`);changes.push(p);}}
const oldManifest=await json('review/corrective-visual/before/manifest.json'),manifest=await json('public/assets/arcadia/manifest.json');
assert.deepEqual(manifest.assets.slice(0,oldManifest.assets.length),oldManifest.assets,'All historical manifest entries must stay identical');
const qa=await json('review/corrective-visual/assets/qa.json');assert.equal(qa.records.length,9);
for(const r of qa.records){const entry=manifest.assets.find(a=>a.asset===r.asset);assert.ok(entry);assert.equal(entry.bytes,r.bytes);assert.equal(entry.triangles,r.triangles);assert.equal(entry.meshes,r.meshes);}
assert.ok(protectedFiles.includes('src/world/artProfiles.ts'),'quality profiles must remain byte-identical');
const report={passed:true,snapshotFiles:baseline.length,changedAllowed:changes,unchanged:protectedFiles.length,historicalManifestEntriesUnchanged:oldManifest.assets.length,protectedFiles,coreAndContractsUnchanged:protectedFiles.filter(p=>/^src\/(core|nucleus|rooms)\//.test(p)),note:'Source snapshot preservation. Additive new files are separately covered by the asset/QA inventory; no Git checkout exists.'};
await writeFile('review/corrective-visual/preservation.json',JSON.stringify(report,null,2));console.log(JSON.stringify({passed:true,files:baseline.length,allowedChanges:changes.length,unchanged:protectedFiles.length,manifestHistorical:oldManifest.assets.length}));
