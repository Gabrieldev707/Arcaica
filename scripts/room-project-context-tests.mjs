import test from 'node:test';
import assert from 'node:assert/strict';
import {loadLifeModules} from './character-life-test-loader.mjs';

const {projectRooms:{projectsOfRoom,projectOfRoom,roomOfProject},context:{roomContext},mappers:{mapBootstrap}}=await loadLifeModules([
 'src/core/projectRooms.ts','src/rooms/context.ts','src/backend/mappers.ts',
]);
const ROOM='room-2',OTHER_ROOM='room-1',A='project-a',B='project-b';
const timestamp='2026-11-03T12:00:00Z';
function nativeAgent(id,projectId,homeRoomId){return {id,name:id,role:'Local QA',projectId,homeRoomId,status:'ENABLED',runtimeState:'READY',presence:'IDLE',shellColor:'#eef3fa',accentColor:'#ffbd65',ledColor:'#ffbd65',finish:'SATIN',expressionPreset:'DEFAULT',variant:'CANONICAL',accessory:'NONE',createdAt:timestamp,updatedAt:timestamp};}
function nativeProject(id,roomIds,status='ACTIVE'){return {id,slug:id,name:id,status,roomIds,defaultRoomId:roomIds[0],createdAt:timestamp,updatedAt:timestamp};}
function nativeCore({shared=false}={}){
 const keys=['COMMAND','LAB','WORKSHOP','ACADEMY','STUDIO'];
 const rooms=keys.map(key=>({id:'native-'+key.toLowerCase(),key,displayName:key,enabled:true}));
 const agents=[nativeAgent('agent-a',A,'native-workshop'),nativeAgent('agent-b',B,shared?'native-workshop':'native-lab')];
 const projects=[nativeProject(A,['native-workshop']),nativeProject(B,[shared?'native-workshop':'native-lab'])];
 const worldAgents=agents.map(agent=>({agentId:agent.id,homeRoomId:agent.homeRoomId,currentRoomId:agent.homeRoomId,runtimeState:agent.runtimeState,presence:agent.presence,appearance:agent}));
 const core=mapBootstrap({schemaVersion:24,rooms,projects,agents,worldAgents,activities:[],agentOffset:0,projectOffset:0,hasMoreAgents:false,hasMoreProjects:false});
 return core;
}
function mission(id,projectIds,participantAgentIds=[],status='ACTIVE'){return {id,title:id,objective:id,status,projectIds,participantAgentIds,taskIds:[],contextIds:[],artifactIds:[],findingIds:[]};}
function task(id,missionId,status='WORKING'){return {id,missionId,objective:id,status,dependencyIds:[],contextIds:[],artifactIds:[]};}
function run(id,projectId,{roomId=ROOM,missionId,status='RUNNING',blockedReason}={}){
 return {id,missionId,taskIds:[],adapterId:'local-simulator',status,currentStep:0,grants:[],epoch:0,origin:'INTENT',pausedByEmergency:false,blockedReason,output:[],createdAt:timestamp,plan:{id:'plan-'+id,revision:1,title:id,kind:missionId?'MISSION':'QUICK_ACTION',projectIds:projectId?[projectId]:[],participantAgentIds:[],steps:[],estimatedTokens:0,status:'REVIEWED',intent:{id:'intent-'+id,kind:'ACT',text:id,projectId,contextRefs:roomId?['room:'+roomId]:[],capability:'context.read',executionAdapter:'local-simulator',createdAt:timestamp}}};
}
function permission(id,projectId,executionId,status='PENDING'){return {id,projectId,executionId,status,action:{id:'action-'+id,objective:id,capability:'context.read',effect:'READ',permission:'ASK',target:id,estimatedTokens:0},adapterId:'local-simulator',planRevision:1,scopeKey:id,createdAt:timestamp};}
function command(){return {planning:false,runs:[],permissions:[],scopeRules:{},events:[],artifacts:[],adapters:[],emergency:'CLEAR',budget:{unit:'SIMULATED_TOKENS',limit:0,used:0},backgroundDemo:'IDLE'};}
function room(core){return core.rooms.find(r=>r.id===ROOM);}
function addUnboundAgent(core,id='agent-free'){core.agents.push({...core.agents[0],id,name:id,projectId:undefined,roomId:ROOM,presence:'IDLE'});return id;}
function withDomain(core){
 core.goals=[{id:'goal-a',title:'Goal A',projectIds:[A],status:'ACTIVE',progressMode:'MANUAL',progress:0,missionIds:['mission-a']},{id:'goal-b',title:'Goal B',projectIds:[B],status:'ACTIVE',progressMode:'MANUAL',progress:0,missionIds:['mission-b']}];
 core.missions=[mission('mission-a',[A],['agent-a']),mission('mission-b',[B],['agent-b'])];
 core.tasks=[task('task-a','mission-a'),task('task-b','mission-b','BLOCKED')];
 core.findings=[{id:'finding-a',title:'Finding A',missionId:'mission-a',status:'DISCOVERED'},{id:'finding-b',title:'Finding B',missionId:'mission-b',status:'DISCOVERED'}];
 return core;
}
const sorted=values=>[...values].sort();

