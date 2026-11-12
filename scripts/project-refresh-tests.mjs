import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRefreshQueue,projectEventApplies} from '../src/backend/projectRefresh.mjs';
const deferred=()=>{let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return {promise,resolve,reject};};

test('a burst during a slow read performs one trailing read with the latest data and no concurrent IPC',async()=>{
 const first=deferred();let reads=0,inFlight=0,maxInFlight=0,stored=1,view;
 const queue=createRefreshQueue(async()=>{reads++;inFlight++;maxInFlight=Math.max(maxInFlight,inFlight);const snapshot=stored;if(reads===1)await first.promise;view=snapshot;inFlight--;});
 const complete=queue.refresh();await Promise.resolve();assert.equal(reads,1);
 stored=2;const burst=Array.from({length:100},()=>queue.refresh());
 assert.equal(reads,1);first.resolve();await Promise.all([complete,...burst]);
 assert.equal(reads,2);assert.equal(view,2);assert.equal(maxInFlight,1);
});

test('synchronous notifications share a read and failures cannot wedge the next refresh',async()=>{
 let calls=0;const queue=createRefreshQueue(async()=>{if(++calls===1)throw Error('offline');});
 const a=queue.refresh(),b=queue.refresh();assert.equal(a,b);await assert.rejects(a,/offline/);
 await queue.refresh();assert.equal(calls,2);
});

test('a notification arriving between the drain and its promise cleanup is retained',async()=>{
 let calls=0;const queue=createRefreshQueue(async()=>{
  if(++calls===1)queueMicrotask(()=>queueMicrotask(()=>void queue.refresh()));
 });
 await queue.refresh();assert.equal(calls,2);
});

test('an update queued during a failed read still runs before callers settle',async()=>{
 const first=deferred();let calls=0;
 const queue=createRefreshQueue(async()=>{if(++calls===1)await first.promise;});
 const a=queue.refresh();await Promise.resolve();const b=queue.refresh();first.reject(Error('read failed'));
 await assert.rejects(a,/read failed/);await assert.rejects(b,/read failed/);assert.equal(calls,2);
});

test('disposing a panel cancels queued work and ignores later notifications',async()=>{
 const first=deferred();let calls=0;const queue=createRefreshQueue(async()=>{calls++;await first.promise;});
 const a=queue.refresh();await Promise.resolve();queue.refresh();queue.dispose();first.resolve();await a;await queue.refresh();assert.equal(calls,1);
 const unmounted=createRefreshQueue(async()=>{throw Error('must not run');});const pending=unmounted.refresh();unmounted.dispose();await pending;
});

test('both event payload contracts filter foreign Projects while shared workspace/index events refresh',()=>{
 for(const payload of [{projectId:'B'},{entityId:'B'}])assert.equal(projectEventApplies(payload,'A',true),false);
 for(const payload of [{projectId:'A'},{entityId:'A'},{entityId:'workspace-monitor'},null,undefined,{}])assert.equal(projectEventApplies(payload,'A',true),true);
 assert.equal(projectEventApplies({entityId:'source-123'},'A'),true);
 assert.equal(projectEventApplies({projectId:'B',entityId:'A'},'A',true),false);
});
