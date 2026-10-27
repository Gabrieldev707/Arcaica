import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {Box3,Mesh,Vector3,Raycaster,DoubleSide,Quaternion} from 'three';
const entries=JSON.parse(await readFile('review/alpha-finish/staging/metadata.json','utf8'));
try{entries.push(...JSON.parse(await readFile('review/alpha-finish/staging/hull-metadata.json','utf8')));}catch(error){if(error.code!=='ENOENT')throw error;}
globalThis.self=globalThis;
globalThis.createImageBitmap=async blob=>{const b=Buffer.from(await blob.arrayBuffer());assert.equal(b.subarray(1,4).toString(),'PNG');return {width:b.readUInt32BE(16),height:b.readUInt32BE(20),close(){}};};
const results=[];
for(const entry of entries){
 const bytes=await readFile(`public${entry.file}`);assert.equal(bytes.length,entry.bytes);
 const json=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString());
 assert.equal(bytes.readUInt32LE(0),0x46546c67);assert.equal(bytes.readUInt32LE(4),2);
 assert.ok(!(json.images||[]).some(i=>i.uri));assert.ok(!(json.buffers||[]).some(b=>b.uri));
 const gltf=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
 gltf.scene.updateMatrixWorld(true);
 const box=new Box3().setFromObject(gltf.scene),size=box.getSize(new Vector3()).toArray();
 const declared=entry.metresBlenderXYZ.map(([a,b])=>b-a),expected=[declared[0],declared[2],declared[1]];
 size.forEach((v,i)=>assert.ok(Math.abs(v-expected[i])<.015,`${entry.asset} metre/Y-up consistency`));
 let triangles=0,meshes=0;gltf.scene.traverse(o=>{if(o instanceof Mesh){meshes++;triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;}});
 assert.ok(meshes<=16);assert.ok(bytes.length<4_000_000);assert.ok(triangles<65_000);
 for(const material of json.materials){assert.ok(material.name.startsWith('AlphaFinish'));assert.ok((material.pbrMetallicRoughness.roughnessFactor??1)>=.14);}
 let aperture;
 if(entry.asset==='alpha-finish-corridor'){
  // With the movable leaves independently removed, the actual asset must leave
  // a traversal aperture at both ends. Test centre/shoulder/upper rays through
  // full authored length; catches a disguised closed far bulkhead.
  gltf.scene.traverse(o=>{if(o instanceof Mesh){const ms=Array.isArray(o.material)?o.material:[o.material];ms.forEach(m=>m.side=DoubleSide);}});
  aperture=[];
  for(const x of [-.8,0,.8])for(const y of [.45,1.3,2.3]){
   const ray=new Raycaster(new Vector3(x,y,.35),new Vector3(0,0,1),0,5.95);
   const hits=ray.intersectObject(gltf.scene,true);assert.equal(hits.length,0,`Open corridor aperture x${x} y${y}`);
   aperture.push({x,y,clear:true});
  }
 }
 let radialAlignment;
 if(entry.asset==='alpha-finish-landscape'){
  assert.ok(size[0]>27.8&&size[0]<28.1,'Preserved main habitat floor footprint');
  const soil=[];gltf.scene.traverse(o=>{if(o instanceof Mesh&&!Array.isArray(o.material)&&o.material.name.startsWith('AlphaFinishSoil'))soil.push(new Box3().setFromObject(o));});
  assert.equal(soil.length,1,'Landscape soil remains one shared batch');
  assert.ok(soil[0].min.y>.462&&soil[0].max.y<.474,'Soil clears the 0.460m planter rim instead of z-fighting with it');
  radialAlignment=[];
  for(const [index,[x,z]] of [[-8.1,-6.25],[8.1,-6.25],[-9.65,3.4],[0,10.2],[9.65,3.4]].entries()){
   const pivot=gltf.scene.getObjectByName(`Existing_Room_route_${index}`);assert.ok(pivot,'Source route pivot survives export');
   const forward=new Vector3(0,0,1).applyQuaternion(pivot.getWorldQuaternion(new Quaternion()));
   const radial=new Vector3(x,0,z).normalize();assert.ok(forward.distanceTo(radial)<.0001,`Route${index} points toward existing Room`);
   const threshold=gltf.scene.getObjectByName(`Room_threshold_${index}`);assert.ok(threshold,'Actual threshold pivot survives export');
   assert.ok(new Vector3(0,0,1).applyQuaternion(threshold.getWorldQuaternion(new Quaternion())).distanceTo(radial)<.0001,'Threshold aligns with route');
   const shoulders=[];
   for(const distance of [3.45,5.55,7.45,Math.hypot(x,z)-2.8])for(const sign of [-1,1]){
    const p=radial.clone().multiplyScalar(distance).add(new Vector3(radial.z,0,-radial.x).multiplyScalar(sign*.905));p.y=.15;
    const ray=new Raycaster(p,new Vector3(0,-1,0),0,.12);
    const hits=ray.intersectObject(gltf.scene,true).filter(h=>h.object.material.name==='AlphaFinishCyan'&&h.point.y>.05&&h.point.y<.065);
    assert.ok(hits.length>0,`Route${index} actual inset LED geometry aligns at${distance}/${sign}`);
    shoulders.push({distance,sign,ledGeometryAligned:true});
   }
   radialAlignment.push({index,forward:forward.toArray(),expected:radial.toArray(),shoulders});
  }
 }
 if(entry.asset==='alpha-finish-nucleus-frame')assert.ok(Math.abs(size[1]-3.72)<.01,'Core hero overlay scale');
 if(entry.asset==='alpha-finish-hull-detail'){
  assert.ok(box.min.y<-1.5,'Real structural hull thickness');
  gltf.scene.traverse(o=>{if(o instanceof Mesh){const ms=Array.isArray(o.material)?o.material:[o.material];ms.forEach(m=>m.side=DoubleSide);}});
  aperture=[];
  radialAlignment=[];
  for(const [index,angle] of [.72,2.42,3.86,5.56].entries()){
   const pivot=gltf.scene.getObjectByName(`Existing_sealed_access_continuation_${index}`);assert.ok(pivot);
   const forward=new Vector3(0,0,1).applyQuaternion(pivot.getWorldQuaternion(new Quaternion()));
   const expected=new Vector3(Math.sin(angle),0,Math.cos(angle));assert.ok(forward.distanceTo(expected)<.0001,'Continuation extends outward from actual leaf anchor');
   radialAlignment.push({index,forward:forward.toArray(),expected:expected.toArray()});
  }
  for(const angle of [.72,2.42,3.86,5.56])for(const height of [.6,1.4,2.3]){
   const ray=new Raycaster(new Vector3(Math.sin(angle)*20.85,height,Math.cos(angle)*20.85),new Vector3(Math.sin(angle),0,Math.cos(angle)),.03,4);
   const hits=ray.intersectObject(gltf.scene,true);assert.ok(hits.length>0,`Sealed access continuation at${angle}/${height}`);
   assert.ok(Math.abs(hits[0].distance-1.945)<.02,`Farcap at expected radial distance, not sidewall: ${angle}/${height} got${hits[0].distance}`);
   const normal=hits[0].face.normal.clone().transformDirection(hits[0].object.matrixWorld);
   assert.ok(Math.abs(normal.dot(ray.ray.direction))>.995,'Actual farcap normal faces along corridor axis');
   aperture.push({angle,height,sealed:true,firstHitDistance:hits[0].distance,farcapNormal:normal.toArray()});
  }
 }
 results.push({asset:entry.asset,bytes:bytes.length,sizeMetresYUp:size,meshes,triangles,materials:json.materials.map(m=>({name:m.name,roughness:m.pbrMetallicRoughness.roughnessFactor,metalness:m.pbrMetallicRoughness.metallicFactor})),aperture,radialAlignment});
}
await writeFile('review/alpha-finish/asset-qa.json',JSON.stringify({passed:true,assets:results.length,results},null,2));
console.log(JSON.stringify({passed:true,results:results.map(({asset,bytes,meshes,triangles,sizeMetresYUp})=>({asset,bytes,meshes,triangles,sizeMetresYUp}))},null,2));
