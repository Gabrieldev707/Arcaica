import test from 'node:test';import assert from 'node:assert/strict';
import {navigationSignal,searchGraphTarget} from '../src/nucleus/graph/networkView.mjs';
const graph={nodes:[{id:'project:a',kind:'PROJECT'},{id:'memory:b',kind:'MEMORY'},{id:'document:c',kind:'DOCUMENT'},{id:'project:z',kind:'PROJECT'}],edges:[{id:'ab',from:'project:a',to:'memory:b',state:'RECORDED'},{id:'bc',from:'memory:b',to:'document:c',state:'RECORDED'}]};
test('navigation follows actual graph edges; unrelated Projects get a halo, never an invented connection',()=>{
 assert.deepEqual(navigationSignal(graph,'project:a','document:c'),{ids:['project:a','memory:b','document:c'],edgeIds:['ab','bc']});
 assert.deepEqual(navigationSignal(graph,'project:a','project:z'),{ids:['project:z'],edgeIds:[]});
 assert.deepEqual(navigationSignal(graph,'project:a','missing'),{ids:[],edgeIds:[]});
 assert.deepEqual(navigationSignal({...graph,edges:graph.edges.map(e=>({...e,state:'HISTORICAL'}))},'project:a','document:c'),{ids:['document:c'],edgeIds:[]});
});
test('search targets use namespaced real identities and support a Project outside the current bounded cut',()=>{
 assert.equal(searchGraphTarget({id:'a',type:'PROJECT'},graph),'project:a');
 assert.equal(searchGraphTarget({id:'b',type:'MEMORY'},graph),'memory:b');
 assert.equal(searchGraphTarget({id:'c',type:'SOURCE'},graph),'document:c');
 assert.equal(searchGraphTarget({id:'new',type:'PROJECT'},graph),'project:new');
 assert.equal(searchGraphTarget({id:'missing',type:'MEMORY'},graph),undefined);
});
