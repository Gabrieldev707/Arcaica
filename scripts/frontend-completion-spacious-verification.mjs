import {spawn} from 'node:child_process';import {mkdir,readFile,writeFile,copyFile} from 'node:fs/promises';
const root='review/frontend-completion-2026-10-06',out=`${root}/regressions/after`,summary=[];
const initial=JSON.parse(await readFile(`${out}/checks.json`));
for(const name of ['build','scoped-lint','functional','foundation-ui','doors','preservation'])if(initial.checks.find(r=>r.name===name)?.status!==0)throw Error(`T12 incomplete: ${name}`);
async function run(name,args){const child=spawn(process.execPath,args,{windowsHide:true,stdio:['ignore','pipe','pipe']});let log='';child.stdout.on('data',x=>{log+=x;process.stdout.write(x);});child.stderr.on('data',x=>{log+=x;process.stderr.write(x);});const status=await new Promise(r=>child.on('close',r));await writeFile(`${root}/regressions/spacious-${name}.log`,log);summary.push({name,args,status});await writeFile(`${root}/regressions/spacious-verification.json`,JSON.stringify({summary},null,2));if(status!==0)throw Error(`${name}: actual failure; retain output and repair before continuing`);}
const opts=new Set(process.argv.slice(2)),only=opts.has('--only-qa'),evidenceOnly=opts.has('--evidence-only');
if(!evidenceOnly){
 await run('budget-tests',['--test','scripts/frontend-completion-budget-tests.mjs']);
 await run('scoped-lint',['node_modules/eslint/bin/eslint.js','src','scripts/frontend-completion-*.mjs']);
 await run('production',['scripts/frontend-completion-production-qa.mjs']);
 await run('life',['scripts/frontend-completion-life-qa.mjs','--out',`${out}/life`]);
 await run('lifetime',['scripts/frontend-completion-lifetime-qa.mjs','--attempt','10']);
 await run('preservation',['scripts/frontend-completion-preservation.mjs']);
 if(only)process.exit(0);
 await run('performance',['scripts/frontend-completion-post-servo-performance.mjs','after-spacious-v4-batched']);
 await run('costs',['scripts/frontend-completion-effect-costs.mjs','--out',`${root}/performance/costs-spacious-v4-batched`,'--profiles','BALANCED']);
 await copyFile(`${root}/performance/scene-census.json`,`${root}/performance/scene-census-before-spacious.json`);
 await run('census',['scripts/frontend-completion-scene-census.mjs']);
 await run('asset-inventory',['scripts/frontend-completion-report-assets.mjs']);
 await run('historical-cost-report',['scripts/frontend-completion-cost-report.mjs']);
 await run('current-cost-report',['scripts/frontend-completion-current-cost-report.mjs']);
}
await mkdir(`${root}/after/raw-video`,{recursive:true});
await run('screenshots',['scripts/frontend-completion-evidence.mjs']);
await run('videos',['scripts/frontend-completion-videos.mjs']);
await run('door-evidence',['scripts/frontend-completion-door-evidence.mjs']);
await run('media',['scripts/frontend-completion-media-qa.mjs']);
await run('gallery',['scripts/frontend-completion-gallery.mjs']);
console.log(JSON.stringify({passed:true,scope:'Actual current spacious visual pass; human review remains required'}));
