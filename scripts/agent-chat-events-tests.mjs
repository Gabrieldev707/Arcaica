import assert from 'node:assert/strict';
import {test} from 'node:test';
import {applyChatNotice,emptyChatStream,reconcileChatStream} from '../src/agents/chatEvents.mjs';

const scope={agentId:'agent-a',conversationId:'conversation-a'};
const started={...scope,messageId:'message-a',requestId:'request-a',delta:null};

test('stream accepts only notices for the selected Agent and conversation',()=>{
 const initial=emptyChatStream();
 assert.deepEqual(applyChatNotice(initial,'arcadia://chat-started',{...started,agentId:'agent-b'},scope),initial);
 const active=applyChatNotice(initial,'arcadia://chat-started',started,scope);
 assert.equal(active.requestId,'request-a');
 assert.equal(applyChatNotice(active,'arcadia://chat-delta',{...started,requestId:'request-old',delta:'wrong'},scope),active);
 assert.equal(applyChatNotice(active,'arcadia://chat-delta',{...started,conversationId:'conversation-b',delta:'wrong'},scope),active);
 assert.equal(applyChatNotice(active,'arcadia://chat-delta',{...started,delta:'Olá'},scope).text,'Olá');
});

test('finished request closes stream and ignores late deltas',()=>{
 const active=applyChatNotice(emptyChatStream(),'arcadia://chat-started',started,scope);
 const finished=applyChatNotice(active,'arcadia://chat-finished',started,scope);
 assert.equal(finished.active,false);
 assert.equal(applyChatNotice(finished,'arcadia://chat-delta',{...started,delta:'late'},scope),finished);
});

test('rounds reset intermediate text and reject stale round deltas and cancelled starts',()=>{
 let state=applyChatNotice(emptyChatStream(),'arcadia://chat-started',started,scope);
 state=applyChatNotice(state,'arcadia://chat-round',{...started,round:1},scope);
 state=applyChatNotice(state,'arcadia://chat-delta',{...started,round:1,delta:'intermediate'},scope);
 state=applyChatNotice(state,'arcadia://chat-round',{...started,round:2},scope);assert.equal(state.text,'');
 assert.equal(applyChatNotice(state,'arcadia://chat-delta',{...started,round:1,delta:'old'},scope),state);
 const finished=applyChatNotice(state,'arcadia://chat-finished',started,scope);
 assert.equal(applyChatNotice(finished,'arcadia://chat-started',started,scope),finished);
});
test('returning to a pending conversation restores request binding without reviving a cancelled request',()=>{
 const view={turn:{...started,state:'WAITING'}};
 const restored=reconcileChatStream(emptyChatStream(),view,scope);assert.equal(restored.active,true);
 const resumed=applyChatNotice(restored,'arcadia://chat-delta',{...started,round:3,delta:'continued'},scope);assert.equal(resumed.text,'continued');
 const cancelled=applyChatNotice(resumed,'arcadia://chat-finished',started,scope);
 assert.equal(reconcileChatStream(cancelled,view,scope),cancelled);
 assert.equal(reconcileChatStream(emptyChatStream(),view,{...scope,agentId:'other'}).active,false);
});
test('authoritative terminal query clears an old stream after missed finish/start events',()=>{
 const active=applyChatNotice(emptyChatStream(),'arcadia://chat-started',started,scope);
 const newer={turn:{...started,requestId:'request-new',messageId:'message-new',state:'COMPLETE'}};
 const reconciled=reconcileChatStream(active,newer,scope);assert.equal(reconciled.active,false);assert.equal(reconciled.requestId,'request-new');
 assert.equal(applyChatNotice(reconciled,'arcadia://chat-started',started,scope),reconciled);
});
