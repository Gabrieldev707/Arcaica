import {test} from 'node:test';import assert from 'node:assert/strict';
import {formState,RequestEpoch} from '../src/backend/productState.mjs';
test('save state acknowledges only backend success and keeps editable errors',()=>{assert.equal(formState('DIRTY','validate'),'VALIDATING');assert.equal(formState('VALIDATING','submit'),'SAVING');assert.equal(formState('SAVING','failure'),'ERROR');assert.equal(formState('ERROR','edit'),'DIRTY');assert.equal(formState('SAVING','success'),'SAVED');assert.throws(()=>formState('DIRTY','success'));});
test('late refresh response cannot replace newer state, including errors',()=>{const e=new RequestEpoch();const old=e.begin(),latest=e.begin();assert.equal(e.current(old),false);assert.equal(e.current(latest),true);});
