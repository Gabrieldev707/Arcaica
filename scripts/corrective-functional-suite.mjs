import {spawnSync} from 'node:child_process';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
const root='review/corrective-visual/regressions',results=[];await mkdir(root,{recursive:true});
const only=process.argv.includes('--only')?process.argv[process.argv.indexOf('--only')+1].split(','):null;
for(const script of only??['corrective-runtime-qa','corrective-support-execution-qa','corrective-room-motion-qa','corrective-navigation-qa','corrective-pointer-qa']){
 const result=spawnSync(process.execPath,[`scripts/${script}.mjs`],{encoding:'utf8'});
 await writeFile(`${root}/${script}.log`,result.stdout+result.stderr);results.push({script,exitCode:result.status,passed:result.status===0});console.log(JSON.stringify(results.at(-1)));
}
const all=only?(JSON.parse(await readFile(root+'/functional-suite.json','utf8')).results.map(r=>results.find(next=>next.script===r.script)??r)):results;
await writeFile(root+'/functional-suite.json',JSON.stringify({passed:all.every(r=>r.passed),results:all},null,2));if(all.some(r=>!r.passed))process.exitCode=1;
