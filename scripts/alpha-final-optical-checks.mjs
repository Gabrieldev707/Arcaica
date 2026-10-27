import {readFile,writeFile,mkdir,cp} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
const iteration='review/alpha-final/iterations/04';
await mkdir(iteration,{recursive:true});
const manifest=JSON.parse(await readFile('public/assets/arcadia/manifest.json','utf8'));
const metadata=JSON.parse(await readFile(`${iteration}/staging-architecture/architecture-metadata.json`,'utf8'));
for(const entry of metadata){
 assert.ok(!manifest.assets.some(a=>a.asset===entry.asset),'v3 is a new version, not an overwrite');
 manifest.assets.push(entry);
}
await writeFile('public/assets/arcadia/manifest.json',JSON.stringify(manifest,null,2));
await cp('review/alpha-final/screenshots',`${iteration}/before-optical/screenshots`,{recursive:true,errorOnExist:true,force:false});
await cp('review/alpha-final/video',`${iteration}/before-optical/video`,{recursive:true,errorOnExist:true,force:false});
let qa=await readFile('scripts/alpha-final-architecture-v2-qa.mjs','utf8');
qa=qa.replaceAll('iterations/02','iterations/04').replaceAll('-v2','-v3');
await writeFile(`${iteration}/architecture-qa.mjs`,qa);
const code=await new Promise((resolve,reject)=>{const p=spawn(process.execPath,[`${iteration}/architecture-qa.mjs`],{stdio:'inherit'});p.once('error',reject);p.once('exit',resolve);});
assert.equal(code,0);
// Same optical meshes, greater width: no added vertices/material batches.
const before=JSON.parse(await readFile('review/alpha-final/iterations/02/architecture-qa.json','utf8')).results;
const after=JSON.parse(await readFile(`${iteration}/architecture-qa.json`,'utf8')).results;
for(const row of after){const previous=before.find(r=>r.asset===row.asset.replace('-v3','-v2'));assert.equal(row.triangles,previous.triangles);assert.equal(row.meshes,previous.meshes);}
console.log('v3 retains v2 triangle and material-batch counts');
