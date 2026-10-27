import {spawnSync} from 'node:child_process';import {writeFile} from 'node:fs/promises';
const out='review/room-decoration-2026-10-06/regressions',results=[];
const names=['nucleus-engine','rooms-engine','foundation','support','support-notice','support-model','support-route','alpha-final-agent','room-finalization-agent-scale','room-finalization-composition','room-finalization-selection','runtime-art'];
for(const name of names){const r=spawnSync(process.execPath,[`scripts/decor-reg-polish2-test-${name}.mjs`],{encoding:'utf8'});await writeFile(`${out}/unit/${name}.log`,r.stdout+r.stderr);const rec={name,exitCode:r.status,tests:Number(r.stdout.match(/tests (\d+)/)?.[1]??0)};results.push(rec);console.log(rec);}
for(const name of ['motion','room-route','arm','tour','bot-clearance']){const r=spawnSync(process.execPath,[`scripts/decor-reg-final-alpha-${name}-tests.mjs`],{encoding:'utf8'});await writeFile(`${out}/unit/${name}.log`,r.stdout+r.stderr);results.push({name,exitCode:r.status,tests:Number(r.stdout.match(/tests (\d+)/)?.[1]??0)});}
await writeFile(`${out}/unit-suite.json`,JSON.stringify({results,passed:results.every(r=>r.exitCode===0),notes:['Historical tests retained; derivative path expectations and output destinations adapted in separate copies. Original runtime-art failure remains explicitly reported.']},null,2));
if(results.some(r=>r.exitCode!==0))process.exitCode=1;
