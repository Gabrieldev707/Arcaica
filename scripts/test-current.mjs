import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
const manifest=JSON.parse(readFileSync(new URL('./current-tests.json',import.meta.url),'utf8'));
const results=[];
for(const file of manifest){
 const result=spawnSync(process.execPath,[`scripts/${file}`],{encoding:'utf8',timeout:90000});
 results.push({file,status:result.status===0?'PASS':'FAIL',exit:result.status,output:result.stdout+result.stderr,error:result.error?.message});
 console.log(`${result.status===0?'PASS':'FAIL'} ${file}`);
 if(result.status!==0)process.stderr.write(result.stderr||result.stdout||String(result.error));
}
mkdirSync('review/current-tests',{recursive:true});writeFileSync('review/current-tests/results.json',JSON.stringify({at:new Date().toISOString(),results},null,2));
console.log(`${results.filter(r=>r.status==='PASS').length}/${results.length} current suites passed`);
process.exitCode=results.some(r=>r.status==='FAIL')?1:0;
