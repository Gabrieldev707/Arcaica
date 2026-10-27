import {test} from 'node:test';import assert from 'node:assert/strict';
import {worldActors,ActorRegistry} from '../src/world/embodimentProjection.mjs';
test('real identity without body or room is retained but not mounted; duplicates rejected',()=>{
 const a={id:'a',roomId:'lab',embodimentEnabled:true,actorKey:'agent:a'},b={id:'b',roomId:'lab',embodimentEnabled:true,actorKey:'agent:b'};
 assert.deepEqual(worldActors([a,b,a,{id:'nobody',roomId:'lab'},{id:'noroom',embodimentEnabled:true},{id:'archived',roomId:'lab',embodimentEnabled:true,status:'ARCHIVED'}],true).map(a=>a.id),['a','b']);
 const r=new ActorRegistry();assert.equal(r.claim('a','first'),true);assert.equal(r.claim('a','second'),false);r.release('a','second');assert.equal(r.claim('a','second'),false);r.release('a','first');assert.equal(r.claim('a','second'),true);
});
test('mock development bodies are explicit and unaffected',()=>{assert.equal(worldActors([{id:'dev',roomId:'lab'}],false).length,1);});
