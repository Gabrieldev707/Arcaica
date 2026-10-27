import test from 'node:test';import assert from 'node:assert/strict';
import {readFile,writeFile,access} from 'node:fs/promises';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';import {Box3} from 'three';
globalThis.self=globalThis;
globalThis.createImageBitmap=async blob=>{const b=Buffer.from(await blob.arrayBuffer());return {width:b.subarray(1,4).toString()==='PNG'?b.readUInt32BE(16):1,height:b.subarray(1,4).toString()==='PNG'?b.readUInt32BE(20):1,close(){}};};
const records=[];
for(const name of ['command','lab','workshop','academy','atelier','access'])test(`${name}: enriched local GLB, original envelope and operational rigs preserved`,async()=>{
 const file=`public/assets/arcadia/decor-v2-${name}.glb`;let exists=true;try{await access(file);}catch{exists=false;}assert.ok(exists,`Missing new derivative ${file}`);
 const bytes=await readFile(file),g=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');g.scene.updateMatrixWorld(true);
 const b=new Box3().setFromObject(g.scene),mats=new Set();let meshes=0,triangles=0;
 g.scene.traverse(o=>{assert.ok(o.matrixWorld.elements.every(Number.isFinite));if(o.isMesh){meshes++;triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;for(const m of Array.isArray(o.material)?o.material:[o.material]){assert.ok(Number.isFinite(m.roughness)&&Number.isFinite(m.metalness));mats.add(m.name);}}});
 assert.ok(meshes<105&&triangles<200000,`Uncontrolled geometry: ${meshes}/${triangles}`);
 assert.ok(b.min.x>-(name==='command'?3.4:2.7)&&b.max.x<(name==='command'?3.4:2.7));
 const decor=g.scene.getObjectByName(`Decoration_${name}`);assert.ok(decor,`Missing functional composition ${name}`);
 assert.ok(decor.userData.visualOnly&&decor.userData.clusters>=3);
 if(name==='lab')for(const group of ['Specimen preparation','Microscopy instrument'])assert.ok(decor.userData[group+'_bounds'][1]>=.894,'Scientific tool intersects original analysis worktop');
 if(name==='workshop')for(const group of ['Robot repair preparation','Service actuator'])assert.ok(decor.userData[group+'_bounds'][1]>=1.154,'Repair tool intersects original worktop');
 if(name==='command'){assert.equal(decor.userData.frontStationRemoved,true);assert.equal(decor.userData.chairs,2);}
 if(name==='workshop')for(const n of ['RepairYaw','RepairShoulder','RepairElbow','RepairWrist','RepairGripper','RepairPart'])assert.ok(g.scene.getObjectByName(n),n);
 records.push({asset:`decor-v2-${name}`,file:`/assets/arcadia/decor-v2-${name}.glb`,source:`assets/blender/decor-v2-${name}.blend`,bytes:bytes.length,meshes,triangles,materials:[...mats],bounds:[b.min.toArray(),b.max.toArray()]});
});
process.once('beforeExit',async()=>{if(records.length===6)await writeFile('review/room-decoration-2026-10-06/assets/qa.json',JSON.stringify({passed:true,records},null,2));});
