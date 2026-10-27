import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {AnimationMixer,Box3,Vector3,Mesh} from 'three';
const manifest=JSON.parse(await readFile('public/assets/arcadia/manifest.json','utf8'));
const results=[];
// Node has no image decoder. Embedded PNG dimensions are inspected here;
// browser QA verifies real image decoding/rendering separately.
globalThis.createImageBitmap=async blob=>{
 const data=Buffer.from(await blob.arrayBuffer());assert.equal(data.subarray(1,4).toString(),'PNG');
 return {width:data.readUInt32BE(16),height:data.readUInt32BE(20),close(){}};
};
globalThis.self=globalThis;
for(const asset of manifest.assets){
 const bytes=await readFile(`public${asset.file}`);assert.equal(bytes.readUInt32LE(0),0x46546c67);assert.equal(bytes.readUInt32LE(4),2);
 const json=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString());
 assert.ok(!(json.buffers||[]).some(b=>b.uri));assert.ok(!(json.images||[]).some(i=>i.uri));
 assert.ok(!(json.extensionsRequired||[]).includes('KHR_draco_mesh_compression'));
 const gltf=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
 gltf.scene.updateMatrixWorld(true);const size=new Box3().setFromObject(gltf.scene).getSize(new Vector3()).toArray();
 const declared=asset.metresBlenderXYZ.map(([min,max])=>max-min);const expected=[declared[0],declared[2],declared[1]];
 size.forEach((n,i)=>assert.ok(Math.abs(n-expected[i])<.015,`${asset.asset} Y-up axis/scale`));
 let triangles=0,meshes=0;gltf.scene.traverse(o=>{if(o instanceof Mesh){meshes++;triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;}});
 const materials=json.materials.map(m=>({name:m.name,roughness:m.pbrMetallicRoughness?.roughnessFactor,metalness:m.pbrMetallicRoughness?.metallicFactor,alpha:m.alphaMode||'OPAQUE'}));
 let animation;
 if(asset.asset==='agent-canonical'){
  assert.ok(size[1]>=.27&&size[1]<=.29);assert.ok(size[0]>=.17&&size[0]<=.23);
  for(const node of ['HeadPivot','FlipperLeft','FlipperRight',...'OFFLINE IDLE THINKING WORKING WAITING BLOCKED ALERT SUCCESS EXHAUSTED'.split(' ').map(s=>`Face_${s}`)])assert.ok(gltf.scene.getObjectByName(node),node);
  assert.ok(gltf.animations.length>0);const root=gltf.scene.getObjectByName('AgentRoot');const initial=root.position.clone();const mixer=new AnimationMixer(gltf.scene);mixer.clipAction(gltf.animations[0]).play();mixer.update(.5);const delta=root.position.distanceTo(initial);assert.ok(delta>.001&&delta<.02);animation={clips:gltf.animations.map(a=>a.name),deltaMetres:delta};mixer.stopAllAction();
 }
 if(asset.asset==='room-command'){
  assert.ok(Math.abs(size[0]-6.4)<.03);assert.equal(gltf.scene.getObjectByName('CommandRoom').userData.table_height_m,.75);assert.equal(gltf.scene.getObjectByName('CommandRoom').userData.table_diameter_m,2.2);assert.equal(gltf.scene.getObjectByName('CommandRoom').userData.ceiling_height_m,2.8);assert.ok(json.images.length>=4);
  for(const name of ['FloorSurface','Upholstery','BotanicalLeaf']){const m=json.materials.find(m=>m.name===name);assert.ok(m?.normalTexture,`${name}: exported PBR normal map`);}
  for(const role of ['left','right','front'])assert.ok(json.materials.find(m=>m.name===`OperatorDisplay_${role}`)?.emissiveTexture,'Role-specific local display survives export');
  assert.equal(json.materials.find(m=>m.name==='FurniturePolymer').pbrMetallicRoughness.metallicFactor,0);
 }
 if(asset.asset==='nucleus-vessel')assert.ok(Math.abs(size[1]-8)<.05);
 assert.ok(meshes<60,`${asset.asset}: material batching budget`);
 // Final Command art adds tailored furniture, mounting details and botanical
 // PBR maps. Explicitly allow 12 MB for this asset (10 MB for the other assets),
 // Habitat refinement adds full PBR and architectural joints: 11.47 MB after
 // contact packing. Explicitly allow 12 MB, rather than stripping detail/maps.
 assert.ok(bytes.length<(['room-command','alpha-consolidation-command','vessel-habitat'].includes(asset.asset)?12_000_000:10_000_000),'production local load allowance');
 if(['room-command','nucleus-vessel','vessel-habitat'].includes(asset.asset))assert.ok(json.meshes.some(m=>m.primitives.some(p=>p.attributes.COLOR_0!==undefined)),'Baked contact must survive GLB export');
 results.push({asset:asset.asset,sizeMetresYUp:size,bytes:bytes.length,meshes,triangles,materials,animation});
}
const hashes=JSON.parse(await readFile('review/visual-pass/protected-hashes.json','utf8'));const {createHash}=await import('node:crypto');
for(const entry of hashes)assert.equal(createHash('sha256').update(await readFile(entry.path)).digest('hex').toUpperCase(),entry.hash,`Protected behavior: ${entry.path}`);
await writeFile(process.env.ARCADIA_ASSET_QA_OUT||'review/visual-pass/assets-qa.json',JSON.stringify({results,protectedFilesUnchanged:hashes.length},null,2));
console.log(JSON.stringify({assets:results.length,protectedFilesUnchanged:hashes.length,meshes:results.map(r=>({asset:r.asset,meshes:r.meshes,triangles:r.triangles,bytes:r.bytes})),passed:true},null,2));
