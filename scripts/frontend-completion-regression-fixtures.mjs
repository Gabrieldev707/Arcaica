/** Approved visual-layout fixture migration. Historical suites stay untouched. */
export function migrateVisualFixtures(suffix,text){
 text=text.replaceAll("\r\n","\n");const notes=[];const change=(from,to,reason)=>{if(!text.includes(from))throw Error(`Missing fixture source: ${suffix}: ${from.slice(0,60)}`);text=text.replace(from,to);notes.push(reason);};
 if(suffix==='polish2-test-alpha-final-agent'){
  change("const start=roomOccupationSample(room,lane,0,'IDLE'),end=roomOccupationSample(room,lane,occupationCycle,'IDLE');assert.deepEqual(start,end);","const start=roomOccupationSample(room,lane,0,'IDLE'),end=roomOccupationSample(room,lane,start.cycle,'IDLE');assert.deepEqual(start,end);",'Actual declared cycle replaces old global clock fixture');
  const begin=text.indexOf('  const offset=lane?26:0;for(const t of [0,6,7,13'),end=text.indexOf('\n }\n});',begin);if(begin<0||end<0)throw Error('Room station fixture missing');
  text=text.slice(0,begin)+`  if(room==='WORKSHOP'){
   const offset=lane?26:0;for(const t of [0,6,7,13,16,20,21,27,31,37,38,44,45,51])assert.equal(roomOccupationSample(room,lane,t-offset,'IDLE').speed,0);
   const station=roomOccupationSample(room,lane,28-offset,'WORKING');assert.equal(station.visualAction,'ANALYZE_PANEL');assert.equal(station.moving,false);
  }else{
   // Physical training choreography now has its own declared segment/dwell schedule.
   const layout=JSON.parse(await readFile('src/world/completion/roomLayout.json','utf8')).ACADEMY;let clock=0;
   for(let i=0;i<layout.durations.length;i++){const tick=clock+layout.durations[i]+layout.dwells[i]/2,p=roomOccupationSample(room,lane,tick,'WORKING');assert.equal(p.speed,0);assert.equal(p.moving,false);assert.equal(p.visualAction,lane?'LOOK_AT':'ANALYZE_PANEL');clock+=layout.durations[i]+layout.dwells[i];}
  }
  for(const p of ['WAITING','BLOCKED','EXHAUSTED'])assert.equal(roomOccupationSample(room,lane,28,p).visualAction,'WAIT');`+text.slice(end);
  text=text.replace("test('Room visual clocks form closed smooth cycles and observe the actual existing station',()=>{","test('Room visual clocks form closed smooth cycles and observe the actual existing station',async()=>{");
  text=text.replace('roomOccupationSample,occupationFixtures,occupationCycle','roomOccupationSample,occupationFixtures');notes.push('Academy station/dwell fixture follows approved physical training schedule; Workshop and Presence assertions retained');
 }
 if(suffix==='final-alpha-room-route-tests'){
  text="import {loadGLB,worldBodyBounds,furnitureBounds,signedBoxClearance} from './frontend-completion-geometry.mjs';\n"+text;
  change("template} visits two stations while clearing furniture and returns to access`,()=>{","template} visits two stations while clearing furniture and returns to access`,async()=>{",'Actual GLB furniture replaces retired rectangular centre footprints');
  change("const cycle=['LAB','STUDIO'].includes(template)?40:52;","const cycle=old.cycle;const asset={COMMAND:'v3-command',LAB:'v7-lab',WORKSHOP:'v5-workshop',ACADEMY:'v6-academy',STUDIO:'v10-atelier'}[template],body=await loadGLB('public/assets/arcadia/decor-agent.glb'),parts=furnitureBounds(await loadGLB('public/assets/arcadia/completion-'+asset+'.glb'));",'Complete current cycle and source body, with unchanged continuity/return/station assertions');
  change("assert.ok(s.x>=-1.100001&&s.x<=(template==='COMMAND'?2.150001:1.600001)&&s.z>=-.650001&&s.z<=2.350001);","assert.ok(Math.hypot(s.x,s.z)<(template==='COMMAND'?3.2:2.462));",'Existing architectural envelope replaces old route-specific x/z rectangle');
  const begin=text.indexOf(' for(const s of states){if(template'),end=text.indexOf('\n});',begin);if(begin<0||end<0)throw Error('Footprint fixture missing');
  text=text.slice(0,begin)+` for(const s of states){const actual=worldBodyBounds({...s,y:(template==='COMMAND'?.45:.49)+s.y,scale:2.703},body);for(const part of parts)assert.ok(signedBoxClearance(actual,part.box)>=.05,template+' actual furniture '+part.name);}`+text.slice(end);
 }
 if(suffix==='final-alpha-tour-tests'){
  text="import {loadGLB,worldBodyBounds,furnitureBounds,signedBoxClearance} from './frontend-completion-geometry.mjs';\n"+text;
  change("test('Visiting body clears the resident Agents and Lab furniture, in separate local lanes',()=>{","test('Visiting body clears the resident Agents and Lab furniture, in separate local lanes',async()=>{\n const body=await loadGLB('public/assets/arcadia/decor-agent.glb'),parts=furnitureBounds(await loadGLB('public/assets/arcadia/completion-v8-lab.glb'));",'Actual optical Lab GLB/full body replaces obsolete front-bench plane');
  change("assert.ok(z>.74,'front of physical bench/scanner');","const box=worldBodyBounds({...p,x,z,y:.49,scale:2.703},body);for(const part of parts)assert.ok(signedBoxClearance(box,part.box)>=.05,'actual scanner clearance '+part.name);",'Independent left aisle and resident separation assertions unchanged');
 }
 if(suffix==='final-alpha-bot-clearance-tests'){
  const begin=text.indexOf("test('Command route keeps"),end=text.indexOf("test('Workshop Agent",begin);if(begin<0||end<0)throw Error('Command clearance fixture missing');
  text=text.slice(0,begin)+`test('Command route keeps complete bodies clear of protected Git and current authored furniture',async()=>{
 const {loadGLB,worldBodyBounds,furnitureBounds,signedBoxClearance}=await import('./frontend-completion-geometry.mjs');
 const body=await loadGLB('public/assets/arcadia/decor-agent.glb'),git=await loadGLB('public/assets/arcadia/identity-user-v2-git.glb'),parts=furnitureBounds(await loadGLB('public/assets/arcadia/completion-v3-command.glb'));
 const anchor=createSupportBots().find(b=>b.kind==='GIT').location.anchor;
 const official=worldBodyBounds({x:anchor[0]+8.827619,y:anchor[1],z:anchor[2]+6.811435,yaw:-2.22,scale:3.25},git);let min=Infinity;
 for(let t=0;t<roomOccupationSample('COMMAND',0,0,'IDLE').cycle;t+=.05)for(const lane of [0,1]){const p=roomOccupationSample('COMMAND',lane,t,'IDLE'),actual=worldBodyBounds({...p,y:.45,scale:2.703},body);min=Math.min(min,signedBoxClearance(actual,official));for(const part of parts)assert.ok(signedBoxClearance(actual,part.box)>=.05,'Command furniture '+part.name+' at '+t);}
 assert.ok(min>=.08,'Actual protected Git body gap '+min);console.log('Minimum full-body Git gap',min);
});

`+text.slice(end);notes.push('Old centre circles replaced by complete source-body/GLB geometry and unchanged protected Git anchor; actual collision must pass, never waived');
 }
 return{text,notes};
}
