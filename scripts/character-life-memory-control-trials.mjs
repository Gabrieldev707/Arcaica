import {spawn} from 'node:child_process';
import {mkdir,open,readFile,writeFile} from 'node:fs/promises';
const root=process.argv[2],prerequisite=process.argv[3],baseUrl=process.argv[4]??'http://127.0.0.1:1421';if(!root||!prerequisite)throw Error('New root and prerequisite results required');await mkdir(root,{recursive:true});
for(;;){let ready=false;try{ready=JSON.parse(await readFile(prerequisite,'utf8')).completed;}catch{/* prerequisite still running */}if(ready)break;await new Promise(r=>setTimeout(r,5000));}
const results=[];
for(const trial of [1,2]){
 const path=root+'/trial-'+trial,log=await open(path+'.log','wx');
 const exit=await new Promise((resolve,reject)=>{const child=spawn(process.execPath,['scripts/character-life-memory-driver-control.mjs',path,'40',baseUrl],{windowsHide:true,stdio:['ignore',log.fd,log.fd]});child.once('error',reject);child.once('close',resolve);});
 await log.close();results.push({trial,path,exit});await writeFile(root+'/results.json',JSON.stringify({completed:results.length===2,results,gate:'OPEN_PENDING_ANALYSIS'},null,2));console.log(JSON.stringify(results.at(-1)));if(exit!==0)throw Error('Invalid control trial '+trial);
}
