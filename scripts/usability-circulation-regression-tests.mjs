import test from 'node:test';
import assert from 'node:assert/strict';
import {loadCompletionModules} from './frontend-completion-test-loader.mjs';

test('five circulating ambient robots follow the supported external gallery and move within each 16-second window',async()=>{
 const {ambientPopulation:{ambientPopulation:population},worldLifePresentation:life}=await loadCompletionModules(['ambientPopulation','worldLifePresentation']);
 const ring=population.filter(actor=>actor.region==='RING');
 assert.equal(ring.length,5);
 for(const actor of ring)for(const point of actor.route)assert.ok(Math.abs(Math.hypot(point[0],point[2])-23.42)<1e-8,'ring agent outside actual gallery lane');
 const state=life.createWorldLifeState(10403),context={active:true,paused:false,reducedMotion:false,mask:life.defaultAmbientMask,obstacles:[]},maxSpeed=new Map(ring.map(actor=>[actor.key,0]));
 for(let i=0;i<160;i++){
  const frame=life.stepWorldLife(state,.1,context);
  assert.ok(frame.actors.filter(actor=>actor.speed>.001&&!actor.key.includes('surveyor')&&!ring.some(config=>config.key===actor.key)).length<=2,'interior extras retain their two-body budget');
  assert.ok(frame.actors.filter(actor=>actor.speed>.001&&!actor.key.includes('surveyor')).length<=7,'five circulation lanes plus two interior extras');
  for(const actor of frame.actors)if(maxSpeed.has(actor.key)){assert.ok(Math.abs(Math.hypot(actor.position[0],actor.position[2])-23.42)<1e-8,'interpolation cut across the unsupported gap');maxSpeed.set(actor.key,Math.max(maxSpeed.get(actor.key),actor.speed))}
 }
 for(const [key,speed]of maxSpeed)assert.ok(speed>.75,`${key} did not reach a visible walking speed: ${speed}`);
});
