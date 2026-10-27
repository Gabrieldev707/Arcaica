import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
const root=process.env.ARCADIA_REGRESSION_OUT||'review/frontend-foundation/regression';await mkdir(root,{recursive:true});const results=[];
for(const [block,file] of [[1,'visual-qa'],[2,'nucleus-qa'],[3,'rooms-qa']]){
 const original=await readFile(`scripts/${file}.mjs`,'utf8');let source=original;
 const folder=`${root}/0${block}`;await mkdir(folder,{recursive:true});
 source=source.replaceAll(`review/block-0${block}/`,`${folder}/`).replaceAll('review/screenshots',`${folder}/screenshots`).replaceAll('review/qa-results.json',`${folder}/ui-qa-results.json`);
 const adaptations=[];
 // The new presentation adds the explicitly approved pause confirmation. Assertions and controller tests remain intact.
 if(block===2){const trigger="await page.getByRole('button',{name:'Pausar tudo',exact:true}).click();";const occurrences=source.split(trigger).length-1;source=source.replaceAll(trigger,trigger+"await page.getByRole('button',{name:'Confirmar pausa',exact:true}).click();");adaptations.push({type:'approved-UI-confirmation',occurrences,message:'Click the new confirmation after the old emergency control; all old assertions unchanged.'});}
 const harness=`${root}/block-0${block}.mjs`;await writeFile(harness,source);
 const exitCode=await new Promise((resolve,reject)=>{const child=spawn(process.execPath,[harness,'--gpu-auto'],{stdio:'inherit'});child.once('error',reject);child.once('exit',resolve);});
 results.push({block,original:`scripts/${file}.mjs`,sourceHash:createHash('sha256').update(original).digest('hex'),adaptations,exitCode});
 await writeFile(`${root}/run.json`,JSON.stringify({results,passed:results.length===3&&results.every(r=>r.exitCode===0)},null,2));
 if(exitCode!==0)process.exit(exitCode||1);
}
