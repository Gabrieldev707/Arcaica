import type { CoreState } from '../core/types';
import type { CommandState } from '../nucleus/contracts';
import type { RoomContext } from './contracts';
import {projectOfRoom,projectsOfRoom} from '../core/projectRooms';

export function roomContext(core: CoreState, command: CommandState, id: string, selectedProjectId?:string): RoomContext | undefined {
  const room=core.rooms.find(r=>r.id===id&&!r.archived);if(!room)return;
  const projectId=projectOfRoom(core,room,selectedProjectId),projectIds=projectsOfRoom(core,room).map(p=>p.id);
  const agents=core.agents.filter(a=>a.roomId===id&&a.status!=='ARCHIVED'&&(projectId?a.projectId===projectId:!a.projectId));
  const missions=core.missions.filter(m=>m.status!=='ARCHIVED'&&!!projectId&&m.projectIds.includes(projectId));
  const missionIds=missions.map(m=>m.id);
  const runs=command.runs.filter(r=>(projectId?r.plan.intent.projectId===projectId:!r.plan.intent.projectId)&&(missionIds.includes(r.missionId||'')||r.plan.intent.contextRefs.includes(`room:${id}`)));
  const tasks=core.tasks.filter(t=>missionIds.includes(t.missionId));
  const permissions=command.permissions.filter(p=>p.status==='PENDING'&&(p.projectId?!!projectId&&p.projectId===projectId:runs.some(r=>r.id===p.executionId)));
  const blockers=[...agents.filter(a=>['BLOCKED','ALERT','EXHAUSTED'].includes(a.presence)).map(a=>`${a.name}: ${a.presence}`),...tasks.filter(t=>(t.status==='BLOCKED'||t.status==='FAILED')&&missions.some(m=>m.id===t.missionId&&!['COMPLETED','CANCELLED','ARCHIVED','FAILED'].includes(m.status))).map(t=>`${t.objective}: ${t.status}`),...core.connectors.filter(c=>room.connectorIds.includes(c.id)&&['DEGRADED','OFFLINE','ERROR'].includes(c.status)).map(c=>`${c.name}: ${c.status}`),...runs.filter(r=>!['COMPLETED','CANCELLED','FAILED','INTERRUPTED'].includes(r.status)&&r.blockedReason&&r.blockedReason!=='PERMISSION').map(r=>`${r.plan.title}: ${r.blockedReason}`)];
  return {room,projectId,projectIds,agentIds:agents.map(a=>a.id),missionIds,taskIds:tasks.map(t=>t.id),permissionIds:permissions.map(p=>p.id),runIds:runs.map(r=>r.id),artifactIds:command.artifacts.filter(a=>missionIds.includes(a.missionId||'')||runs.some(r=>r.id===a.executionId)).map(a=>a.id),findingIds:core.findings.filter(f=>missionIds.includes(f.missionId)).map(f=>f.id),blockers,goalId:core.goals.find(g=>g.status==='ACTIVE'&&!!projectId&&g.projectIds.includes(projectId))?.id};
}
