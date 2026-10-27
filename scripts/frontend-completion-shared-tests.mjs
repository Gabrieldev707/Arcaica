import test from 'node:test';import assert from 'node:assert/strict';import {loadGLB} from './frontend-completion-geometry.mjs';import {Box3} from 'three';
test('Threshold preserves its unobstructed opening and plaza supports stay outside Core/circulation',async()=>{
 const access=await loadGLB('public/assets/arcadia/completion-v1-access.glb');assert.ok(access.getObjectByName('ThresholdFinish'));assert.equal(access.getObjectByName('ThresholdFinish').userData.connectionCount,4);
 const plaza=await loadGLB('public/assets/arcadia/completion-v1-plaza.glb'),meta=plaza.getObjectByName('PlazaInfrastructure').userData;assert.equal(meta.supportCount,2);assert.equal(meta.wayfindingCount,2);
 for(const p of meta.placements){const bounds=new Box3().setFromObject(plaza.getObjectByName(p.kind),true);const reach=Math.hypot(bounds.max.x-bounds.min.x,bounds.max.z-bounds.min.z)/2,r=Math.hypot(p.x,p.z);assert.ok(r-reach>3.15&&r+reach<5.19,`Clear Core/ring ${p.kind}`);}
});
