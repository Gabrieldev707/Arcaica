import test from 'node:test';import assert from 'node:assert/strict';import{projectSourceView,connectionError}from'../src/memory/projectMemoryView.mjs';
const base={source:{status:'ENABLED'},canRead:true,canIndex:true,monitor:{enabled:true,state:'UPDATED'},job:{state:'COMPLETE'},coverage:{state:'UPDATED'}};
test('source controls follow backend state and explicit pause/cancel require deliberate resume',()=>{
 assert.deepEqual(projectSourceView(base).actions,['check','pause','revoke']);
 assert.deepEqual(projectSourceView({...base,monitor:{enabled:false,state:'PAUSED'},job:{state:'PAUSED'}}).actions,['resume','revoke']);
 assert.deepEqual(projectSourceView({...base,job:{state:'RUNNING'},coverage:{state:'INDEXING'}}).actions,['pause','cancel','revoke']);
 assert.deepEqual(projectSourceView({...base,monitor:{enabled:false,state:'PAUSED'},job:{state:'CANCELLED'}}).actions,['retry','revoke']);
 assert.deepEqual(projectSourceView({...base,monitor:{enabled:true,state:'PARTIAL'},job:{state:'FAILED'}}).actions,['retry','pause','revoke']);
 assert.deepEqual(projectSourceView({...base,monitor:null,job:null}).actions,['watch','revoke']);
 assert.deepEqual(projectSourceView({...base,monitor:{enabled:true,state:'PARTIAL'},job:{state:'PAUSED',lastErrorCode:'SOURCE_UNAVAILABLE_OR_LIMIT'}}).actions,['resume','pause','revoke']);
});
test('revoked or denied sources never offer read/index controls',()=>{assert.deepEqual(projectSourceView({...base,source:{status:'DISABLED'}}).actions,[]);assert.deepEqual(projectSourceView({...base,canIndex:false}).actions,['revoke']);assert.equal(projectSourceView({...base,canRead:false}).label,'Leitura não autorizada')});
test('unavailable and partial coverage are actionable and never called fully connected',()=>{assert.equal(projectSourceView({...base,coverage:{state:'PARTIAL'}}).label,'Cobertura parcial');assert.equal(projectSourceView({...base,monitor:{enabled:true,state:'UNAVAILABLE'},coverage:{state:'UNAVAILABLE'}}).label,'Pasta indisponível');assert.match(connectionError('SOURCE_CHANGED'),/identidade|substituída/);assert.match(connectionError('PERMISSION_DENIED'),/permiss/);assert.match(connectionError('CONFLICT'),/acompanhamento|16/)});
