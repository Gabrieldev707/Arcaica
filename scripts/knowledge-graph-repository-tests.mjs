import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {randomUUID} from 'node:crypto';import {readFileSync,readdirSync,writeFileSync,mkdirSync} from 'node:fs';
const sql=readFileSync('src-tauri/src/repositories/knowledge_graph.rs','utf8').match(/c\.prepare\(r#"([\s\S]*?)"#\)/)[1];
const user='adca0000-0000-4000-8000-000000000001';
function fixture(){const c=new DatabaseSync(':memory:');c.exec('PRAGMA foreign_keys=ON');for(const f of readdirSync('src-tauri/migrations').filter(n=>n.endsWith('.sql')).sort())c.exec(readFileSync('src-tauri/migrations/'+f,'utf8'));return c}
test('repository SQL preserves the explicit Project origin of personal memory',()=>{
 const c=fixture(),project=randomUUID(),source=randomUUID(),doc=randomUUID(),rev=randomUUID(),memory=randomUUID();
 c.prepare("INSERT INTO projects(id,slug,name,status,created_at,updated_at) VALUES(?,'qa','QA','ACTIVE','now','now')").run(project);
 c.prepare("INSERT INTO workspace_sources(id,display_name,canonical_path,platform,volume,status,exclusion_policy_json,created_at,updated_at) VALUES(?,'QA','C:/synthetic','WINDOWS','C:','ENABLED','[]','now','now')").run(source);
 c.prepare("INSERT INTO indexed_documents(id,source_id,relative_path,state,observed_size,created_at,updated_at) VALUES(?,?,'decision.md','CURRENT',1,'now','now')").run(doc,source);
 c.prepare("INSERT INTO document_revisions VALUES(?,?,?,'text',1,'CURRENT',1,'now',1)").run(rev,doc,'a'.repeat(64));
 c.prepare("INSERT INTO personal_memories(id,kind,content,status,source,created_at,updated_at,created_by_subject_id) VALUES(?,'DECISION','Real relation','CONFIRMED','USER','now','now',?)").run(memory,user);
 c.prepare("INSERT INTO memory_evidence(id,personal_memory_id,document_id,revision_id,observed_hash,start_offset,end_offset,observed_at,origin) VALUES(?,?,?,?,?,0,1,'now',?)").run(randomUUID(),memory,doc,rev,'a'.repeat(64),'WORKSPACE_PROJECT:'+project);
 const rows=c.prepare(sql).all('[]',project,0,null,1,'',200);const row=rows.find(n=>n.id==='personal-memory:'+memory);assert.deepEqual(JSON.parse(row.projects),[project]);assert.deepEqual(c.prepare('PRAGMA foreign_key_check').all(),[]);c.close();
});
test('repository 1k/10k query remains bounded and reads no document body',()=>{
 const c=fixture(),source=randomUUID();c.prepare("INSERT INTO workspace_sources(id,display_name,canonical_path,platform,volume,status,exclusion_policy_json,created_at,updated_at) VALUES(?,'QA','C:/synthetic','WINDOWS','C:','ENABLED','[]','now','now')").run(source);
 const insert=c.prepare("INSERT INTO indexed_documents(id,source_id,relative_path,state,observed_size,created_at,updated_at) VALUES(?, ?,?,'CURRENT',1,'now','now')"),revision=c.prepare("INSERT INTO document_revisions VALUES(?,?,?,'text',1,'CURRENT',1,'now',1)");const stats=[];
 for(const [start,count] of [[0,1000],[1000,10000]]){c.exec('BEGIN');for(let i=start;i<count;i++){const id=randomUUID();insert.run(id,source,'file-'+i+'.md');revision.run(randomUUID(),id,'a'.repeat(64))}c.exec('COMMIT');
 const times=[];let rows;for(let i=0;i<20;i++){const at=performance.now();rows=c.prepare(sql).all(JSON.stringify([[source,null]]),null,0,source,1,'',499);times.push(performance.now()-at)}times.sort((a,b)=>a-b);assert.equal(rows.length,499);assert.ok(rows.every(r=>r.kind==='DOCUMENT'&&!('content' in r)));stats.push({documents:count,p50Ms:times[10],p95Ms:times[18],rows:rows.length,rowBytes:Buffer.byteLength(JSON.stringify(rows)),scope:'repository SQL on in-memory SQLite; not native service performance'});}
 assert.deepEqual(c.prepare('PRAGMA foreign_key_check').all(),[]);assert.equal(c.prepare('PRAGMA integrity_check').get().integrity_check,'ok');mkdirSync('review/nucleo-cortex-v1',{recursive:true});writeFileSync('review/nucleo-cortex-v1/repository-performance.json',JSON.stringify(stats,null,2));c.close();
});
