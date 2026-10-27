import {useCallback,useEffect,useState} from 'react';
import {commandEngine,useArcadia} from '../core/store';
import {Nucleus} from '../nucleus/Nucleus';
import {GlassModal,GlassPanel} from './glass';

/** Composition over the approved component. Same engine, requests, Tasks, Presence and artifacts. */
export function NucleusSurface({target}:{target?:string}) {
 const {command,core}=useArcadia();const [confirm,setConfirm]=useState(false);
 const close=useCallback(()=>setConfirm(false),[]);
 const targetSection=target==='permissions'||command.permissions.some(p=>p.id===target)?'permissions':target==='runtime'?'runtime':'missions';
 useEffect(()=>{if(!target)return;const timer=setTimeout(()=>{document.querySelector(`[data-cc-section="${targetSection}"]`)?.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});},100);return()=>clearTimeout(timer);},[target,targetSection]);
 const runs=command.runs.filter(r=>r.origin!=='SNAPSHOT');const latest=runs[0];const pending=command.permissions.filter(p=>p.status==='PENDING').length;
 const state=command.error?'ERROR':command.emergency!=='CLEAR'?'BLOCKED':command.planning?'PLANNING':command.preview?.status==='DRAFT'?'PLAN_READY':latest?.status==='COMPLETED'?'SUCCESS':latest?.status==='FAILED'?'ERROR':latest?.blockedReason&&latest.blockedReason!=='PERMISSION'?'BLOCKED':latest?.status==='WAITING'?'WAITING_APPROVAL':latest&&['RUNNING','STARTING','READY_TO_COMPLETE'].includes(latest.status)?'EXECUTING':'IDLE';
 const labels:Record<string,string>={IDLE:'Cortex disponível',PLANNING:'Preparando plano',PLAN_READY:'Plano para revisão',SUCCESS:'Execução concluída',BLOCKED:'Operação bloqueada',WAITING_APPROVAL:'Aguardando aprovação',EXECUTING:latest?.status==='READY_TO_COMPLETE'?'Resultado para revisão':'Execução simulada',ERROR:'Atenção necessária'};
 return <>
  <div className="nucleus-surface" data-testid="nucleus-surface" data-cortex-state={state} onClickCapture={e=>{const button=(e.target as HTMLElement).closest('.cc-header button');if(button&&command.emergency==='CLEAR'){e.preventDefault();e.stopPropagation();setConfirm(true);}}}><Nucleus/></div>
  <GlassPanel className="nucleus-status" level="subtle" aria-label="Estado do sistema"><span className="cortex-state"><i/>{labels[state]}</span><span>{core.agents.filter(a=>a.presence!=='OFFLINE').length} agentes</span><span>{pending} permissões</span><span className="status-budget">{command.budget.used} tokens fictícios</span></GlassPanel>
  {confirm&&<GlassModal label="Pausar todas as execuções?" close={close}><h2>Pausar todas as execuções?</h2><p>Tarefas elegíveis serão pausadas pelo simulador. O estado atual, os resultados e o histórico serão preservados.</p><div className="g-modal-actions"><button onClick={close}>Manter execução</button><button onClick={()=>{close();void commandEngine.emergencyPause();}}>Confirmar pausa</button></div></GlassModal>}
 </>;
}
