import test from 'node:test';import assert from 'node:assert/strict';
import {classifyDrawBudget,validateCameraPair} from './frontend-completion-performance-report.mjs';
test('Draw budget distinguishes analysis from the human exception gate and rejects missing denominators',()=>{
 assert.equal(classifyDrawBudget(100,109).gate,'WITHIN');assert.equal(classifyDrawBudget(100,112).gate,'ANALYZE');assert.equal(classifyDrawBudget(100,116).gate,'VISUAL_EXCEPTION_REQUIRED');
 for(const pair of [[0,100],[NaN,100],[100,undefined],[-1,1]])assert.throws(()=>classifyDrawBudget(...pair));
});
test('Comparative budgets require the same real camera rather than attributing zoom changes to assets',()=>{
 const camera={eye:[2.3,3.7,5.3],target:[0,1,0]};
 assert.equal(validateCameraPair(camera,{eye:[2.30000001,3.7,5.3],target:[0,1,0]}),true);
 assert.throws(()=>validateCameraPair(camera,{eye:[3.1,4.55,7],target:[0,1,0]}),/Camera/);
 assert.throws(()=>validateCameraPair(camera,null),/Camera/);
});
