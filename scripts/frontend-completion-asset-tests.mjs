import test from 'node:test';import assert from 'node:assert/strict';import {loadGLB} from './frontend-completion-geometry.mjs';import {Box3} from 'three';
const which=process.argv.indexOf('--room'),room=which<0?'atelier':process.argv[which+1];const vi=process.argv.indexOf('--version'),version=vi<0?({atelier:'v11',lab:'v8',academy:'v7',workshop:'v6',command:'v3'}[room]??'v1'):process.argv[vi+1];
test(`${room} GLB contains real architectural zones within its existing envelope`,async()=>{
 const scene=await loadGLB(`public/assets/arcadia/completion-${version}-${room}.glb`);
 const expected={atelier:['CreativeZone','PreparationZone','ReferenceZone','ProcessExhibition'],lab:['AnalysisOpticsPivot','AnalysisSampleSupport'],academy:['ResistanceAssembly','LoadAssembly','TacticalAssembly'],workshop:['RepairYaw','RepairShoulder','RepairElbow','RepairWrist'],command:['CommandCirculation']}[room];
 const envelope=room==='command'?null:new Box3().setFromObject(await loadGLB('public/assets/arcadia/completion-v1-envelope.glb'));
 for(const name of expected){const group=scene.getObjectByName(name);assert.ok(group,`Missing ${name}`);const box=new Box3().setFromObject(group,true);assert.ok(!box.isEmpty(),`${name} has actual geometry`);assert.ok(box.min.x>=(envelope?.min.x??-3.25)&&box.max.x<=(envelope?.max.x??3.25)&&box.min.z>=(envelope?.min.z??-3.25)&&box.max.z<=(envelope?.max.z??3.25),`${name} within actual user-authorized envelope`);}
 if(room==='lab'){const support=new Box3().setFromObject(scene.getObjectByName('AnalysisSampleSupport'),true);assert.ok(support.min.y>=.98,'Sample chuck seated above the authored work deck');}
});
