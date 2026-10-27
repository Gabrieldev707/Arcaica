import type {SupportBot} from './contracts';

/** Independent support population; the eight approved Agents are untouched. */
export function createSupportBots(timestamp = '2026-10-04T00:00:00.000Z'): SupportBot[] {
  const common = {presence:'IDLE' as const, action:'IDLE' as const, startedAt:timestamp, updatedAt:timestamp, policy:'ASK' as const};
  return [
    {...common,id:'support-git',name:'Git Bot',kind:'GIT',location:{kind:'ROOM',roomId:'room-0',anchor:[-7.107619,.334,-5.211435]},taskLabel:'Aguardando análise local simulada',processedEventIds:[]},
    {...common,id:'support-maintenance',name:'Maintenance Bot',kind:'MAINTENANCE',action:'INSPECT',location:{kind:'ROOM',roomId:'room-2',anchor:[-12.016353,.351,5.005243]},taskLabel:'Inspeção técnica local simulada',processedEventIds:[]},
    {...common,id:'support-drone',name:'Drone',kind:'DRONE',location:{kind:'DOME',anchor:[-3,5.8,-8.5]},taskLabel:'Aguardando varredura local simulada',processedEventIds:[]},
    {...common,id:'support-mascot',name:'Almofadas',kind:'MASCOT',location:{kind:'PLAZA',anchor:[2.5,.044,2.8]},taskLabel:'Presença lúdica local',processedEventIds:[]},
  ];
}
