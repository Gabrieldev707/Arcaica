import {spawn} from 'node:child_process';import {mkdir,writeFile,readFile} from 'node:fs/promises';
const out='review/frontend-completion-2026-10-06/regressions/after',checks=[];await mkdir(out,{recursive:true});
async function run(name,executable,args){const child=spawn(executable,args,{stdio:['ignore','pipe','pipe'],windowsHide:true});let log='';child.stdout.on('data',b=>{log+=b;process.stdout.write(b);});child.stderr.on('data',b=>{log+=b;process.stderr.write(b);});const status=await new Promise(r=>child.on('close',r));await writeFile(`${out}/${name}.log`,log);checks.push({name,status,args});await writeFile(`${out}/checks.json`,JSON.stringify({checks},null,2));console.log(JSON.stringify({name,status}));return status;}
if(await run('build','powershell.exe',['-NoProfile','-Command','npm run build']))throw new Error('Build failed');
await run('full-lint','powershell.exe',['-NoProfile','-Command','npm run lint']);
if(await run('scoped-lint',process.execPath,['node_modules/eslint/bin/eslint.js','src','scripts/frontend-completion-*.mjs']))throw new Error('New-code lint failed');
await run('unit',process.execPath,['scripts/frontend-completion-unit-suite.mjs']);const unit=JSON.parse(await readFile(`${out}/unit/results.json`));if(!unit.newChecksPassed||unit.results.some(r=>r.status!==0&&r.name!=='polish2-test-runtime-art'))throw new Error('New or unexpected regression failure');
if(await run('functional',process.execPath,['scripts/frontend-completion-functional-suite.mjs']))throw new Error('Functional regression failure');
if(await run('foundation-ui',process.execPath,['scripts/frontend-completion-foundation-qa.mjs']))throw new Error('Foundation UI regression failed');
if(await run('doors',process.execPath,['scripts/frontend-completion-door-qa.mjs']))throw new Error('Door/emergency/proxy regression failed');
if(await run('preservation',process.execPath,['scripts/frontend-completion-preservation.mjs']))throw new Error('Protected preservation failed');
