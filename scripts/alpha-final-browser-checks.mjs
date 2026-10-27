import {spawn} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
const root='review/alpha-final';await mkdir(`${root}/checks`,{recursive:true});
const results=[];
for(const name of ['life','finish-doors-qa','profiles','finish-routine-qa','foundation','foundation-review']){
 let output='';const exitCode=await new Promise((resolve,reject)=>{const p=spawn(process.execPath,[`${root}/qa/${name}.mjs`]);p.stdout.on('data',s=>output+=s);p.stderr.on('data',s=>output+=s);p.on('error',reject);p.on('exit',resolve);});
 await writeFile(`${root}/checks/${name}.log`,output);results.push({name,exitCode});console.log(name,exitCode);await writeFile(`${root}/checks/browser-suite.json`,JSON.stringify({passed:results.length===6&&results.every(r=>r.exitCode===0),results},null,2));
}
if(results.some(r=>r.exitCode))process.exitCode=1;
