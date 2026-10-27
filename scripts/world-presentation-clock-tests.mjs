import test from 'node:test';import assert from 'node:assert/strict';
import {presentationClock} from '../src/world/presentationClock.mjs';
test('pausing world presentation excludes the hidden interval and resumes the last frame',()=>{
 const clock=presentationClock();clock.record(17.4);clock.pause();clock.record(600);assert.equal(clock.resume(),17.4);clock.record(17.5);clock.pause();assert.equal(clock.resume(),17.5);
});
