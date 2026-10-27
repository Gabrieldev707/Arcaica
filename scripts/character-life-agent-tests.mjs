import test from 'node:test';import assert from 'node:assert/strict';import {stat,readFile} from 'node:fs/promises';import {loadLifeModules} from './character-life-test-loader.mjs';import {AnimationMixer,AnimationClip,NumberKeyframeTrack,Group} from 'three';
let gestures,bindings;try{await stat('src/world/characterLife/agentGestures.ts');({agentGestures:gestures,bindings}=await loadLifeModules(['src/world/characterLife/agentGestures.ts','src/world/characterLife/bindings.ts']));}catch(e){if(e.code!=='ENOENT')throw e;}
test('Agent gestures and read-only bindings exist',()=>assert.ok(gestures&&bindings,'Agent gestures/bindings missing'));
test('repertoire prepares, communicates and returns every owned channel to rest', {skip:!gestures},()=>{
 for(const gesture of ['WAVE','POINT','ACKNOWLEDGE','OBSERVE','THINK','CELEBRATE','CONFUSED']){const layers=[];gestures.sampleAgentGesture(gesture,1,layers);assert.ok(layers.some(l=>l.weight>0));assert.ok(layers.every(l=>l.pose.quaternion.every(Number.isFinite)));gestures.sampleAgentGesture(gesture,20,layers);assert.ok(layers.every(l=>l.weight===0),gesture);}
});
test('presence gates retain protected pause policy without changing state', {skip:!bindings},()=>{
 assert.equal(bindings.agentGate('IDLE',true,false,true).emergency,true);assert.equal(bindings.supportGate('WORKING',false,false,true,true).interrupted,true);assert.equal(bindings.emotionForPresence('BLOCKED'),'CONFUSED');
});
test('new renderer cannot mount old competing optics or wake and route body stays identical', {skip:!gestures},async()=>{
 const renderer=await readFile('src/world/characterLife/AgentLifeRenderer.tsx','utf8');assert.doesNotMatch(renderer,/useAnimations|<AgentOptics|<HoverWake|<CanonicalAgent/);
 const old=await readFile('review/character-life-motion-2026-10-07/before/source/src/world/HabitatCirculation.tsx','utf8'),now=await readFile('src/world/HabitatCirculation.tsx','utf8');assert.equal(now.replaceAll("import {AgentLifeRenderer} from './characterLife/AgentLifeRenderer';","import {CanonicalAgent} from './CanonicalAssets';").replaceAll('<AgentLifeRenderer ','<CanonicalAgent '),old);
});
test('mixer actions can bind again after StrictMode cleanup without stale cache references', {skip:!gestures},async()=>{
 const {rig}=await loadLifeModules(['src/world/characterLife/rig.ts']);assert.equal(typeof rig.configureRigClips,'function','Mixer lifecycle helper missing');const root=new Group(),body=new Group();body.name='AgentRoot';root.add(body);const mixer=new AnimationMixer(root),clips=[],source=[new AnimationClip('Hover',1,[new NumberKeyframeTrack('AgentRoot.position[y]',[0,1],[0,.01])])];rig.configureRigClips(mixer,clips,source,1,1);mixer.update(.2);mixer.stopAllAction();mixer.uncacheRoot(root);rig.configureRigClips(mixer,clips,source,1,1);assert.doesNotThrow(()=>mixer.update(.2));assert.equal(clips.length,1);assert.ok(Number.isFinite(body.position.y));
});
test('interruption invalidates illustrative override without advancing frozen action',async()=>{
 const {clock}=await loadLifeModules(['src/world/characterLife/clock.ts']);assert.equal(typeof clock.invalidateIllustration,'function');const state=clock.createLifeState(2),gate={presence:'IDLE',emergency:false,interrupted:false,reducedMotion:false,active:true};clock.requestGesture(state,'WAVE','QA','qa:ILLUSTRATIVE_GESTURE_DEMO',gate);const frozen=JSON.stringify(state),override={demo:true,emotion:'HAPPY'};clock.invalidateIllustration(override,{...gate,emergency:true});assert.equal(override.demo,false);assert.equal(JSON.stringify(state),frozen);clock.revalidateContext(state,'IDLE:');assert.equal(state.action,null);
});
