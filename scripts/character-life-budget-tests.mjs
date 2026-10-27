import test from 'node:test';import assert from 'node:assert/strict';
let report;try{report=await import('./character-life-performance-report.mjs');}catch{/* RED */}
test('Lab gate uses fixed 150 authority and conservative 172 target',()=>{
 assert.ok(report,'Character-life budget report missing');
 for(const [calls,safe,ideal]of [[150,true,true],[165,true,true],[172,true,false],[173,false,false],[194,false,false]]){
  const actual=report.classifyLabPerformance(calls);assert.equal(actual.safe,safe);assert.equal(actual.ideal,ideal);
  assert.ok(Math.abs(actual.delta-(calls-150)/150)<1e-12);
 }
 for(const calls of [NaN,Infinity,-1])assert.throws(()=>report.classifyLabPerformance(calls));
});
