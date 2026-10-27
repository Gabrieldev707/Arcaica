import {loadCompletionModules} from './character-life-test-loader.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {Euler,Vector3,Box3} from 'three';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
const out='review/character-life-motion-2026-10-07/regressions/after-2026-10-10/regressions/unit/agent';await mkdir(out,{recursive:true});
await writeFile(`${out}/commandPresentation.mjs`,ts.transpileModule(await readFile('src/world/commandPresentation.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText);
const {presentationSample,commandObstacles,visualActions,visualActionLibrary,travelEase,travelSpeed,travelAcceleration,headPivotCompensation,actionForPresence,propulsionDrive,normalizedAngle}=await import(`../${out}/commandPresentation.mjs`);
test('Curved Agent trajectories keep both bodies clear of the approved furniture and each other',()=>{
 let minimum=Infinity;for(let t=0;t<92;t+=.02){const pair=[0,1].map(i=>presentationSample(i,t,'WORKING'));for(const s of pair){assert.ok(Math.hypot(s.x,s.z)<2.9);assert.ok(s.lean>=0&&s.lean<=.045);for(const o of commandObstacles){const gap=Math.hypot(s.x-o.x,s.z-o.z)-o.r;minimum=Math.min(minimum,gap);assert.ok(gap>.28,`Furniture at ${t}`);}}assert.ok(Math.hypot(pair[0].x-pair[1].x,pair[0].z-pair[1].z)>.58,`Separation at ${t}`);}console.log(`Minimum furniture clearance from Agent centre: ${minimum.toFixed(3)} m`);
});
test('Departures and arrivals retain zero speed/acceleration, with a continuous curved tangent',()=>{
 for(const t of [0,1]){assert.equal(travelSpeed(t),0);assert.equal(travelAcceleration(t),0);}assert.equal(travelEase(0),0);assert.equal(travelEase(1),1);
 for(const lane of [0,1]){const offset=lane?9:0,a=presentationSample(lane,5-offset,'IDLE'),b=presentationSample(lane,12-offset,'IDLE'),c=presentationSample(lane,31-offset,'IDLE');assert.equal(a.speed,0);assert.equal(b.speed,0);assert.ok(Math.hypot(a.x-c.x,a.z-c.z)<1e-9);}
 const a=presentationSample(0,8.499,'IDLE'),b=presentationSample(0,8.5,'IDLE'),c=presentationSample(0,8.501,'IDLE');const h1=Math.atan2(b.x-a.x,b.z-a.z),h2=Math.atan2(c.x-b.x,c.z-b.z);assert.ok(Math.abs(normalizedAngle(h1-h2))<.001);assert.ok(Math.abs(normalizedAngle(b.yaw-h2))<.001);
});
test('Gaze anticipates travel while the body remains stationary, without changing the legacy action',()=>{
 const before=presentationSample(0,2,'IDLE'),anticipation=presentationSample(0,4,'IDLE');assert.equal(anticipation.visualAction,'LOOK_AT');assert.equal(anticipation.action,'IDLE');assert.equal(anticipation.speed,0);assert.deepEqual([anticipation.x,anticipation.z],[before.x,before.z]);assert.ok(Math.abs(normalizedAngle(anticipation.headYaw-anticipation.yaw))>.3);
});
test('The expanded visual library is exercised; the six legacy actions stay compatible',()=>{
 const modern=new Set(),legacy=new Set();for(let t=0;t<46;t+=.05)for(const lane of [0,1]){const s=presentationSample(lane,t,'IDLE');modern.add(s.visualAction);legacy.add(s.action);}assert.deepEqual([...modern].sort(),[...visualActionLibrary].sort());assert.deepEqual([...legacy].sort(),[...visualActions].sort());
 assert.equal(actionForPresence('OFFLINE','MOVE'),'IDLE');for(const p of ['WAITING','BLOCKED','ALERT','EXHAUSTED'])assert.equal(actionForPresence(p,'MOVE'),'WAIT');for(const p of ['OFFLINE','WAITING','BLOCKED','ALERT','EXHAUSTED'])for(const lane of [0,1])assert.deepEqual(presentationSample(lane,20,p),presentationSample(lane,0,p));
});
test('Head nods/rolls rotate around the physical head centre, preserving its position and canonical mesh',()=>{
 const centre=new Vector3(0,.195,0);for(const angles of [[0,0,0],[.04,.55,.12],[-.07,-.55,-.12]]){const compensator=new Vector3(...headPivotCompensation(...angles)),rotated=centre.clone().applyEuler(new Euler(...angles,'XYZ')).add(compensator);assert.ok(rotated.distanceTo(centre)<1e-10);}
});
test('Propulsion distinguishes standby, movement, acceleration and offline without orange fuel or operational writes',()=>{
 const idle=propulsionDrive(2,0,0),moving=propulsionDrive(2,.15,0),accelerating=propulsionDrive(2,.15,.09);assert.ok(idle>0);assert.ok(moving>idle);assert.ok(accelerating>moving);assert.equal(propulsionDrive(.1,.4,.2),0);assert.ok(propulsionDrive(2.5,100,100)<=1.2);assert.equal(propulsionDrive(2,0,-.1),idle);
});

await writeFile(`${out}/roomOccupationPresentation.mjs`,ts.transpileModule(await readFile('src/world/roomOccupationPresentation.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replaceAll("'./commandPresentation'","'./commandPresentation.mjs'"));
await writeFile(`${out}/appearance.mjs`,ts.transpileModule(await readFile('src/agents/appearance.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText);
const {roomOccupationSample,occupationFixtures}=(await loadCompletionModules(['world/roomOccupationPresentation']))['world/roomOccupationPresentation'];
const {agentVariantProfiles,agentPresets,parseAppearance}=await import(`../${out}/appearance.mjs`);
test('Academy and Workshop occupations stay clear of real console/bench footprints, on the authored floor',()=>{
 for(const room of ['ACADEMY','WORKSHOP'])for(let t=0;t<104;t+=.02){const agents=[0,1].map(i=>roomOccupationSample(room,i,t,'IDLE'));for(const s of agents){assert.ok(Math.hypot(s.x,s.z)<2.45);assert.equal(s.y,room==='ACADEMY'?.078:0);for(const f of occupationFixtures[room]){const dx=Math.max(0,Math.abs(s.x-f.x)-f.w/2),dz=Math.max(0,Math.abs(s.z-f.z)-f.d/2);assert.ok(Math.hypot(dx,dz)>.28,`${room} fixture clearance at ${t}`);}}assert.ok(Math.hypot(agents[0].x-agents[1].x,agents[0].z-agents[1].z)>.56,`${room} Agent separation at ${t}`);}
});
test('Room visual clocks form closed smooth cycles and observe the actual existing station',async()=>{
 for(const room of ['ACADEMY','WORKSHOP'])for(const lane of [0,1]){
  const start=roomOccupationSample(room,lane,0,'IDLE'),end=roomOccupationSample(room,lane,start.cycle,'IDLE');assert.deepEqual(start,end);
  if(room==='WORKSHOP'){
   const offset=lane?26:0;for(const t of [0,6,7,13,16,20,21,27,31,37,38,44,45,51])assert.equal(roomOccupationSample(room,lane,t-offset,'IDLE').speed,0);
   const station=roomOccupationSample(room,lane,28-offset,'WORKING');assert.equal(station.visualAction,'ANALYZE_PANEL');assert.equal(station.moving,false);
  }else{
   // Physical training choreography now has its own declared segment/dwell schedule.
   const layout=JSON.parse(await readFile('src/world/completion/roomLayout.json','utf8')).ACADEMY;let clock=0;
   for(let i=0;i<layout.durations.length;i++){const tick=clock+layout.durations[i]+layout.dwells[i]/2,p=roomOccupationSample(room,lane,tick,'WORKING');assert.equal(p.speed,0);assert.equal(p.moving,false);assert.equal(p.visualAction,lane?'LOOK_AT':'ANALYZE_PANEL');clock+=layout.durations[i]+layout.dwells[i];}
  }
  for(const p of ['WAITING','BLOCKED','EXHAUSTED'])assert.equal(roomOccupationSample(room,lane,28,p).visualAction,'WAIT');
 }
});
test('Role presentation profiles remain within the canonical family and parser cannot create a new robot variant',()=>{
 assert.equal(Object.keys(agentVariantProfiles).length,3);assert.ok(agentVariantProfiles.DRONE.previewScale<agentVariantProfiles.CANONICAL.previewScale);assert.ok(agentVariantProfiles.DRONE.previewScale/agentVariantProfiles.CANONICAL.previewScale>.8);assert.equal(agentVariantProfiles.GITHUB.previewScale,agentVariantProfiles.CANONICAL.previewScale);
 for(const preset of Object.values(agentPresets)){assert.deepEqual(parseAppearance(preset),preset);const p=agentVariantProfiles[preset.variant];assert.ok(p.roughness>=.25&&p.roughness<=.35);assert.ok(p.metalness<.3);}
 assert.equal(parseAppearance({variant:'NEW_HUMANOID',led:'url(secret)'}).variant,'CANONICAL');assert.equal(parseAppearance({variant:'NEW_HUMANOID',led:'url(secret)'}).led,'#28c8ff');
});
await writeFile(`${out}/AgentVariantKit.mjs`,ts.transpileModule(await readFile('src/agents/AgentVariantKit.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText);
const {buildAgentVariantKit}=await import(`../${out}/AgentVariantKit.mjs`);
test('Role hardware batches within articulated pivots, keeps family proportions and excludes locomotor appendages',()=>{
 for(const preset of [agentPresets.Drone,agentPresets['GitHub Bot']]){
  const kit=buildAgentVariantKit(preset);kit.head.updateMatrixWorld();kit.body.updateMatrixWorld();const size=new Box3().setFromObject(kit.head).union(new Box3().setFromObject(kit.body));
  const calls=kit.head.children.length+kit.body.children.length;assert.equal(calls,preset.variant==='DRONE'?6:3);assert.ok(size.min.y>0,'No hardware below the floating body/no legs');assert.ok(size.max.x<=.125&&size.min.x>=-.125);assert.ok(size.max.z<.082,'Hardware leaves visor/eyes exposed');assert.ok(size.max.y<.222,'Canonical rounded head remains the tallest silhouette');
  kit.materials.forEach(m=>m.dispose());kit.geometries.forEach(g=>g.dispose());
 }
});

