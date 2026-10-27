import test from 'node:test';import assert from 'node:assert/strict';
import {createActivation} from '../src/nucleus/graph/activation.mjs';
test('activation uses observed ids only and expires',()=>{
 const a=createActivation();assert.equal(a.sample(0).active,false);a.observe({kind:'QUERY_COMPLETED',ids:['real'],at:100});assert.deepEqual(a.sample(100).ids,['real']);assert.equal(a.sample(9000).active,false);
});
test('revocation clears ids and reduced motion never runs a timeline',()=>{const a=createActivation();a.observe({kind:'QUERY_COMPLETED',ids:['private'],at:100});a.clear();assert.deepEqual(a.sample(200).ids,[]);a.observe({kind:'QUERY_COMPLETED',ids:['real'],at:100});assert.equal(a.sample(200,true).active,false)});
test('reduced motion presents observed results as a static highlight',()=>{const a=createActivation();a.observe({kind:'QUERY_COMPLETED',ids:['real'],at:100});assert.equal(a.sample(200,true).staticHighlight,true);assert.equal(a.sample(9000,true).staticHighlight,false)});
test('reduced motion has a finite redraw deadline without an animation loop',()=>{const a=createActivation();a.observe({kind:'QUERY_EXPLICIT',ids:['project:a'],at:100});assert.equal(a.sample(200,true).expiresAt,8500);assert.equal(a.sample(8501,true).expiresAt,undefined)});
