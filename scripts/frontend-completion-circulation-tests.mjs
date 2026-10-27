import test from 'node:test';import assert from 'node:assert/strict';import {loadCompletionModules} from './frontend-completion-test-loader.mjs';
const {['world/inhabitedCirculationPresentation']:circulation}=await loadCompletionModules(['world/inhabitedCirculationPresentation']);
test('the existing Miro body visits both Atelier stations naturally and returns continuously',()=>{
 const route=circulation.inhabitedCirculationSample,cycle=route(1,0).cycle,stations=new Set();let previous=route(1,0),inRoom=0;
 for(let t=.05;t<cycle;t+=.05){const p=route(1,t);assert.ok(Math.hypot(p.x-previous.x,p.z-previous.z)<.13,`Discontinuity at ${t}`);assert.ok([p.x,p.z,p.yaw,p.speed].every(Number.isFinite));if(p.visualPhase==='STUDIO'){inRoom++;stations.add(p.station);}previous=p;}
 assert.ok(inRoom>=120/.05-2,'two full 58s cycles plus settling');assert.ok(stations.has('CREATION_EASEL'));assert.ok(stations.has('PREPARATION_BENCH'));const a=route(1,0),b=route(1,cycle);assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<1e-8);
});
