import test from 'node:test';import assert from 'node:assert/strict';import {Box3,Vector3,MeshStandardMaterial,Matrix4} from 'three';
import {loadGLB} from './frontend-completion-geometry.mjs';import {loadCompletionModules} from './frontend-completion-test-loader.mjs';
test('Material-level rigid skin batches retain complete silhouettes, triangles and independent joint transforms',async()=>{
 const {ambientSkinning:{skinAmbientParts}}=await loadCompletionModules(['ambientSkinning']);
 for(const path of ['decor-agent','decor-drone','completion-v1-git-chassis','completion-v1-maintenance-chassis']){
  const root=await loadGLB(`public/assets/arcadia/${path}.glb`);root.traverse(o=>{if(o.name.startsWith('Face_'))o.visible=o.name==='Face_IDLE';});const sources=[];root.traverse(o=>{let visible=true;for(let a=o;a;a=a.parent)visible&&=a.visible;if(o.isMesh&&visible)sources.push(o);});
  const expected=sources.reduce((n,o)=>n+o.geometry.index.count,0),{batches,joints}=skinAmbientParts(root,sources);assert.ok(batches.length<sources.length);assert.equal(batches.reduce((n,b)=>n+b.geometry.index.count,0),expected);
  for(const angle of [0,.4]){const head=root.getObjectByName('HeadPivot');head.rotation.y=angle;root.updateMatrixWorld(true);const before=new Box3(),after=new Box3(),point=new Vector3();for(const s of sources){const p=s.geometry.attributes.position;for(let i=0;i<p.count;i++)before.expandByPoint(point.fromBufferAttribute(p,i).applyMatrix4(s.matrixWorld));}
   for(const b of batches){const p=b.geometry.attributes.position,bone=b.geometry.attributes.completionJoint;for(let i=0;i<p.count;i++)after.expandByPoint(point.fromBufferAttribute(p,i).applyMatrix4(joints[bone.getX(i)].matrixWorld));}
   assert.ok(before.min.distanceTo(after.min)<1e-6&&before.max.distanceTo(after.max)<1e-6,`${path} geometry changed at ${angle}`);
  }batches.forEach(b=>b.geometry.dispose());
 }
});
test('Skin shader composes existing surface finish without mutating its source material',async()=>{
 const {ambientSkinning:{ambientSkinMaterial}}=await loadCompletionModules(['ambientSkinning']);const base=new MeshStandardMaterial(),original=base.onBeforeCompile,material=ambientSkinMaterial(base,[new Matrix4(),new Matrix4()],1),shader={uniforms:{},vertexShader:'#include <beginnormal_vertex>\n#include <begin_vertex>',fragmentShader:''};material.onBeforeCompile(shader,{});assert.match(shader.vertexShader,/gl_InstanceID/);assert.match(shader.vertexShader,/transpose\(inverse/);assert.equal(base.onBeforeCompile,original);assert.equal(shader.uniforms.completionPose.value.length,2);material.dispose();base.dispose();
});
