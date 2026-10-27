import {readFile,writeFile} from 'node:fs/promises';
const f='scripts/final-alpha-evidence.mjs';let s=await readFile(f,'utf8');
s=s.replace('const page=await context.newPage();','const videoWallStart=Date.now();const page=await context.newPage();').replace('return{context,page};','return{context,page,videoWallStart};');
s=s.replace("async function act(page,method,...args){return", "async function act(page,method,...args){if(['navigate','focusRoom','enterRoom'].includes(method))await page.evaluate(()=>window.__POLISH_FOLLOW_NAME__=null);return");
s=s.replace('{scene,controls}=(await import(url))','{scene,controls,camera}=(await import(url))');
s=s.replace('if(follow&&v)window.__ARCADIA_VISUAL_CAMERA__?.([v.x+3.2,v.y+2.7,v.z+4.4],[v.x,v.y+.6,v.z]);',"if(follow&&v&&window.__POLISH_FOLLOW_NAME__!==name){window.__ARCADIA_VISUAL_CAMERA__?.([v.x+3.2,v.y+2.7,v.z+4.4],[v.x,v.y+.6,v.z]);window.__POLISH_FOLLOW_NAME__=name;const point=new Vector3(),eye=new Vector3(),target=new Vector3();const tick=()=>{if(window.__POLISH_FOLLOW_NAME__!==name)return;const actor=scene.getObjectByName(name);if(actor){actor.getWorldPosition(point);eye.copy(point).add(new Vector3(3.2,2.7,4.4));target.copy(point).add(new Vector3(0,.6,0));camera.position.lerp(eye,.16);controls.target.lerp(target,.16);controls.update();}requestAnimationFrame(tick);};requestAnimationFrame(tick);}");
s=s.replace('return {position:v?.toArray()', 'return {wall:Date.now(),position:v?.toArray()');
s=s.replace("report.clips.push({name,file:`video/${name}.webm`,speed:","report.clips.push({name,file:`video/${name}.webm`,videoWallStart:s.videoWallStart,speed:");
await writeFile(f,s);console.log('Camera-only follow is continuous; clocks and poses remain unmodified.');