test('native bootstrap without Room.projectId resolves the Project.roomIds relation and project context',()=>{
 const core=withDomain(nativeCore()),r=room(core),state=command();
 assert.equal(Object.hasOwn(r,'projectId'),false,'fixture must use the real native mapper');
 assert.deepEqual(core.projects.find(p=>p.id===A).roomIds,[ROOM]);
 assert.deepEqual(projectsOfRoom(core,r).map(p=>p.id),[A]);assert.equal(projectOfRoom(core,r),A);assert.equal(roomOfProject(core,A)?.id,ROOM);
 const context=roomContext(core,state,ROOM);assert.equal(context.projectId,A);assert.deepEqual(context.projectIds,[A]);assert.deepEqual(context.agentIds,['agent-a']);assert.deepEqual(context.missionIds,['mission-a']);assert.deepEqual(context.taskIds,['task-a']);assert.deepEqual(context.findingIds,['finding-a']);assert.equal(context.goalId,'goal-a');
});
test('legacy Room.projectId remains supported and both relationship directions deduplicate the same project',()=>{
 const core=nativeCore(),r=room(core);r.projectId=A;core.projects.find(p=>p.id===A).roomIds=[];
 assert.equal(projectOfRoom(core,r),A);assert.equal(roomOfProject(core,A)?.id,ROOM);assert.deepEqual(projectsOfRoom(core,r).map(p=>p.id),[A]);
 core.projects.find(p=>p.id===A).roomIds=[ROOM];assert.deepEqual(projectsOfRoom(core,r).map(p=>p.id),[A]);
});
test('two projects in one native room require an explicit valid selection rather than picking the first',()=>{
 const core=nativeCore({shared:true}),r=room(core);assert.deepEqual(sorted(projectsOfRoom(core,r).map(p=>p.id)),[A,B]);assert.equal(projectOfRoom(core,r),undefined);
 assert.equal(projectOfRoom(core,r,A),A);assert.equal(projectOfRoom(core,r,B),B);
 core.projects.reverse();assert.equal(projectOfRoom(core,r),undefined,'array order cannot choose context');assert.equal(projectOfRoom(core,r,A),A);
 for(const selected of ['missing','',OTHER_ROOM])assert.equal(projectOfRoom(core,r,selected),undefined,'invalid explicit selection '+selected);
 const unique=nativeCore();assert.equal(projectOfRoom(unique,room(unique),'missing'),undefined,'invalid selection cannot fall back to the only project');
});
test('archived and stale legacy links cannot override active associations; paused projects remain readable',()=>{
 const core=nativeCore({shared:true}),r=room(core);r.projectId=B;core.projects.find(p=>p.id===B).status='ARCHIVED';
 assert.deepEqual(projectsOfRoom(core,r).map(p=>p.id),[A]);assert.equal(projectOfRoom(core,r),A);assert.equal(projectOfRoom(core,r,B),undefined);assert.equal(roomOfProject(core,B),undefined);
 core.projects.find(p=>p.id===A).status='PAUSED';assert.equal(projectOfRoom(core,r),A);assert.equal(roomOfProject(core,A)?.id,ROOM);assert.equal(roomContext(core,command(),ROOM).projectId,A);
 r.projectId='deleted-project';assert.deepEqual(projectsOfRoom(core,r).map(p=>p.id),[A]);assert.equal(roomOfProject(core,'deleted-project'),undefined);
});
test('missing or archived rooms do not expose a context or room/project relationship',()=>{
 const core=nativeCore(),state=command();assert.equal(roomContext(core,state,'missing'),undefined);room(core).archived=true;
 assert.equal(roomContext(core,state,ROOM),undefined);assert.deepEqual(projectsOfRoom(core,room(core)),[]);assert.equal(projectOfRoom(core,room(core)),undefined);assert.equal(roomOfProject(core,A),undefined);
});
test('ambiguous room without selection exposes only physically present unbound agents, without project missions or goals',()=>{
 const core=withDomain(nativeCore({shared:true})),state=command();const free=addUnboundAgent(core);state.runs=[run('a',A,{missionId:'mission-a'}),run('b',B,{missionId:'mission-b'})];state.permissions=[permission('pa',A,'a'),permission('pb',B,'b'),permission('orphan',undefined,'unknown')];
 const context=roomContext(core,state,ROOM);assert.equal(context.projectId,undefined);assert.deepEqual(sorted(context.projectIds),[A,B]);assert.deepEqual(context.agentIds,[free]);
 for(const field of ['missionIds','taskIds','findingIds','runIds','permissionIds','artifactIds'])assert.deepEqual(context[field],[],field);assert.equal(context.goalId,undefined);
});
test('room with no associated project keeps unbound presence and permits only explicitly room-bound unscoped runs',()=>{
 const core=withDomain(nativeCore()),state=command();for(const p of core.projects)p.roomIds=[];const free=addUnboundAgent(core);
 state.runs=[run('unscoped-here',undefined),run('unscoped-elsewhere',undefined,{roomId:OTHER_ROOM}),run('unscoped-no-room',undefined,{roomId:null}),run('project-here',A)];
 state.permissions=[permission('unscoped-allowed',undefined,'unscoped-here'),permission('foreign-room',undefined,'unscoped-elsewhere'),permission('orphan',undefined,'unknown'),permission('missing-execution',undefined,undefined),permission('project-request',A,'project-here')];
 const context=roomContext(core,state,ROOM);assert.deepEqual(context.projectIds,[]);assert.equal(context.projectId,undefined);assert.deepEqual(context.agentIds,[free]);assert.deepEqual(context.missionIds,[]);assert.deepEqual(context.runIds,['unscoped-here']);assert.deepEqual(context.permissionIds,['unscoped-allowed']);assert.equal(context.goalId,undefined);
});
test('explicit project selection isolates physical agents and their blocker status inside a shared room',()=>{
 const core=nativeCore({shared:true});addUnboundAgent(core);core.agents.find(a=>a.id==='agent-b').presence='BLOCKED';
 const a=roomContext(core,command(),ROOM,A),b=roomContext(core,command(),ROOM,B);assert.deepEqual(a.agentIds,['agent-a']);assert.deepEqual(b.agentIds,['agent-b']);assert.deepEqual(a.blockers,[]);assert.ok(b.blockers.some(text=>text.includes('agent-b')));
 assert.deepEqual(roomContext(core,command(),ROOM,'invalid').agentIds,['agent-free']);
});
test('native current-room projection determines physical presence rather than a stale home-room agent list',()=>{
 const core=nativeCore();const agent=core.agents.find(a=>a.id==='agent-a');agent.homeRoomId='native-lab';room(core).agentIds=[];
 assert.equal(agent.roomId,ROOM);assert.deepEqual(roomContext(core,command(),ROOM,A).agentIds,['agent-a']);
 agent.roomId=OTHER_ROOM;room(core).agentIds=['agent-a'];assert.deepEqual(roomContext(core,command(),ROOM,A).agentIds,[]);
});
test('missions require declared project scope and reject foreign participants while allowing an explicitly shared mission',()=>{
 const core=withDomain(nativeCore({shared:true}));core.missions.find(m=>m.id==='mission-b').participantAgentIds=['agent-a'];
 core.missions.push(mission('mission-shared',[A,B],['agent-a','agent-b']),mission('mission-archived',[A],['agent-a'],'ARCHIVED'));
 core.tasks.push(task('task-shared','mission-shared'),task('task-archived','mission-archived','FAILED'));
 const a=roomContext(core,command(),ROOM,A),b=roomContext(core,command(),ROOM,B);
 assert.deepEqual(sorted(a.missionIds),['mission-a','mission-shared']);assert.deepEqual(sorted(b.missionIds),['mission-b','mission-shared']);assert.deepEqual(sorted(a.taskIds),['task-a','task-shared']);assert.deepEqual(a.findingIds,['finding-a']);assert.equal(a.goalId,'goal-a');assert.equal(b.goalId,'goal-b');assert.deepEqual(a.blockers,[]);
});
test('run intent project is authoritative even when a foreign run reuses the selected room or mission identifiers',()=>{
 const core=withDomain(nativeCore({shared:true})),state=command();state.runs=[run('a-room',A),run('a-mission',A,{roomId:null,missionId:'mission-a'}),run('a-other-room',A,{roomId:OTHER_ROOM}),run('b-room',B),run('b-spoofed-mission',B,{missionId:'mission-a'}),run('unscoped-room',undefined),run('unscoped-mission',undefined,{roomId:null,missionId:'mission-a'})];
 state.runs.find(r=>r.id==='b-spoofed-mission').plan.projectIds=[A];
 assert.deepEqual(roomContext(core,state,ROOM,A).runIds,['a-room','a-mission']);assert.deepEqual(roomContext(core,state,ROOM,B).runIds,['b-room','b-spoofed-mission']);
});
test('missing projectId never matches another missing projectId; pending requests use a scoped execution fallback only',()=>{
 const core=withDomain(nativeCore({shared:true})),state=command();state.runs=[run('run-a',A),run('run-b',B)];state.permissions=[permission('project-a',A,'unknown'),permission('legacy-a',undefined,'run-a'),permission('foreign-explicit',B,'run-a'),permission('foreign-run',undefined,'run-b'),permission('orphan',undefined,'unknown'),permission('missing-id',undefined,undefined),permission('granted',A,'run-a','GRANTED'),permission('expired',A,'run-a','EXPIRED'),permission('denied',A,'run-a','DENIED')];
 assert.deepEqual(roomContext(core,state,ROOM,A).permissionIds,['project-a','legacy-a']);
 const unassigned=nativeCore();for(const p of unassigned.projects)p.roomIds=[];assert.deepEqual(roomContext(unassigned,state,ROOM).permissionIds,[]);
});
test('selected project reads keep task, finding, artifact and goal scope isolated without mutating either snapshot',()=>{
 const core=withDomain(nativeCore({shared:true})),state=command();state.runs=[run('run-a',A,{missionId:'mission-a'}),run('run-b',B,{missionId:'mission-b',blockedReason:'CONNECTION'})];state.artifacts=[{id:'artifact-a',executionId:'run-a',missionId:'mission-a',title:'A',content:'A',state:'FINAL',provenance:'SIMULATED'},{id:'artifact-b',executionId:'run-b',missionId:'mission-b',title:'B',content:'B',state:'FINAL',provenance:'SIMULATED'}];
 const before=structuredClone({core,state}),a=roomContext(core,state,ROOM,A),b=roomContext(core,state,ROOM,B);
 assert.deepEqual(a.taskIds,['task-a']);assert.deepEqual(a.findingIds,['finding-a']);assert.deepEqual(a.artifactIds,['artifact-a']);assert.equal(a.goalId,'goal-a');assert.deepEqual(a.blockers,[]);
 assert.deepEqual(b.taskIds,['task-b']);assert.deepEqual(b.findingIds,['finding-b']);assert.deepEqual(b.artifactIds,['artifact-b']);assert.equal(b.goalId,'goal-b');assert.ok(b.blockers.some(text=>text.includes('task-b')));assert.ok(b.blockers.some(text=>text.includes('run-b')));
 assert.deepEqual({core,state},before,'context selectors must not rewrite project assignment or command state');
});
