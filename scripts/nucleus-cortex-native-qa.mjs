import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';
const out='review/nucleo-cortex-v1',phase=process.argv[2]||'first';
const browser=await chromium.connectOverCDP('http://127.0.0.1:9357');
const page=browser.contexts()[0].pages()[0],report={status:'RUNNING',phase,checks:[],scope:'isolated synthetic local.arcadia.cortexqa; no provider, personal scan or file-preview access'};
async function invoke(command,args={}){const result=await page.evaluate(({command,args})=>window.__TAURI_INTERNALS__.invoke(command,args).then(value=>({ok:true,value}),error=>({ok:false,error})),{command,args});if(!result.ok)throw Object.assign(Error(result.error?.message||'IPC failed'),result.error);return result.value}
const knowledge=input=>invoke('knowledge_request',{input}),workspace=input=>invoke('workspace_request',{input});
const graph=query=>knowledge({action:'graph',query:{depth:2,nodeLimit:200,...query}});
async function until(fn){for(let i=0;i<100;i++){if(await fn())return;await page.waitForTimeout(200)}throw Error('QA state not reached')}
async function command(text){await page.keyboard.press('Control+k');await page.getByLabel('Buscar na Arcádia',{exact:true}).fill(text);await page.getByRole('option').filter({hasText:text}).first().click()}
async function openList(){const list=page.locator('.cortex-picker');await list.waitFor();if(!await list.evaluate(element=>element.open))await list.locator('summary').click()}
try{
 // This guard precedes every mutation; never run this harness on the personal app.
 assert.equal(await invoke('plugin:app|identifier'),'local.arcadia.cortexqa');
 await until(async()=>(await invoke('backend_health')).status==='READY');
 if(phase==='first'){
  const stamp=Date.now(),project=await invoke('create_project',{input:{name:'Cortex Alpha '+stamp,roomIds:[]}}),other=await invoke('create_project',{input:{name:'Cortex Beta '+stamp,roomIds:[]}});
  const agent=await invoke('create_agent',{input:{name:'Cortex Agent '+stamp,role:'QA',projectId:project.id,withEmbodiment:true}});
  const note=await invoke('save_personal_note',{input:{title:'Cortex note '+stamp,content:'Synthetic context',projectId:project.id}});
  const folder=resolve(out,'source-'+project.id);mkdirSync(folder,{recursive:true});writeFileSync(folder+'/decision.md','Synthetic Cortex decision '+stamp);
  const source=await workspace({action:'register',input:{displayName:'Cortex shared QA',selectedPath:folder,projectIds:[project.id,other.id],capabilities:['workspace.read','workspace.index']}});
  const job=await workspace({action:'start',sourceId:source.id});await until(async()=>(await workspace({action:'jobs'})).some(j=>j.jobId===job.jobId&&j.state==='COMPLETE'));
  const subjectId='adca0000-0000-4000-8000-000000000001';
  await workspace({action:'grant',subjectId,sourceId:source.id,projectId:other.id,capability:'workspace.read',decision:'DENY'});
  const scoped=await graph({projectId:project.id});const document=scoped.nodes.find(n=>n.kind==='DOCUMENT');assert.ok(document?.sourceRef);assert.deepEqual(document.projectIds,[project.id]);assert.ok(scoped.nodes.some(n=>n.id==='note:'+note.id));
  const proposed=await knowledge({action:'propose',kind:'DECISION',content:'Cortex personal decision '+stamp,evidence:[document.sourceRef]});const memory=await knowledge({action:'confirm',id:proposed.id,expectedUpdatedAt:proposed.updatedAt});
  report.checks.push('real_IPC_Project_Agent_Note_shared_source_scope_and_memory');
  for(const query of [{nodeLimit:501},{depth:3},{projectId:'../invalid'},{subjectId:'other'},{cursor:'invalid'}])assert.ok(await graph(query).then(()=>false,()=>true));
  assert.ok(await knowledge({action:'graph',subjectId:'other',query:{depth:2,nodeLimit:200}}).then(()=>false,()=>true));report.checks.push('IPC_rejects_unknown_fields_subject_override_limits_and_invalid_ID');
  await command('Abrir Córtex');await page.getByTestId('cortex-scene').waitFor();assert.equal(await page.getByTestId('world-canvas').getAttribute('data-render-enabled'),'false');
  await page.locator('.cortex-picker summary').click();await page.locator('.cortex-picker button').filter({hasText:project.name}).click();
  const inspector=page.getByLabel('Registro selecionado');await inspector.getByRole('button',{name:'Explorar contexto',exact:true}).click();await until(async()=>await page.locator('.cortex-picker button').filter({hasText:agent.name}).count()>0);
  await openList();await page.locator('.cortex-picker button').filter({hasText:agent.name}).click();await page.keyboard.press('Escape');assert.equal(await inspector.count(),0);assert.ok(await page.getByTestId('nucleus-workspace').isVisible());report.checks.push('Project_drilldown_keyboard_selection_Esc_only_closes_inspector');
  await page.getByRole('button',{name:'Pulsação ativa',exact:true}).click();assert.equal(await page.getByTestId('cortex-scene').getAttribute('data-breathing'),'false');
  await page.emulateMedia({reducedMotion:'reduce'});await page.getByRole('button',{name:'Pulsação pausada',exact:true}).click();assert.equal(await page.getByTestId('cortex-scene').getAttribute('data-breathing'),'false');await page.emulateMedia({reducedMotion:'no-preference'});
  await page.getByRole('tab',{name:'Operação',exact:true}).click();assert.equal(await page.getByTestId('cortex-scene').count(),0);await page.getByRole('heading',{name:'Runtime local',exact:true}).waitFor();await page.getByRole('tab',{name:'Córtex',exact:true}).click();report.checks.push('pulse_pause_reduced_motion_and_Runtime_operation_tab');
  await page.getByLabel('Pesquisar no ecossistema',{exact:true}).fill(agent.name);await page.getByRole('button',{name:'Pesquisar contexto',exact:true}).click();await page.locator('.cortex-search-results button').filter({hasText:agent.name}).first().click();await page.getByTestId('nucleus-workspace').waitFor({state:'hidden'});report.checks.push('Cortex_search_reuses_GlobalSearch_record_navigation');
  await command('Abrir Córtex');await page.locator('.cortex-picker summary').click();await page.locator('.cortex-picker button').filter({hasText:project.name}).click();await inspector.getByRole('button',{name:'Explorar contexto',exact:true}).click();
  await until(async()=>await page.locator('.cortex-picker button').filter({hasText:'decision.md'}).count()>0);
  await openList();await page.locator('.cortex-picker button').filter({hasText:'decision.md'}).click();await inspector.getByRole('button',{name:'Abrir registro',exact:true}).click();await page.getByLabel('Trecho da fonte').locator('pre').waitFor();
  await workspace({action:'grant',subjectId,sourceId:source.id,projectId:project.id,capability:'workspace.read',decision:'ASK'});
  await until(async()=>await page.getByLabel('Trecho da fonte').locator('pre').count()===0);assert.ok(!(await graph({projectId:project.id})).nodes.some(n=>n.kind==='DOCUMENT'));
  await page.getByRole('button',{name:'Solicitar leitura aprovada',exact:true}).click();await page.getByRole('button',{name:'Aprovar esta leitura',exact:true}).click();await page.getByLabel('Trecho da fonte').locator('pre').waitFor();report.checks.push('source_inspector_revalidates_and_ASK_requires_approval');
  await workspace({action:'grant',subjectId,sourceId:source.id,projectId:project.id,capability:'workspace.read',decision:'ALLOW'});
  const latencies=[];for(let i=0;i<25;i++){const start=performance.now();await graph({projectId:project.id});latencies.push(performance.now()-start)}latencies.sort((a,b)=>a-b);report.performance={scope:'native IPC small synthetic dataset',p50Ms:latencies[12],p95Ms:latencies[23],payloadBytes:Buffer.byteLength(JSON.stringify(await graph({projectId:project.id})))};
  await invoke('start_agent',{agentId:agent.id});writeFileSync(out+'/native-fixture.json',JSON.stringify({project,other,agent,note,memory,source,document,folder},null,2));
 }else{
  const saved=JSON.parse(readFileSync(out+'/native-fixture.json','utf8'));
  const agent=await invoke('get_agent',{agentId:saved.agent.id});assert.equal(agent.runtimeState,'STOPPED');assert.equal(agent.presence,'OFFLINE');
  const snapshot=await graph({projectId:saved.project.id});assert.ok(snapshot.nodes.some(n=>n.id==='agent:'+saved.agent.id));assert.ok(snapshot.nodes.some(n=>n.id==='note:'+saved.note.id));assert.equal((await knowledge({action:'get',id:saved.memory.id})).status,'CONFIRMED');
  await workspace({action:'disable',id:saved.source.id,revision:saved.source.policyRevision});assert.ok(!(await graph({projectId:saved.project.id})).nodes.some(n=>n.kind==='SOURCE'||n.kind==='DOCUMENT'));
  await knowledge({action:'archive',id:saved.memory.id,expectedUpdatedAt:saved.memory.updatedAt});assert.ok(!(await graph({focusId:'personal:local'})).nodes.some(n=>n.id==='personal-memory:'+saved.memory.id));
  await invoke('set_project_status',{projectId:saved.other.id,status:'ARCHIVED',expectedUpdatedAt:saved.other.updatedAt});assert.ok(await graph({projectId:saved.other.id}).then(()=>false,()=>true));
  await command('Abrir Córtex');await page.getByTestId('cortex-scene').waitFor();report.checks.push('restart_UUID_memory_note_Runtime_recovery_disable_forget_archived_Project');
 }
 report.status='PASS';
}catch(error){report.status='FAIL';report.error=String(error?.message||error);throw error}
finally{writeFileSync(out+'/native-'+phase+'.json',JSON.stringify(report,null,2));await browser.close()}
