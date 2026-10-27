import test from 'node:test';import assert from 'node:assert/strict';import {stat} from 'node:fs/promises';import {loadLifeModules} from './character-life-test-loader.mjs';
let expressions;try{await stat('src/world/characterLife/expressions.ts');({expressions}=await loadLifeModules(['src/world/characterLife/expressions.ts']));}catch(e){if(e.code!=='ENOENT')throw e;}
const make=()=>({face:{aperture:[0,0,0],angle:0,gaze:[0,0,0],blink:1,style:0},headTilt:0,tailWeight:0,earWeight:0,observationHold:0,label:''});
test('expression catalog exists',()=>assert.ok(expressions,'Expression implementation missing'));
test('all twelve emotions preserve anatomical equivalents and bounded safe eyes', {skip:!expressions},()=>{
 const emotions=['HAPPY','FOCUSED','ANGRY','SAD','CONFUSED','SURPRISED','RELAXED','SLEEPY','EXCITED','SUSPICIOUS','PLAYFUL','EXHAUSTED'];assert.equal(expressions.emotions.length,12);
 for(const emotion of emotions){const agent=make(),drone=make(),cat=make();expressions.reactionFor('AGENT',emotion,agent);expressions.reactionFor('DRONE',emotion,drone);expressions.reactionFor('MASCOT',emotion,cat);assert.ok(agent.face.aperture.every(n=>Number.isFinite(n)&&n>=0&&n<=1));assert.ok(drone.observationHold>=0);assert.ok(cat.earWeight>=0);assert.notDeepEqual(drone,agent);assert.notDeepEqual(cat,agent);assert.ok(Math.abs(agent.headTilt)<=.12);}
});
test('safe mask excludes rear/outside shell and maintains ten-percent margin', {skip:!expressions},()=>{
 for(const p of [[1,0],[0,1],[-1,0],[1.1,.2],[.9,.9]])assert.equal(expressions.safeFaceAlpha(...p),0);assert.equal(expressions.safeFaceAlpha(0,0),1);assert.ok(expressions.safeFaceAlpha(.85,0)>0);assert.equal(expressions.safeFaceAlpha(.91,0),0);
});

test('rear visor surface cannot receive a second eye projection',{skip:!expressions},()=>{assert.equal(typeof expressions.safeFaceSurface,'function');assert.equal(expressions.safeFaceSurface(-.9),0);assert.equal(expressions.safeFaceSurface(.10),0);assert.equal(expressions.safeFaceSurface(.9),1);});
