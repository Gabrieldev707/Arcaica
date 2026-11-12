export function createRefreshQueue(work:()=>Promise<void>):{refresh:()=>Promise<void>;dispose:()=>void};
export interface ProjectEventNotice { projectId?:string; entityId?:string }
export function projectEventApplies(payload:ProjectEventNotice|null|undefined,projectId:string,entityIsProject?:boolean):boolean;
