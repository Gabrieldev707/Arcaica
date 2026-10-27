import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const out='review/alpha-finish';await mkdir(`${out}/qa`,{recursive:true});await mkdir(`${out}/foundation`,{recursive:true});
const jobs=[];
for(const [name,file] of [['foundation','foundation-qa'],['foundation-review','foundation-review-qa'],['life','runtime-art-life-qa'],['profiles','runtime-art-contract-qa'],['costs','runtime-art-costs']]){
 const original=await readFile(`scripts/${file}.mjs`,'utf8');let source=original;
 source=source.replaceAll('review/runtime-final-art',out);
 if(name==='foundation')source=source.replaceAll("name:'Opções de navegação'","name:'Escolher modo de navegação'");
 if(name==='foundation-review')source=source.replace("'../review/frontend-foundation/unit/preferences.mjs'",JSON.stringify(pathToFileURL(resolve('review/frontend-foundation/unit/preferences.mjs')).href));
 if(name==='life'){source=source.replace('expect(b.butterflies).not.toEqual(a.butterflies);','expect(b.butterflies).toEqual([]);');source=source.replace('Energy, butterfly flight, hover and microanimation move without changing Command state','Energy, hover and microanimation move without changing Command; rejected butterflies remain withdrawn');source=source.replace("expect((await sample()).butterflyCount).toBe(2);pass('Existing PERFORMANCE uses two instanced butterflies; HIGH/BALANCED retain four');","expect((await sample()).butterflyCount).toBeUndefined();pass('Withdrawn butterflies remain absent in PERFORMANCE as well as HIGH/BALANCED');");}
 if(name==='profiles'){
  source=source.replace("scene.getObjectByName('GalleryBotanicals')?.traverse", "scene.getObjectByName('alpha-finish-botanical-broad')?.traverse");
  source=source.replace('expect(mesh.count).toBe(12)','expect(mesh.count).toBe(6)').replace('r>14.8&&r<15.1','r>12.5&&r<15.1');
  source=source.replace("const shell=scene.getObjectByName", "const doors=[];scene.getObjectByName('AlphaDoors')?.traverse(o=>{if(o.isInstancedMesh)doors.push({count:o.count,radii:Array.from({length:o.count},(_,i)=>Math.hypot(o.instanceMatrix.array[i*16+12],o.instanceMatrix.array[i*16+14]))});});const shell=scene.getObjectByName");
  source=source.replace('return {plants,boundaryRadius','return {plants,doors,boundaryRadius');
  source=source.replace('expect(state.plants.length).toBeGreaterThan(0);','expect(state.plants.length).toBeGreaterThan(0);expect(state.doors.length).toBe(5);for(const door of state.doors){expect(door.count).toBe(8);expect(door.radii.every(r=>r>20&&r<21)).toBe(true);}');
 }
 if(name==='costs'){
  source=source.replace("['FULL','GLASS','SHADOWS','AO','BLOOM','ENVIRONMENT','VEGETATION','SHADERS','FULL_REPEAT']","['FULL','GLASS','SHADOWS','AO','BLOOM','ENVIRONMENT','VEGETATION','SHADERS','PARTICLES','PROPULSION','NPC_GEOMETRY','METEOR_INACTIVE','FULL_REPEAT']");
  source=source.replace("'AgentContact'].includes(o.name)","'AgentContact','NucleusParticles'].includes(o.name)||effect==='PARTICLES'&&o.name==='NucleusParticles'||effect==='PROPULSION'&&o.name==='HoverWake'||effect==='NPC_GEOMETRY'&&o.name.startsWith('CommandRoutine-')||effect==='METEOR_INACTIVE'&&o.name==='RareMeteor'");
  source=source.replace("Repeated baseline shows drift.","Repeated baseline shows drift. NPC_GEOMETRY omits visible NPC draws, not their presentation CPU clocks. METEOR_INACTIVE measures the dormant branch only; active streak timing is not isolated.");
  source=source.replace('let hidden=0;',"let hidden=0;const meteorAtStart=scene.getObjectByName('RareMeteor')?.visible;");
  source=source.replace('hidden,commandUnchanged','hidden,meteorAtStart,commandUnchanged');
 }
 const path=`${out}/qa/${name}.mjs`;await writeFile(path,source);jobs.push({name,path,original:`scripts/${file}.mjs`,originalHash:createHash('sha256').update(original).digest('hex'),adaptation:name==='foundation'?'Secondary chooser now opens the existing navigation popover; normal click cycles modes. All assertions retained.':name==='profiles'?'Replacement broad-leaf kit uses six instances at alternating 12.65/14.95m; all resource/Core/cutaway assertions retained.':name==='foundation-review'?'Resolve existing contrast helper at absolute module URL.':name==='life'?'Explicitly authorized butterfly withdrawal replaces only their flight/count assertions; energy, presence, permission and pause assertions retained.':'Evidence output relocation only.'});
}
const selected=process.argv.slice(2);const results=[];
for(const job of jobs.filter(j=>!selected.length||selected.includes(j.name))){
 console.log(`START ${job.name}`);const log=[];
 const exitCode=await new Promise((resolve,reject)=>{const p=spawn(process.execPath,[job.path],{env:{...process.env,ARCADIA_FOUNDATION_OUT:`${out}/foundation`,ARCADIA_FOUNDATION_REVIEW_OUT:`${out}/foundation-review.json`}});p.stdout.on('data',s=>{process.stdout.write(s);log.push(String(s));});p.stderr.on('data',s=>{process.stderr.write(s);log.push(String(s));});p.once('error',reject);p.once('exit',resolve);});
 await writeFile(`${out}/qa/${job.name}.log`,log.join(''));results.push({...job,exitCode});await writeFile(`${out}/qa/run-${selected.join('-')||'all'}.json`,JSON.stringify({passed:results.every(r=>r.exitCode===0),results},null,2));console.log(`END ${job.name}: ${exitCode}`);if(exitCode)process.exit(exitCode);
}
