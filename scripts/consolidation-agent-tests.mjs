import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {Euler,Vector3} from 'three';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
const out='review/alpha-consolidation/unit-agent';await mkdir(out,{recursive:true});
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
