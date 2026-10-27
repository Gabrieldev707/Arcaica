import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
const root='review/frontend-completion-2026-10-06';
const bin='C:/Users/gabriel/AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-8.1.1-full_build/bin';
const capture=JSON.parse(await readFile(`${root}/after/capture.json`)),qa=JSON.parse(await readFile(`${root}/after/closeup-qa.json`));
assert.equal(qa.passed,true);assert.deepEqual(qa.errors,[]);assert.equal(qa.shots.length,9);
const names=[...Array.from({length:5},(_,i)=>`room-${i}-agent`),'bot-git','bot-maintenance','bot-drone','bot-almofadas'];
assert.deepEqual(qa.shots.map(s=>s.name).sort(),names.slice().sort());
function run(exe,args){const r=spawnSync(`${bin}/${exe}.exe`,args,{encoding:'utf8',maxBuffer:2*1024*1024,windowsHide:true});assert.equal(r.status,0,r.stderr);return r.stdout;}
const images=[];for(const shot of qa.shots){
 const record=capture.captures.find(c=>c.name===shot.name);assert.equal(record.sourceNode,shot.sourceNode);assert.deepEqual(record.actualActorPosition,shot.actualActorPosition);assert.deepEqual(record.camera,shot.camera);
 const path=`${root}/after/screenshots/${shot.name}.png`,probe=JSON.parse(run('ffprobe',['-v','error','-show_streams','-of','json',path]));
 assert.equal(probe.streams[0].width,2560);assert.equal(probe.streams[0].height,1440);run('ffmpeg',['-v','error','-i',path,'-frames:v','1','-f','null','-']);
 images.push({name:shot.name,path,sourceNode:shot.sourceNode,width:2560,height:1440,decoded:true,sha256:createHash('sha256').update(await readFile(path)).digest('hex')});
}
const result={passed:true,createdAt:new Date().toISOString(),images,scope:'Revalidates nine corrected PNGs after the original media-qa run; real actor metadata checked. No original video re-encoding or overwrite; framing inspected separately, human aesthetic acceptance pending.'};
await writeFile(`${root}/after/closeup-media-validation.json`,JSON.stringify(result,null,2));console.log(JSON.stringify({passed:true,images:images.length}));
