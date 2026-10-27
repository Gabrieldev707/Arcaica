import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Mesh,BoxGeometry,MeshStandardMaterial,Vector3} from 'three';
import {loadCompletionModules} from './frontend-completion-test-loader.mjs';

test('Ambient batching preserves world geometry and separates articulated pivots and materials',async()=>{
 const {ambientBatching:{batchAmbientParts}}=await loadCompletionModules(['ambientBatching']);
 const root=new Group(),head=new Group();head.name='HeadPivot';head.position.y=2;root.add(head);
 const material=new MeshStandardMaterial(),other=new MeshStandardMaterial();
 for(const [parent,x,mat] of [[root,0,material],[root,2,material],[head,1,material],[root,4,other]]){const mesh=new Mesh(new BoxGeometry(),mat);mesh.position.x=x;parent.add(mesh);}
 root.updateMatrixWorld(true);const meshes=[];root.traverse(o=>{if(o.isMesh)meshes.push(o);});
 const expected=meshes.reduce((n,m)=>n+m.geometry.index.count,0),batches=batchAmbientParts(root,meshes);
 assert.equal(batches.length,3);assert.equal(batches.reduce((n,b)=>n+b.geometry.index.count,0),expected);
 const headBatch=batches.find(b=>b.pivot===head);assert.ok(headBatch);
 const box=new Vector3().fromBufferAttribute(headBatch.geometry.attributes.position,0).applyMatrix4(head.matrixWorld);
 assert.ok(box.y>1);head.rotation.y=.3;root.updateMatrixWorld(true);assert.equal(headBatch.pivot.matrixWorld,head.matrixWorld);
 for(const b of batches)b.geometry.dispose();for(const mesh of meshes){assert.equal(mesh.geometry.attributes.position.count,24);mesh.geometry.dispose();}material.dispose();other.dispose();
});
