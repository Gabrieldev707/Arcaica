import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {Box3,Vector3} from 'three';
import ts from 'typescript';
const out='review/character-life-motion-2026-10-07/regressions/after-2026-10-10/regressions/unit/models';await mkdir(out,{recursive:true});
const kinds=['GIT','MAINTENANCE','DRONE','MASCOT'];
const states=['OFFLINE','IDLE','THINKING','WORKING','WAITING','BLOCKED','ALERT','SUCCESS','EXHAUSTED'];
const names=['support-git','support-maintenance','support-drone','support-almofadas'];
for(const [source,name] of [['src/support/modelPresentation.ts','modelPresentation'],['src/rooms/presence.ts','presence']])await writeFile(`${out}/${name}.mjs`,ts.transpileModule(await readFile(source,'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText);
const {supportModelPose,supportOptics,supportSourceHeights,advanceSupportPresentationTime}=await import(`../${out}/modelPresentation.mjs`);
const {projectAgent}=await import(`../${out}/presence.mjs`);
const models=await Promise.all(names.map(async name=>{const b=await readFile(`public/assets/arcadia/${name}.glb`);return new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');}));
test('Role-specific expressions preserve the auxiliary character board',()=>{
 for(const [index,state,expression] of [[0,'SUCCESS','CONFIRMING_CHECK'],[1,'ALERT','SERVICE_ALERT_TRIANGLE'],[2,'THINKING','OBSERVING_RETICLE'],[2,'WORKING','FOCUSED'],[3,'WAITING','WINK'],[3,'WORKING','HAPPY'],[3,'THINKING','CURIOUS']])assert.equal(models[index].scene.getObjectByName('Face_'+state).userData.expression,expression);
});
const sha=b=>createHash('sha256').update(b).digest('hex');
const stats=g=>{const materials=new Map();let triangles=0,draws=0,bytes=0;g.scene.traverse(o=>{if(!o.isMesh)return;draws++;triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;Object.values(o.geometry.attributes).forEach(a=>bytes+=a.array.byteLength);bytes+=o.geometry.index?.array.byteLength||0;materials.set(o.material.name,o.material);});const b=new Box3().setFromObject(g.scene);let activeTriangles=0,activeDraws=0;const copy=g.scene.clone();copy.traverse(o=>{if(o.name.startsWith('Face_'))o.visible=o.name==='Face_IDLE';});copy.traverseVisible(o=>{if(o.isMesh){activeDraws++;activeTriangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;}});return {triangles,trianglesIdle:activeTriangles,drawsAllFaces:draws,drawsOneFace:activeDraws,geometryMiB:bytes/1048576,bounds:b.getSize(new Vector3()).toArray(),minY:b.min.y,materials:[...materials.keys()],textures:[...materials.values()].filter(m=>m.map||m.normalMap||m.roughnessMap).length};};
const costs=Object.fromEntries(kinds.map((k,i)=>[k,stats(models[i])]));
await writeFile('review/character-life-motion-2026-10-07/regressions/after-2026-10-10/regressions/model-geometry-costs.json',JSON.stringify(costs,null,2));
test('Canonical floating Agent and refined Agent remain byte-identical',async()=>{
 const protectedHashes=JSON.parse(await readFile('review/support-bots/asset-export.json','utf8')).protectedHashes;
 for(const [path,hash] of Object.entries(protectedHashes))assert.equal(sha(await readFile(path)),hash);
 assert.equal(sha(await readFile('public/assets/arcadia/agent-canonical.glb')),'5809416f7cbfe454289b8f9761a66a2e7c42e992848bfa0c6a6b92b99e1546f3');
 assert.equal(sha(await readFile('assets/blender/agent-canonical.blend')),'a7d69daf4aac7134691a36188a136c1f1131e38536ae4e8425555442d6a558cc');
 assert.equal(sha(await readFile('public/assets/arcadia/alpha-refinement-agent.glb')),'0226cb5185419e4ad81f369cfe13544a06f3f6a0df27998d0f04ac07a5918926');
});
test('All own GLBs have editable Blender sources, finite geometry and production material roles',async()=>{
 for(let i=0;i<models.length;i++){assert.ok((await stat(`assets/blender/${names[i]}.blend`)).size>100000);const g=models[i];g.scene.traverse(o=>{if(!o.isMesh)return;for(const name of ['position','normal']){assert.ok(o.geometry.attributes[name]);for(const v of o.geometry.attributes[name].array)assert.ok(Number.isFinite(v));}assert.ok(o.material.roughness>=0&&o.material.roughness<=1);assert.ok(o.material.metalness>=0&&o.material.metalness<=1);});for(const m of ['SupportCeramic','SupportFaceGlass','SupportMachined','SupportElastomer','PresenceLED'])assert.ok(costs[kinds[i]].materials.includes(m),`${kinds[i]} ${m}`);assert.equal(costs[kinds[i]].textures,0);assert.ok(costs[kinds[i]].triangles<45000);assert.ok(costs[kinds[i]].drawsOneFace<40);}
});
test('All nine Presence expressions attach to a genuine gaze pivot for each independent model',()=>{
 for(const g of models){const h=g.scene.getObjectByName('HeadPivot');assert.ok(h&&h.position.y>.05);const faces=[];g.scene.traverse(o=>{if(o.name.startsWith('Face_'))faces.push(o);});assert.equal(faces.length,9);for(const s of states){const f=g.scene.getObjectByName(`Face_${s}`);assert.ok(f);assert.equal(f.parent,h);assert.ok(f.children.some(o=>o.isMesh));}assert.ok(g.scene.getObjectByName('SupportRoot'));}
});
test('Prancha silhouettes remain distinct without borrowing the canonical Agent body',()=>{
 const [git,maint,drone,cat]=models.map(g=>g.scene);
 for(const g of [git,maint])for(const p of ['BodyPivot','ArmLeft','ArmRight','WheelLeft','WheelRight'])assert.ok(g.getObjectByName(p));
 for(const p of ['ElbowLeft','ElbowRight'])assert.ok(maint.getObjectByName(p));
 for(const p of ['RotorLeft','RotorRight'])assert.ok(drone.getObjectByName(p));for(const p of ['BodyPivot','ArmLeft','ArmRight','WheelLeft'])assert.equal(drone.getObjectByName(p),undefined);
 for(const p of ['PawFrontLeft','PawFrontRight','PawRearLeft','PawRearRight','TailPivot'])assert.ok(cat.getObjectByName(p));for(const p of ['ArmLeft','WheelLeft','RotorLeft'])assert.equal(cat.getObjectByName(p),undefined);
 assert.ok(costs.MAINTENANCE.materials.includes('SupportServiceAmber'));
});
test('Source-scale envelopes and ground contacts fit the declared parent-placement contract',()=>{
 for(const kind of kinds){const c=costs[kind],height=c.bounds[1];assert.ok(height>=supportSourceHeights[kind]*.88&&height<=supportSourceHeights[kind]*1.10,`${kind} height ${height}`);assert.ok(c.minY>=-.002);assert.ok(c.geometryMiB<1.4);}
 assert.ok(costs.DRONE.bounds[0]<.35&&costs.DRONE.bounds[0]>.28);assert.ok(costs.MASCOT.bounds[0]<.23);
});
test('Optics are identical to the canonical Presence projection, including adverse states',()=>{
 for(const presence of states){const canonical=projectAgent({id:'optics-fixture',presence,appearance:{accent:'#23bcff'}}),support=supportOptics(presence);assert.equal(support.color,canonical.led);assert.equal(support.intensity,canonical.intensity);}
});
test('Emergency pause, reduced motion and offline freeze presentation time without catch-up',()=>{
 for(const [paused,reduced,presence] of [[true,false,'IDLE'],[false,true,'WORKING'],[false,false,'OFFLINE']])assert.equal(advanceSupportPresentationTime(7,5,paused,reduced,presence),7);
 assert.equal(advanceSupportPresentationTime(7,5,false,false,'WORKING'),7.08);assert.equal(advanceSupportPresentationTime(7,-5,false,false,'IDLE'),7);assert.equal(advanceSupportPresentationTime(7,NaN,false,false,'IDLE'),7);
});
test('Role-specific props articulate bounded poses without moving authoritative anchors',()=>{
 const idle=supportModelPose('GIT','IDLE','IDLE',2),present=supportModelPose('GIT','WORKING','PRESENT',2);assert.ok(present.armRight>idle.armRight+.8);
 const maint=supportModelPose('MAINTENANCE','WORKING','REPAIR',2);assert.ok(maint.armRight>2);assert.ok(maint.elbowRight>0);
 assert.ok(supportModelPose('DRONE','WORKING','SCAN',2).rotorAngle>supportModelPose('DRONE','IDLE','IDLE',2).rotorAngle);
 assert.ok(supportModelPose('GIT','WORKING','PATROL',2).wheelAngle>0);assert.equal(idle.wheelAngle,0);
 assert.ok(Math.abs(supportModelPose('MASCOT','IDLE','REST',2).tailAngle)<Math.abs(supportModelPose('MASCOT','IDLE','IDLE',2).tailAngle));assert.ok(supportModelPose('MASCOT','IDLE','GREET',2).pawAngle>.5);
 for(const kind of kinds)for(const presence of states)for(const action of ['IDLE','REPAIR','SCAN','REST','GREET','PATROL'])for(let time=0;time<12;time+=.1){const p=supportModelPose(kind,presence,action,time);for(const v of Object.values(p))assert.ok(Number.isFinite(v));assert.ok(Math.abs(p.rootHover)<=.006&&Math.abs(p.rootRoll)<=.024);assert.ok(p.bodyScaleY>=.99&&p.bodyScaleY<=1.01);assert.ok(p.blink>=.1&&p.blink<=1.11);if(presence==='OFFLINE'){for(const k of ['rootHover','rootRoll','wheelAngle','rotorAngle','tailAngle','pawAngle'])assert.equal(p[k],0);}assert.ok(!('anchor' in p)&&!('location' in p));}
});
