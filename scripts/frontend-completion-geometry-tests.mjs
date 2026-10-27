import test from 'node:test';
import assert from 'node:assert/strict';
import {BoxGeometry,Mesh,MeshBasicMaterial,Group} from 'three';
let geometry;try{geometry=await import('./frontend-completion-geometry.mjs');}catch{/* explicit RED before implementation */}
function box(x=0){const mesh=new Mesh(new BoxGeometry(1,1,1),new MeshBasicMaterial());mesh.position.x=x;mesh.name='FixtureFurniture';const group=new Group();group.add(mesh);return group;}
test('real separated and intersected volumes retain signed body clearance',()=>{
 assert.ok(geometry,'Missing geometry harness');const body=box();assert.equal(geometry.minBodyClearance({x:0},{x:2},body),1);assert.equal(geometry.minBodyClearance({x:0},{x:.5},body),-.5);
});
test('furniture intersections use transformed body and actual mesh geometry',()=>{
 assert.ok(geometry,'Missing geometry harness');const scene=box(2);const body=box();assert.deepEqual(geometry.furnitureIntersections({x:0,geometry:body},scene),[]);assert.deepEqual(geometry.furnitureIntersections({x:1.6,geometry:body},scene),['FixtureFurniture']);assert.equal(geometry.cellClearance([{x:0,geometry:body}],scene).minimum,1);
});
