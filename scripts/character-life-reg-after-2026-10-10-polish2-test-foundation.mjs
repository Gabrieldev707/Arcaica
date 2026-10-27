import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import ts from 'typescript';
const folder='review/character-life-motion-2026-10-07/regressions/after-2026-10-10/regressions/unit/foundation';
await mkdir(folder,{recursive:true});
let preferences, motion;
try {
 for(const file of ['preferences','tagMotion']) {
  const result=ts.transpileModule(await readFile(`src/foundation/${file}.ts`,'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
  await writeFile(`${folder}/${file}.mjs`,result);
 }
 preferences=await import(`../${folder}/preferences.mjs`);motion=await import(`../${folder}/tagMotion.mjs`);
} catch(error) {if(error.code!=='ENOENT')throw error;}
test('every requested opacity keeps primary and secondary text at least 4.5:1 over extreme scenery',()=>{
 assert.ok(preferences,'contrast policy must exist');
 for(const theme of ['dark','light'])for(const role of ['subtle','regular','elevated'])for(let opacity=.35;opacity<=.95;opacity+=.05){
  const policy=preferences.glassPolicy(theme,opacity,role);
  for(const backdrop of [[0,0,0],[255,255,255]])for(const text of [policy.foreground,policy.secondary]){
   const blended=policy.surface.map((v,i)=>v*policy.alpha+backdrop[i]*(1-policy.alpha));
   assert.ok(preferences.contrastRatio(text,blended)>=4.5-1e-6,`${theme}/${role}/${opacity}`);
  }
  assert.ok(policy.alpha<1,'scene remains perceptible');
 }
});
test('preference recovery accepts only three modes and finite bounded opacity',()=>{
 assert.ok(preferences,'preference validation must exist');
 assert.deepEqual(preferences.parsePreferences(null),{navigation:'COMPACT',opacity:.78});
 assert.deepEqual(preferences.parsePreferences({navigation:'HIDDEN',opacity:0}),{navigation:'HIDDEN',opacity:.35});
 assert.deepEqual(preferences.parsePreferences({navigation:'unknown',opacity:NaN}),{navigation:'COMPACT',opacity:.78});
 for(const mode of ['EXPANDED','COMPACT','HIDDEN'])assert.equal(preferences.parsePreferences({navigation:mode,opacity:4}).navigation,mode);
 assert.equal(preferences.parsePreferences({opacity:4}).opacity,.94);
});
test('camera movement hides tags until stable, including rotation and zoom, without flicker',()=>{
 assert.ok(motion,'camera gate must exist');
 const gate=new motion.TagMotion();
 assert.equal(gate.update(0,[0,0,0],[0,0,0,1],40),true);
 assert.equal(gate.update(.3,[0,0,0],[0,0,0,1],40),false);
 assert.equal(gate.update(.31,[.01,0,0],[0,0,0,1],40),true);
 assert.equal(gate.update(.45,[.01,0,0],[0,0,0,1],40),true);
 assert.equal(gate.update(.6,[.01,0,0],[0,0,0,1],40),false);
 assert.equal(gate.update(.61,[.01,0,0],[0,.1,0,.99],40),true);
 assert.equal(gate.update(.9,[.01,0,0],[0,.1,0,.99],40),false);
 assert.equal(gate.update(.91,[.01,0,0],[0,.1,0,.99],39),true);
});
