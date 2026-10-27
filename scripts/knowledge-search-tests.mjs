import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';
// Exercise the real route parser. Only the navigation sink is replaced.
const source=await readFile('src/memory/navigation.ts','utf8');
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replace(/import \{ actions \} from ['"][^'"]+['"];?/, 'const actions={openRecord:(...args)=>{globalThis.__memoryNavigation=args}};');
const {sourceFromRoute,openSource}=await import('data:text/javascript;base64,'+Buffer.from(compiled).toString('base64'));
const id='11111111-1111-4111-8111-111111111111';
const ref={sourceId:id,documentId:id,revisionId:id,hash:'a'.repeat(64),start:0,end:200,projectId:id,freshness:'STALE'};
test('source navigation preserves only the selected bounded reference and Project',()=>{
 openSource(ref);const [surface,route,project]=globalThis.__memoryNavigation;
 assert.equal(surface,'memory');assert.equal(project,id);assert.deepEqual(sourceFromRoute(route),ref);assert.ok(!route.includes('content'));
});
test('malformed stale routes cannot crash the source inspector',()=>{
 for(const invalid of [undefined,'source:', 'source:null','source:[]','source:{}','source:'+JSON.stringify({...ref,hash:1}),'source:'+JSON.stringify({...ref,start:-1}),'source:'+JSON.stringify({...ref,end:10000}),'source:'+JSON.stringify({...ref,projectId:'../x'}),'source:'+JSON.stringify({...ref,freshness:'FAKE'}),'source:'+'a'.repeat(2049)])assert.equal(sourceFromRoute(invalid),undefined);
});
