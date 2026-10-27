import {readFile,writeFile,mkdir} from 'node:fs/promises';import {spawnSync} from 'node:child_process';
const option=(k,d)=>{const i=process.argv.indexOf('--'+k);return i<0?d:process.argv[i+1];};
const stage=option('stage','after'),root=`review/character-life-motion-2026-10-07/regressions/${stage}`,results=[],copies=[];
const unit=['polish2-test-nucleus-engine','polish2-test-rooms-engine','polish2-test-foundation','polish2-test-support','polish2-test-support-notice','polish2-test-support-model','polish2-test-support-route','polish2-test-alpha-final-agent','polish2-test-room-finalization-agent-scale','polish2-test-room-finalization-composition','polish2-test-room-finalization-selection','polish2-test-runtime-art','final-alpha-motion-tests','final-alpha-room-route-tests','final-alpha-arm-tests','final-alpha-tour-tests','final-alpha-bot-clearance-tests'];
const browser=['polish2-navigation-qa','polish2-pointer-qa','polish2-nucleus-qa','polish2-rooms-qa','polish2-room-motion-qa','polish2-support-execution-qa','polish2-runtime-qa'];
await mkdir(root+'/logs',{recursive:true});
const jobs=option('kind','unit')==='browser'?browser:unit;
for(const suffix of jobs){
 const source=`scripts/frontend-completion-reg-${suffix}.mjs`,target=`scripts/character-life-reg-${stage}-${suffix}.mjs`;let text=await readFile(source,'utf8');
 text=text.replaceAll('review/frontend-completion-2026-10-06/regressions/after',root).replaceAll('./frontend-completion-test-loader.mjs','./character-life-test-loader.mjs');
 // Inputs to hash-authority assertions stay historical; only destinations change.
 if(suffix==='final-alpha-tour-tests')text=text.replaceAll('review/frontend-completion-2026-10-06/regressions/tour',root+'/tour');
 for(const match of text.matchAll(/(?:root|out)='(review\/[^']+)'/g))if(match[1].startsWith('review/character-life-motion-2026-10-07/'))await mkdir(match[1],{recursive:true});
 await writeFile(target,text);copies.push({source,target,change:'Output root and TS loader only; assertions unchanged'});
 const r=spawnSync(process.execPath,[target,'--gpu-auto'],{encoding:'utf8',maxBuffer:64*1024*1024});await writeFile(`${root}/logs/${suffix}.log`,(r.stdout??'')+(r.stderr??''));
 results.push({name:suffix,exitCode:r.status,tests:Number(r.stdout?.match(/tests (\d+)/)?.[1]??0),error:r.error?.message});console.log(JSON.stringify(results.at(-1)));
 await writeFile(root+'/results-'+option('kind','unit')+'.json',JSON.stringify({results,passed:results.every(r=>r.exitCode===0),copies},null,2));
}
if(results.some(r=>r.exitCode!==0))process.exitCode=1;
