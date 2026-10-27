import {chromium} from '@playwright/test';
import {mkdir,writeFile,copyFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const out=process.argv[2];if(!out)throw Error('New evidence folder required');await mkdir(out+'/raw-video',{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-gpu','--enable-webgl','--disable-renderer-backgrounding','--disable-background-timer-throttling']}),context=await browser.newContext({viewport:{width:1920,height:1080},deviceScaleFactor:1,recordVideo:{dir:out+'/raw-video',size:{width:1920,height:1080}}}),page=await context.newPage(),video=page.video(),samples=[],errors=[];
page.on('pageerror',e=>errors.push(e.message));let passed=false,firstWall,firstTimes,cycleLengths;
try{
 await page.goto('http://127.0.0.1:1420/');await page.getByTestId('tag-room-0').waitFor({timeout:60000});
 await page.evaluate(async()=>{const {actions}=await import('/src/core/store.ts');actions.settings({graphics:'HIGH'});});
 await page.getByTestId('tag-room-0').click();await page.getByRole('button',{name:'Entrar na sala',exact:true}).click();await page.waitForTimeout(2500);
 const read=()=>page.evaluate(async()=>{
  const url=performance.getEntriesByType('resource').find(e=>e.name.includes('/@react-three_fiber.js')).name,{scene}=(await import(url))._roots.get(document.querySelector('canvas')).store.getState();
  const {Vector3,Box3}=(await import('/node_modules/.vite/deps/three.js')),{completionRoomSample}=await import('/src/world/completion/roomPresentation.ts'),{getArcadiaSnapshot}=await import('/src/core/store.ts');
  scene.updateMatrixWorld(true);const rows=['agent-0','agent-1'].map((id,lane)=>{
   const routine=scene.getObjectByName('CommandRoutine-'+id);if(!routine)throw Error('Missing internal resident '+id);
   const body=scene.getObjectByName('LifeAgent-'+id),box=new Box3(),part=new Box3();body.traverse(o=>{if(!o.isMesh||!o.visible||o.material.isShaderMaterial||o.name==='ContactShadow')return;if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();part.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);box.union(part);});
   const route=completionRoomSample('COMMAND',lane,routine.userData.presentationTime),p=routine.getWorldPosition(new Vector3());let visible=true;for(let o=routine;o;o=o.parent)visible&&=o.visible;
   return{id,roomId:getArcadiaSnapshot().core.agents.find(a=>a.id===id).roomId,position:p.toArray(),local:routine.position.toArray(),time:routine.userData.presentationTime,route,visible,scale:body.getWorldScale(new Vector3()).toArray(),body:{min:box.min.toArray(),max:box.max.toArray()}};
  });
  return{wall:performance.now()/1000,timeOrigin:performance.timeOrigin,rows,duplicateIris:!!scene.getObjectByName('Circulation-agent-1'),render:window.__ARCADIA_RENDER__};
 });
 let initialOrigin;const first=await read();firstWall=first.wall;firstTimes=first.rows.map(r=>r.time);cycleLengths=first.rows.map(r=>r.route.cycle);initialOrigin=first.timeOrigin;
 await page.screenshot({path:out+'/command-two-start.png'});
 while(true){const s=await read();samples.push(s);if(samples.length===1){firstWall=s.wall;firstTimes=s.rows.map(r=>r.time);}assert.equal(s.timeOrigin,initialOrigin,'Reload invalidates continuous proof');assert.equal(s.duplicateIris,false,'No duplicate Iris on habitat');
  for(const row of s.rows){assert.equal(row.roomId,'room-0');assert.ok(row.visible);assert.ok(row.scale.every(v=>Math.abs(v-2.703)<.00001),'Scale must remain authored');assert.ok(Math.hypot(row.local[0],row.local[2])<3.2);}
  const a=s.rows[0].body,b=s.rows[1].body,gaps=a.min.map((v,i)=>Math.max(v-b.max[i],b.min[i]-a.max[i])),clearance=gaps.some(v=>v>0)?Math.hypot(...gaps.map(v=>Math.max(0,v))):Math.max(...gaps);s.bodyClearanceMetres=clearance;assert.ok(clearance>0,'Actual articulated full bodies overlap');
  if(samples.length>1){const prev=samples.at(-2);for(let i=0;i<2;i++){const dt=s.rows[i].time-prev.rows[i].time;assert.ok(dt>=0&&dt<=s.wall-prev.wall+.15,'No accelerated clocks');assert.ok(Math.hypot(...s.rows[i].position.map((v,k)=>v-prev.rows[i].position[k]))<=Math.max(.05,dt*.8),'No teleport');}}
  if(s.rows.every((r,i)=>r.time-firstTimes[i]>=cycleLengths[i]*2)){passed=true;break;}
  assert.ok(s.wall-firstWall<180,'Natural route proof timed out');await page.waitForTimeout(400);
 }
 assert.ok(samples.some(s=>s.rows.every(r=>r.route.moving)),'Both must move simultaneously');
 for(const i of [0,1]){assert.ok(new Set(samples.map(s=>s.rows[i].route.station)).size>=3,'Multiple internal stations');assert.ok(Math.max(...samples.map(s=>s.rows[i].time))-Math.min(...samples.map(s=>s.rows[i].time))>=cycleLengths[i]*2);}
 assert.deepEqual(errors,[]);await page.screenshot({path:out+'/command-two-complete.png'});
}catch(e){passed=false;errors.push(e.stack??String(e));process.exitCode=1;await page.screenshot({path:out+'/failure.png'}).catch(()=>{});}
finally{await context.close();await copyFile(await video.path(),out+'/command-two-internal-1x.webm');await browser.close();await writeFile(out+'/qa.json',JSON.stringify({passed,errors,firstWall,firstTimes,cycleLengths,samples,source:'Continuous1920x1080 real-app video, natural clocks, existing Atlas and Iris, independent internal routes, unchanged Core and full authored scale. Runtime body bounds do not replace human visual review.'},null,2));console.log(JSON.stringify({passed,samples:samples.length,errors,out}));}
