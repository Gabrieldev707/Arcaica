import {spawn} from 'node:child_process';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const root='review/alpha-refinement';await mkdir(root+'/checks',{recursive:true});await mkdir(root+'/qa',{recursive:true});
const names=['consolidation-nucleus-engine-tests','consolidation-rooms-engine-tests','consolidation-foundation-tests','consolidation-agent-tests','consolidation-presentation-tests','consolidation-finish-agent-tests'];
for(const name of names){const source=await readFile(`review/alpha-final/qa/${name}.mjs`,'utf8');await writeFile(`${root}/qa/${name}.mjs`,source.replaceAll('review/alpha-final',root));}
// No historic QA source/output is edited. Unit assertions preserved verbatim.
const jobs=[['build',['node_modules/vite/bin/vite.js','build']],['types',['node_modules/typescript/bin/tsc','-b']],['lint',['node_modules/eslint/bin/eslint.js','.']],...names.map(n=>[n,[`${root}/qa/${n}.mjs`]]),['agent-refinement',['scripts/alpha-refinement-agent-tests.mjs']],['rooms-refinement',['scripts/alpha-refinement-rooms-qa.mjs']],['access-refinement',['scripts/alpha-refinement-access-qa.mjs']],['support-contracts',['scripts/support-tests.mjs']],['support-models',['scripts/support-model-tests.mjs']]];
jobs.push(['support-routes',['scripts/support-route-tests.mjs']],['support-notices',['scripts/support-notice-tests.mjs']]);
const results=await Promise.all(jobs.map(async([name,args])=>{let output='';const exitCode=await new Promise(resolve=>{const child=spawn(process.execPath,args);child.stdout.on('data',s=>output+=s);child.stderr.on('data',s=>output+=s);child.on('exit',resolve);});await writeFile(`${root}/checks/${name}.log`,output);console.log(name,exitCode);return {name,exitCode};}));
const baseline=JSON.parse(await readFile(root+'/baseline.json','utf8'));const authorized=new Set(['src/core/store.ts','src/core/types.ts']);
const protectedFiles=baseline.files.filter(e=>e.path.startsWith('assets/blender/')||e.path.startsWith('public/assets/')&&!e.path.endsWith('/manifest.json')||/^src\/(core|nucleus|rooms)\//.test(e.path));const changed=[],authorizedChanges=[];
for(const e of protectedFiles)if(createHash('sha256').update(await readFile(e.path)).digest('hex')!==e.sha256)(authorized.has(e.path)?authorizedChanges:changed).push(e.path);
results.push({name:'Protected originals, B01–03 contracts and Final Art assets',checked:protectedFiles.length,changed,authorizedChanges,authorization:'Latest user request explicitly requires auxiliary bot Core states and important-interruption notifications. Store/types bridge only; original Agent fixtures, Room/Nucleus controllers and historical assets unchanged.',exitCode:changed.length?1:0});
await writeFile(root+'/checks/validation.json',JSON.stringify({passed:results.every(r=>r.exitCode===0),results},null,2));if(results.some(r=>r.exitCode))process.exitCode=1;
