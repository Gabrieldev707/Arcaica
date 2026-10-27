import test from 'node:test';import assert from 'node:assert/strict';
import {MeshStandardMaterial,Texture} from 'three';
import {loadCompletionModules} from './frontend-completion-test-loader.mjs';
let pool;try{pool=(await loadCompletionModules(['materialRoles','materialPool'])).materialPool;}catch{/* assertion below names missing behavior */}
function source(){const m=new MeshStandardMaterial({color:'#d6ddde',roughness:.36,metalness:0});m.name='CompletionStatic_Polymer';return m;}
test('equivalent static surfaces share until the final owner releases',()=>{
 assert.ok(pool,'Missing static material pooling');const a=source(),b=a.clone(),x=pool.acquireCompletionMaterial(a,'HIGH'),y=pool.acquireCompletionMaterial(b,'HIGH');assert.equal(x.material,y.material);let disposals=0;x.material.addEventListener('dispose',()=>disposals++);x.release();assert.equal(disposals,0);y.release();assert.equal(disposals,1);y.release();assert.equal(disposals,1);
});
test('texture and UV transform differences never pool together',()=>{
 assert.ok(pool,'Missing static material pooling');const a=source(),b=a.clone();a.map=new Texture();b.map=new Texture();const x=pool.acquireCompletionMaterial(a,'HIGH'),y=pool.acquireCompletionMaterial(b,'HIGH');assert.notEqual(x.material,y.material);x.release();y.release();b.map=a.map;b.map.offset.x=.2;const z=pool.acquireCompletionMaterial(b,'HIGH');a.map.offset.x=.1;const w=pool.acquireCompletionMaterial(a,'HIGH');assert.notEqual(z.material,w.material);z.release();w.release();
});
test('faces and the official insignia remain isolated even with identical PBR values',()=>{
 assert.ok(pool,'Missing static material pooling');for(const name of ['PresenceLEDOptical','GitHubUserApproved','FaceGlass']){const a=source();a.name=name;const x=pool.acquireCompletionMaterial(a,'HIGH'),y=pool.acquireCompletionMaterial(a,'HIGH');assert.notEqual(x.material,y.material);x.material.color.set('#ff0000');assert.notEqual(x.material.color.getHex(),y.material.color.getHex());x.release();y.release();}
});
test('profile switches preserve unrelated shared materials and reclaim released entries',()=>{
 assert.ok(pool,'Missing static material pooling');const a=source(),x=pool.acquireCompletionMaterial(a,'HIGH'),y=pool.acquireCompletionMaterial(a,'BALANCED');assert.notEqual(x.material,y.material);y.release();const z=pool.acquireCompletionMaterial(a,'HIGH');assert.equal(x.material,z.material);x.release();z.release();assert.equal(pool.completionMaterialPoolStats().entries,0);
});
