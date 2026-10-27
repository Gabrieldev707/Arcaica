import {readFile,writeFile,mkdir,access} from 'node:fs/promises';
const base='review/corrective-visual';
for(const [source,name,old,newRoot] of [
 ['alpha-navigation-qa','corrective-navigation-qa','review/sector-alpha',base+'/regressions/navigation'],
 ['consolidation-pointer-qa','corrective-pointer-qa','review/alpha-consolidation',base+'/regressions/pointer'],
 ['runtime-art-costs','corrective-effect-costs','review/runtime-final-art',base+'/performance/effects'],
 ['alpha-meteor-qa','corrective-meteor-qa','review/sector-alpha',base+'/ambient'],
 ]){
  await mkdir(newRoot+'/screenshots',{recursive:true});
  let exists=false;try{await access(`scripts/${name}.mjs`);exists=true;}catch{/* Generate only absent runners; preserve current-pass refinements. */}
  if(!exists){const text=(await readFile(`scripts/${source}.mjs`,'utf8')).replaceAll(old,newRoot).replaceAll("a.asset==='alpha-landscape'","a.asset==='alpha-final-plaza-v3'").replaceAll('[-8.1,0,-6.25]','[-8.827619,0,-6.811435]');await writeFile(`scripts/${name}.mjs`,text);}
 }
const motion=(await readFile('scripts/corrective-room-motion-qa.mjs','utf8')).replaceAll('alpha-final-plaza-v2','alpha-final-plaza-v3');
await writeFile('scripts/corrective-room-motion-qa.mjs',motion);
let perf=await readFile('scripts/room-finalization-performance.mjs','utf8');
perf=perf.replace("['room-0', 'room-1', 'room-2', 'room-3', 'room-4']","['panorama','room-0', 'room-1', 'room-2', 'room-3', 'room-4','agents']");
perf=perf.replace("'review/room-finalization/performance/run'","'review/corrective-visual/performance/profiles'");
perf=perf.replace("await page.getByTestId(`tag-${roomId}`).click();", "if(roomId==='panorama'||roomId==='agents'){await page.evaluate(async id=>{const {actions}=await import('/src/core/store.ts');actions.navigate(id==='agents'?'agents':'home');},roomId);await page.waitForFunction(id=>window.__ARCADIA_RENDER__?.assets.some(a=>a.asset===(id==='agents'?'corrective-agent-bay':'alpha-final-plaza-v3')),roomId,{timeout:60000});}else{await page.getByTestId(`tag-${roomId}`).click();");
perf=perf.replace("await page.waitForTimeout(900);","} await page.waitForTimeout(900);");
perf=perf.replace("mode: 'ROOM'","mode: roomId==='agents'?'AGENTS':roomId==='panorama'?'PANORAMA':'ROOM'");
try{await access('scripts/corrective-performance.mjs');}catch{await writeFile('scripts/corrective-performance.mjs',perf);}
console.log('Current-pass QA runners prepared without overwriting historical receipts.');
