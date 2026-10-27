import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const out='review/alpha-consolidation/unit';await mkdir(out,{recursive:true});
for(const file of ['commandPresentation','sectorAlphaLayout','cameraPresentation'])await writeFile(`${out}/${file}.mjs`,ts.transpileModule(await readFile(`src/world/${file}.ts`,'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText);
const {presentationSample,commandObstacles,projectEnergy,visualActions}=await import(`../${out}/commandPresentation.mjs`);
const {alphaSlots,roomPosition,alphaConnections}=await import(`../${out}/sectorAlphaLayout.mjs`);
const {cameraLimits,panoramaEye,shouldFocusRoom}=await import(`../${out}/cameraPresentation.mjs`);
test('Panorama framing fits all target desktop aspects and leaves deliberate zoom-out headroom',()=>{
 for(const aspect of [1.2,1.5,1.6,16/9,2.4]){const eye=panoramaEye(true,aspect),distance=Math.hypot(eye[0],eye[1]-1.5,eye[2]);assert.ok(distance<cameraLimits('PANORAMA').max-3);assert.ok(distance>cameraLimits('PANORAMA').min);}
 assert.deepEqual(panoramaEye(false,1.5),[0,30,40]);assert.ok(cameraLimits('ROOM').min>2);assert.ok(cameraLimits('FOCUS').max>12);
});
test('a click on the current focused Room keeps its mode; switching room or returning from another page focuses normally',()=>{
 for(const mode of ['ROOM','FOCUS'])assert.equal(shouldFocusRoom({page:'home',mode,roomId:'room-0'},'room-0'),false);
 assert.equal(shouldFocusRoom({page:'home',mode:'PANORAMA'},'room-0'),true);assert.equal(shouldFocusRoom({page:'home',mode:'ROOM',roomId:'room-0'},'room-1'),true);assert.equal(shouldFocusRoom({page:'projects',mode:'PANORAMA'},'room-0'),true);
});
test('five existing Alpha footprints leave room for the plaza and balanced circulation; Campus unaffected',()=>{
 const entries=Object.entries(alphaSlots);assert.equal(entries.length,5);
 for(const [slot,position] of entries){const radius=Math.hypot(position[0],position[2]);assert.ok(radius>=10&&radius<=10.3);const room={sectorId:'sector-alpha',slotId:slot,position:[1,0,2]};assert.deepEqual(roomPosition(room,'CAMPUS',true),room.position);assert.deepEqual(roomPosition(room,'VESSEL',false),room.position);assert.deepEqual(roomPosition(room,'VESSEL',true),position);}
 for(let i=0;i<5;i++)for(let j=i+1;j<5;j++)assert.ok(Math.hypot(entries[i][1][0]-entries[j][1][0],entries[i][1][2]-entries[j][1][2])>8.5);
 assert.ok(alphaConnections.every(c=>c.outerRadius>18.1&&c.innerRadius<18.1&&c.door.leafTravel>0));
});
test('command waypoint paths keep both Agent bodies clear of furniture, rails and each other for full cycles',()=>{
 for(let t=0;t<92;t+=.05){const pair=[0,1].map(i=>presentationSample(i,t,'WORKING'));for(const s of pair){assert.ok(Math.hypot(s.x,s.z)<2.90);for(const o of commandObstacles)assert.ok(Math.hypot(s.x-o.x,s.z-o.z)>o.r+.28,`Furniture ${o.x},${o.z} at ${t}`);}assert.ok(Math.hypot(pair[0].x-pair[1].x,pair[0].z-pair[1].z)>.58,`Agent separation at ${t}`);}
});
test('visual action library completes outward, observation, conversation and return phases without new operational states',()=>{
 const seen=new Set();for(let t=0;t<46;t+=.1)for(const i of [0,1]){const s=presentationSample(i,t,'IDLE');assert.ok(visualActions.includes(s.action));seen.add(s.action);}
 assert.equal(seen.size,6);assert.deepEqual(presentationSample(0,0,'IDLE'),presentationSample(0,46,'IDLE'));
 for(const p of ['OFFLINE','WAITING','BLOCKED','ALERT','EXHAUSTED'])assert.deepEqual(presentationSample(0,10,p),presentationSample(0,0,p));
});
test('energy severity and color derive from existing Core states with permissions/emergency taking precedence',()=>{
 const base={emergency:'CLEAR',permissions:[],runs:[],planning:false};assert.equal(projectEnergy(base,[]).mode,'STABLE');assert.equal(projectEnergy({...base,planning:true},[]).mode,'THINKING');assert.equal(projectEnergy({...base,runs:[{status:'RUNNING'}]},[]).mode,'WORKING');assert.equal(projectEnergy({...base,runs:[{status:'COMPLETED'}]},[]).mode,'SUCCESS');assert.equal(projectEnergy(base,[{presence:'BLOCKED'}]).mode,'BLOCKED');assert.equal(projectEnergy(base,[{presence:'ALERT'}]).mode,'ALERT');assert.equal(projectEnergy({...base,permissions:[{status:'PENDING'}]},[{presence:'BLOCKED'}]).mode,'WAITING');assert.equal(projectEnergy({...base,emergency:'PAUSED',permissions:[{status:'PENDING'}]},[]).mode,'PAUSED');
});
test('original assets, Core contracts, operational controllers and protected Final Art sources remain byte-identical',async()=>{
 const baseline=JSON.parse(await readFile('review/alpha-consolidation/baseline.json','utf8'));let checked=0;
 for(const e of baseline){if(e.path.includes('/__pycache__/'))continue;if(!(e.path.startsWith('assets/blender/')||e.path.startsWith('public/assets/arcadia/')&&!e.path.endsWith('manifest.json')||/^src\/(core|nucleus|rooms)\//.test(e.path)))continue;assert.equal(createHash('sha256').update(await readFile(e.path)).digest('hex'),e.sha256,e.path);checked++;}assert.ok(checked>40);console.log(`Protected original files: ${checked}`);
});

test('cancelled policy history cannot leave the visual nucleus blocked after Core releases the Room',()=>{
 const base={emergency:'CLEAR',permissions:[],planning:false,runs:[{status:'CANCELLED',blockedReason:'POLICY'}]};assert.equal(projectEnergy(base,[]).mode,'STABLE');assert.equal(projectEnergy({...base,runs:[{status:'WAITING',blockedReason:'POLICY'}]},[]).mode,'BLOCKED');
});
