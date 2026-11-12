import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {join} from 'node:path';
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs';
const reopen=process.argv.includes('--reopen'),dir='review/project-loop';mkdirSync(dir,{recursive:true});
const report=reopen?JSON.parse(readFileSync(dir+'/native.json','utf8')):{at:new Date().toISOString(),checks:[]};
const browser=await chromium.connectOverCDP(process.env.ARCADIA_QA_CDP||'http://127.0.0.1:9366'),page=browser.contexts()[0].pages()[0],errors=[];
page.on('pageerror',e=>errors.push(e.message));
const api=(command,args={})=>page.evaluate(async({command,args})=>{try{return await window.__TAURI_INTERNALS__.invoke(command,args);}catch(e){throw Error(JSON.stringify(e));}},{command,args});
const delay=ms=>new Promise(r=>setTimeout(r,ms));let server,hold=false;const held=new Set(),sockets=new Set();
async function choose(id){const p=await api('get_project',{projectId:id});await page.getByRole('button',{name:'Projetos',exact:true}).click();await page.locator('.record-list button').filter({has:page.getByText(p.name,{exact:true})}).click();await page.getByRole('heading',{name:p.name,exact:true}).waitFor();await page.waitForFunction(id=>{const a=document.querySelectorAll('.project-connection'),b=document.querySelectorAll('.project-execution');return a.length===1&&b.length===1&&a[0].dataset.projectId===id&&b[0].dataset.projectId===id},id);const ratio=await page.locator('.project-editor').evaluate(node=>node.getBoundingClientRect().width/node.closest('.content-panel').clientWidth);assert.ok(ratio>.85,'Project editor must use available panel width');}
const card=()=>page.getByRole('region',{name:'Conexão do Project',exact:true});const execution=()=>page.getByRole('region',{name:'Execução do Project',exact:true});
const memory=()=>page.getByRole('complementary',{name:'Conectar Project à memória',exact:true});
async function connection(id,predicate){for(let n=0;n<120;n++){const value=await api('get_project_connection',{projectId:id});if(predicate(value))return value;await delay(250);}throw Error('Connection state timed out');}
async function run(id,predicate){for(let n=0;n<120;n++){const value=await api('get_project_command_run',{projectId:report.a,runId:id});if(predicate(value))return value;await delay(200);}throw Error('Run state timed out: '+id);}
async function request(key){await execution().getByRole('button',{name:'Pedir '+key,exact:true}).click();await execution().getByRole('group',{name:'Aprovar '+key,exact:true}).waitFor();const snapshot=await api('get_project_execution',{projectId:report.a,cursor:null});const row=snapshot.openRuns.find(r=>r.commandKey===key&&r.status==='PENDING_APPROVAL');assert.ok(row);return row.id;}
async function approve(){await execution().getByRole('button',{name:'Aprovar e rodar',exact:true}).click();}
async function search(id){return api('workspace_request',{input:{action:'search',query:{text:'astralconnectionprobe',sourceIds:[],projectIds:[id],limit:10}}});}
async function connect(id,path){await choose(id);await card().getByRole('button',{name:'Conectar ou gerenciar pasta',exact:true}).click();await memory().getByLabel('Pasta local do Project',{exact:true}).fill(path);const submit=memory().getByRole('button',{name:'Conectar pasta ao Project',exact:true});assert.equal(await submit.isEnabled(),false);await memory().getByRole('checkbox',{name:/Autorizo descobrir/}).check();await submit.click();await connection(id,v=>v.sourceCount===1&&v.readableSourceCount===1);await memory().getByRole('button',{name:'Fechar conexão do Project',exact:true}).click();}
try{
 await page.waitForFunction(()=>!!window.__TAURI_INTERNALS__,null,{timeout:60000});assert.equal(await api('plugin:app|identifier'),'local.arcadia.masterloopqa');
 for(let n=0;n<120;n++){if((await api('backend_health')).status==='READY')break;await delay(250);}assert.equal((await api('backend_health')).status,'READY');
 if(!reopen){
  const repo=process.env.ARCADIA_PROJECT_QA_REPO;assert.ok(repo?.includes('project-connection-fixture-'));report.repo=repo;
  server=createServer((_req,res)=>{if(hold){held.add(res);res.on('close',()=>held.delete(res));}else res.end('ok');});server.on('connection',socket=>{sockets.add(socket);socket.on('close',()=>sockets.delete(socket));});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const manifest=JSON.parse(readFileSync(repo+'/.arcadia/project.json','utf8'));manifest.name+=' loop A';manifest.health={url:`http://127.0.0.1:${server.address().port}/health`};
  manifest.commands={success:'echo projectloopexecuted & echo approved > approved.marker',deny:'echo forbidden > denied.marker',fail:'cmd /d /c exit 7',long:'python -u -c "import os,time;print(\'RUNPID:\'+str(os.getpid()),flush=True);time.sleep(60)"',change:'echo original > changed.marker'};
  writeFileSync(repo+'/.arcadia/project.json',JSON.stringify(manifest));report.a=(await api('import_project_manifest',{dirPath:repo})).id;report.b=(await api('create_project',{input:{name:manifest.name+' shared B',roomIds:[]}})).id;
  if(process.env.ARCADIA_QA_LIVE_PUBLIC==='1'){
   const binding=await api('bind_project_github',{projectId:report.b,owner:'octocat',repo:'Hello-World'});report.liveBinding=binding.id;
   const receipt=await api('sync_project_github',{bindingId:binding.id});assert.ok(receipt.count>0);report.liveGithubCount=receipt.count;
   assert.ok((await api('list_project_github_items',{projectId:report.b,bindingId:binding.id})).length>0);
   await assert.rejects(api('list_project_github_items',{projectId:report.a,bindingId:binding.id}),/NOT_FOUND/);
   const catalog=await api('list_connection_catalog');if(catalog[0]?.status==='NOT_CONFIGURED')await assert.rejects(api('begin_google_calendar_connection'),/OAUTH_CLIENT_NOT_CONFIGURED/);
   report.checks.push('real GitHub via native IPC persists public items only in its Project; unconfigured Google reports configuration requirement');
  }
  await page.reload();await page.getByRole('button',{name:'Projetos',exact:true}).waitFor({timeout:60000});await connect(report.a,repo);
  const stale=(await api('monitoring_request',{input:{action:'projectMemory',projectId:report.a}})).sources[0].source;
  await connect(report.b,repo);await connection(report.b,v=>v.coverage?.indexedDocuments>0);const oldA=(await search(report.a))[0],oldB=(await search(report.b))[0];assert.ok(oldA&&oldB);
  await assert.rejects(api('monitoring_request',{input:{action:'detachProjectSource',projectId:report.a,sourceId:stale.id,expectedUpdatedAt:stale.updatedAt,expectedPolicyRevision:stale.policyRevision}}),/CONFLICT/);
  await choose(report.a);await card().getByRole('button',{name:'Conectar ou gerenciar pasta',exact:true}).click();await memory().getByRole('button',{name:'Desvincular deste Project',exact:true}).click();await memory().getByRole('button',{name:'Confirmar desvinculação',exact:true}).click();await connection(report.a,v=>v.sourceCount===0);await memory().getByRole('button',{name:'Fechar conexão do Project',exact:true}).click();
  assert.equal((await search(report.a)).length,0);assert.equal((await search(report.b)).length,1);await assert.rejects(api('workspace_request',{input:{action:'read',reference:oldA.source}}),/PERMISSION_DENIED/);assert.ok((await api('workspace_request',{input:{action:'read',reference:oldB.source}})).content.includes('astralconnectionprobe'));report.shared=await api('get_project_connection',{projectId:report.b});assert.equal(report.shared.readableSourceCount,1);
  report.checks.push('UI detaches only A; B keeps index, authorized search and cached reference; stale detach is refused');
  await delay(350);
  const fixtureDb=new DatabaseSync(join(process.env.ARCADIA_QA_DATA_DIR,'arcadia.db'));fixtureDb.exec('PRAGMA busy_timeout=5000');
  try{
   // Change only an isolated fixture behind the UI, so event scope is observable without replacing Tauri internals.
   fixtureDb.prepare("UPDATE projects SET status='PAUSED' WHERE id=?").run(report.a);
   for(let n=0;n<25;n++){
    await api('plugin:event|emit',{event:'arcadia://project-command-changed',payload:{projectId:report.b,runId:'foreign-qa-event'}});
    await api('plugin:event|emit',{event:'arcadia://project-changed',payload:{entityId:report.b,eventId:'foreign-project-event-'+n}});
   }
   await delay(350);assert.equal(await execution().getByText(/novos comandos estão bloqueados/).count(),0,'Foreign Project events refreshed selected execution');
   assert.equal(await card().getByText('Project pausado. A execução de comandos está bloqueada.',{exact:true}).count(),0,'Foreign Project events refreshed selected connection');
   await api('plugin:event|emit',{event:'arcadia://index-status-changed',payload:{entityId:'workspace-monitor'}});
   await card().getByText('Project pausado. A execução de comandos está bloqueada.',{exact:true}).waitFor();
   assert.equal(await execution().getByText(/novos comandos estão bloqueados/).count(),0,'Index event refreshed unrelated execution');
   await api('plugin:event|emit',{event:'arcadia://project-changed',payload:{entityId:report.a,eventId:'selected-project-event'}});
   await execution().getByText(/novos comandos estão bloqueados/).waitFor();report.checks.push('50 foreign command/project events do not refresh selected panels; shared index event refreshes connection; matching entityId refreshes execution');
  }finally{
   fixtureDb.prepare("UPDATE projects SET status='ACTIVE' WHERE id=?").run(report.a);fixtureDb.close();
   await api('plugin:event|emit',{event:'arcadia://project-command-changed',payload:{projectId:report.a,runId:'restored-qa-event'}});
  }
  await execution().getByText(/novos comandos estão bloqueados/).waitFor({state:'hidden'});
  // Keep an actual HTTP probe pending and verify another IPC read completes while it is pending.
  hold=true;const probes=[];for(let n=0;n<40&&!held.size;n++){probes.push(api('check_project_health').then(value=>({value}),error=>({error:String(error)})));await delay(100);}assert.ok(held.size,'Expected a held health probe');const started=performance.now();await api('get_project_connection',{projectId:report.b});report.healthReadMs=performance.now()-started;assert.ok(held.size,'Database read waited for the health timeout');hold=false;for(const res of held)res.end('ok');const observed=await Promise.all(probes);assert.ok(observed.every(p=>!p.error),JSON.stringify(observed));report.checks.push('real held localhost health probe does not block project IPC reads');
  await choose(report.a);const denied=await request('deny');assert.equal(existsSync(repo+'/denied.marker'),false);await execution().getByRole('button',{name:'Negar pedido',exact:true}).click();await run(denied,r=>r.status==='DENIED');assert.equal(existsSync(repo+'/denied.marker'),false);
  const success=await request('success');report.success=success;assert.equal(existsSync(repo+'/approved.marker'),false);await approve();const result=await run(success,r=>r.status==='SUCCEEDED');assert.equal(result.exitCode,0);assert.ok(existsSync(repo+'/approved.marker'));await execution().getByLabel('Saída do comando',{exact:true}).filter({hasText:'projectloopexecuted'}).waitFor();
  await assert.rejects(api('get_project_command_run',{projectId:report.b,runId:success}),/NOT_FOUND/);const snap=await api('get_project_execution',{projectId:report.a,cursor:null});assert.equal(JSON.stringify(snap).includes('outputTail'),false);
  const failed=await request('fail');await approve();assert.equal((await run(failed,r=>r.status==='FAILED')).exitCode,7);
  const stopped=await request('long');await approve();await run(stopped,r=>r.status==='RUNNING');await execution().getByRole('button',{name:'Parar execução',exact:true}).click();await run(stopped,r=>r.status==='CANCELLED');
  const changed=await request('change');manifest.commands.change='echo changed > changed.marker';writeFileSync(repo+'/.arcadia/project.json',JSON.stringify(manifest));await approve();await execution().getByRole('alert').filter({hasText:'O contrato mudou.'}).waitFor();assert.equal(existsSync(repo+'/changed.marker'),false);assert.equal((await run(changed,r=>r.status==='PENDING_APPROVAL')).status,'PENDING_APPROVAL');await execution().getByRole('button',{name:'Negar pedido',exact:true}).click();await run(changed,r=>r.status==='DENIED');
  let project=await api('get_project',{projectId:report.a});await api('set_project_status',{projectId:report.a,status:'PAUSED',expectedUpdatedAt:project.updatedAt});await execution().getByText(/novos comandos estão bloqueados/).waitFor();assert.equal(await execution().getByRole('button',{name:'Pedir success',exact:true}).isEnabled(),false);await assert.rejects(api('request_project_command',{projectId:report.a,commandKey:'success'}),/NOT_FOUND/);project=await api('get_project',{projectId:report.a});await api('set_project_status',{projectId:report.a,status:'ACTIVE',expectedUpdatedAt:project.updatedAt});
  report.checks.push('request/review/deny/approve/result/output/failure/stop are Project-scoped; changed contract and paused project cannot execute');await page.screenshot({path:dir+'/execution.png',fullPage:true});
  report.interrupted=await request('long');await approve();const live=await run(report.interrupted,r=>r.status==='RUNNING'&&r.outputTail.includes('RUNPID:'));report.childPid=Number(live.outputTail.match(/RUNPID:(\d+)/)[1]);report.pending=await request('deny');
 }else{
  if(report.liveBinding){
   assert.ok((await api('list_project_github_items',{projectId:report.b,bindingId:report.liveBinding})).length>0);
   await api('disable_project_github',{projectId:report.b,bindingId:report.liveBinding});
   assert.equal((await api('list_project_github_items',{projectId:report.b,bindingId:report.liveBinding})).length,0);
   await assert.rejects(api('sync_project_github',{bindingId:report.liveBinding}),/INVALID_STATE/);
   report.checks.push('real GitHub cache survives restart and local revocation prevents a new sync');
  }
  const interrupted=await run(report.interrupted,r=>r.status==='INTERRUPTED');assert.equal(interrupted.status,'INTERRUPTED');assert.equal((await run(report.pending,r=>r.status==='PENDING_APPROVAL')).status,'PENDING_APPROVAL');
  let childAlive=true;for(let n=0;n<50;n++){try{process.kill(report.childPid,0);}catch{childAlive=false;break;}await delay(100);}assert.equal(childAlive,false,'owned child survived host exit');assert.equal(existsSync(report.repo+'/denied.marker'),false);
  assert.equal((await api('get_project_connection',{projectId:report.a})).sourceCount,0);assert.equal((await api('get_project_connection',{projectId:report.b})).readableSourceCount,1);assert.equal((await search(report.b)).length,1);
  await choose(report.a);await execution().locator(`[data-run-id="${report.interrupted}"]`).click();await execution().getByText(/A execução foi interrompida/).waitFor();await page.screenshot({path:dir+'/reopened.png',fullPage:true});
  await execution().locator(`[data-run-id="${report.pending}"]`).click();await execution().getByRole('button',{name:'Negar pedido',exact:true}).click();await run(report.pending,r=>r.status==='DENIED');
  for(let n=0;n<21;n++){const r=await api('request_project_command',{projectId:report.a,commandKey:'fail'});await api('resolve_project_command',{runId:r.id,approve:false});}
  const newest=(await api('get_project_execution',{projectId:report.a,cursor:null})).history[0].id;await page.waitForFunction(id=>document.querySelector('.project-execution [aria-label="Histórico de comandos"] button')?.dataset.runId===id,newest);const beforeIds=await execution().getByLabel('Histórico de comandos',{exact:true}).locator('button').evaluateAll(nodes=>nodes.map(n=>n.dataset.runId));await execution().getByRole('button',{name:'Mais antigos',exact:true}).click();await page.waitForFunction(ids=>{const first=document.querySelector('.project-execution [aria-label="Histórico de comandos"] button');return first&&!ids.includes(first.dataset.runId)&&[...document.querySelectorAll('.project-execution button')].some(b=>b.textContent==='Mais recentes'&&!b.disabled)},beforeIds);const afterIds=await execution().getByLabel('Histórico de comandos',{exact:true}).locator('button').evaluateAll(nodes=>nodes.map(n=>n.dataset.runId));assert.equal(beforeIds.length,20);assert.equal(afterIds.length,8);assert.equal(await execution().getByLabel('Histórico de comandos',{exact:true}).locator('button').evaluateAll(nodes=>nodes.every(n=>n.scrollHeight<=n.clientHeight+2)),true,'History row content must fit without overlap');assert.ok(afterIds.every(id=>!beforeIds.includes(id)));
  report.checks.push('restart kills owned child, marks interrupted execution, preserves pending approval without auto-run and keeps A/B source isolation','history UI loads older pages while queue remains separate');
 }
 assert.equal(errors.length,0,errors.join('; '));report.status='PASS';
}catch(e){report.status='FAIL';report.error=String(e.stack);process.exitCode=1;await page.screenshot({path:dir+'/failure.png',fullPage:true}).catch(()=>{});}
finally{for(const res of held)res.end();for(const socket of sockets)socket.destroy();if(server)server.close();report.phase=reopen?'reopen':'connect';report.pageErrors=errors;writeFileSync(dir+'/native.json',JSON.stringify(report,null,2));console.log(JSON.stringify({status:report.status,phase:report.phase,error:report.error,checks:report.checks,healthReadMs:report.healthReadMs}));await api('plugin:window|close',{label:'main'}).catch(()=>{});await browser.close();}
