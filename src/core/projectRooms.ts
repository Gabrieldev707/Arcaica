import type {CoreState,Project,Room} from './types';

/** Both demo Room.projectId and persisted Project.roomIds describe the same association. */
export function projectsOfRoom(core:Pick<CoreState,'rooms'|'projects'>,room:Room):Project[]{
 if(room.archived)return [];
 return core.projects.filter(p=>p.status!=='ARCHIVED'&&(p.id===room.projectId||p.roomIds.includes(room.id)));
}
export function projectOfRoom(core:Pick<CoreState,'rooms'|'projects'>,room:Room,selectedProjectId?:string):string|undefined{
 const projects=projectsOfRoom(core,room);
 if(selectedProjectId!==undefined)return projects.find(p=>p.id===selectedProjectId)?.id;
 return projects.length===1?projects[0].id:undefined;
}
export function roomOfProject(core:Pick<CoreState,'rooms'|'projects'>,projectId:string):Room|undefined{
 return core.rooms.find(r=>projectsOfRoom(core,r).some(p=>p.id===projectId));
}
