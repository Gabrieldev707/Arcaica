import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const out='review/alpha-consolidation';await mkdir(`${out}/checks`,{recursive:true});const results=[];
for(const [name,oldDir] of [['nucleus-engine-tests','block-02'],['rooms-engine-tests','block-03']]){
 const original=await readFile(`scripts/${name}.mjs`,'utf8');const path=`scripts/consolidation-${name}.mjs`;await writeFile(path,original.replaceAll(`review/${oldDir}/unit`,`${out}/unit-${oldDir}`));const result=spawnSync(process.execPath,[path],{encoding:'utf8'});await writeFile(`${out}/checks/${name}.log`,result.stdout+result.stderr);results.push({name,exitCode:result.status,originalHash:createHash('sha256').update(original).digest('hex'),adaptation:'Output path only; every assertion unchanged.'});console.log(name,result.status);
}
const baseline=JSON.parse(await readFile(`${out}/baseline.json`));const protectedFiles=baseline.filter(e=>!e.path.endsWith('/manifest.json')&&!e.path.includes('/__pycache__/'));const changed=[];for(const record of protectedFiles)if(createHash('sha256').update(await readFile(record.path)).digest('hex')!==record.sha256)changed.push(record.path);
const generatedCaches=[];for(const record of baseline.filter(e=>e.path.includes('/__pycache__/'))){const actual=createHash('sha256').update(await readFile(record.path)).digest('hex');generatedCaches.push({...record,actual,changed:actual!==record.sha256,classification:'Generated Python bytecode; not source or historical evidence.'});}results.push({name:'Generated caches audited separately',records:generatedCaches});
results.push({name:'Protected sources and historical assets',checked:protectedFiles.length,changed,exitCode:changed.length?1:0});
const manifestBefore=JSON.parse(await readFile('review/alpha-finish/baseline.json'));const manifest=JSON.parse(await readFile('public/assets/arcadia/manifest.json'));results.push({name:'Versioned asset manifest',entries:manifest.assets?.length??manifest.length,baselineRecords:manifestBefore.length});
await writeFile(`${out}/checks/core-and-protected.json`,JSON.stringify({passed:results.every(r=>!r.exitCode),results},null,2));if(results.some(r=>r.exitCode))process.exitCode=1;
