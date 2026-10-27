import test from 'node:test';import assert from 'node:assert/strict';
import {layoutGraph,ambientNetwork} from '../src/nucleus/graph/layout.mjs';
test('empty data invents no selectable entities',()=>{assert.deepEqual(layoutGraph({nodes:[],edges:[]}).selectableIds,[])});
test('identity layout is deterministic and edges never reference missing points',()=>{
 const nodes=[{id:'project:a',kind:'PROJECT'},{id:'document:b',kind:'DOCUMENT'}],edges=[{from:'project:a',to:'document:b'},{from:'project:a',to:'missing'}];
 const a=layoutGraph({nodes,edges}),b=layoutGraph({nodes:[...nodes].reverse(),edges});
 assert.deepEqual(a.positions,b.positions);assert.equal(a.links.length,1);assert.ok(Object.values(a.positions).flat().every(Number.isFinite));
 assert.equal(new Set(a.selectableIds).size,2);
});
test('ambient geometry is bounded and contains no entity identifiers',()=>{const a=ambientNetwork();assert.ok(a.positions.length<10000);assert.ok(a.segments.length<40000);assert.equal(a.selectableIds,undefined)});
test('project members form stable local clusters at the 500 node ceiling',()=>{
 const nodes=Array.from({length:500},(_,i)=>({id:'agent:'+i,kind:'AGENT',projectIds:['alpha']}));nodes[0]={id:'project:alpha',kind:'PROJECT',projectIds:['alpha']};
 const map=layoutGraph({nodes,edges:[]});assert.equal(map.selectableIds.length,500);const center=map.positions['project:alpha'];assert.ok(center);
 for(const p of Object.values(map.positions))assert.ok(Math.hypot(...p.map((v,i)=>v-center[i]))<.7);
});
test('ambient web tapers organically instead of filling rectangular corners',()=>{
 const {positions}=ambientNetwork();let outerCorners=0;
 for(let i=0;i<positions.length;i+=3){const [x,y,z]=positions.slice(i,i+3);assert.ok(Number.isFinite(x+y+z));if(Math.abs(x)>6&&Math.abs(y)>2.7)outerCorners++;}
 assert.equal(outerCorners,0,'outer tips taper; no rectangular corner population');
 const xs=Array.from(positions).filter((_,i)=>i%3===0);assert.ok(Math.max(...xs)>6&&Math.min(...xs)<-6,'keep an expansive silhouette');
});
