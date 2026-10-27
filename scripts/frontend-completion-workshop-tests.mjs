import test from 'node:test';import assert from 'node:assert/strict';
import {loadCompletionModules} from './frontend-completion-test-loader.mjs';
import {loadGLB,worldBodyBounds,furnitureBounds,signedBoxClearance} from './frontend-completion-geometry.mjs';
import {Box3,Vector3} from 'three';
test('Maintenance observes the held part, uses its existing tool outside the arm and returns continuously',async()=>{
 const {maintenancePresentation:m}=await loadCompletionModules(['maintenancePresentation']);
 const samples=Array.from({length:800},(_,i)=>m.completionMaintenanceSample(i*.05,i*.05%40>=24&&i*.05%40<29?'INSPECT':'TRANSFER'));
 assert.ok(samples.some(p=>p.gesture==='TOOL'));assert.ok(samples.some(p=>p.gesture==='REST'));
 for(let i=1;i<samples.length;i++)assert.ok(Math.hypot(...samples[i].offset.map((v,j)=>v-samples[i-1].offset[j]))<.04);
 assert.ok(samples.every(p=>p.offset[0]>=0&&p.offset[0]<=.35&&p.offset[2]>=-.24));
});
test('Maintenance body/tool stays outside the entire moving workcell and existing resident route',async()=>{
 const scene=await loadGLB('public/assets/arcadia/completion-v2-workshop.glb'),bot=await loadGLB('public/assets/arcadia/identity-v4-maintenance.glb'),agent=await loadGLB('public/assets/arcadia/decor-agent.glb');
 const modules=await loadCompletionModules(['maintenancePresentation','world/workshopArmPresentation','world/roomOccupationPresentation']);let minimum=Infinity,pair=Infinity;
 const residents=Array.from({length:416},(_,i)=>{const p=modules['world/roomOccupationPresentation'].roomOccupationSample('WORKSHOP',0,i*.125,'IDLE');return worldBodyBounds({...p,y:.45,scale:3.18*.85},agent);});
 for(let t=0;t<40;t+=.25){const p=modules['world/workshopArmPresentation'].workshopArmPose(t);for(const [n,k,a]of [['RepairYaw','yaw','y'],['RepairShoulder','shoulder','z'],['RepairElbow','elbow','z'],['RepairWrist','wrist','z']])scene.getObjectByName(n).rotation[a]=p[k];scene.updateMatrixWorld(true);const s=modules.maintenancePresentation.completionMaintenanceSample(t,p.phase),b=worldBodyBounds({x:-1.5+s.offset[0],y:.3555,z:1.3+s.offset[2],yaw:s.yaw,scale:3.1},bot);for(const part of furnitureBounds(scene))minimum=Math.min(minimum,signedBoxClearance(b,part.box));for(const r of residents)pair=Math.min(pair,signedBoxClearance(b,r));}
 assert.ok(minimum>=.05,`Maintenance/furniture ${minimum}`);assert.ok(pair>=.1,`Maintenance/resident ${pair}`);
});
test('Workcell exports retained joints; part follows the real gripper and clears both physical trays',async()=>{
 const scene=await loadGLB('public/assets/arcadia/completion-v2-workshop.glb');
 const {['world/workshopArmPresentation']:m}=await loadCompletionModules(['world/workshopArmPresentation']);
 for(const name of ['RepairYaw','RepairShoulder','RepairElbow','RepairWrist','RepairGripper','RepairPart','RepairCell'])assert.ok(scene.getObjectByName(name),name);
 const part=scene.getObjectByName('RepairPart');let maximum=0,minimum=Infinity;
 for(let t=0;t<40;t+=.05){const p=m.workshopArmPose(t);scene.getObjectByName('RepairYaw').rotation.y=p.yaw;scene.getObjectByName('RepairShoulder').rotation.z=p.shoulder;scene.getObjectByName('RepairElbow').rotation.z=p.elbow;scene.getObjectByName('RepairWrist').rotation.z=p.wrist;part.position.set(...(p.held?p.part:[-1.10,.95,.18]));part.scale.set(.63,1,.63);scene.updateMatrixWorld(true);const b=new Box3().setFromObject(part,true);minimum=Math.min(minimum,b.min.y-.925);if(p.held){const grip=scene.getObjectByName('RepairGripper').localToWorld(new Vector3(0,-.09,0));maximum=Math.max(maximum,grip.distanceTo(new Vector3(...p.part)));}}
 assert.ok(minimum>=-1e-5,`Tray penetration ${minimum}`);assert.ok(maximum<.012,`Part/gripper ${maximum}`);
});
