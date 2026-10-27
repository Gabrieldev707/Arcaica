import test from 'node:test';import assert from 'node:assert/strict';
import {loadGLB} from './frontend-completion-geometry.mjs';
test('Latest reopened Rooms have authored reference finish rather than isolated box props',async()=>{
 for(const [room,version,zone]of [['atelier','v10','AtelierReferenceFinish'],['lab','v7','LabReferenceFinish'],['academy','v6','AcademyReferenceFinish'],['workshop','v5','WorkshopReferenceFinish']]){
  const scene=await loadGLB(`public/assets/arcadia/completion-${version}-${room}.glb`),part=scene.getObjectByName(zone);
  assert.ok(part,`${room} reference finish absent`);let meshes=0,triangles=0;
  part.traverse(o=>{if(o.isMesh){meshes++;triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;}});
  assert.ok(meshes&&triangles>100,'Finish must exist as physical surfaces');
  if(room==='atelier'){let paint=false,grain=false;scene.traverse(o=>{if(!o.isMesh)return;for(const m of Array.isArray(o.material)?o.material:[o.material]){if(m.name.includes('PaintingGround'))paint=Boolean(m.map);if(m.name.includes('Timber'))grain=Boolean(m.map&&m.normalMap&&m.roughnessMap);}});assert.ok(paint&&grain,'Canvas and worktops retain authored PBR texture maps');}
 }
});
