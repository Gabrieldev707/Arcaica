import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {Box3} from 'three';
globalThis.self=globalThis;
globalThis.createImageBitmap=async blob=>{const b=Buffer.from(await blob.arrayBuffer());return {width:b.subarray(1,4).toString()==='PNG'?b.readUInt32BE(16):1,height:b.subarray(1,4).toString()==='PNG'?b.readUInt32BE(20):1,close(){}};};
const names=['command','lab','workshop','academy','atelier','agent-bay','agent','git'];
const records=[];
for(const name of names){
 const file=`public/assets/arcadia/polish2-${name}.glb`,bytes=await readFile(file);
 assert.equal(bytes.readUInt32LE(0),0x46546c67);
 const j=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)));
 assert.ok(!(j.buffers??[]).some(x=>x.uri));
 const g=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
 g.scene.updateMatrixWorld(true);let meshes=0,triangles=0;const materials=new Set();
 g.scene.traverse(o=>{assert.ok(o.matrixWorld.elements.every(Number.isFinite));if(o.isMesh){meshes++;triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m.name);}});
 const b=new Box3().setFromObject(g.scene);
 if(name==='workshop'){for(const n of ['RepairYaw','RepairShoulder','RepairElbow','RepairWrist','RepairGripper','RepairPart'])assert.ok(g.scene.getObjectByName(n),`missing articulated ${n}`);}
 if(['agent','git'].includes(name))for(const s of ['OFFLINE','IDLE','THINKING','WORKING','WAITING','BLOCKED','ALERT','SUCCESS','EXHAUSTED'])assert.ok(g.scene.getObjectByName(`Face_${s}`));
 if(name==='academy'){assert.ok(g.scene.getObjectByName('Polish2_AcademyIndustrialRoot'));assert.ok(b.min.x>=-2.7&&b.max.x<=2.7);}
 assert.ok(meshes<90&&triangles<180000,`${name}: excessive geometry`);
 records.push({asset:`polish2-${name}`,file:`/assets/arcadia/polish2-${name}.glb`,source:`assets/blender/polish2-${name}.blend`,bytes:bytes.length,meshes,triangles,materials:[...materials],bounds:[b.min.toArray(),b.max.toArray()]});
}
await writeFile('review/final-alpha-polish/assets/qa.json',JSON.stringify({passed:true,records},null,2));
console.log({assets:records.length,passed:true});
