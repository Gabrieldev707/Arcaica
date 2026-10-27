import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {Box3,Vector3,Mesh} from 'three';
import ts from 'typescript';
const stage=process.argv.includes('--stage');const root='review/integrated-refinement';const results=[];
globalThis.self=globalThis;globalThis.createImageBitmap=async blob=>{const bytes=Buffer.from(await blob.arrayBuffer());assert.equal(bytes.subarray(1,4).toString(),'PNG');return {width:bytes.readUInt32BE(16),height:bytes.readUInt32BE(20),close(){}};};
for(const asset of ['vessel-habitat','nucleus-vessel']){
 const bytes=await readFile(stage?`${root}/staging/${asset}.glb`:`public/assets/arcadia/${asset}.glb`);assert.equal(bytes.readUInt32LE(0),0x46546c67);assert.equal(bytes.readUInt32LE(4),2);
 const json=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString());const scene=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
 const size=new Box3().setFromObject(scene.scene).getSize(new Vector3()).toArray();assert.ok(size.every(n=>n>0&&Number.isFinite(n)));
 if(asset==='vessel-habitat'){assert.ok(Math.abs(size[0]-24)<.05);assert.ok(size[1]>8.8&&size[1]<10);}
 else {assert.ok(Math.abs(size[1]-8)<.05,'canonical source Core height retained');assert.ok(Math.abs(size[0]-16.128)<.05,'plaza diameter exactly +12%');const energy=json.materials.find(m=>m.name==='CoreEnergy');assert.equal(energy.alphaMode,'BLEND');assert.ok(energy.pbrMetallicRoughness.baseColorFactor[3]<.10,'no opaque tube');}
 for(const name of ['HabitatMineral','HabitatWood','HabitatLeaf']){const m=json.materials.find(m=>m.name===name);assert.ok(m?.normalTexture&&m.pbrMetallicRoughness?.baseColorTexture&&m.pbrMetallicRoughness.metallicRoughnessTexture,`${name}: full local PBR`);}
 const glass=json.materials.find(m=>m.name===(asset==='vessel-habitat'?'HabitatGlass':'CoreGlass'));assert.equal(glass.alphaMode,'BLEND');assert.ok(glass.pbrMetallicRoughness.metallicFactor<.1);assert.ok(glass.pbrMetallicRoughness.baseColorFactor[3]<.2);
 const leaf=json.materials.find(m=>m.name==='HabitatLeaf');assert.equal(leaf.doubleSided,true);assert.notEqual(leaf.alphaMode,'BLEND','foliage stays opaque, without expensive alpha cards');
 assert.ok(json.meshes.some(m=>m.primitives.some(p=>p.attributes.COLOR_0!==undefined)),'real baked contact AO retained');
 let meshes=0,triangles=0;scene.scene.traverse(o=>{if(o instanceof Mesh){meshes++;triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;}});assert.ok(meshes<30,'material batching, not one draw per leaf');assert.ok(bytes.length<(asset==='vessel-habitat'?12_000_000:10_000_000),'explicit production allowance: habitat 12 MB / nucleus 10 MB');
 results.push({asset,size,bytes:bytes.length,meshes,triangles,materials:json.materials.length,textures:json.textures.length,images:json.images.length});
}
const baseline=JSON.parse(await readFile(`${root}/baseline.json`,'utf8')).files;
const mutable=['src/world/World.tsx','src/world/CanonicalAssets.tsx','vessel-habitat.glb','nucleus-vessel.glb','manifest.json','src/foundation/glass.css'];
const preserved=[];for(const e of baseline){if(mutable.some(m=>e.path.replaceAll('\\','/').endsWith(m)))continue;assert.equal(createHash('sha256').update(await readFile(e.path)).digest('hex').toUpperCase(),e.sha256.toUpperCase(),e.path);preserved.push(e.path);}
const functions=source=>new Map(ts.createSourceFile('renderer.tsx',source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX).statements.filter(ts.isFunctionDeclaration).map(n=>[n.name?.text,n.getText()]));
const preservedFunctions=[];
for(const [file,names] of [['CanonicalAssets.tsx',['useAsset','CanonicalHabitat','SpaceVista']],['World.tsx',['CameraRig','LabelProjection','Nucleus']]]){
 const old=functions(await readFile(`${root}/before/sources/${file}`,'utf8'));const current=functions(await readFile(`src/world/${file}`,'utf8'));
 for(const name of names){assert.ok(old.has(name));assert.equal(current.get(name),old.get(name),`${file}: protected presentation/behavior ${name}`);preservedFunctions.push(name);}
}
await writeFile(`${root}/${stage?'staging':'assets'}-qa.json`,JSON.stringify({results,preserved,preservedFunctions,passed:true},null,2));console.log(JSON.stringify({results,preserved:preserved.length,preservedFunctions,passed:true},null,2));
