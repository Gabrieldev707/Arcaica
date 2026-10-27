import {useDismissLayer} from '../usability/dismissal';
import {useEffect,useState} from 'react';
import {arcadiaApi,backendPages} from './arcadiaApi';import type {BootstrapDto} from './types';
import {actions,useArcadia} from '../core/store';import {formState} from './productState.mjs';import type {FormState} from './productState.mjs';
import './product-forms.css';
export function ProductCreation({mode}:{mode:'projects'|'agents'}){
 const {core,dataSource,navigation,context}=useArcadia();const [data,setData]=useState<BootstrapDto>();const [open,setOpen]=useState(mode==='projects'||core.agents.length===0);
 const [name,setName]=useState(''),[role,setRole]=useState(''),[projectId,setProject]=useState(''),[roomId,setRoom]=useState(''),[rooms,setRooms]=useState<string[]>([]),[body,setBody]=useState(true);
 const [phase,setPhase]=useState<FormState>('IDLE'),[error,setError]=useState('');
 useEffect(()=>{if(dataSource!=='SQLITE')return;let live=true;void arcadiaApi.bootstrap().then(v=>{if(live)setData(v)}).catch(()=>{if(live)setError('Não foi possível carregar as opções locais.')});return()=>{live=false}},[dataSource,core.projects,core.agents.length]);
 useEffect(()=>{if(navigation.createRequestId&&navigation.create===mode.slice(0,-1)){setOpen(true);if(mode==='agents'&&context.projectId)setProject(context.projectId)}},[navigation.createRequestId,navigation.create,mode,context.projectId]);
 const busy=phase==='SAVING'||phase==='VALIDATING';
 useDismissLayer({enabled:dataSource==='SQLITE'&&mode==='agents'&&open,priority:80,selector:'.agent-create-panel',canClose:()=>!busy,close:()=>setOpen(false)});
 if(dataSource!=='SQLITE')return null;
 const project=data?.projects.find(p=>p.id===projectId),allowed=project?data?.rooms.filter(r=>project.roomIds.includes(r.id)):data?.rooms;
 const edit=()=>{setPhase(p=>formState(p,'edit'));setError('')};
 async function submit(e:React.FormEvent){e.preventDefault();if(busy)return;setPhase(formState('DIRTY','validate'));if(!name.trim()||name.trim().length>120){setError('Informe um nome com até 120 caracteres.');setPhase('ERROR');return}setPhase(formState('VALIDATING','submit'));setError('');try{
  if(mode==='projects'){await arcadiaApi.projects.create(name.trim(),rooms,rooms[0]);backendPages.projectOffset=0;await actions.refreshBackend();}else{const a=await arcadiaApi.agents.create(name.trim(),role.trim(),projectId||undefined,roomId||undefined,body);backendPages.agentOffset=0;await actions.refreshBackend();actions.navigate('agents',a.id);setOpen(false)}
  setName('');setRole('');setProject('');setRoom('');setRooms([]);setBody(true);setPhase(formState('SAVING','success'));
 }catch(cause){setPhase(formState('SAVING','failure'));setError((cause as {message?:string}).message||'Não foi possível salvar. Seu rascunho foi mantido.')}
 }
 if(!open)return <div className="creation-entry"><button className="primary" onClick={()=>{setOpen(true);setPhase('IDLE')}}>Novo Agent</button>{phase==='SAVED'&&<span role="status">Agent salvo</span>}</div>;
 return <section className={`backend-form glass ${mode==='agents'?'agent-create-panel':''}`} data-testid={mode==='agents'?'create-agent-sheet':'create-project-panel'}><div className="panel-heading"><h2>{mode==='agents'?'Novo Agent':'Novo Project'}</h2>{mode==='agents'&&<button type="button" className="text-button" disabled={busy} onClick={()=>setOpen(false)}>Fechar</button>}</div>
 <form onSubmit={e=>void submit(e)} aria-label={mode==='agents'?'Criar Agent':'Criar Project'}>
 <label>{mode==='agents'?'Nome do Agent':'Nome do Project'}<input autoFocus required maxLength={120} value={name} placeholder={mode==='agents'?'Ex.: Atlas, Íris, Nova':'Ex.: Pesquisa local'} onChange={e=>{setName(e.target.value);edit()}} disabled={busy}/></label>
 {mode==='projects'?<fieldset><legend>Rooms do Project</legend>{data?.rooms.map(r=><label className="check-row" key={r.id}><input type="checkbox" checked={rooms.includes(r.id)} disabled={busy} onChange={e=>{setRooms(v=>e.target.checked?[...v,r.id]:v.filter(id=>id!==r.id));edit()}}/>{r.displayName}</label>)}</fieldset>:<>
 <label>Papel<input maxLength={120} value={role} placeholder="Ex.: Researcher, Builder" disabled={busy} onChange={e=>{setRole(e.target.value);edit()}}/></label>
 <label>Project<select value={projectId} disabled={busy||!data} onChange={e=>{setProject(e.target.value);setRoom('');edit()}}><option value="">Sem Project · selecionar depois</option>{data?.projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
 <label>Room inicial<select value={roomId} disabled={busy||!data} onChange={e=>{setRoom(e.target.value);edit()}}><option value="">Sem Room atribuída</option>{allowed?.map(r=><option key={r.id} value={r.id}>{r.displayName}</option>)}</select></label>
 <label className="check-row"><input type="checkbox" checked={body} disabled={busy} onChange={e=>{setBody(e.target.checked);edit()}}/>Representar no mundo</label><p className="as-note">A identidade existe mesmo sem um corpo ou Room. Você poderá configurar a aparência após salvar.</p>
 </>}
 {error&&<p className="form-error" role="alert">{error}</p>}<button className="primary" disabled={busy||!data||!name.trim()} type="submit">{busy?'Salvando…':mode==='agents'?'Criar Agent':'Criar Project'}</button>{phase==='SAVED'&&<p role="status">Salvo nos dados locais.</p>}
 </form></section>;
}

