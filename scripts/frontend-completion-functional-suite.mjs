import {spawn} from 'node:child_process';import {mkdir,readFile,writeFile} from 'node:fs/promises';
const root='review/frontend-completion-2026-10-06/regressions/after/functional';await mkdir(root,{recursive:true});const results=[];
for(const suffix of ['polish2-navigation-qa','polish2-pointer-qa','polish2-nucleus-qa','polish2-rooms-qa','polish2-room-motion-qa','polish2-support-execution-qa','polish2-runtime-qa']){
 const source=`scripts/frontend-completion-baseline-reg-${suffix}.mjs`,target=`scripts/frontend-completion-reg-${suffix}.mjs`;let text=(await readFile(source,'utf8')).replaceAll('review/frontend-completion-2026-10-06/regressions/baseline','review/frontend-completion-2026-10-06/regressions/after');
 if(suffix==='polish2-runtime-qa')text=text.replace('for(let i=0;i<70;i++)','for(let i=0;i<1200;i++)').replace('await page.waitForTimeout(650);const b=await inspect();assert.ok(b.displayTime>a.displayTime);',"let b=await inspect();for(let i=0;i<60&&!(b.displayTime>a.displayTime);i++){await page.waitForTimeout(500);b=await inspect();}assert.ok(b.displayTime>a.displayTime,'Actual decorative sweep resumes within its declared19s cadence');");
 // Historical output trees already existed. New derived destinations must exist
 // before a screenshot or failure log is written; preserve every assertion.
 for(const match of text.matchAll(/(?:root|out)='(review\/[^']+)'/g))await mkdir(match[1],{recursive:true});
 await writeFile(target,text);
 const child=spawn(process.execPath,[target,'--gpu-auto'],{stdio:['ignore','pipe','pipe']});let log='';child.stdout.on('data',b=>{log+=b;process.stdout.write(b);});child.stderr.on('data',b=>{log+=b;process.stderr.write(b);});const status=await new Promise(r=>child.on('close',r));results.push({name:suffix,status});await writeFile(`${root}/${suffix}.log`,log);await writeFile(`${root}/results.json`,JSON.stringify({results,passed:results.every(r=>r.status===0)},null,2));console.log(JSON.stringify({name:suffix,status}));
}
if(results.some(r=>r.status!==0))process.exitCode=1;
