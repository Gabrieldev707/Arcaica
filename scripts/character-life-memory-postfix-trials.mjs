import {spawn} from 'node:child_process';
import {mkdir,open,writeFile} from 'node:fs/promises';
const root=process.argv[2];if(!root)throw Error('New evidence root required');await mkdir(root,{recursive:true});const results=[];
for(const trial of [1,2]){
 const path=root+'/trial-'+trial,log=await open(path+'.log','wx');
 const exit=await new Promise((resolve,reject)=>{const child=spawn(process.execPath,['scripts/character-life-memory-isolation.mjs',path,'A','40'],{windowsHide:true,stdio:['ignore',log.fd,log.fd]});child.once('error',reject);child.once('close',resolve);});
 await log.close();results.push({trial,path,exit});await writeFile(root+'/results.json',JSON.stringify({completed:results.length===2,results,gate:'OPEN_PENDING_ANALYSIS'},null,2));console.log(JSON.stringify(results.at(-1)));if(exit!==0)throw Error('Invalid memory trial '+trial);
}
