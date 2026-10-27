import {spawn} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
const directory='review/alpha-final/checks';await mkdir(directory,{recursive:true});
const jobs=[
 ['capture','review/alpha-final/qa/consolidation-final-capture.mjs'],
 ['life','review/alpha-final/qa/life.mjs'],
 ['profiles','review/alpha-final/qa/profiles.mjs'],
 ['performance','review/alpha-final/qa/performance.mjs'],
 ['interior-performance','review/alpha-final/qa/interior-performance.mjs'],
 ['costs','review/alpha-final/qa/costs.mjs'],
];
const results=[];
for(const [name,file] of jobs){
 console.log('START',name);const startedAt=new Date().toISOString(),log=[];
 const exitCode=await new Promise((resolve,reject)=>{
  const p=spawn(process.execPath,[file],{env:{...process.env,ARCADIA_REVIEW_OUT:'review/alpha-final'}});
  p.stdout.on('data',s=>{log.push(String(s));if(name!=='performance'&&name!=='interior-performance'||String(s).trim().startsWith('{"width"'))process.stdout.write(s);});p.stderr.on('data',s=>{log.push(String(s));process.stderr.write(s);});
  p.once('error',reject);p.once('exit',resolve);
 });
 await writeFile(`${directory}/final-${name}.log`,log.join(''));
 results.push({name,file,startedAt,finishedAt:new Date().toISOString(),exitCode});
 await writeFile(`${directory}/final-measurement-run.json`,JSON.stringify({passed:results.length===jobs.length&&results.every(r=>r.exitCode===0),results},null,2));
 console.log('DONE',name,exitCode);if(exitCode!==0)process.exit(exitCode||1);
}
