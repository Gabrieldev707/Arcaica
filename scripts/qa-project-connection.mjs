import {chromium} from '@playwright/test';
import {mkdirSync,readFileSync,writeFileSync,existsSync} from 'node:fs';
import assert from 'node:assert/strict';
const phase=process.argv.includes('--reopen')?'reopen':'connect';
const dir='review/project-connection';mkdirSync(dir,{recursive:true});
const file=dir+'/native.json',report=phase==='reopen'?JSON.parse(readFileSync(file,'utf8')):{at:new Date().toISOString(),checks:[]};
const browser=await chromium.connectOverCDP(process.env.ARCADIA_QA_CDP||'http://127.0.0.1:9366');
const page=browser.contexts()[0].pages()[0],errors=[];page.on('pageerror',e=>errors.push(e.message));
const invoke=(command,args={})=>page.evaluate(async({command,args})=>{try{return await window.__TAURI_INTERNALS__.invoke(command,args);}catch(e){throw Error(JSON.stringify(e));}},{command,args});
async function choose(name){
 await page.getByRole('button',{name:'Projetos',exact:true}).click();
 await page.getByRole('heading',{name:'Projects locais',exact:true}).waitFor();
 await page.locator('.record-list button').filter({hasText:name}).first().click();
 await page.getByRole('region',{name:'Conexão do Project',exact:true}).waitFor();
}
try{
 await page.waitForFunction(()=>!!window.__TAURI_INTERNALS__,null,{timeout:60000});
 assert.equal(await invoke('plugin:app|identifier'),'local.arcadia.masterloopqa');
 for(let n=0;n<120;n++){if((await invoke('backend_health')).status==='READY')break;await page.waitForTimeout(250);}
 assert.equal((await invoke('backend_health')).status,'READY');
 if(phase==='connect'){
  const repo=process.env.ARCADIA_PROJECT_QA_REPO;assert.ok(repo,'Fixture directory required');
  const project=await invoke('import_project_manifest',{dirPath:repo});report.projectId=project.id;report.projectName=project.name;
  const empty=await invoke('get_project_connection',{projectId:project.id});assert.equal(empty.sourceCount,0);assert.equal(empty.contract.state,'REGISTERED');assert.equal(empty.pendingCommands,0);assert.equal(empty.activeCommands,0);
  await assert.rejects(invoke('get_project_connection',{projectId:project.id,execute:true}),/VALIDATION/);
  await page.reload();await page.getByRole('button',{name:'Projetos',exact:true}).waitFor({timeout:60000});await choose(project.name);
  const card=page.getByRole('region',{name:'Conexão do Project',exact:true});await card.getByText(/0 pasta\(s\) cadastrada/).waitFor();
  await card.getByRole('button',{name:'Conectar ou gerenciar pasta',exact:true}).click();
  const panel=page.getByRole('complementary',{name:'Conectar Project à memória',exact:true}),submit=panel.getByRole('button',{name:'Conectar pasta ao Project',exact:true});
  assert.equal(await panel.getByLabel('Pasta local do Project',{exact:true}).inputValue(),empty.contract.dirPath);
  assert.equal(await submit.isEnabled(),false);await panel.getByRole('checkbox',{name:/Autorizo descobrir/}).check();await submit.click();
  await panel.getByText('Pasta conectada. A indexação é local e o progresso aparece abaixo.',{exact:true}).waitFor({timeout:30000});
  let snapshot;for(let n=0;n<120;n++){snapshot=await invoke('get_project_connection',{projectId:project.id});if(snapshot.coverage?.indexedDocuments>0)break;await page.waitForTimeout(500);}
  assert.equal(snapshot.sourceCount,1);assert.equal(snapshot.readableSourceCount,1);assert.ok(snapshot.coverage?.indexedDocuments>0);report.connected=snapshot;
  const hits=await invoke('workspace_request',{input:{action:'search',query:{text:'astralconnectionprobe',sourceIds:[],projectIds:[project.id],limit:10}}});assert.ok(hits.length>0);report.searchHits=hits.length;const secrets=await invoke('workspace_request',{input:{action:'search',query:{text:'EXCLUDED_QA_SENTINEL',sourceIds:[],projectIds:[project.id],limit:10}}});assert.equal(secrets.length,0);report.excludedSecretHits=secrets.length;
  assert.equal(existsSync(repo+'/marker.txt'),false);assert.equal(snapshot.activeCommands,0);assert.equal(snapshot.pendingCommands,0);
  await panel.getByRole('button',{name:'Fechar conexão do Project',exact:true}).click();await card.getByText(/1 pasta\(s\) cadastrada\(s\) · 1 com leitura autorizada/).waitFor();
  await page.screenshot({path:dir+'/connected.png',fullPage:true});await card.screenshot({path:dir+'/connection-card.png'});
  report.checks.push('Projects UI opens the existing folder-consent flow with the registered contract path','folder connection persists through IPC/SQLite and reaches text search without running commands','connection IPC rejects unknown arguments');
  await card.getByRole('button',{name:'Conectar ou gerenciar pasta',exact:true}).click();
  await panel.getByRole('button',{name:'Revogar acesso',exact:true}).click();await panel.getByRole('button',{name:'Confirmar revogação',exact:true}).click();
  for(let n=0;n<80;n++){snapshot=await invoke('get_project_connection',{projectId:project.id});if(snapshot.readableSourceCount===0)break;await page.waitForTimeout(250);}
  assert.equal(snapshot.sourceCount,1);assert.equal(snapshot.readableSourceCount,0);assert.equal(snapshot.coverage,null);report.revoked=snapshot;
  const denied=await invoke('workspace_request',{input:{action:'search',query:{text:'astralconnectionprobe',sourceIds:[],projectIds:[project.id],limit:10}}});assert.equal(denied.length,0);
  const latest=await invoke('get_project',{projectId:project.id});await invoke('set_project_status',{projectId:project.id,status:'PAUSED',expectedUpdatedAt:latest.updatedAt});
  await panel.getByRole('button',{name:'Fechar conexão do Project',exact:true}).click();await card.getByText('Project pausado. A execução de comandos está bloqueada.',{exact:true}).waitFor();report.checks.push('revocation removes readable coverage and search access without deleting the folder association');report.checks.push('project status changes update the connection panel without reloading the app');
 }else{
  const snapshot=await invoke('get_project_connection',{projectId:report.projectId});assert.equal(snapshot.projectStatus,'PAUSED');assert.equal(snapshot.sourceCount,1);assert.equal(snapshot.readableSourceCount,0);assert.equal(snapshot.contract.state,'REGISTERED');assert.equal(snapshot.activeCommands,0);report.reopened=snapshot;
  await choose(report.projectName);await page.getByText('Project pausado. A execução de comandos está bloqueada.',{exact:true}).waitFor();await page.screenshot({path:dir+'/reopened.png',fullPage:true});
  report.checks.push('native restart preserves project, contract, folder association and revoked access; paused state is shown in Projects');
 }
 assert.equal(errors.length,0,errors.join('; '));report.status='PASS';
}catch(e){report.status='FAIL';report.error=String(e.stack);process.exitCode=1;await page.screenshot({path:dir+'/failure.png',fullPage:true}).catch(()=>{});}
finally{report.phase=phase;report.pageErrors=errors;writeFileSync(file,JSON.stringify(report,null,2));console.log(JSON.stringify({status:report.status,phase,error:report.error,checks:report.checks}));await invoke('plugin:window|close',{label:'main'}).catch(()=>{});await browser.close();}
