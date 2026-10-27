import {spawn} from 'node:child_process';
import {readFile,mkdir,open,writeFile} from 'node:fs/promises';
const root='review/character-life-memory-command-2026-10-11',results=[];
// Serialize all GPU measurements/recordings; no competing test browser.
for(;;){let ready=false;try{ready=JSON.parse(await readFile(root+'/memory/bloom-candidate-control/results.json','utf8')).completed;}catch{/* Runner has not emitted its result yet. */}if(ready)break;await new Promise(r=>setTimeout(r,5000));}
await mkdir(root+'/regressions',{recursive:true});
for(const [name,args]of [
 ['command-v3',['scripts/character-life-command-two-qa.mjs',root+'/command-v3']],
 ['command-v3-furniture',['scripts/character-life-command-proof-audit.mjs',root+'/command-v3']],
 ['functional-current',['scripts/character-life-functional-qa.mjs']],
 ['lab-current',['scripts/character-life-performance.mjs','--views','room-1','--profiles','PERFORMANCE','--repeats','2','--out',root+'/performance/after-command','--baseline','review/character-life-motion-2026-10-07/performance/after-post-review/measurements.json']],
]){
 const log=await open(root+'/regressions/'+name+'.log','wx');
 const exit=await new Promise((resolve,reject)=>{const child=spawn(process.execPath,args,{windowsHide:true,stdio:['ignore',log.fd,log.fd]});child.once('error',reject);child.once('close',resolve);});
 await log.close();results.push({name,exit,args});await writeFile(root+'/regressions/verification-queue.json',JSON.stringify({completed:false,results},null,2));console.log(JSON.stringify(results.at(-1)));
}
await writeFile(root+'/regressions/verification-queue.json',JSON.stringify({completed:true,results},null,2));
if(results.some(r=>r.exit!==0))process.exitCode=1;
