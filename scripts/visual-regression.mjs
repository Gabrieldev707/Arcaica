import {spawn} from 'node:child_process';
import {copyFile,writeFile} from 'node:fs/promises';
const results=[];
for(const [block,script,report] of [[1,'scripts/visual-qa.mjs','review/qa-results.json'],[2,'scripts/nucleus-qa.mjs','review/block-02/ui-qa-results.json'],[3,'scripts/rooms-qa.mjs','review/block-03/ui-qa-results.json']]){
 console.log(`Regressão Bloco ${block}`);
 const code=await new Promise((resolve,reject)=>{const child=spawn(process.execPath,[script,...process.argv.slice(2)],{stdio:'inherit'});child.once('error',reject);child.once('exit',resolve);});
 results.push({block,script,exitCode:code});
 if(code!==0){await writeFile('review/visual-pass/regression-run.json',JSON.stringify({results,passed:false},null,2));process.exit(code||1);}
 await copyFile(report,`review/visual-pass/regression-0${block}.json`);
}
await writeFile('review/visual-pass/regression-run.json',JSON.stringify({results,passed:true},null,2));
