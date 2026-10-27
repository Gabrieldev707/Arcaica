import {useEffect,useRef} from 'react';
import {actions,getArcadiaSnapshot,useArcadia} from '../core/store';
import type {SupportAction,SupportBot} from './contracts';
import type {Presence} from '../core/types';
import {githubActivityRecent} from './githubBridge';

const cycles:Record<SupportBot['kind'],[Presence,SupportAction,string][]>= {
 GIT:[['THINKING','ANALYZE','Observando alteração de demonstração'],['WORKING','PRESENT','Apresentando commit simulado'],['SUCCESS','PRESENT','Revisão de demonstração confirmada'],['IDLE','IDLE','Aguardando atividade de repositório']],
 MAINTENANCE:[['WORKING','PATROL','Circulando pelo acesso técnico da bancada'],['THINKING','ANALYZE','Diagnóstico de bancada simulado'],['WORKING','REPAIR','Reparo de demonstração em bancada'],['SUCCESS','PRESENT','Inspeção de demonstração concluída']],
 DRONE:[['WORKING','PATROL','Patrulha visual da redoma'],['THINKING','SCAN','Varredura local de demonstração'],['WORKING','PATROL','Observação da circulação'],['SUCCESS','PRESENT','Varredura de demonstração concluída']],
 MASCOT:[['WORKING','PLAY','Brincando na praça'],['IDLE','REST','Descansando sem interromper o trabalho'],['WORKING','GREET','Cumprimentando o ecossistema'],['THINKING','INSPECT','Observando os Agents']],
};

/** Local observation timer is outside the Canvas; the renderer never creates facts. */
export function SupportRuntime(){
 const {command}=useArcadia(),elapsed=useRef(0),last=useRef<Record<string,string>>({});
 useEffect(()=>{if(command.emergency!=='CLEAR')return;const timer=setInterval(()=>{elapsed.current++;
  const {core,command:current}=getArcadiaSnapshot();if(current.emergency!=='CLEAR')return;
  for(const bot of core.supportBots||[]){
   const run=current.runs.find(r=>r.plan.intent.contextRefs.includes(`support:${bot.id}`));
   const permission=run&&current.permissions.find(p=>p.executionId===run.id&&p.status==='PENDING');
   if(run?.status==='COMPLETED'&&bot.interrupted?.reason==='PERMISSION'){actions.supportEvent({id:`support-complete-${run.id}`,botId:bot.id,timestamp:new Date().toISOString(),presence:'SUCCESS',action:'PRESENT',taskLabel:'Publicação de demonstração concluída; nenhum push real'});continue;}
   if((run?.status==='FAILED'||run?.blockedReason==='DENIED'&&!['CANCELLED','COMPLETED'].includes(run.status))&&bot.interrupted?.reason==='PERMISSION'){actions.supportEvent({id:`support-denied-${run.id}`,botId:bot.id,timestamp:new Date().toISOString(),presence:'BLOCKED',action:'WAIT',interruption:{reason:'BLOCKED',message:'A publicação simulada foi interrompida pela política de permissão.',nextAction:'Revise a decisão no Núcleo.',incidentId:run.id,important:true}});continue;}
   if(run?.status==='CANCELLED'&&bot.interrupted&&(bot.interrupted.incidentId===run.id||current.permissions.some(p=>p.executionId===run.id&&p.id===bot.interrupted?.incidentId))){actions.supportEvent({id:`support-cancelled-${run.id}`,botId:bot.id,timestamp:new Date().toISOString(),presence:'IDLE',action:'IDLE',taskLabel:'Operação simulada cancelada pelo usuário; nenhum envio real'});continue;}
   if(permission&&(!bot.interrupted||bot.interrupted.reason==='PERMISSION'&&bot.interrupted.incidentId!==permission.id)){actions.supportEvent({id:`support-permission-${permission.id}`,botId:bot.id,timestamp:new Date().toISOString(),presence:'WAITING',action:'WAIT',interruption:{reason:'PERMISSION',message:`${permission.action.objective} aguarda permissão.`,nextAction:'Revise a Permission Inbox no Núcleo.',incidentId:permission.id,important:true}});continue;}
   if(bot.interrupted||bot.presence==='OFFLINE')continue;
   // The Git Bot follows real GitHub syncs (githubBridge): no demo cycle on the desktop backend, nor right after real activity.
   if(bot.kind==='GIT'&&(getArcadiaSnapshot().dataSource==='SQLITE'||githubActivityRecent())){if(getArcadiaSnapshot().dataSource==='SQLITE'&&!last.current[bot.id]){last.current[bot.id]='real';actions.supportEvent({id:`github-idle-${bot.id}`,botId:bot.id,timestamp:new Date().toISOString(),presence:'IDLE',action:'IDLE',taskLabel:'Aguardando sincronização do GitHub de um projeto'});}continue;}
   const step=Math.floor(elapsed.current/12),key=String(step);if(last.current[bot.id]===key)continue;last.current[bot.id]=key;
   const [presence,action,taskLabel]=cycles[bot.kind][step%4];actions.supportEvent({id:`support-routine-${bot.id}-${step}`,botId:bot.id,timestamp:new Date().toISOString(),presence,action,taskLabel:`${taskLabel} · local/simulado`});
  }
 },1000);return()=>clearInterval(timer);},[command.emergency]);return null;
}
