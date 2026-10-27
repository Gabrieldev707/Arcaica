import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const root='review/room-decoration-2026-10-06',snapshot=JSON.parse(await readFile(`${root}/before/hashes.json`,'utf8')),changed=[],missing=[];
const before=JSON.parse(await readFile(`${root}/before/manifest.json`,'utf8')),after=JSON.parse(await readFile('public/assets/arcadia/manifest.json','utf8'));
const derivatives=[...JSON.parse(await readFile(`${root}/assets/qa.json`,'utf8')).records,...JSON.parse(await readFile(`${root}/assets/robot-qa.json`,'utf8')).records];
for(const record of derivatives)if(!after.assets.some(a=>a.asset===record.asset))after.assets.push(record);
await writeFile('public/assets/arcadia/manifest.json',JSON.stringify(after,null,2)+'\n');
for(const record of snapshot){let bytes;try{bytes=await readFile(record.path);}catch{missing.push(record.path);continue;}if(createHash('sha256').update(bytes).digest('hex')!==record.sha256)changed.push(record.path);}
const protectedChanges=changed.filter(p=>p.startsWith('src/core/')||/contracts\.ts$|\/controller\.|\/engine\.ts$/.test(p)||p.startsWith('assets/blender/')||p.startsWith('public/assets/arcadia/')&&p!=='public/assets/arcadia/manifest.json'||['src/App.tsx','src/world/artProfiles.ts','src/world/FinalPlazaReflection.tsx','src/world/sectorAlphaLayout.ts'].includes(p));
assert.deepEqual(after.assets.slice(0,before.assets.length),before.assets);assert.deepEqual(Object.fromEntries(Object.entries(after).filter(([k])=>k!=='assets')),Object.fromEntries(Object.entries(before).filter(([k])=>k!=='assets')));
const supplied=await readFile('C:/Users/gabriel/AppData/Local/Temp/codex-clipboard-fa22c054-a55d-4ee3-a324-dcf394335f2d.png'),stored=await readFile('public/assets/arcadia/branding/GitHub_User_Approved.png');assert.deepEqual(stored,supplied);
const archive='entregas/Arcadia-Final-Alpha-Polish-2026-10-05-Review-v1.zip',archiveHash=createHash('sha256').update(await readFile(archive)).digest('hex');assert.equal(archiveHash,'d6146842d9e11f6724d08bfda8f3a0e677297bc9c8f67da6250c7994d3a37202');
const report={at:new Date().toISOString(),checkedFiles:snapshot.length,changed,missing,protectedChanges,historicalManifestEntriesPreserved:before.assets.length,newAssetRecords:after.assets.length-before.assets.length,coreAndContractsByteIdentical:protectedChanges.length===0&&missing.length===0,userPNGByteIdentical:true,previousArchiveSHA256:archiveHash,git:'No .git checkout. SHA256 snapshot used.',scopeLimit:'592 baseline files protected; prior GLBs/Blends retained. Historical review/ evidence was not regenerated. Additive review captures and sources are this pass only.'};
await writeFile(`${root}/regressions/preservation.json`,JSON.stringify(report,null,2));assert.deepEqual(missing,[]);assert.deepEqual(protectedChanges,[]);console.log(report);
