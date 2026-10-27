import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector2} from 'three';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';

test('Installed UnrealBloomPass.dispose must release the owned high-pass shader',()=>{
 let released=0;
 for(let i=0;i<12;i++) {
  const pass=new UnrealBloomPass(new Vector2(64,64),.085,.18,1.65);
  pass.materialHighPassFilter.addEventListener('dispose',()=>released++);
  if(process.env.ARCADIA_TEST_BLOOM_CANDIDATE==='1')pass.materialHighPassFilter.dispose();
  pass.dispose();
 }
 assert.equal(released,12,'Missing owned shader disposal retains material/uniform graph in WebGLShaderCache');
});
