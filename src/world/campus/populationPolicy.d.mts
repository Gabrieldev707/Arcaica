interface Candidate{id:string;actorKey?:string;roomId?:string;embodimentEnabled?:boolean;presence:string;status?:string;currentMissionId?:string}
export function selectCampusWalkers(agents:Candidate[],existingActors:Candidate[],options?:{max?:number}):string[];
