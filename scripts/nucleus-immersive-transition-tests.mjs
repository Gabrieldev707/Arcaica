import test from 'node:test';
import assert from 'node:assert/strict';
import {initialTransition,transition,tick} from '../src/nucleus/graph/immersiveTransition.mjs';
test('opening hands the canvas over without overlap and completes in 400ms',()=>{
 let s=transition(initialTransition(),{type:'OPEN'},100);
 for(const at of [100,199,299,300,399,500]){s=tick(s,at);assert.ok(!(s.worldRenderEnabled&&s.cortexRenderEnabled));}
 assert.equal(s.phase,'CORTEX');assert.equal(s.worldRenderEnabled,false);assert.equal(s.cortexRenderEnabled,true);
});
test('closed state renders World only',()=>{const s=initialTransition();assert.equal(s.phase,'WORLD');assert.equal(s.worldRenderEnabled,true);assert.equal(s.cortexRenderEnabled,false)});
test('close and reentry replace the previous deadline',()=>{let s=transition(initialTransition(),{type:'OPEN'},0);s=transition(s,{type:'CLOSE'},100);assert.equal(tick(s,450).phase,'WORLD');s=transition(s,{type:'OPEN'},700);assert.equal(tick(s,750).phase,'EXITING_WORLD');assert.equal(tick(s,1100).phase,'CORTEX')});
test('reduced motion is immediate including a running transition',()=>{let s=transition(initialTransition(false,true),{type:'OPEN'},0);assert.equal(s.phase,'CORTEX');s=transition(initialTransition(),{type:'OPEN'},0);s=transition(s,{type:'REDUCED',value:true},50);assert.equal(s.phase,'CORTEX');assert.equal(s.worldRenderEnabled,false)});
test('an already-open mount does not briefly render World',()=>{const s=initialTransition(true);assert.equal(s.worldRenderEnabled,false);assert.equal(s.cortexRenderEnabled,true)});
