import {spawn} from 'node:child_process';
import {mkdir,open,readFile,writeFile} from 'node:fs/promises';
const root='review/character-life-memory-command-2026-10-11',out=root+'/memory/corrected-extended';
await mkdir(out,{recursive:true});
// Wait until the other GPU verification finishes; do not compete for GPU time.
for(;;){let ready=false;try{ready=JSON.parse(await readFile(root+'/regressions/verification-queue.json','utf8')).completed;}catch{/* pending */}if(ready)break;await new Promise(r=>setTimeout(r,5000));}
const results=[];
for(const trial of [1,2]){
 const path=out+'/trial-'+trial,log=await open(path+'.log','wx');
 const exit=await new Promise((resolve,reject)=>{const child=spawn(process.execPath,['scripts/character-life-memory-driver-control.mjs',path,'100','http://127.0.0.1:1425'],{windowsHide:true,stdio:['ignore',log.fd,log.fd]});child.once('error',reject);child.once('close',resolve);});
 await log.close();results.push({trial,path,exit});await writeFile(out+'/results.json',JSON.stringify({completed:results.length===2,cycles:100,warmup:40,results,gate:'OPEN_PENDING_FULL_WINDOW_ANALYSIS'},null,2));console.log(JSON.stringify(results.at(-1)));if(exit!==0)throw Error('Invalid extended trial '+trial);
}
