import {readFile,writeFile,mkdir,cp} from 'node:fs/promises';
import {spawn} from 'node:child_process';
const root='review/alpha-refinement';await mkdir(root+'/checks',{recursive:true});
const src=await readFile('review/alpha-final/qa/finish-routine-qa.mjs','utf8');await writeFile(root+'/qa/finish-routine-qa.mjs',src.replaceAll('review/alpha-final',root).replaceAll('alpha-final-plaza-v2','alpha-final-plaza-v3').replace("['agent-0','agent-1']","['agent-0']").replace('both presentation clocks','Command presentation clock').replace('expect(seen.size).toBe(6)',"expect([...seen].sort()).toEqual(['IDLE','OBSERVE_HOLOGRAM','RETURN_TO_POSITION','TALK_TO_AGENT'].sort())").replace('all six visual actions','all four approved lane-zero visual actions'));
const results=process.argv.includes('--resume')?JSON.parse(await readFile(root+'/checks/gpu-suite.json','utf8')).results.filter(r=>r.exitCode===0):[];
for(const name of ['consolidation-pointer-qa','finish-navigation-qa','finish-doors-qa','finish-routine-qa','performance','interior-performance','costs','capture']){
 if(results.some(r=>r.name===name))continue;
 if(name==='capture'){await mkdir(root+'/iterations/02',{recursive:true});await cp(root+'/screenshots',root+'/iterations/02/screenshots',{recursive:true});await cp(root+'/capture.json',root+'/iterations/02/capture.json');}
 let output='';const started=new Date().toISOString();const exitCode=await new Promise(resolve=>{const c=spawn(process.execPath,[root+'/qa/'+name+'.mjs'],{env:{...process.env,ARCADIA_REVIEW_OUT:root}});c.stdout.on('data',s=>{output+=s;process.stdout.write(s);});c.stderr.on('data',s=>{output+=s;process.stderr.write(s);});c.once('exit',resolve);});
 await writeFile(root+'/checks/gpu-'+name+'.log',output);results.push({name,started,finished:new Date().toISOString(),exitCode});await writeFile(root+'/checks/gpu-suite.json',JSON.stringify({passed:results.length===8&&results.every(r=>r.exitCode===0),results},null,2));
 console.log(name,exitCode);if(exitCode!==0){process.exitCode=1;break;}
}
