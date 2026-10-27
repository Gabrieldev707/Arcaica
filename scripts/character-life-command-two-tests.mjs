import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLifeModules} from './character-life-test-loader.mjs';
import {loadGLB,worldBodyBounds,furnitureBounds,signedBoxClearance} from './frontend-completion-geometry.mjs';
import {readFile} from 'node:fs/promises';
import {Box3,Vector3} from 'three';
const {roomPresentation,circulationPresentation}=await loadLifeModules(['src/world/completion/roomPresentation.ts','src/world/circulationPresentation.ts']);
const sample=(lane,t)=>roomPresentation.completionRoomSample('COMMAND',lane,t);

test('World source differs from direct backup only by the authorized explicit habitat lane mapping',async()=>{
 const before=await readFile('review/character-life-memory-command-2026-10-11/before/source/src/world/World.tsx','utf8');
 const expected=before.replace('import {circulationIds}', 'import {circulationIds,circulationLanes}').replace('circulationIds.map((id,lane)=>','circulationIds.map(id=>').replace('lane={lane}/>','lane={circulationLanes[id]}/>');
 assert.equal(await readFile('src/world/World.tsx','utf8'),expected,'No hidden topology, mounts, assets or UI changes');
});
test('Both existing Command residents use moving internal routes; Iris is not also rendered on the habitat lane',()=>{
 assert.ok(!circulationPresentation.circulationIds.includes('agent-1'));
 assert.equal(circulationPresentation.circulationLanes['agent-4'],1,'Miro keeps his existing habitat lane');
 for(const lane of [0,1]){
  const start=sample(lane,0),states=Array.from({length:400},(_,i)=>sample(lane,i*start.cycle/400));
  assert.ok(states.filter(s=>s.moving&&s.speed>.05).length>100,'Lane '+lane+' must travel, not sway in an observer spot');
  assert.ok(Math.max(...states.map(s=>s.z))-Math.min(...states.map(s=>s.z))>1,'Meaningful internal station route');
  assert.deepEqual(start,sample(lane,start.cycle));
  for(let i=1;i<states.length;i++)assert.ok(Math.hypot(states[i].x-states[i-1].x,states[i].z-states[i-1].z)<.075,'No route discontinuity');
 }
});

test('Other completion Rooms retain the existing observer lane without topology or route redesign',()=>{
 // Workshop uses its separate, unchanged cell route, not the completion layout table.
 for(const template of ['LAB','ACADEMY','STUDIO']){
  const a=roomPresentation.completionRoomSample(template,1,0),b=roomPresentation.completionRoomSample(template,1,15);
  assert.equal(a.moving,false);assert.equal(a.station,'REFERENCE_OBSERVATION');
  assert.deepEqual([a.x,a.y,a.z],[b.x,b.y,b.z]);
 }
});
test('Independent internal clocks preserve full-size body clearance against authored furniture and each other',async()=>{
 const body=await loadGLB('public/assets/arcadia/decor-agent.glb'),parts=furnitureBounds(await loadGLB('public/assets/arcadia/completion-v3-command.glb'));
 const lanes=[0,1].map(lane=>Array.from({length:120},(_,i)=>{const s=sample(lane,i*sample(lane,0).cycle/120);return worldBodyBounds({...s,y:.45,scale:2.703},body);}));
 let furniture=Infinity,pair=Infinity;
 for(const boxes of lanes)for(const box of boxes)for(const part of parts)furniture=Math.min(furniture,signedBoxClearance(box,part.box));
 for(const a of lanes[0])for(const b of lanes[1])pair=Math.min(pair,signedBoxClearance(a,b));
 console.log(JSON.stringify({furnitureMinimumMetres:furniture,independentPhasePairMinimumMetres:pair,scale:2.703}));
 assert.ok(furniture>=.05,'Actual Command furniture gap '+furniture);
 assert.ok(pair>=.08,'Independent full-size bodies gap '+pair);
});

test('Actual working/turning pose recorded in Command clears the strategy-table edge',async()=>{
 const proof=JSON.parse(await readFile('review/character-life-memory-command-2026-10-11/command-v2/qa.json','utf8'));
 const row=proof.samples[40].rows[0],current=sample(0,row.time),offset=row.position.map((v,i)=>v-row.local[i]);
 const delta=[current.x-row.local[0],0,current.z-row.local[2]];
 const body=new Box3(new Vector3(...row.body.min.map((v,i)=>v-offset[i]+delta[i])),new Vector3(...row.body.max.map((v,i)=>v-offset[i]+delta[i])));
 const parts=furnitureBounds(await loadGLB('public/assets/arcadia/completion-v3-command.glb'));
 const clearance=Math.min(...parts.map(p=>signedBoxClearance(body,p.box)));
 assert.ok(clearance>=.04,'Captured full-scale working pose clearance '+clearance);
});
