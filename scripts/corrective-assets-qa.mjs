import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {Box3} from 'three';
import assert from 'node:assert/strict';
const names=['command','workshop','academy','agent-bay','agent','git','maintenance','drone','almofadas'];
globalThis.self=globalThis;
globalThis.createImageBitmap=async blob=>{const bytes=Buffer.from(await blob.arrayBuffer());return{width:bytes.subarray(1,4).toString()==='PNG'?bytes.readUInt32BE(16):1,height:bytes.subarray(1,4).toString()==='PNG'?bytes.readUInt32BE(20):1,close(){}};};
const records=[];
for(const name of names){
 const bytes=await readFile(`public/assets/arcadia/corrective-${name}.glb`);assert.equal(bytes.readUInt32LE(0),0x46546c67);
 const json=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)));
 assert.ok(!(json.buffers??[]).some(b=>b.uri));assert.ok(!(json.images??[]).some(b=>b.uri));
 const gltf=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
 gltf.scene.updateMatrixWorld(true);let tris=0,meshes=0;const mats=new Set();
 gltf.scene.traverse(o=>{assert.ok(o.matrixWorld.elements.every(Number.isFinite));if(o.isMesh){meshes++;tris+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;for(const m of Array.isArray(o.material)?o.material:[o.material]){mats.add(m.name);assert.ok(m.roughness>=0&&m.roughness<=1);}}});
 const b=new Box3().setFromObject(gltf.scene),bounds=[b.min.toArray(),b.max.toArray()];
 assert.ok(tris<160000&&meshes<70,`${name}: geometry budget`);
 if(['agent','git','maintenance','drone','almofadas'].includes(name)){
  assert.ok(gltf.scene.getObjectByName('HeadPivot'));
  for(const p of ['OFFLINE','IDLE','THINKING','WORKING','WAITING','BLOCKED','ALERT','SUCCESS','EXHAUSTED'])assert.ok(gltf.scene.getObjectByName(`Face_${p}`),`${name}: ${p}`);
 }else if(name!=='agent-bay'){assert.ok(Math.max(...b.max.toArray().map(Math.abs),...b.min.toArray().map(Math.abs))<=3.35,`${name}: room bounds`);}
 records.push({asset:`corrective-${name}`,file:`/assets/arcadia/corrective-${name}.glb`,source:`assets/blender/corrective-${name}.blend`,bytes:bytes.length,meshes,triangles:tris,materials:[...mats],bounds});
}
await mkdir('review/corrective-visual/assets',{recursive:true});await writeFile('review/corrective-visual/assets/qa.json',JSON.stringify({passed:true,records},null,2));
console.log(JSON.stringify({passed:true,assets:records.length}));
