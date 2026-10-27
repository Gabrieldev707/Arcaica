import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {Vector3} from 'three';
const out='review/room-decoration-2026-10-06/regressions/unit';
await mkdir(out,{recursive:true});
for(const n of ['commandPresentation','roomOccupationPresentation'])await writeFile(`${out}/${n}.mjs`,ts.transpileModule(await readFile(`src/world/${n}.ts`,'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replaceAll("'./commandPresentation'","'./commandPresentation.mjs'"));
const {roomOccupationSample}=await import(`../${out}/roomOccupationPresentation.mjs`);
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1024,height:1024,close(){}});
test('LAB observer actual ceramic head clears the front railing over a natural cycle',async()=>{
 const bytes=await readFile('public/assets/arcadia/decor-agent.glb');
 const gltf=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
 gltf.scene.updateMatrixWorld(true);const vertices=[];
 gltf.scene.traverse(o=>{if(o.isMesh&&o.name==='Batch_Shell_HeadPivot'){const p=o.geometry.attributes.position;for(let i=0;i<p.count;i++)vertices.push(new Vector3().fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld).multiplyScalar(3.18*.85));}});
 assert.ok(vertices.length>0);let radius=0;
 for(let t=0;t<52;t+=.125){const s=roomOccupationSample('LAB',1,t,'IDLE');for(const p of vertices){const x=p.x*Math.cos(s.yaw)+p.z*Math.sin(s.yaw)+s.x,z=-p.x*Math.sin(s.yaw)+p.z*Math.cos(s.yaw)+s.z;radius=Math.max(radius,Math.hypot(x,z));}}
 assert.ok(radius<2.442,`Head reaches ${radius}m, against the 2.462m railing`);console.log('LAB observer actual shell radius',radius);
});
for(const template of ['COMMAND','LAB','STUDIO'])test(`${template}: paused observer clears every phase of the resident, including the shared access`,()=>{
 let min=Infinity;
 for(let a=0;a<52;a+=.25)for(let b=0;b<52;b+=.25){const p=roomOccupationSample(template,0,a,'IDLE'),q=roomOccupationSample(template,1,b,'WAITING');min=Math.min(min,Math.hypot(p.x-q.x,p.z-q.z));assert.ok(Math.hypot(q.x,q.z)<=2.35001,'observer inside inhabited floor');}
 assert.ok(min>.70,`${template} separation ${min.toFixed(4)}m; asynchronous freeze may overlap bodies`);
 console.log(template,'minimum separation',min);
});
