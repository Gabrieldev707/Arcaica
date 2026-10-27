import type { CoreState, RoomTemplate, Presence } from './types';
const projectNames = ['Sentinela', 'SWA', 'AEGIS', 'LENS', 'Nodus'];
const roomNames = ['Centro de Comando', 'Laboratório', 'Oficina', 'Academia', 'Ateliê Artístico'];
const campusNames = ['Salão do Conselho', 'Torre de Pesquisa', 'Forja / Oficina', 'Campo de Treino', 'Ateliê'];
const templates: RoomTemplate[] = ['COMMAND', 'LAB', 'WORKSHOP', 'ACADEMY', 'STUDIO'];
const accents = ['#4db9ff', '#a897ff', '#ffbd65', '#fa8194', '#68d5bd'];
const positions: [number,number,number][] = [[-6,0,-3.4],[5.5,0,-4.3],[-6.2,0,4],[0,0,7.2],[6.2,0,3.4]];
const agentNames = ['Atlas', 'Íris', 'Hélix', 'Vega', 'Miro', 'Echo', 'Ada', 'Lume'];
const roles = ['Coordenação', 'Revisão', 'Pesquisa', 'Prototipagem', 'Criação visual', 'Observação', 'Avaliação', 'Planejamento'];
const presences: Presence[] = ['WORKING', 'IDLE', 'THINKING', 'WORKING', 'IDLE', 'WAITING', 'WORKING', 'OFFLINE'];
const roomIndexes = [0,0,1,2,4,1,3,4];
const agents: CoreState['agents'] = agentNames.map((name,i) => ({id:`agent-${i}`,name,role:roles[i],type:i===0?'LEAD':'SPECIALIST',projectId:`project-${roomIndexes[i]}`,roomId:`room-${roomIndexes[i]}`,provider:i%2?'Claude Code':'Codex',presence:presences[i],capabilityIds:[`cap-${i}`],currentMissionId:i===0?'mission-0':undefined,appearance:{shell:'#eef3fa',accent:accents[roomIndexes[i]]}}));
export const fixtures: CoreState = {
 projects: projectNames.map((name,i)=>({id:`project-${i}`,name,sourceType:'empty',status:i===1?'DEGRADED':'ACTIVE',roomIds:[`room-${i}`],agentIds:agents.filter(a=>a.projectId===`project-${i}`).map(a=>a.id),connectorIds:[`connector-${i}`],defaultGoalId:i===0?'goal-0':undefined})),
 rooms:roomNames.map((name,i)=>({id:`room-${i}`,name,campusName:campusNames[i],template:templates[i],projectId:`project-${i}`,sectorId:'sector-alpha',slotId:`alpha-${i}`,agentIds:agents.filter(a=>a.roomId===`room-${i}`).map(a=>a.id),connectorIds:[`connector-${i}`],visualState:i===1?'WARNING':'STABLE',archived:false,accent:accents[i],position:positions[i]})),
 agents,
 capabilities:agents.map((a,i)=>({id:`cap-${i}`,name:roles[i],providerType:'agent',providerId:a.id,permissionLevel:'ASK',health:i===5?'UNAVAILABLE':'AVAILABLE'})),
 connectors:projectNames.map((name,i)=>({id:`connector-${i}`,name:i===4?'Nodus Adapter':`${name} ${i===1?'MCP':'Local'}`,type:i===4?'NODUS':i===1?'MCP':'LOCAL',status:i===1?'DEGRADED':i===4?'DISCONNECTED':'CONNECTED',capabilityIds:[`cap-${i}`]})),
 goals:[{id:'goal-0',title:'Validar a próxima versão do Sentinela',projectIds:['project-0'],status:'ACTIVE',progressMode:'TASKS',progress:50,missionIds:['mission-0']}],
 missions:[{id:'mission-0',title:'Revisar controles de segurança',objective:'Revisar o conjunto de controles e registrar os resultados.',goalId:'goal-0',status:'ACTIVE',projectIds:['project-0'],participantAgentIds:['agent-0','agent-1'],taskIds:['task-0','task-1'],contextIds:[],artifactIds:[],findingIds:['finding-0']},{id:'mission-1',title:'Preparar cenários de simulação',objective:'Organizar cenários para a próxima rodada.',status:'PAUSED',projectIds:['project-1'],participantAgentIds:['agent-2'],taskIds:['task-2'],contextIds:[],artifactIds:[],findingIds:[]},{id:'mission-2',title:'Organizar referências visuais',objective:'Catalogar as referências aprovadas.',status:'COMPLETED',projectIds:['project-3'],participantAgentIds:['agent-6'],taskIds:['task-3'],contextIds:[],artifactIds:[],findingIds:[]}],
 tasks:[{id:'task-0',missionId:'mission-0',objective:'Mapear controles',assigneeAgentId:'agent-1',capabilityId:'cap-1',status:'DONE',dependencyIds:[],contextIds:[],artifactIds:[]},{id:'task-1',missionId:'mission-0',objective:'Revisar cobertura',assigneeAgentId:'agent-0',capabilityId:'cap-0',status:'WORKING',dependencyIds:['task-0'],contextIds:[],artifactIds:[]},{id:'task-2',missionId:'mission-1',objective:'Preparar cenários',assigneeAgentId:'agent-2',status:'BLOCKED',dependencyIds:[],contextIds:[],artifactIds:[]},{id:'task-3',missionId:'mission-2',objective:'Catalogar referências',status:'DONE',dependencyIds:[],contextIds:[],artifactIds:[]}],
 findings:[{id:'finding-0',title:'Cobertura de permissão pendente',missionId:'mission-0',status:'INVESTIGATING'}],
 notifications:[{id:'notification-0',title:'Referências organizadas',message:'As referências visuais estão disponíveis no histórico da missão.',type:'SUCCESS',state:'UNREAD',linkedEntityType:'mission',linkedEntityId:'mission-2',createdAt:'2026-10-03T12:00:00-03:00',agentId:'agent-6'},{id:'notification-1',title:'Laboratório precisa de atenção',message:'O MCP do SWA está degradado. Uma tarefa aguarda conexão.',type:'WARNING',state:'UNREAD',linkedEntityType:'connector',linkedEntityId:'connector-1',createdAt:'2026-10-03T11:45:00-03:00',agentId:'agent-5'}],
 usage:[{id:'usage-0',provider:'Codex',availability:'UNAVAILABLE'},{id:'usage-1',provider:'Claude Code',availability:'UNAVAILABLE'}],
 conversations:[{id:'conversation-0',provider:'LOCAL',title:'Planejamento da revisão',projectId:'project-0',summary:'Contexto e escopo da revisão de segurança.',importMode:'MANUAL'}]
};
