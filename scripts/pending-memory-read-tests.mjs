import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PendingMemoryReads} from '../src/backend/pendingMemoryReads.mjs';
test('pending original context survives view navigation and remains isolated by Agent',()=>{
 const cache=new PendingMemoryReads();const original={context:{agentId:'A',operationId:'operation-A',contextToken:'sealed-original'},request:{id:'approval-A'}};
 cache.remember('A',original);
 assert.strictEqual(cache.get('A','WAITING'),original);
 assert.equal(cache.get('B','WAITING'),undefined);
 assert.throws(()=>cache.remember('B',original));
 assert.strictEqual(cache.get('A','WAITING').context,original.context);
 cache.get('A','STOPPED');assert.equal(cache.get('A','WAITING'),undefined);
});
