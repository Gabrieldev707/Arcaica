import {spawnSync} from 'node:child_process';
import {readFile,writeFile,mkdir,copyFile,readdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const root='review/frontend-completion-2026-10-06',out=`${root}/after/video`;
const bin='C:/Users/gabriel/AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-8.1.1-full_build/bin';
await mkdir(out,{recursive:true});
function run(command,args){const r=spawnSync(command,args,{encoding:'utf8',maxBuffer:8*1024*1024});if(r.status!==0)throw new Error(`${command}: ${r.stderr}`);return r.stdout;}
function probe(path){return JSON.parse(run(`${bin}/ffprobe.exe`,['-v','error','-show_streams','-show_format','-of','json',path]));}
const rows=[];
for(const name of ['atelier-process','lab-analysis','academy-training','workshop-maintenance','command-two-agents-full-route','dome-life']){
 const source=`${root}/after/raw-video/${name}`,qa=JSON.parse(await readFile(`${source}/qa.json`,'utf8'));
 assert.equal(qa.passed,true,`${name} natural-cycle QA`);assert.deepEqual(qa.errors,[]);
 const raw=(await readdir(source)).filter(n=>n.endsWith('.webm'));assert.equal(raw.length,1,`${name} one original recording`);
 const original=`${source}/${raw[0]}`,before=probe(original),path=`${out}/${name}.mp4`;
 // Trim loading/waiting only. Natural cycle is preserved at 1x; raw original remains available.
 run(`${bin}/ffmpeg.exe`,['-n','-v','error','-i',original,'-ss',String(qa.firstWall),'-t',String(qa.cycle),'-c:v','libx264','-preset','fast','-crf','18','-pix_fmt','yuv420p','-an','-movflags','+faststart',path]);
 const after=probe(path),v=after.streams.find(s=>s.codec_type==='video');assert.equal(v.width,1920);assert.equal(v.height,1080);assert.ok(Number(after.format.duration)>=qa.cycle-1.5,`${name} sufficient natural duration`);assert.ok(Number(v.nb_frames)>qa.cycle*15,`${name} frame count`);
 run(`${bin}/ffmpeg.exe`,['-n','-v','error','-i',path,'-vf','fps=1/10,scale=480:-1,tile=4x3','-frames:v','1',`${out}/${name}-contact.png`]);
 if(name==='command-two-agents-full-route'){
  const sequence=qa.samples.filter(s=>s.resident?.time>=qa.first);assert.ok(sequence.length>30);assert.ok(sequence.every(s=>s.resident.id==='agent-0'&&s.visitor.id==='agent-1'&&s.visitor.visible));
  assert.equal(new Set(sequence.map(s=>s.resident.station)).size,5,'All five real Command stations');
 }
 rows.push({name,passed:true,original,rawProbe:before,playbackProbe:after,trimStartSeconds:qa.firstWall,speed:1,scope:'Loading/arrival waiting trimmed, no cycle seek/replay/teleport. Recorder startup may differ by a fraction of a second; raw original and timestamp samples are authoritative.'});
 console.log(JSON.stringify({name,duration:after.format.duration,frames:v.nb_frames,passed:true}));
}
const doorSource=`${root}/after/raw-video/door-natural`,doorQA=JSON.parse(await readFile(`${doorSource}/qa.json`,'utf8'));
assert.equal(doorQA.passed,true,'Extra natural door video');assert.deepEqual(doorQA.errors,[]);
const doorRaw=(await readdir(doorSource)).filter(n=>n.endsWith('.webm'));assert.equal(doorRaw.length,1);
const firstDoor=doorQA.samples.find(s=>s.proximity),lastDoor=doorQA.samples.at(-1),doorStart=Math.max(0,firstDoor.videoSeconds-1.2),doorDuration=lastDoor.videoSeconds-doorStart;
assert.ok(doorDuration>1);const doorPath=`${out}/door-natural.mp4`;
run(`${bin}/ffmpeg.exe`,['-n','-v','error','-i',`${doorSource}/${doorRaw[0]}`,'-ss',String(doorStart),'-t',String(doorDuration),'-c:v','libx264','-preset','fast','-crf','18','-pix_fmt','yuv420p','-an','-movflags','+faststart',doorPath]);
const doorProbe=probe(doorPath);assert.equal(doorProbe.streams[0].width,1920);assert.equal(doorProbe.streams[0].height,1080);
rows.push({name:'door-natural',passed:true,original:`${doorSource}/${doorRaw[0]}`,playbackProbe:doorProbe,trimStartSeconds:doorStart,speed:1,scope:'Extra uninterrupted actual door passage; waiting trimmed only.'});
const captures=JSON.parse(await readFile(`${root}/after/capture.json`,'utf8'));assert.deepEqual(captures.errors,[]);
for(const name of ['door-open','door-closed']){const path=`${root}/after/screenshots/${name}.png`,p=probe(path);assert.equal(p.streams[0].width,2560);assert.equal(p.streams[0].height,1440);run(`${bin}/ffmpeg.exe`,['-v','error','-i',path,'-frames:v','1','-f','null','-']);}
const images=[];for(const item of captures.captures){const path=`${root}/after/screenshots/${item.name}.png`,p=probe(path),s=p.streams[0];assert.equal(s.width,2560);assert.equal(s.height,1440);run(`${bin}/ffmpeg.exe`,['-v','error','-i',path,'-frames:v','1','-f','null','-']);images.push({name:item.name,width:s.width,height:s.height,decoded:true});}
for(let i=0;i<5;i++)for(const suffix of ['focus','interior','wide','no-label','equipment','entry','agent'])assert.ok(images.some(s=>s.name===`room-${i}-${suffix}`));
const blind=`${root}/after/identity`;await mkdir(blind,{recursive:true});const order=[3,1,4,0,2],answers=[];for(let j=0;j<order.length;j++){const label=String.fromCharCode(65+j),room=order[j];await copyFile(`${root}/after/screenshots/room-${room}-no-label.png`,`${blind}/${label}.png`);answers.push({label,room});}
await writeFile(`${blind}/answer-key.json`,JSON.stringify(answers,null,2));await writeFile(`${blind}/RESPOSTAS.md`,'# Identidade sem rótulos — revisão de Gabriel\n\nNão há pontuação automatizada de reconhecimento. Observe A–E antes de abrir answer-key.json.\n\n|Imagem|Qual Room?|O que identificou?|Densidade/respiro|\n|---|---|---|---|\n'+order.map((_,j)=>`|${String.fromCharCode(65+j)}| | | |`).join('\n')+'\n');
await writeFile(`${root}/after/media-qa.json`,JSON.stringify({passed:true,images,videos:rows,scope:'Codec/dimensions/frame count, real actor telemetry and required assets verified. Visual legibility and identity acceptance remain human decisions.'},null,2));
