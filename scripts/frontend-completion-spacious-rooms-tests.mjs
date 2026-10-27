import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3} from 'three';
import {readFile} from 'node:fs/promises';
import {loadGLB} from './frontend-completion-geometry.mjs';

const versions={atelier:'v11',lab:'v8',academy:'v7',workshop:'v6'};
test('Four presentation Rooms use a wider real envelope without moving operational centres',async()=>{
 const envelope=await loadGLB('public/assets/arcadia/completion-v1-envelope.glb');
 const box=new Box3().setFromObject(envelope);
 assert.ok(box.max.x-box.min.x>6.6,'Usable width must increase, not only camera zoom');
 assert.ok(box.max.z-box.min.z>6.4,'Usable depth must increase');
 const authority=JSON.parse(await readFile('review/frontend-completion-2026-10-06/before/hashes.json'));
 assert.ok(authority.some(e=>e.path==='src/core/store.ts'));
 const world=await readFile('src/world/World.tsx','utf8');
 assert.ok(world.includes('roomPosition(room,world'));
});
test('Current four GLBs contain spatial/art/science/training/repair finish, with real geometry',async()=>{
 for(const [room,version]of Object.entries(versions)){
  const scene=await loadGLB(`public/assets/arcadia/completion-${version}-${room}.glb`);
  const textures=new Set(),materials=new Set();let triangles=0;
  scene.traverse(o=>{if(!o.isMesh)return;triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;for(const m of Array.isArray(o.material)?o.material:[o.material]){materials.add(m.name);for(const t of Object.values(m))if(t?.isTexture)textures.add(t);}});
  assert.ok(triangles>15000,`${room} actual sculpted geometry`);
  assert.ok(materials.size<35,`${room} controlled material budget`);
  for(const t of textures)assert.ok(t.image.width<=2048&&t.image.height<=2048);
  if(room==='lab'){
   const zone=scene.getObjectByName('ScientificGlassware');assert.ok(zone,'Glassware station absent');
   let glassTriangles=0;zone.traverse(o=>{if(o.isMesh)glassTriangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;});
   assert.ok(glassTriangles>1500,'Flasks and test tubes must be actual curved surfaces');
   assert.ok(scene.getObjectByName('TestChamber'),'Scientific test chamber absent');
  }
  if(room==='atelier')assert.ok(scene.getObjectByName('ArtMaterialWall'),'Art-material wall absent');
  if(room==='academy')assert.ok(scene.getObjectByName('PhysicalTrainingKit'),'Physical hybrid training equipment absent');
  if(room==='workshop')assert.ok(scene.getObjectByName('WorkshopToolWall'),'Integrated tool/parts wall absent');
 }
});
