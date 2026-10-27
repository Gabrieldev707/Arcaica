import {fixtures} from '../core/fixtures';
import type {CoreState,RoomTemplate} from '../core/types';
import type {BootstrapDto,BackendRoom} from './types';

const roomIndex:Record<BackendRoom['key'],number>={COMMAND:0,LAB:1,WORKSHOP:2,ACADEMY:3,STUDIO:4};
export const visualRoomId=(key:BackendRoom['key'])=>`room-${roomIndex[key]}`;

export function mapBootstrap(data:BootstrapDto):CoreState {
 const roomIdByBackend=new Map(data.rooms.map(room=>[room.id,visualRoomId(room.key)]));
 const rooms=data.rooms.map(room=>{
  const visual=fixtures.rooms[roomIndex[room.key]];
  return {id:visualRoomId(room.key),name:room.displayName,campusName:visual.campusName,template:room.key as RoomTemplate,sectorId:visual.sectorId,slotId:visual.slotId,agentIds:data.agents.filter(agent=>agent.homeRoomId===room.id).map(agent=>agent.id),connectorIds:[],visualState:'STABLE' as const,archived:!room.enabled,accent:visual.accent,position:visual.position};
 });
 const projects=data.projects.map(project=>({id:project.id,name:project.name,sourceType:'empty' as const,status:project.status,roomIds:project.roomIds.map(id=>roomIdByBackend.get(id)).filter((id):id is string=>!!id),agentIds:data.agents.filter(agent=>agent.projectId===project.id).map(agent=>agent.id),connectorIds:[]}));
 const agents=data.agents.map(agent=>{const world=data.worldAgents?.find(item=>item.agentId===agent.id);return ({id:agent.id,name:agent.name,role:agent.role,type:'SPECIALIST' as const,projectId:agent.projectId,roomId:world?.currentRoomId?roomIdByBackend.get(world.currentRoomId):undefined,homeRoomId:agent.homeRoomId,presence:agent.presence,status:agent.status,runtimeState:agent.runtimeState,updatedAt:agent.updatedAt,embodimentEnabled:world?.embodiment?.enabled||false,embodimentId:world?.embodiment?.id,actorKey:world?.embodiment?.actorKey,capabilityIds:[],appearance:{shell:agent.shellColor,accent:agent.accentColor}});});
 return {projects,rooms,agents,capabilities:[],connectors:[],goals:[],missions:[],tasks:[],findings:[],notifications:[],usage:[],conversations:[]};
}
