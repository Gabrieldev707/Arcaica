import {spawn} from 'node:child_process';
import {readFile,writeFile,copyFile,appendFile} from 'node:fs/promises';
const root='review/frontend-completion-2026-10-06',out=`${root}/regressions/after`;
const record=JSON.parse(await readFile(`${out}/checks.json`,'utf8'));
await copyFile(`${out}/checks.json`,`${root}/regressions/t12-checks-before-continuation-${Date.now()}.json`);
const functional=JSON.parse(await readFile(`${out}/functional/results.json`,'utf8'));
if(!functional.passed||functional.results.length!==7)throw Error('Fresh seven-helper functional result required');
for(const c of record.checks)if(c.name==='functional'){c.previousStatus=c.status;c.status=0;c.evidence='functional/results.json';c.log='../t12-browser-attempt3.log';}
async function run(name,args){const child=spawn(process.execPath,args,{stdio:['ignore','pipe','pipe'],windowsHide:true});let log='';child.stdout.on('data',b=>{log+=b;process.stdout.write(b);});child.stderr.on('data',b=>{log+=b;process.stderr.write(b);});const status=await new Promise(r=>child.on('close',r));await writeFile(`${out}/${name}-continuation.log`,log);record.checks=record.checks.filter(c=>c.name!==name);record.checks.push({name,status,args});await writeFile(`${out}/checks.json`,JSON.stringify(record,null,2));console.log(JSON.stringify({name,status}));if(status!==0)throw Error(`${name} failed`);}
if(!process.argv.includes('--resume-doors')){
await run('scoped-lint',['node_modules/eslint/bin/eslint.js','src','scripts/frontend-completion-*.mjs']);
await run('workshop-agent-arm',['--test','scripts/frontend-completion-workshop-agent-arm-tests.mjs']);
await run('foundation-ui',['scripts/frontend-completion-foundation-qa.mjs']);
}
await run('doors',['scripts/frontend-completion-door-qa.mjs']);
await run('preservation',['scripts/frontend-completion-preservation.mjs']);
await run('life',['scripts/frontend-completion-life-qa.mjs','--out',`${out}/life`]);
await run('lifetime',['scripts/frontend-completion-lifetime-qa.mjs','--attempt','6']);
await appendFile(`${root}/progress.md`,'\nT12 browser attempt3: seven helpers PASS, actual natural door open/close and display cadence assertions preserved. Continuation checks recorded individually in regressions/after/checks.json; older attempts/checks remain separately preserved.\n');
