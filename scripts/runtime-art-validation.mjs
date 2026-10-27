import {spawn} from 'node:child_process';
import {open,writeFile} from 'node:fs/promises';
const out='review/runtime-final-art',results=[];const renderOnly=process.argv.includes('--render-only');
for(const [name,file,extra] of [
 ['visual','runtime-art-qa.mjs',{}],['render-contract','runtime-art-contract-qa.mjs',{}],['life','runtime-art-life-qa.mjs',{}],['detail','runtime-art-detail-capture.mjs',{}],
 ['regression','foundation-regression.mjs',{ARCADIA_REGRESSION_OUT:`${out}/regression`}],
 ['foundation','foundation-qa.mjs',{ARCADIA_FOUNDATION_OUT:`${out}/foundation`}],
 ['foundation-review','foundation-review-qa.mjs',{ARCADIA_FOUNDATION_REVIEW_OUT:`${out}/foundation-review-qa.json`}],
]){
 if(renderOnly&&['regression','foundation','foundation-review'].includes(name))continue;
 console.log(`START ${name}`);const log=await open(`${out}/${name}.log`,'w');const code=await new Promise((resolve,reject)=>{const child=spawn(process.execPath,[`scripts/${file}`],{env:{...process.env,...extra},stdio:['ignore',log.fd,log.fd]});child.once('error',reject);child.once('exit',resolve);});await log.close();results.push({name,script:file,exitCode:code});console.log(`END ${name} ${code}`);await writeFile(`${out}/${renderOnly?'render-validation':'validation'}.json`,JSON.stringify({results,passed:results.length===(renderOnly?4:7)&&results.every(r=>r.exitCode===0)},null,2));if(code!==0)process.exit(code||1);
}
