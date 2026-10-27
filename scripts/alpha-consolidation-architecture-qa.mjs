import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {Box3,Mesh,Vector3,Quaternion,Raycaster,DoubleSide} from 'three';
const entries=JSON.parse(await readFile('review/alpha-consolidation/staging/architecture-metadata.json','utf8'));
globalThis.self=globalThis;
globalThis.createImageBitmap=async blob=>{const b=Buffer.from(await blob.arrayBuffer());assert.equal(b.subarray(1,4).toString(),'PNG');return {width:b.readUInt32BE(16),height:b.readUInt32BE(20),close(){}};};
const result=[];
for(const entry of entries){
 const bytes=await readFile(`public${entry.file}`);assert.equal(bytes.length,entry.bytes);assert.equal(bytes.readUInt32LE(0),0x46546c67);
 const json=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString());assert.ok(!(json.images||[]).some(i=>i.uri));assert.ok(!(json.buffers||[]).some(b=>b.uri));
 const gltf=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');gltf.scene.updateMatrixWorld(true);
 const size=new Box3().setFromObject(gltf.scene).getSize(new Vector3()).toArray();const origin=entry.metresBlenderXYZ.map(([a,b])=>b-a),expected=[origin[0],origin[2],origin[1]];
 size.forEach((v,i)=>assert.ok(Math.abs(v-expected[i])<.02,`${entry.asset} metres/Y-up`));
 let triangles=0,meshes=0;gltf.scene.traverse(o=>{if(o instanceof Mesh){meshes++;triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;const materials=Array.isArray(o.material)?o.material:[o.material];materials.forEach(m=>m.side=DoubleSide);}});
 assert.ok(meshes<=24);assert.ok(triangles<65_000);assert.ok(bytes.length<3_000_000);
 const checks=[];
 if(entry.asset==='alpha-consolidation-plaza'){
  for(const [i,[x,z]] of [[-8.1,-6.25],[8.1,-6.25],[-9.65,3.4],[0,10.2],[9.65,3.4]].entries()){
   const route=gltf.scene.getObjectByName(`Existing_Room_route_${i}`);assert.ok(route);
   const radial=new Vector3(x,0,z).normalize();assert.ok(new Vector3(0,0,1).applyQuaternion(route.getWorldQuaternion(new Quaternion())).distanceTo(radial)<.0001);
  }
  for(const angle of [.36,3.04]){
   const ray=new Raycaster(new Vector3(Math.sin(angle)*4.35,1.0,Math.cos(angle)*4.35),new Vector3(0,-1,0),0,.8);
   const hits=ray.intersectObject(gltf.scene,true);assert.ok(hits.some(h=>h.object.material.name.includes('Tech')),'Converted trough contains real tech equipment');
   assert.ok(!hits.some(h=>/Leaf|Stem|Soil/.test(h.object.material.name)),'Converted trough contains no obsolete overlapping greenery/soil');
  }
  checks.push('5 radial Room paths preserve correct orientation','2 gardens replaced with physical environmental utility modules');
 }
 if(entry.asset==='alpha-consolidation-corridor'){
  for(const x of [-.8,0,.8])for(const y of [.45,1.3,2.3]){
   const ray=new Raycaster(new Vector3(x,y,.35),new Vector3(0,0,1),0,5.95);assert.equal(ray.intersectObject(gltf.scene,true).length,0,`Preserved corridor aperture ${x}/${y}`);
  }
  const oldBytes=await readFile('public/assets/arcadia/alpha-finish-corridor.glb');
  const old=await new GLTFLoader().parseAsync(oldBytes.buffer.slice(oldBytes.byteOffset,oldBytes.byteOffset+oldBytes.byteLength),'');old.scene.updateMatrixWorld(true);
  const lining=scene=>{const vertices=[];scene.traverse(o=>{if(o instanceof Mesh&&!Array.isArray(o.material)&&o.material.name==='AlphaFinishArchitecturalCoating'){const p=o.geometry.attributes.position;for(let i=0;i<p.count;i++){const v=new Vector3().fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);vertices.push(v.toArray().map(n=>n.toFixed(5)).join(','));}}});return vertices.sort();};
  assert.ok(lining(old.scene).length>0,'Historical lining vertices were actually selected');
  assert.deepEqual(lining(gltf.scene),lining(old.scene),'Actual inner pressure-lining vertices unchanged by exterior fairing refinement');
  assert.equal(gltf.scene.getObjectByName('Alpha_Consolidation_Modular_Access').userData.far_leaf_anchor_m,6.06);
  assert.ok(json.materials.some(m=>m.name==='AlphaFinishTechArchitecturalCoating'&&m.pbrMetallicRoughness.metallicFactor<.1));
  checks.push('9 through-rays prove original aperture remains open','inner lining vertices remain identical to historical corridor','far leaf anchor remains6.06m','new satin coating replaces large bare metal fairing');
 }
 if(entry.asset==='alpha-consolidation-hover-dock')assert.ok(Math.abs(size[0]-.78)<.01&&size[1]<.15,'Agent-sized shallow dock');
 if(entry.asset==='alpha-consolidation-wayfinding')assert.ok(Math.abs(size[1]-1.16)<.01,'Readable human-scale small wayfinding, no giant prop');
 result.push({asset:entry.asset,bytes:bytes.length,meshes,triangles,sizeMetresYUp:size,materials:json.materials.map(m=>({name:m.name,roughness:m.pbrMetallicRoughness.roughnessFactor,metalness:m.pbrMetallicRoughness.metallicFactor})),checks});
}
await writeFile('review/alpha-consolidation/architecture-qa.json',JSON.stringify({passed:true,results:result,scope:'Actual GLB geometry, orientation, aperture, material roles and scale; app visual/performance validation belongs to integrated QA.'},null,2));
console.log(JSON.stringify({passed:true,results:result.map(({asset,bytes,meshes,triangles,sizeMetresYUp})=>({asset,bytes,meshes,triangles,sizeMetresYUp}))},null,2));
