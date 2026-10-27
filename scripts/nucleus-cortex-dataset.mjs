import {chromium} from '@playwright/test';import assert from 'node:assert/strict';import {mkdirSync,writeFileSync} from 'node:fs';import {resolve} from 'node:path';
const out='review/nucleo-cortex-v1',browser=await chromium.connectOverCDP('http://127.0.0.1:9357'),page=browser.contexts()[0].pages()[0];
const invoke=(command,args={})=>page.evaluate(({command,args})=>window.__TAURI_INTERNALS__.invoke(command,args),{command,args});
const ws=input=>invoke('workspace_request',{input}),km=input=>invoke('knowledge_request',{input});
try{
 assert.equal(await invoke('plugin:app|identifier'),'local.arcadia.cortexqa');
 const project=await invoke('create_project',{input:{name:'Cortex scale '+Date.now(),roomIds:[]}}),folder=resolve(out,'scale-source-'+project.id);mkdirSync(folder,{recursive:true});
 for(let i=0;i<420;i++)writeFileSync(folder+'/document-'+i+'.md','# Synthetic QA\nDocument '+i+' — bounded native graph validation.');
 const source=await ws({action:'register',input:{displayName:'Cortex scale synthetic',selectedPath:folder,projectIds:[project.id],capabilities:['workspace.index','workspace.read']}});
 const job=await ws({action:'start',sourceId:source.id});let complete=false;for(let i=0;i<200;i++){if((await ws({action:'jobs'})).some(j=>j.jobId===job.jobId&&j.state==='COMPLETE')){complete=true;break}await page.waitForTimeout(200)}assert.ok(complete);
 const indexed=await km({action:'graph',query:{projectId:project.id,focusId:'source:'+source.id,depth:2,nodeLimit:500}}),evidence=indexed.nodes.filter(n=>n.sourceRef).slice(0,12).map(n=>n.sourceRef);assert.equal(evidence.length,12);
 for(let i=0;i<40;i++)await km({action:'propose',kind:'DECISION',content:'Synthetic linked memory '+i,evidence});
 const query={projectId:project.id,depth:2,nodeLimit:500},snapshot=await km({action:'graph',query});assert.ok(snapshot.nodes.length<=500);assert.equal(snapshot.edges.length,1000);assert.ok(snapshot.meta.truncated);
 const nodeProject=await invoke('create_project',{input:{name:'Cortex node ceiling '+Date.now(),roomIds:[]}});
 for(let i=0;i<500;i++)await invoke('save_personal_note',{input:{title:'Node '+i,content:'Synthetic bounded renderer dataset',projectId:nodeProject.id}});
 const nodeQuery={projectId:nodeProject.id,depth:2,nodeLimit:500},nodeSnapshot=await km({action:'graph',query:nodeQuery});assert.equal(nodeSnapshot.nodes.length,500);
 writeFileSync(out+'/native-scale-fixture.json',JSON.stringify({identifier:'local.arcadia.cortexqa',project,source,query,nodeProject,nodeQuery,edgeCounts:{nodes:snapshot.nodes.length,edges:snapshot.edges.length},nodeCounts:{nodes:nodeSnapshot.nodes.length,edges:nodeSnapshot.edges.length},payloadBytes:Buffer.byteLength(JSON.stringify(snapshot))},null,2));console.log('Native node ceiling and edge ceiling fixtures prepared separately through authorized IPC');
}finally{await browser.close()}
