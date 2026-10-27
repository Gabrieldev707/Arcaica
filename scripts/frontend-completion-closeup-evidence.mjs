import {chromium} from '@playwright/test';import {readFile,writeFile,mkdir,copyFile,stat} from 'node:fs/promises';
import assert from 'node:assert/strict';
const root='review/frontend-completion-2026-10-06',prior=`${root}/iterations/occluded-closeups-first-capture`;
await mkdir(prior,{recursive:true});const record=JSON.parse(await readFile(`${root}/after/capture.json`));
const cases=[...Array.from({length:5},(_,i)=>[`room-${i}-agent`,i,i===0?'CommandRoutine-agent-0':i===4?'Circulation-agent-4':`RoomRoutine-agent-${{1:2,2:3,3:6}[i]}`]),['bot-git',0,'Support-support-git'],['bot-maintenance',2,'Support-support-maintenance'],['bot-drone',null,'Support-support-drone'],['bot-almofadas',null,'Support-support-mascot']];
for(const [name]of cases){try{await stat(`${prior}/${name}.png`);}catch(e){if(e.code!=='ENOENT')throw e;await copyFile(`${root}/after/screenshots/${name}.png`,`${prior}/${name}.png`);}}
try{await stat(`${prior}/capture.json`);}catch(e){if(e.code!=='ENOENT')throw e;await writeFile(`${prior}/capture.json`,JSON.stringify(record,null,2));}
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-gpu','--enable-webgl']});
const page=await browser.newPage({viewport:{width:2560,height:1440},deviceScaleFactor:1}),errors=[],shots=[];
const selected=process.argv.includes('--name')?process.argv[process.argv.indexOf('--name')+1]:null;
page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
try{
 await page.goto('http://127.0.0.1:1420');await page.getByTestId('tag-room-0').waitFor({timeout:60000});await page.getByRole('button',{name:'Configurações',exact:true}).click();await page.getByLabel('Qualidade gráfica').selectOption('HIGH');await page.getByRole('button',{name:'Início',exact:true}).click();
 for(const [name,room,id]of cases){if(selected&&name!==selected)continue;
  if(room!==null){await page.getByTestId(`tag-room-${room}`).click();await page.getByRole('button',{name:'Entrar na sala',exact:true}).click();await page.waitForTimeout(2200);}
  const style=await page.addStyleTag({content:'.app>:not(.world-canvas){display:none!important}.world-labels{display:none!important}'});
  if(room===4){const start=Date.now();while(true){const inRoom=await page.evaluate(async()=>{const url=performance.getEntriesByType('resource').find(e=>e.name.includes('/@react-three_fiber.js')).name;const {scene}=(await import(url))._roots.get(document.querySelector('canvas')).store.getState();const n=scene.getObjectByName('Circulation-agent-4');return n?.userData.routePhase==='STUDIO'&&Math.hypot(n.position.x-10.516353,n.position.z-3.705243)<3.8;});if(inRoom)break;assert.ok(Date.now()-start<420000,'Natural Miro arrival timeout');await page.waitForTimeout(700);}}
  const detail=await page.evaluate(async({id,name,room})=>{
   const url=performance.getEntriesByType('resource').find(e=>e.name.includes('/@react-three_fiber.js')).name;const {scene,camera,controls}=(await import(url))._roots.get(document.querySelector('canvas')).store.getState();const {Box3,Vector3,Quaternion}=await import('/node_modules/.vite/deps/three.js');
   scene.updateMatrixWorld(true);const node=scene.getObjectByName(id);if(!node)throw Error(`Missing ${id}`);
   const parts=[];node.traverse(o=>{let on=true;for(let p=o;p;p=p.parent)on&&=p.visible;if(o.isMesh&&on&&!Array.isArray(o.material)&&!/Contact|Wake|Thrust|Propulsion|LED|Expression/.test(o.material.name))parts.push(o);});
   const bounds=new Box3();parts.forEach(p=>bounds.union(new Box3().setFromObject(p,true)));const center=bounds.getCenter(new Vector3()),size=bounds.getSize(new Vector3()),position=node.getWorldPosition(new Vector3());
   if(room===4&&Math.hypot(position.x-10.516353,position.z-3.705243)>3.8){const ancestors=[];for(let p=node;p;p=p.parent)ancestors.push({name:p.name,position:p.position.toArray(),matrix:p.matrixWorld.elements});throw Error('Actual Miro outside Atelier: '+JSON.stringify({position:position.toArray(),local:node.position.toArray(),phase:node.userData.routePhase,time:node.userData.presentationTime,ancestors}));}
   const front=new Vector3(0,0,1).applyQuaternion(node.getWorldQuaternion(new Quaternion())).normalize();
   const distance=Math.max(name==='bot-drone'?2.1:1.7,size.y*1.9),target=center.clone(),eye=center.clone().addScaledVector(front,distance);eye.y+=.32;
   const previous={minDistance:controls.minDistance,maxDistance:controls.maxDistance,enableDamping:controls.enableDamping};controls.minDistance=.35;controls.maxDistance=100;controls.enableDamping=false;camera.clearViewOffset();
   window.__ARCADIA_VISUAL_CAMERA__(eye.toArray(),target.toArray());camera.updateMatrixWorld(true);
   const projected=target.clone().project(camera);if(Math.abs(projected.x)>.1||Math.abs(projected.y)>.1||projected.z>1)throw Error(`Actor center absent from view: ${projected.toArray()}`);
   return {id,room,sourceNode:node.name,actualActorPosition:position.toArray(),actorBounds:{center:center.toArray(),size:size.toArray()},camera:{eye:camera.position.toArray(),target:controls.target.toArray()},previous,privateCamera:'Temporary QA close-up limits; production camera unchanged'};
  },{id,name,room});
  await page.waitForTimeout(100);await page.screenshot({path:`${root}/after/screenshots/${name}.png`});shots.push({name,...detail});const i=record.captures.findIndex(c=>c.name===name);record.captures[i]={...record.captures[i],...shots.at(-1)};await writeFile(`${root}/after/capture.json`,JSON.stringify(record,null,2));console.log(JSON.stringify({name,position:detail.actualActorPosition,bounds:detail.actorBounds,camera:detail.camera}));
  await page.evaluate(async previous=>{const url=performance.getEntriesByType('resource').find(e=>e.name.includes('/@react-three_fiber.js')).name;const {controls}=(await import(url))._roots.get(document.querySelector('canvas')).store.getState();Object.assign(controls,previous);},detail.previous);await style.evaluate(n=>n.remove());
  if(room!==null){await page.getByRole('button',{name:'Voltar ao foco Esc'}).click();await page.getByRole('button',{name:'Voltar ao panorama Esc'}).click();await page.waitForTimeout(2000);}
 }
 assert.deepEqual(errors,[]);for(const shot of shots){const i=record.captures.findIndex(c=>c.name===shot.name);record.captures[i]={...record.captures[i],...shot};}record.closeupCorrection={createdAt:new Date().toISOString(),scope:'Actual live actors; temporary private camera zoom fixes original occluded captures. Originals preserved; no pose/reset/Core writes.'};await writeFile(`${root}/after/capture.json`,JSON.stringify(record,null,2));const previous=selected?JSON.parse(await readFile(`${root}/after/closeup-qa.json`)):{shots:[]};await writeFile(`${root}/after/closeup-qa.json`,JSON.stringify({passed:true,shots:[...previous.shots.filter(s=>!shots.some(t=>s.name===t.name)),...shots],errors},null,2));
}finally{await browser.close();}
