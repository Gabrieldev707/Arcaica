import {chromium} from '@playwright/test';import {readFileSync,writeFileSync} from 'node:fs';import assert from 'node:assert/strict';
const before=JSON.parse(readFileSync('review/master-loop/native-flow.json','utf8'));
const b=await chromium.connectOverCDP(process.env.ARCADIA_QA_CDP??'http://127.0.0.1:9361');const p=b.contexts()[0].pages()[0];
const invoke=(command,args={})=>p.evaluate(async({command,args})=>{try{return await window.__TAURI_INTERNALS__.invoke(command,args)}catch(error){throw Error(JSON.stringify(error))}},{command,args});
const report={at:new Date().toISOString()};
try{
 assert.equal(await invoke('plugin:app|identifier'),'local.arcadia.masterloopqa');
 const memory=await invoke('get_memory',{id:before.memory.id});assert.equal(memory.content,before.memory.content);report.memoryId=memory.id;
 report.coverage=await invoke('monitoring_request',{input:{action:'projectMemory',projectId:before.arcadia.projectId}});
 const hits=await invoke('workspace_request',{input:{action:'search',query:{text:'SQLite',sourceIds:[before.arcadia.sourceId],projectIds:[before.arcadia.projectId],limit:10}}});assert.ok(hits.length>0,'indexed project text must be searchable');report.searchHits=hits.length;
 for(const hit of hits){try{const reading=await invoke('workspace_request',{input:{action:'read',reference:hit.source}});assert.equal(reading.untrustedData,true);assert.ok(reading.content.length);report.read={path:reading.relativePath,freshness:reading.source.freshness,bytes:reading.content.length};break}catch{/* A changed source is refused; try another indexed hit. */}}
 assert.ok(report.read,'at least one unchanged indexed source must pass current-read validation');
 const graph=await invoke('knowledge_request',{input:{action:'graph',query:{projectId:before.arcadia.projectId,focusId:null,depth:2,nodeLimit:100,cursor:null}}});report.graph={nodes:graph.nodes.length,edges:graph.edges.length};assert.ok(graph.nodes.some(n=>n.kind==='DOCUMENT'));
 await p.keyboard.press('Control+k');await p.getByLabel('Buscar na Arcádia',{exact:true}).fill('SQLite');await p.getByRole('option').first().waitFor({timeout:20000});await p.screenshot({path:'review/master-loop/search-connected-files.png',fullPage:true});await p.keyboard.press('Escape');
 report.status='PASS';console.log(JSON.stringify(report,null,2));
}catch(error){report.status='FAIL';report.error=String(error?.stack??error);console.error(report.error);process.exitCode=1}
finally{writeFileSync('review/master-loop/native-memory.json',JSON.stringify(report,null,2));await b.close()}
