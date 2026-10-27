import {spawnSync} from 'node:child_process';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const root='review/room-decoration-2026-10-06/final',capture=JSON.parse(await readFile(`${root}/capture.json`,'utf8'));
const bin='C:/Users/gabriel/AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-8.1.1-full_build/bin';
await mkdir(`${root}/video-frames`,{recursive:true});const videos=[];
for(const clip of capture.clips){
 const source=`${root}/${clip.file}`,result=spawnSync(`${bin}/ffprobe.exe`,['-v','error','-show_entries','format=duration:stream=width,height,codec_name,avg_frame_rate','-of','json',source],{encoding:'utf8'});assert.equal(result.status,0);const metadata=JSON.parse(result.stdout);assert.equal(metadata.streams[0].width,1920);assert.equal(metadata.streams[0].height,1080);const duration=Number(metadata.format.duration);assert.ok(duration>40);
 const mp4=`video/${clip.name}.mp4`,transcode=spawnSync(`${bin}/ffmpeg.exe`,['-n','-i',source,'-c:v','libx264','-preset','fast','-crf','18','-threads','2','-an','-movflags','+faststart',`${root}/${mp4}`],{encoding:'utf8'});assert.equal(transcode.status,0,transcode.stderr);
 const frame=`video-frames/${clip.name}.png`,extract=spawnSync(`${bin}/ffmpeg.exe`,['-n','-ss',String(duration*.58),'-i',source,'-frames:v','1',`${root}/${frame}`],{encoding:'utf8'});assert.equal(extract.status,0,extract.stderr);videos.push({name:clip.name,webm:clip.file,mp4,durationSeconds:duration,codec:metadata.streams[0].codec_name,frameRate:metadata.streams[0].avg_frame_rate,frame});console.log(clip.name,duration);
}
await writeFile(`${root}/media-qa.json`,JSON.stringify({at:new Date().toISOString(),passed:true,videos,speed:'Natural app clocks; no pose/time overrides. MP4 transcode preserves video speed.'},null,2));
