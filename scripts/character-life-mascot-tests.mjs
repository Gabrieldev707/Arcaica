import test from 'node:test';import assert from 'node:assert/strict';import {stat} from 'node:fs/promises';import {loadLifeModules} from './character-life-test-loader.mjs';let m;try{await stat('src/world/characterLife/mascotMotion.ts');({mascotMotion:m}=await loadLifeModules(['src/world/characterLife/mascotMotion.ts']));}catch(e){if(e.code!=='ENOENT')throw e;}const pose=()=>({translation:[0,0,0],quaternion:[0,0,0,1],scale:[1,1,1]}),make=()=>({paws:[pose(),pose(),pose(),pose()],body:pose(),head:pose(),tail:pose(),ears:[pose(),pose()],emotion:'RELAXED'});test('feline motion kernel exists',()=>assert.ok(m));test('gait depends on effective distance while rest postures differ',{skip:!m},()=>{const still=make(),move=make(),sleep=make(),sit=make();m.sampleMascotPose('WALK',1,0,still);m.sampleMascotPose('WALK',1,.12,move);m.sampleMascotPose('SLEEP',1,0,sleep);m.sampleMascotPose('SIT',1,0,sit);assert.notDeepEqual(move.paws,still.paws);assert.notDeepEqual(sleep.body,move.body);assert.notDeepEqual(sleep.body,sit.body);assert.ok(move.paws.every(p=>p.translation[1]>=-.005));});test('zero distance leaves locomotion phase unchanged regardless of wall clock',{skip:!m},()=>{const a=make(),b=make();m.sampleMascotPose('WALK',1,0,a);m.sampleMascotPose('WALK',9,0,b);assert.deepEqual(a.paws,b.paws);});
test('context and reaction poses suppress routine locomotion without changing Core',()=>{
 const routine={gesture:'WALK',phase:3,moving:true};
 assert.equal(m.resolveMascotGesture('PLAY',routine,'SLEEP'),'SLEEP');
 assert.equal(m.resolveMascotGesture('PLAY',routine,'LIE_DOWN'),'LIE_DOWN');
 assert.equal(m.resolveMascotGesture('REST',routine,null),'SLEEP');
 assert.equal(m.resolveMascotGesture('INSPECT',routine,null),'LOOK_AT_AGENT');
 assert.equal(m.resolveMascotGesture('PLAY',routine,'SHORT_RUN'),'SHORT_RUN');
 assert.equal(m.resolveMascotGesture('GREET',{gesture:'PLAY',phase:1,moving:false},null),'WAVE');
 assert.deepEqual(routine,{gesture:'WALK',phase:3,moving:true});
});
