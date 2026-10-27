import test from 'node:test';import assert from 'node:assert/strict';
import {canOpenRecord} from '../src/nucleus/graph/recordAvailability.mjs';
test('documents without a bounded source reference have an explicit unavailable action',()=>{
 assert.equal(canOpenRecord({kind:'DOCUMENT'}),false);assert.equal(canOpenRecord({kind:'DOCUMENT',sourceRef:{documentId:'real'}}),true);assert.equal(canOpenRecord({kind:'PROJECT'}),true);
});
