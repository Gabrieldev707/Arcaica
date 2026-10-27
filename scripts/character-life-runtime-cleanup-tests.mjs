import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {Vector2} from 'three';

test('Protected RuntimeArt differs only by the explicitly authorized owned high-pass disposal',async()=>{
 const original=await readFile('review/character-life-memory-command-2026-10-11/before/source/src/world/RuntimeArt.tsx','utf8');
 const current=await readFile('src/world/RuntimeArt.tsx','utf8');
 assert.equal(current,original.replace('pipeline?.bloom.dispose();','pipeline?.bloom.materialHighPassFilter.dispose();pipeline?.bloom.dispose();'));
 // Execute the real cleanup body, not a separate mock implementation.
 const cleanup=current.match(/return\(\)=>\{(pipeline\?\.ao\.gtaoMaterial\.dispose\(\);.*?)Reflect\.deleteProperty\(window,'__ARCADIA_MAIN_RENDER__'\)/s)?.[1];
 assert.ok(cleanup);
 const release=new Function('pipeline',cleanup),noop={dispose(){}};
 let highPassDisposed=0;
 for(let i=0;i<12;i++){
  const bloom=new UnrealBloomPass(new Vector2(64,64),.085,.18,1.65);
  bloom.materialHighPassFilter.addEventListener('dispose',()=>highPassDisposed++);
  release({bloom,ao:{...noop,gtaoMaterial:noop},smaa:noop,output:noop,composer:noop});
 }
 assert.equal(highPassDisposed,12);
});
