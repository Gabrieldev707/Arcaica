import test from 'node:test';import assert from 'node:assert/strict';
import {Box3} from 'three';
import {loadGLB,worldBodyBounds} from './frontend-completion-geometry.mjs';
import {loadCompletionModules} from './frontend-completion-test-loader.mjs';
test('Floor NPC source bodies remain outside the widened Room footprints',async()=>{
 const {ambientPopulation:{ambientPopulation:population},worldLifePresentation:life}=await loadCompletionModules(['ambientPopulation','worldLifePresentation']);
 const envelope=new Box3().setFromObject(await loadGLB('public/assets/arcadia/completion-v1-envelope.glb'));
 const rx=(envelope.max.x-envelope.min.x)/2,rz=(envelope.max.z-envelope.min.z)/2;
 const rooms=[[8.827619,-6.811435],[-10.516353,3.705243],[0,11.15],[10.516353,3.705243]];
 const assets={AGENT:'decor-agent',GIT_CHASSIS:'completion-v1-git-chassis',MAINTENANCE_CHASSIS:'completion-v1-maintenance-chassis'},scales={AGENT:2.703,GIT_CHASSIS:3.25,MAINTENANCE_CHASSIS:3.1},bodies={};for(const [kind,path]of Object.entries(assets))bodies[kind]=await loadGLB(`public/assets/arcadia/${path}.glb`);
 const state=life.createWorldLifeState(10403);let gap=Infinity,critical;
 for(let i=0;i<1800;i++){const frame=life.stepWorldLife(state,.1,{active:true,paused:false,reducedMotion:false,mask:life.defaultAmbientMask,obstacles:[]});if(i%5)continue;
  for(const [j,actor]of frame.actors.entries()){const p=population[j];if(p.kind==='DRONE')continue;
   const box=worldBodyBounds({x:actor.position[0],y:actor.position[1],z:actor.position[2],yaw:actor.yaw,lean:actor.pitch,roll:actor.bank,scale:scales[p.kind]},bodies[p.kind]);
   const radius=Math.hypot((box.max.x-box.min.x)/2,(box.max.z-box.min.z)/2);
   for(const [x,z]of rooms){const clearance=(Math.hypot((actor.position[0]-x)/rx,(actor.position[2]-z)/rz)-1)*Math.min(rx,rz)-radius;if(clearance<gap){gap=clearance;critical={actor:actor.key,time:frame.time,room:[x,z]};}}
  }
 }
 assert.ok(gap>=.05,JSON.stringify({gap,critical,method:'Conservative ellipse of actual widened shell bounds minus complete source-body horizontal radius; no NPC allowed inside a Room shell.'}));
});
