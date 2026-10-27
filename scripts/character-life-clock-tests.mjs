import test from 'node:test';import assert from 'node:assert/strict';import {stat} from 'node:fs/promises';
import {loadLifeModules} from './character-life-test-loader.mjs';
const file='src/world/characterLife/clock.ts';let clock;try{await stat(file);({clock}=await loadLifeModules([file]));}catch(e){if(e.code!=='ENOENT')throw e;}
const live={active:true,emergency:false,interrupted:false,reducedMotion:false,presence:'WORKING'};
test('clock exists',()=>assert.ok(clock,'Clock implementation missing'));
test('invalid delta, all stop gates and capped delta preserve visual time', {skip:!clock},()=>{
 const s=clock.createLifeState(7);clock.advanceLife(s,.04,live);const before=structuredClone(s);
 for(const patch of [{emergency:true},{presence:'ALERT'},{interrupted:true},{reducedMotion:true},{active:false},...['OFFLINE','BLOCKED','WAITING','EXHAUSTED'].map(presence=>({presence}))]){clock.advanceLife(s,10,{...live,...patch});assert.deepEqual(s,before);}
 for(const dt of [NaN,Infinity,-1,0]){clock.advanceLife(s,dt,live);assert.deepEqual(s,before);}clock.advanceLife(s,2,live);assert.equal(s.time,.14);
});
test('requests under pause cannot mutate action, pending, emotion or cooldown', {skip:!clock},()=>{
 const s=clock.createLifeState(8);for(const patch of [{emergency:true},{presence:'ALERT'},{interrupted:true},{active:false}]){const before=structuredClone(s);assert.equal(clock.requestGesture(s,'WAVE','POINTER',null,{...live,...patch}),false);assert.deepEqual(s,before);}
 assert.equal(clock.requestGesture(s,'WAVE','POINTER',null,live),true);for(let i=0;i<100;i++)assert.equal(clock.requestGesture(s,'POINT','POINTER',null,live),false);assert.equal(s.pending,null);
});
test('context wins reaction; stale context is cancelled after ALERT, never completed as success', {skip:!clock},()=>{
 const s=clock.createLifeState(9);clock.requestGesture(s,'WAVE','POINTER',null,live);assert.equal(clock.requestGesture(s,'COMMIT','CONTEXT','repo:1',live),true);assert.equal(s.action.gesture,'COMMIT');const frozen=structuredClone(s);clock.advanceLife(s,.1,{...live,presence:'ALERT'});assert.deepEqual(s,frozen);clock.revalidateContext(s,'repo:2');assert.equal(s.action,null);assert.equal(s.pending,null);assert.notEqual(s.emotion,'EXCITED');
});
test('reduced motion accepts a static key emotion without advancing or queueing gesture', {skip:!clock},()=>{
 const s=clock.createLifeState(10);assert.equal(clock.requestGesture(s,'ACKNOWLEDGE','POINTER',null,{...live,reducedMotion:true}),true);assert.equal(s.action,null);assert.equal(s.pending,null);assert.equal(s.time,0);assert.equal(s.emotion,'HAPPY');
});
test('Emergency in EFFECT holds action phase and resumes without catch-up', {skip:!clock},()=>{
 const s=clock.createLifeState(12);clock.requestGesture(s,'COMMIT','CONTEXT','repo:1',live);for(let i=0;i<32;i++)clock.advanceLife(s,.1,live);assert.equal(s.action.phase,'EFFECT');const before=structuredClone(s);clock.advanceLife(s,60,{...live,emergency:true});assert.deepEqual(s,before);clock.revalidateContext(s,'repo:1');clock.advanceLife(s,.02,live);assert.ok(Math.abs(s.time-before.time-.02)<1e-9);assert.equal(s.action.phase,'EFFECT');
});
