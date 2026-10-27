import test from 'node:test';import assert from 'node:assert/strict';
import {createGraphQuery} from '../src/nucleus/graph/query.mjs';
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return {promise,resolve,reject}};
const query={depth:1,nodeLimit:200};
test('revocation invalidates an in-flight reply without republishing labels',async()=>{
 const d=deferred(),model=createGraphQuery(()=>d.promise);const pending=model.load(query);model.invalidate();d.resolve({nodes:[{title:'Private'}]});await pending;assert.equal(model.snapshot,undefined);
});
test('scope switch publishes only the latest response and errors clear data',async()=>{
 const a=deferred(),b=deferred();let calls=0;const model=createGraphQuery(()=>++calls===1?a.promise:b.promise);
 const first=model.load(query),second=model.load({...query,projectId:'other'});b.resolve({nodes:[{title:'New'}]});await second;a.resolve({nodes:[{title:'Old'}]});await first;assert.equal(model.snapshot.nodes[0].title,'New');
 model.dispose();await model.load(query);assert.equal(model.snapshot,undefined);assert.equal(calls,2);
});
test('failed request clears loading and never returns an old snapshot',async()=>{
 const model=createGraphQuery(async()=>{throw new Error('Unavailable')});await model.load(query);assert.equal(model.snapshot,undefined);assert.equal(model.getState().loading,false);assert.ok(model.getState().error);
});
test('a scope change hides the previous snapshot before the next effect runs',async()=>{
 const {stateForRequest}=await import('../src/nucleus/graph/query.mjs');const model=createGraphQuery(async()=>({nodes:[{title:'Project A'}]}));await model.load(query);
 assert.ok(stateForRequest(model.getState(),query).snapshot);assert.equal(stateForRequest(model.getState(),{...query,projectId:'B'}).snapshot,undefined);
});
test('initial graph load waits for every access-change listener',async()=>{
 const {prepareGraphWatch}=await import('../src/nucleus/graph/query.mjs');const a=deferred(),b=deferred();let loads=0,changes=0;const callbacks=[];
 const pending=prepareGraphWatch((channel,fn)=>{callbacks.push(fn);return channel==='a'?a.promise:b.promise},['a','b'],()=>changes++).then(stop=>{loads++;return stop});
 a.resolve(()=>{});await Promise.resolve();assert.equal(loads,0);callbacks[0]();assert.equal(changes,1);b.resolve(()=>{});const stop=await pending;assert.equal(loads,1);stop();
});
test('listener setup failure cleans registered listeners and publishes no data',async()=>{
 const {prepareGraphWatch}=await import('../src/nucleus/graph/query.mjs');let stopped=0;await assert.rejects(prepareGraphWatch(async channel=>{if(channel==='bad')throw Error('failed');return()=>stopped++},['good','bad'],()=>{}));assert.equal(stopped,1);
});
