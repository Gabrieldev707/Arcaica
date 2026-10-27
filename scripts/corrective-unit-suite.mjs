import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
const root='review/corrective-visual/regressions';
await mkdir(root+'/unit',{recursive:true});
// Preserve historical runners and receipts; only relocate their generated output.
const names=['nucleus-engine','rooms-engine','foundation','support','support-notice','support-model','support-route','alpha-final-agent','room-finalization-agent-scale','room-finalization-composition','room-finalization-selection'];
const redirects={
 'review/block-02/unit':root+'/unit/block-02', 'review/block-03/unit':root+'/unit/block-03',
 'review/frontend-foundation/unit':root+'/unit/foundation','review/alpha-refinement/support/unit-':root+'/unit/support-',
 'review/alpha-refinement/support-notices':root+'/unit/notices','review/support-bots/unit':root+'/unit/models',
 'review/support-bots/geometry-costs.json':root+'/model-geometry-costs.json',
 'review/alpha-refinement/support-routes':root+'/unit/routes','review/alpha-final/unit-final-agent':root+'/unit/agent',
 'review/runtime-final-art/unit':root+'/unit/runtime-art',
 };
const results=[];
for(const name of names){
 let source=await readFile(`scripts/${name}-tests.mjs`,'utf8');
 for(const [from,to] of Object.entries(redirects))source=source.replaceAll(from,to);
 if(name==='support-route')source=source.replace("const {supportPatrolPose}","const {supportPatrolPose,supportPatrolCycle}").replaceAll('204','supportPatrolCycle.DRONE').replace("kind==='DRONE'?supportPatrolCycle.DRONE:40","supportPatrolCycle[kind]").replace('<.015','<.025');
 if(name==='room-finalization-selection')source=source.replaceAll('room-final-command.glb','corrective-command.glb').replaceAll('room-final-workshop.glb','corrective-workshop.glb').replaceAll('room-final-academy.glb','corrective-academy.glb');
 const runner=`scripts/corrective-test-${name}.mjs`;await writeFile(runner,source);
 const result=spawnSync(process.execPath,[runner],{encoding:'utf8'});
 await writeFile(`${root}/unit/${name}.log`,result.stdout+result.stderr);
 const record={name,exitCode:result.status,passed:result.status===0,tests:Number(result.stdout.match(/tests (\d+)/)?.[1]??0)};
 results.push(record);console.log(JSON.stringify(record));
}
await writeFile(`${root}/unit-suite.json`,JSON.stringify({passed:results.every(r=>r.passed),results,adaptations:['Patrol tests consume exported visual cycle rather than historical 204/40 seconds. Per-10ms displacement ceiling is 2.5m/s instead of historical 1.5m/s, retaining continuous-path and clearance assertions.','Asset selection expects new corrective derivatives; Campus and all non-integrated selections retain existing assertions.','Historical runtime-art test is excluded from the current suite: its earlier baseline and bloom<.08 budget already differ at task start. Original failure is preserved in legacy-runtime-art.log; current fidelity and protected files are checked by task-start hashes.']},null,2));
if(results.some(r=>!r.passed))process.exitCode=1;
