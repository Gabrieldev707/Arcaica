import test from 'node:test';import assert from 'node:assert/strict';import {readFile,writeFile,mkdir} from 'node:fs/promises';import {createHash} from 'node:crypto';import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';import {Box3,Vector3,Group,MeshStandardMaterial} from 'three';import ts from 'typescript';
const out='review/alpha-refinement/agents/unit';await mkdir(out,{recursive:true});
const load=async name=>{const b=await readFile(`public/assets/arcadia/${name}.glb`);return new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');};
const [base,refined]=await Promise.all([load('agent-canonical'),load('alpha-refinement-agent')]);
for(const [source,target] of [['src/world/agentPropulsionPresentation.ts','agentPropulsionPresentation.mjs'],['src/agents/AgentVariantKit.tsx','AgentVariantKit.mjs']])await writeFile(`${out}/${target}`,ts.transpileModule(await readFile(source,'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText);
const {propulsionLength,propulsionEnvelope,ionSheathFragment,agentPhase,secondaryHoverAttitude}=await import(`../${out}/agentPropulsionPresentation.mjs`);
const {buildAgentVariantKit,calibrateAgentDetailMaterials}=await import(`../${out}/AgentVariantKit.mjs`);
const hash=b=>createHash('sha256').update(b).digest('hex');
test('Original GLB and editable Blender inputs remain byte-identical',async()=>{
 assert.equal(hash(await readFile('public/assets/arcadia/agent-canonical.glb')),'5809416f7cbfe454289b8f9761a66a2e7c42e992848bfa0c6a6b92b99e1546f3');assert.equal(hash(await readFile('assets/blender/agent-canonical.blend')),'a7d69daf4aac7134691a36188a136c1f1131e38536ae4e8425555442d6a558cc');
});
test('Production detail preserves original geometry, parent pivots and transforms',()=>{
 let count=0;base.scene.traverse(o=>{if(o===base.scene)return;const r=refined.scene.getObjectByName(o.name);assert.ok(r,`Original node ${o.name}`);assert.equal(r.parent?.name,o.parent?.name);assert.ok(o.position.distanceTo(r.position)<1e-7);assert.ok(o.scale.distanceTo(r.scale)<1e-7);assert.ok(o.quaternion.angleTo(r.quaternion)<1e-6);if(!o.isMesh)return;count++;for(const key of ['position','normal','uv']){if(!o.geometry.attributes[key])continue;assert.deepEqual(r.geometry.attributes[key].array,o.geometry.attributes[key].array,`${o.name} ${key}`);}assert.deepEqual(r.geometry.index?.array,o.geometry.index?.array,`${o.name} topology`);});assert.ok(count>20);
});
test('All nine Presence face pivots and locomotor-free articulation/clip remain intact',()=>{
 for(const p of ['OFFLINE','IDLE','THINKING','WORKING','WAITING','BLOCKED','ALERT','SUCCESS','EXHAUSTED'])assert.ok(refined.scene.getObjectByName(`Face_${p}`));for(const p of ['HeadPivot','FlipperLeft','FlipperRight','AgentRoot'])assert.ok(refined.scene.getObjectByName(p));
 assert.equal(refined.animations.length,base.animations.length);for(let i=0;i<base.animations.length;i++){const a=base.animations[i],b=refined.animations[i];assert.equal(a.name,b.name);assert.equal(a.duration,b.duration);assert.equal(a.tracks.length,b.tracks.length);for(let j=0;j<a.tracks.length;j++){assert.equal(a.tracks[j].name,b.tracks[j].name);assert.deepEqual(a.tracks[j].times,b.tracks[j].times);assert.deepEqual(a.tracks[j].values,b.tracks[j].values);}}
 const size=new Box3().setFromObject(refined.scene);assert.ok(size.min.y>-.004,'No legs/lowerbody extension');assert.ok(size.max.x<.110&&size.min.x>-.110);assert.ok(size.max.y<.281);
});
test('Pressure sheath is rounded, compact and responds to observed drive without floor penetration',()=>{
 const idle=propulsionLength(.08,.55),move=propulsionLength(.08,1.1);assert.ok(idle>=.043&&idle<.052);assert.ok(move>idle&&move<.060);assert.ok(propulsionEnvelope(.5).width>propulsionEnvelope(.05).width*1.5);assert.equal(propulsionEnvelope(0).ends,0);assert.equal(propulsionEnvelope(1).ends,0);assert.ok(ionSheathFragment.includes('sin(y*3.14159265)'));assert.ok(!ionSheathFragment.includes('uColor*3.'));
});
test('Secondary hover attitude is bounded, identity-offset and offline-safe without positional drift',()=>{
 const a=agentPhase('agent-0'),b=agentPhase('agent-1');assert.notEqual(a,b);assert.deepEqual(secondaryHoverAttitude(500,a,.1,10,10),{pitch:0,roll:0});for(let t=0;t<90;t+=.02){const s=secondaryHoverAttitude(t,a,2,1,.2);assert.ok(Math.abs(s.pitch)<=.021&&Math.abs(s.roll)<=.016);assert.ok(!('y' in s));}assert.notDeepEqual(secondaryHoverAttitude(8,a,2,0,0),secondaryHoverAttitude(8,b,2,0,0));assert.deepEqual(secondaryHoverAttitude(8,a,2,0,0),secondaryHoverAttitude(8,a,2,0,0));
});
test('Detail PBR roles match World/Studio and do not mutate canonical Shell/Presence optics',()=>{
 const scene=new Group();refined.scene.traverse(o=>{if(o.isMesh){const copy=o.clone();copy.material=o.material.clone();scene.add(copy);}});const shell=scene.children.find(o=>o.material.name==='Shell').material,rough=shell.roughness;calibrateAgentDetailMaterials(scene);assert.equal(shell.roughness,rough);
 for(const role of ['AgentMachined','AgentOpticalRim','AgentGasket']){const m=scene.children.find(o=>o.material.name===role)?.material;assert.ok(m instanceof MeshStandardMaterial);assert.ok(m.roughness>=.19&&m.roughness<=.40);assert.ok(m.metalness>=0&&m.metalness<=.78);}scene.children.forEach(m=>m.material.dispose());
});
test('Variant hardware has bounded cost and retains floating canonical proportions',()=>{
 for(const variant of ['CANONICAL','DRONE','GITHUB']){const k=buildAgentVariantKit({variant,accessory:variant==='DRONE'?'SENSOR':variant==='GITHUB'?'BADGE':'NONE',shell:'#eef1f4',accent:'#35baff'});const bound=new Box3().setFromObject(k.head).union(new Box3().setFromObject(k.body));if(variant!=='CANONICAL'){assert.ok(bound.min.y>=0);assert.ok(bound.max.x<=.130&&bound.min.x>=-.130);assert.ok(k.head.children.length+k.body.children.length<=8);}k.materials.forEach(m=>m.dispose());k.geometries.forEach(g=>g.dispose());}
});
const stats=g=>{let triangles=0,meshes=0,geometryBytes=0;const materials=new Set();g.scene.traverse(o=>{if(!o.isMesh)return;meshes++;triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;Object.values(o.geometry.attributes).forEach(a=>geometryBytes+=a.array.byteLength);geometryBytes+=o.geometry.index?.array.byteLength||0;materials.add(o.material.name);});return {triangles,meshDrawsAllFaces:meshes,materials:[...materials],geometryMiB:geometryBytes/1048576,bounds:new Box3().setFromObject(g.scene).getSize(new Vector3()).toArray()};};
await writeFile('review/alpha-refinement/agents/geometry-costs.json',JSON.stringify({base:stats(base),refined:stats(refined)},null,2));
