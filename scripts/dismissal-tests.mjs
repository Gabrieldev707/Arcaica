import test from 'node:test';import assert from 'node:assert/strict';
import {DismissStack,closeSurfaceFrame} from '../src/usability/dismissalModel.mjs';
test('one dismissal closes the top layer, without dismissing the underlying surface',()=>{
 const stack=new DismissStack(),closed=[];stack.register({priority:0,close:()=>closed.push('page')});stack.register({priority:80,close:()=>closed.push('sheet')});stack.dismissTop();assert.deepEqual(closed,['sheet']);stack.dismissTop();assert.deepEqual(closed,['sheet','page']);assert.equal(stack.dismissTop(),false);
});
test('busy mutation owns Esc, and transient panels are mutually exclusive',()=>{
 const stack=new DismissStack(),closed=[];stack.register({priority:0,close:()=>closed.push('page')});const stop=stack.register({priority:80,canClose:()=>false,close:()=>closed.push('busy')});assert.equal(stack.dismissTop(),true);assert.deepEqual(closed,[]);stop();
 stack.register({priority:90,group:'TRANSIENT',close:()=>closed.push('companion')});stack.register({priority:100,group:'TRANSIENT',close:()=>closed.push('search')});assert.deepEqual(closed,['companion']);stack.dismissTop();assert.deepEqual(closed,['companion','search']);
});
test('closing a surface returns to the actual world context in one operation, rather than walking page history',()=>{
 const room={navigation:{page:'home',mode:'ROOM',roomId:'lab'},context:{surface:'ROOM',roomId:'lab',projectId:'p'}};
 const history=[{navigation:{page:'home',mode:'PANORAMA'},context:{surface:'PANORAMA'}},room,{navigation:{page:'agents',entityId:'a'}},{navigation:{page:'agents',entityId:'b'}},{navigation:{page:'settings'}}];
 const result=closeSurfaceFrame({navigation:{page:'notes'}},history);assert.deepEqual(result.frame,room);assert.equal(result.history.length,1);
 assert.deepEqual(closeSurfaceFrame(room,result.history).frame.navigation,{page:'home',mode:'PANORAMA'});
 assert.deepEqual(closeSurfaceFrame({navigation:{page:'notes'}},[]).frame.navigation,{page:'home',mode:'PANORAMA'});
});
