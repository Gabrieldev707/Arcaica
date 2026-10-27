import {spawnSync} from 'node:child_process';import {writeFile,mkdir,readFile} from 'node:fs/promises';
const root='review/room-decoration-2026-10-06/regressions/final-run',results=[];
for(const name of ['runtime-qa','support-execution-qa','room-motion-qa','navigation-qa','pointer-qa','nucleus-qa','rooms-qa']){
 const source=await readFile(`scripts/decor-reg-polish2-${name}.mjs`,'utf8');for(const [,directory] of source.matchAll(/(?:const (?:root|out)|const outputDir)='([^']+)'/g))await mkdir(directory,{recursive:true});
 const r=spawnSync(process.execPath,[`scripts/decor-reg-polish2-${name}.mjs`,'--gpu-auto'],{encoding:'utf8'});await writeFile(`${root}/functional/${name}.log`,r.stdout+r.stderr);results.push({name,exitCode:r.status,passed:r.status===0});await writeFile(`${root}/functional-suite.json`,JSON.stringify({results,passed:results.every(x=>x.passed)},null,2));console.log(results.at(-1));
}
if(results.some(x=>!x.passed))process.exitCode=1;
