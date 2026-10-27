import test from 'node:test';import assert from 'node:assert/strict';
import {loadCompletionModules} from './frontend-completion-test-loader.mjs';
import {loadLifeModules} from './character-life-test-loader.mjs';
test('support drone patrol stays inside the dome instead of entering the exterior gallery',async()=>{
 const {droneMotion:d}=await loadLifeModules(['src/world/characterLife/droneMotion.ts']);
 const pose={position:[0,0,0],quaternion:[0,0,0,1],speed:0,phase:'HOVER'};
 for(let t=0;t<97;t+=.05){d.sampleDroneRoute(t,d.approvedDronePoints,d.approvedDroneVolume,pose);const [x,y,z]=pose.position,r=d.approvedDroneVolume.bodyRadius;
  assert.ok(((Math.hypot(x,z)+r)/18.05)**2+((y+r-.085)/10.8)**2<=1,`support drone outside dome at ${t}`);
  assert.equal(d.containsDrone(pose.position,d.approvedDroneVolume),true);
 }
});
test('interior ambient bodies and drones stay inside the dome; five gallery walkers stay on the annular lane',async()=>{
 const {ambientPopulation:{ambientPopulation},worldLifePresentation:life}=await loadCompletionModules(['ambientPopulation','worldLifePresentation']);
 const state=life.createWorldLifeState(10403),context={active:true,paused:false,reducedMotion:false,mask:life.defaultAmbientMask,obstacles:[]};
 for(let i=0;i<2200;i++)for(const pose of life.stepWorldLife(state,.1,context).actors){
  const actor=ambientPopulation.find(actor=>actor.key===pose.key),radius=actor.kind==='DRONE'?1:.6;
  if(actor.region==='RING'){assert.ok(Math.abs(Math.hypot(pose.position[0],pose.position[2])-23.42)<1e-8);assert.notEqual(actor.kind,'DRONE');continue}
  assert.ok(((Math.hypot(pose.position[0],pose.position[2])+radius)/18.05)**2+((pose.position[1]+radius-.085)/10.8)**2<=1,`${pose.key} outside inhabited dome`);
 }
});
test('each ring robot makes visible progress during every five-second window',async()=>{
 const {ambientPopulation:{ambientPopulation},worldLifePresentation:life}=await loadCompletionModules(['ambientPopulation','worldLifePresentation']);
 const state=life.createWorldLifeState(10403),context={active:true,paused:false,reducedMotion:false,mask:life.defaultAmbientMask,obstacles:[]};
 for(let window=0;window<20;window++){
  const distance=new Map(ambientPopulation.filter(a=>a.region==='RING').map(a=>[a.key,0]));
  const previous=new Map(state.frame.actors.map(a=>[a.key,[...a.position]]));
  for(let frame=0;frame<50;frame++)for(const pose of life.stepWorldLife(state,.1,context).actors){
   const old=previous.get(pose.key);if(distance.has(pose.key))distance.set(pose.key,distance.get(pose.key)+Math.hypot(...pose.position.map((v,i)=>v-old[i])));previous.set(pose.key,[...pose.position]);
  }
  for(const [key,meters]of distance)assert.ok(meters>1.5,`${key} only travelled ${meters.toFixed(2)}m in five seconds`);
 }
});
