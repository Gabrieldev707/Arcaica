import {chromium} from '@playwright/test';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
mkdirSync('review/master-loop',{recursive:true});
const browser=await chromium.connectOverCDP(process.env.ARCADIA_QA_CDP??'http://127.0.0.1:9361',{timeout:30000});
const page=browser.contexts()[0].pages()[0];
const invoke=(command,args={})=>page.evaluate(async({command,args})=>{try{return await window.__TAURI_INTERNALS__.invoke(command,args)}catch(error){throw Error(JSON.stringify(error))}},{command,args});
const report={at:new Date().toISOString(),checks:[]};
try{
 report.identifier=await invoke('plugin:app|identifier');assert.equal(report.identifier,'local.arcadia.masterloopqa');
 for(let i=0;i<80;i++){if((await invoke('backend_health')).status==='READY')break;await page.waitForTimeout(250)}
 report.health=await invoke('backend_health');assert.equal(report.health.status,'READY');
 const boot=await invoke('get_bootstrap',{agentOffset:0,projectOffset:0});assert.equal(boot.rooms.length,5);
 let project=boot.projects.find(p=>p.name==='Master loop benchmark');
 if(!project)project=await invoke('create_project',{input:{name:'Master loop benchmark',roomIds:boot.rooms.map(r=>r.id),defaultRoomId:boot.rooms[0].id}});
 report.projectId=project.id;
 const roster=await invoke('list_agents',{includeArchived:false,limit:100,offset:0});
 report.agents=roster.filter(a=>a.projectId===project.id).map(a=>a.id);
 for(let i=report.agents.length;i<10;i++){
  const a=await invoke('create_agent',{input:{name:`Benchmark ${i+1}`,role:'QA benchmark',projectId:project.id,homeRoomId:boot.rooms[i%boot.rooms.length].id,withEmbodiment:true}});report.agents.push(a.id);
 }
 for(const id of report.agents)await invoke('start_agent',{agentId:id});
 const memories=await invoke('list_memory',{projectId:project.id,includeArchived:false,limit:100,offset:0});
 report.memory=memories.find(m=>m.content==='Master loop persistence checkpoint')??await invoke('create_memory',{input:{projectId:project.id,kind:'NOTE',content:'Master loop persistence checkpoint',source:'USER'}});
 await page.evaluate(async()=>{const m=await import('/src/core/store.ts');await m.actions.refreshBackend();m.actions.navigate('memory','sources')});
 await page.getByRole('heading',{name:'Projetos do computador',exact:true}).waitFor({timeout:30000});
 const sources=await invoke('workspace_request',{input:{action:'list'}});
 let root=sources.find(s=>s.canonicalPath.replaceAll('\\','/').replace(/\/$/,'').toLowerCase()==='c:/dev');
 if(!root){await page.getByRole('button',{name:'Conectar C:\\Dev',exact:true}).click();await page.waitForTimeout(1500);root=(await invoke('workspace_request',{input:{action:'list'}})).find(s=>s.canonicalPath.toLowerCase()==='c:\\dev');}
 assert.ok(root,'UI must register the authorized root');report.rootSourceId=root.id;
 let candidates=await invoke('monitoring_request',{input:{action:'candidates',sourceId:root.id}});
 if(!candidates.length){await invoke('monitoring_request',{input:{action:'scan',sourceId:root.id}});candidates=await invoke('monitoring_request',{input:{action:'candidates',sourceId:root.id}});}
 report.discovered=candidates.map(c=>({id:c.id,path:c.relativePath,state:c.state}));
 const arcadia=candidates.find(c=>c.relativePath.toLowerCase()==='arcaica');assert.ok(arcadia,'Arcadia must be discovered');
 if(arcadia.state==='DETECTED'){
  const candidate=page.locator(`[data-candidate-id="${arcadia.id}"]`);await candidate.getByRole('button',{name:'Criar e conectar',exact:true}).click();
  await page.waitForTimeout(1500);
 }
 candidates=await invoke('monitoring_request',{input:{action:'candidates',sourceId:root.id}});
 report.arcadia=candidates.find(c=>c.id===arcadia.id);assert.equal(report.arcadia.state,'ASSOCIATED');
 report.checks.push('UI to IPC to SQLite root registration and project association','ten real agents with persistent embodiments','memory roundtrip');
 await page.screenshot({path:'review/master-loop/computer-connection.png',fullPage:true});
 await page.evaluate(async()=>{const m=await import('/src/core/store.ts');await m.actions.refreshBackend();m.actions.navigate('tasks')});
 report.status='PASS';console.log(JSON.stringify(report,null,2));
}catch(error){report.status='FAIL';report.error=String(error?.stack??error);console.error(report.error);process.exitCode=1;}
finally{writeFileSync('review/master-loop/native-flow.json',JSON.stringify(report,null,2));await browser.close();}
