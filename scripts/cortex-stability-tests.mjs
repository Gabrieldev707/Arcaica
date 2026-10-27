import test from 'node:test';import assert from 'node:assert/strict';
import * as graph from '../src/nucleus/graph/query.mjs';
import * as layout from '../src/nucleus/graph/layout.mjs';
const request={depth:2,nodeLimit:200};
test('routine monitor and index hints refresh quietly while unknown access changes clear immediately',()=>{
 assert.equal(typeof graph.graphChangeMode,'function');
 for(const channel of ['arcadia://workspace-changed','arcadia://activity-created'])assert.equal(graph.graphChangeMode(channel,{entityId:'workspace-monitor'}),'REFRESH');
 assert.equal(graph.graphChangeMode('arcadia://index-status-changed',{}),'REFRESH');
 for(const payload of [{entityId:'workspace'},{entityId:'source-approval'},undefined,{entityId:'unknown'}])assert.equal(graph.graphChangeMode('arcadia://workspace-changed',payload),'INVALIDATE');
});
test('unchanged polling preserves snapshot identity and publishes no loading gap',async()=>{
 const data={revision:'r',nodes:[{id:'project:a'}],edges:[],meta:{}};const model=graph.createGraphQuery(async()=>structuredClone(data));await model.load(request);const first=model.snapshot;const snapshots=[];const stop=model.subscribe(()=>snapshots.push(model.snapshot));await model.refresh(request);assert.equal(model.snapshot,first);assert.ok(snapshots.every(s=>s===first));stop();
});
test('metadata revisions keep topology arrays stable without reusing revoked data',async()=>{
 let revision='one';const model=graph.createGraphQuery(async()=>({revision,nodes:[{id:'project:a'}],edges:[],meta:{}}));await model.load(request);const first=model.snapshot;revision='two';await model.refresh(request);assert.equal(model.snapshot.revision,'two');assert.equal(model.snapshot.nodes,first.nodes);model.invalidate();assert.equal(model.snapshot,undefined);
});
test('layout topology ignores progress and labels but changes for actual network membership',()=>{
 assert.equal(typeof layout.graphTopology,'function');const a={nodes:[{id:'project:a',kind:'PROJECT',projectIds:['a'],title:'A',indexCoverage:{state:'INDEXING'}}],edges:[]};const b=structuredClone(a);b.nodes[0].title='Updated';b.nodes[0].indexCoverage.state='UPDATED';assert.equal(layout.graphTopology(a),layout.graphTopology(b));b.nodes.push({id:'document:d',kind:'DOCUMENT',projectIds:['a']});assert.notEqual(layout.graphTopology(a),layout.graphTopology(b));
});
