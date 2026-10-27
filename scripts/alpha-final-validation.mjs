import {spawn} from 'node:child_process';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const out='review/alpha-final';await mkdir(`${out}/checks`,{recursive:true});
const jobs=[['build',['node_modules/vite/bin/vite.js','build']],['types',['node_modules/typescript/bin/tsc','-b']],['lint',['node_modules/eslint/bin/eslint.js','.']],
 ['alpha-final-agent-contracts',['scripts/alpha-final-agent-tests.mjs']],
 ...['consolidation-nucleus-engine-tests','consolidation-rooms-engine-tests','consolidation-foundation-tests','consolidation-agent-tests','consolidation-presentation-tests','consolidation-finish-agent-tests'].map(n=>[n,[`${out}/qa/${n}.mjs`]])];
const results=await Promise.all(jobs.map(async([name,args])=>{let output='';const exitCode=await new Promise((resolve,reject)=>{const p=spawn(process.execPath,args);p.stdout.on('data',s=>output+=s);p.stderr.on('data',s=>output+=s);p.on('error',reject);p.on('exit',resolve);});await writeFile(`${out}/checks/${name}.log`,output);console.log(name,exitCode);return {name,exitCode};}));
const baseline=JSON.parse(await readFile(`${out}/baseline.json`,'utf8'));const protectedFiles=baseline.files.filter(e=>e.path.startsWith('assets/blender/')||e.path.startsWith('public/assets/')&&!e.path.endsWith('/manifest.json')||/^src\/(core|nucleus|rooms)\//.test(e.path));const changed=[];
for(const e of protectedFiles)if(createHash('sha256').update(await readFile(e.path)).digest('hex')!==e.sha256)changed.push(e.path);
results.push({name:'Protected Core, room contracts, original Blender/GLB sources',checked:protectedFiles.length,changed,exitCode:changed.length?1:0});
await writeFile(`${out}/checks/validation.json`,JSON.stringify({passed:results.every(r=>r.exitCode===0),results},null,2));if(results.some(r=>r.exitCode))process.exitCode=1;
