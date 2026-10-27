import {spawn} from 'node:child_process';import {mkdir,open,writeFile} from 'node:fs/promises';
const out='review/character-life-motion-2026-10-07/iterations/t13-post-review-chain';await mkdir(out,{recursive:true});const results=[];
const tasks=[
['cleanup-red',['scripts/character-life-cleanup-qa.mjs','--baseline'],1],
['cleanup-green',['scripts/character-life-cleanup-qa.mjs'],0],
['build',['C:/nvm4w/nodejs/node_modules/npm/bin/npm-cli.js','run','build'],0],
['unit',['scripts/character-life-unit-suite.mjs'],0],
['preservation',['scripts/character-life-preservation.mjs','--check'],0],
['matrix',['scripts/character-life-performance.mjs','--stage','after-post-review','--views','panorama,room-0,room-1,room-2,room-3,room-4','--profiles','HIGH,BALANCED,PERFORMANCE','--repeats','2','--frames','120,360','--baseline','review/frontend-completion-2026-10-06/performance/before/measurements.json','--out','review/character-life-motion-2026-10-07/performance/after-post-review'],0],
['videos',['scripts/character-life-videos.mjs','t13-current-video'],0],
['browser',['scripts/character-life-regressions.mjs','--stage','after-post-review','--kind','browser'],0],
['lifetime',['scripts/character-life-lifetime-qa.mjs'],0]
];
for(const[name,args,expected]of tasks){console.log(JSON.stringify({stage:name,event:'START',at:new Date().toISOString()}));const fh=await open(out+'/'+name+'.log','wx');const start=Date.now();const exit=await new Promise((resolve,reject)=>{const p=spawn(process.execPath,args,{cwd:process.cwd(),windowsHide:true,stdio:['ignore',fh.fd,fh.fd]});p.once('error',reject);p.once('close',resolve);});await fh.close();results.push({name,args,exit,expected,durationMs:Date.now()-start});await writeFile(out+'/results.json',JSON.stringify({results,complete:results.length===tasks.length,passed:results.every(r=>r.exit===r.expected)},null,2));console.log(JSON.stringify({...results.at(-1),event:'END'}));if(exit!==expected){process.exitCode=1;break;}}
