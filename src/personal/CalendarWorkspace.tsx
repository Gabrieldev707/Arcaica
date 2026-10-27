import {useEffect,useMemo,useRef,useState} from 'react';
import {ArrowLeft,Bell,CalendarDays,Check,ChevronLeft,ChevronRight,Pin,Plus,RefreshCw,Trash2,X} from 'lucide-react';
import {arcadiaApi,isTauri} from '../backend/arcadiaApi';
import type {CalendarItem,PersonalTask} from '../backend/types';
import {actions,useArcadia} from '../core/store';
import {ServiceIcon} from '../usability/ServiceIcon';
import {personalActions,usePersonal} from './state';
import {dayKey,itemsOnDay,monthCells,taskPinsOnDay} from './calendarModel.mjs';
import './calendar.css';

const localInput=(value:string)=>{const date=new Date(value);return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16)};
const safeError=(cause:unknown)=>(cause as {code?:string})?.code==='CONFLICT'?'Este registro mudou. Feche e abra novamente antes de editar.':'Não foi possível salvar. Seu rascunho foi mantido.';
const time=(value:string)=>new Date(value).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
type Editor={kind:'EVENT';item?:CalendarItem}|{kind:'PIN';item?:PersonalTask};

function CalendarEntryEditor({editor,date,onClose,onSaved}:{editor:Editor;date:string;onClose:()=>void;onSaved:()=>void}){
 const {context,core}=useArcadia();const item=editor.item;
 const [title,setTitle]=useState(item?.title||''),[description,setDescription]=useState(item?.description||'');
 const [starts,setStarts]=useState(item?localInput('startsAt' in item?item.startsAt:item.scheduledAt||item.dueAt||`${date}T09:00`):`${date}T09:00`);
 const [ends,setEnds]=useState(editor.kind==='EVENT'&&editor.item?localInput(editor.item.endsAt):`${date}T10:00`);
 const [allDay,setAllDay]=useState(editor.kind==='EVENT'&&Boolean(editor.item?.allDay));
 const [priority,setPriority]=useState(editor.kind==='PIN'?editor.item?.priority||'NORMAL':'NORMAL');
 const [projectId,setProjectId]=useState(item?.projectId||context.projectId||'');
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 async function save(event:React.FormEvent){
  event.preventDefault();if(busy)return;setBusy(true);setError('');
  try{
   const start=allDay?new Date(`${starts.slice(0,10)}T00:00:00`):new Date(starts);
   const finish=allDay?new Date(start.getFullYear(),start.getMonth(),start.getDate()+1):new Date(ends);
   if(editor.kind==='EVENT')await personalActions.calendar({id:item?.id,title,description,startsAt:start.toISOString(),endsAt:finish.toISOString(),allDay,projectId:projectId||undefined,agentId:item?.agentId||context.agentId,expectedUpdatedAt:item?.updatedAt,utcOffsetMinutes:start.getTimezoneOffset()});
   else await personalActions.task({id:editor.item?.id,title,description,status:editor.item?.status||'TODO',priority:priority as PersonalTask['priority'],projectId:projectId||undefined,agentId:item?.agentId||context.agentId,scheduledAt:start.toISOString(),dueAt:editor.item?.dueAt||start.toISOString(),expectedUpdatedAt:item?.updatedAt,utcOffsetMinutes:start.getTimezoneOffset()});
   onSaved();
  }catch(cause){setError(safeError(cause))}finally{setBusy(false)}
 }
 async function remove(){if(editor.kind!=='EVENT'||!editor.item)return;setBusy(true);try{await personalActions.archive('CALENDAR',editor.item.id,editor.item.updatedAt);onSaved()}catch(cause){setError(safeError(cause))}finally{setBusy(false)}}
 return <form className="personal-editor calendar-entry-editor" onSubmit={event=>void save(event)}>
  <div className="calendar-editor-heading"><h3>{item?'Editar':editor.kind==='EVENT'?'Novo evento':'Novo pin'}{item&&editor.kind==='PIN'?' pin':''}</h3><button type="button" className="icon-button" aria-label="Fechar edição" disabled={busy} onClick={onClose}><X size={17}/></button></div>
  <label>Título<input autoFocus required maxLength={240} value={title} onChange={event=>setTitle(event.target.value)}/></label>
  <label>{editor.kind==='EVENT'?'Início':'Quando lembrar'}<input required type="datetime-local" value={starts} onChange={event=>setStarts(event.target.value)}/></label>
  {editor.kind==='EVENT'?<><label>Fim<input required={!allDay} min={starts} type="datetime-local" disabled={allDay} value={ends} onChange={event=>setEnds(event.target.value)}/></label><label className="personal-checkbox"><input type="checkbox" checked={allDay} onChange={event=>setAllDay(event.target.checked)}/>Dia inteiro</label></>:<label>Prioridade<select value={priority} onChange={event=>setPriority(event.target.value as PersonalTask['priority'])}><option value="LOW">Baixa</option><option value="NORMAL">Normal</option><option value="HIGH">Alta</option><option value="URGENT">Urgente</option></select></label>}
  <label>Project<select value={projectId} onChange={event=>setProjectId(event.target.value)}><option value="">Pessoal</option>{core.projects.filter(project=>project.status==='ACTIVE').map(project=><option key={project.id} value={project.id}>{project.name}</option>)}</select></label>
  <label>Detalhes<textarea maxLength={editor.kind==='EVENT'?8192:16384} value={description} onChange={event=>setDescription(event.target.value)} rows={2}/></label>
  <p className="calendar-editor-note"><Bell size={13}/>{editor.kind==='EVENT'?'Lembrete interno 15 minutos antes, com a Arcádia aberta.':'Este pin também aparece em Tasks e Today.'}</p>
  <div className="personal-form-actions"><button disabled={busy||!title.trim()} type="submit">{busy?'Salvando…':editor.kind==='EVENT'?'Salvar evento':'Salvar pin'}</button><button type="button" disabled={busy} onClick={onClose}>Cancelar</button></div>
  {editor.kind==='EVENT'&&item&&<button type="button" className="calendar-remove" disabled={busy} onClick={()=>void remove()}><Trash2 size={13}/>Cancelar evento</button>}
  {error&&<p className="personal-error" role="alert">{error}</p>}
 </form>;
}

export function CalendarWorkspace(){
 const personal=usePersonal(),{navigation}=useArcadia();
 const [month,setMonth]=useState(()=>new Date(new Date().getFullYear(),new Date().getMonth(),1));
 const [selectedDay,setSelectedDay]=useState(()=>dayKey(new Date()));
 const selectedDayRef=useRef(selectedDay);
 const [events,setEvents]=useState<CalendarItem[]>([]),[pins,setPins]=useState<PersonalTask[]>([]);
 const [editor,setEditor]=useState<Editor>(),[googleStatus,setGoogleStatus]=useState('');
 const [error,setError]=useState(''),[loading,setLoading]=useState(false),[hasMore,setHasMore]=useState(false),[hasMorePins,setHasMorePins]=useState(false);
 const [revision,setRevision]=useState(0);const epoch=useRef(0);
 const cells=useMemo(()=>monthCells(month),[month]);
 const from=new Date(cells[0].getFullYear(),cells[0].getMonth(),cells[0].getDate()).toISOString();
 const last=cells.at(-1)!;const to=new Date(last.getFullYear(),last.getMonth(),last.getDate()+1).toISOString();
 useEffect(()=>{
  if(!isTauri())return;let live=true;
  void arcadiaApi.connectionCatalog().then(items=>{if(live)setGoogleStatus(items.find(item=>item.key==='google-calendar')?.status||'NOT_CONFIGURED')}).catch(()=>{if(live)setGoogleStatus('ERROR')});
  return()=>{live=false};
 },[revision,personal.calendar]);
 useEffect(()=>{
  const token=++epoch.current;let live=true;if(!isTauri())return;setLoading(true);setError('');setEvents([]);setPins([]);
  void Promise.all([arcadiaApi.personal.calendar.list(from,to),arcadiaApi.personal.calendarTasks(from,to)]).then(([items,tasks])=>{
   if(!live||token!==epoch.current)return;setEvents(items);setPins(tasks);setHasMore(items.length===100);setHasMorePins(tasks.length===100);
  }).catch(()=>{if(live&&token===epoch.current)setError('Não foi possível carregar o mês. Tente atualizar a agenda.')}).finally(()=>{if(live&&token===epoch.current)setLoading(false)});
  return()=>{live=false};
 },[from,to,personal.calendar,personal.tasks,revision]);
 useEffect(()=>{
  if(navigation.create==='calendar'){setEditor({kind:'EVENT'});return;}
  if(!navigation.entityId||!isTauri())return;let live=true;
  void arcadiaApi.personal.calendar.get(navigation.entityId).then(item=>{if(!live)return;const start=new Date(item.startsAt);setMonth(new Date(start.getFullYear(),start.getMonth(),1));selectedDayRef.current=dayKey(start);setSelectedDay(dayKey(start));setEditor({kind:'EVENT',item})}).catch(()=>{if(live)setError('Este evento não está mais disponível.')});
  return()=>{live=false};
 },[navigation.entityId,navigation.create,navigation.createRequestId]);
 const projectId=navigation.contextProjectId;
 const visibleEvents=projectId?events.filter(item=>item.projectId===projectId):events;
 const visiblePins=projectId?pins.filter(item=>item.projectId===projectId):pins;
 const selectedEvents=itemsOnDay(visibleEvents,selectedDay),selectedPins=taskPinsOnDay(visiblePins,selectedDay);
 function chooseDay(date:Date){selectedDayRef.current=dayKey(date);setSelectedDay(selectedDayRef.current);setEditor(undefined)}
 function moveMonth(offset:number){const date=new Date(month.getFullYear(),month.getMonth()+offset,1);setMonth(date);chooseDay(date)}
 function today(){const date=new Date();setMonth(new Date(date.getFullYear(),date.getMonth(),1));chooseDay(date)}
 async function more(){if(loading)return;const token=epoch.current;setLoading(true);try{
  const [nextEvents,nextPins]=await Promise.all([hasMore?arcadiaApi.personal.calendar.list(from,to,100,events.length):Promise.resolve([]),hasMorePins?arcadiaApi.personal.calendarTasks(from,to,100,pins.length):Promise.resolve([])]);
  if(token!==epoch.current)return;setEvents(current=>[...current,...nextEvents]);setPins(current=>[...current,...nextPins]);setHasMore(nextEvents.length===100);setHasMorePins(nextPins.length===100);
 }catch{if(token===epoch.current)setError('Não foi possível carregar mais itens.')}finally{if(token===epoch.current)setLoading(false)}}
 async function complete(task:PersonalTask){try{await personalActions.task({id:task.id,title:task.title,description:task.description,status:'DONE',priority:task.priority,projectId:task.projectId,agentId:task.agentId,scheduledAt:task.scheduledAt,dueAt:task.dueAt,expectedUpdatedAt:task.updatedAt,utcOffsetMinutes:new Date().getTimezoneOffset()})}catch{setError('Não foi possível concluir o pin. Atualize a agenda.')}}
 function saved(){setEditor(undefined);setRevision(value=>value+1);if(navigation.create||navigation.entityId)actions.navigate('calendar')}
 const todayKey=dayKey(new Date());
 return <section className="content-panel glass personal-surface calendar-workspace">
  <div className="panel-heading"><div><h1>Calendar</h1><p>Eventos, pins e espaço para o que vem depois.</p></div><button className="calendar-google-link" onClick={()=>actions.navigate('connections')}><ServiceIcon service="google-calendar"/><span>Google Calendar<small>{googleStatus==='CONNECTED'?'Conectado':googleStatus==='DEGRADED'?'Verificar conexão':'Configurar conexão'}</small></span></button></div>
  <div className="calendar-toolbar"><div className="calendar-month-nav"><button className="icon-button" aria-label="Mês anterior" onClick={()=>moveMonth(-1)}><ChevronLeft size={18}/></button><h2>{month.toLocaleDateString('pt-BR',{month:'long',year:'numeric'})}</h2><button className="icon-button" aria-label="Próximo mês" onClick={()=>moveMonth(1)}><ChevronRight size={18}/></button><button className="calendar-today" onClick={today}>Hoje</button></div><div className="calendar-toolbar-actions"><button className="icon-button" aria-label="Atualizar calendário" disabled={loading} onClick={()=>setRevision(value=>value+1)}><RefreshCw size={16}/></button><button onClick={()=>setEditor({kind:'PIN'})}><Pin size={15}/>Novo pin</button><button className="calendar-new-event" onClick={()=>setEditor({kind:'EVENT'})}><Plus size={16}/>Evento</button></div></div>
  {(error||personal.error)&&<p role="alert" className="personal-error">{error||personal.error}</p>}
  <div className="calendar-layout"><div className="calendar-month"><div role="grid" aria-label={month.toLocaleDateString('pt-BR',{month:'long',year:'numeric'})} aria-busy={loading}>
   <div className="calendar-weekdays" role="row">{['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'].map(name=><span key={name} role="columnheader">{name}</span>)}</div>
   {Array.from({length:6},(_,week)=><div role="row" className="calendar-week" key={week}>{cells.slice(week*7,week*7+7).map(date=>{
    const key=dayKey(date),entries=itemsOnDay(visibleEvents,key),tasks=taskPinsOnDay(visiblePins,key);
    const previews=[...entries.slice(0,2).map(item=>({id:item.id,title:item.title,google:item.source==='GOOGLE_CALENDAR',pin:false})),...tasks.slice(0,2).map(task=>({id:task.id,title:task.title,google:false,pin:true}))];
    return <div role="gridcell" aria-selected={selectedDay===key} className={`calendar-cell ${date.getMonth()!==month.getMonth()?'outside':''} ${todayKey===key?'today':''}`} key={key}>
     <button className="calendar-select-day" tabIndex={selectedDay===key?0:-1} data-day={key} aria-label={date.toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long',year:'numeric'})} aria-pressed={selectedDay===key} onClick={()=>chooseDay(date)} onKeyDown={event=>{
      const offset=({ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7} as Record<string,number>)[event.key];if(!offset)return;event.preventDefault();
      const current=new Date(`${selectedDayRef.current}T12:00:00`),next=new Date(current.getFullYear(),current.getMonth(),current.getDate()+offset,12);chooseDay(next);if(next.getMonth()!==month.getMonth())setMonth(new Date(next.getFullYear(),next.getMonth(),1));
      requestAnimationFrame(()=>{if(selectedDayRef.current===dayKey(next))document.querySelector<HTMLButtonElement>(`[data-day="${dayKey(next)}"]`)?.focus()});
     }}><span>{date.getDate()}</span><span className="calendar-cell-add"><Plus size={12}/></span></button>
     <div className="calendar-cell-items" aria-hidden="true">{previews.slice(0,2).map(item=><div key={item.id} className={`calendar-chip ${item.pin?'pin':item.google?'google':'local'}`}>{item.pin?<Pin size={10}/>:<i/>}<span>{item.title}</span></div>)}{entries.length+tasks.length>2&&<small>+{entries.length+tasks.length-2} mais</small>}</div>
    </div>;
   })}</div>)}
  </div><div className="calendar-legend"><span><i/>Eventos locais</span><span><i className="google"/>Google Calendar</span><span><Pin size={12}/>Pins de Tasks</span></div>{(hasMore||hasMorePins)&&<button disabled={loading} className="text-button" onClick={()=>void more()}>Carregar mais itens deste período</button>}</div>
  <aside className="calendar-day-detail" aria-label="Agenda do dia selecionado"><div className="calendar-day-heading"><span>{new Date(`${selectedDay}T12:00:00`).toLocaleDateString('pt-BR',{weekday:'long'})}</span><h3>{new Date(`${selectedDay}T12:00:00`).toLocaleDateString('pt-BR',{day:'numeric',month:'long'})}</h3></div>
   {editor?editor.kind==='EVENT'&&editor.item?.source==='GOOGLE_CALENDAR'?<div className="calendar-external-detail"><ServiceIcon service="google-calendar"/><h3>{editor.item.title}</h3><p>{time(editor.item.startsAt)} – {time(editor.item.endsAt)}</p><p>Evento do Google Calendar · somente leitura.</p><button onClick={()=>setEditor(undefined)}>Fechar detalhes</button></div>:<CalendarEntryEditor key={`${editor.kind}:${editor.item?.id||selectedDay}`} editor={editor} date={selectedDay} onClose={()=>setEditor(undefined)} onSaved={saved}/>:<>
    <div className="calendar-day-actions"><button onClick={()=>setEditor({kind:'EVENT'})}><Plus size={14}/>Evento</button><button onClick={()=>setEditor({kind:'PIN'})}><Pin size={14}/>Pin</button></div>
    {!selectedEvents.length&&!selectedPins.length&&<div className="calendar-empty-day"><CalendarDays size={26}/><p>Um dia em aberto.</p><small>Adicione um evento ou fixe algo para fazer.</small></div>}
    {selectedEvents.map(item=><button className="calendar-agenda-event" key={item.id} onClick={()=>setEditor({kind:'EVENT',item})}><span className={`calendar-event-dot ${item.source==='GOOGLE_CALENDAR'?'google':''}`}/><span><strong>{item.title}</strong><small>{item.allDay?'Dia inteiro':`${time(item.startsAt)} – ${time(item.endsAt)}`} · {item.source==='GOOGLE_CALENDAR'?'Google':'Local'}</small></span></button>)}
    {selectedPins.length>0&&<h4 className="calendar-pins-heading"><Pin size={13}/>Para fazer</h4>}{selectedPins.map(task=><div className="calendar-agenda-pin" key={task.id}><button className="calendar-complete-pin" aria-label={`Concluir pin ${task.title}`} onClick={()=>void complete(task)}><Check size={13}/></button><button onClick={()=>setEditor({kind:'PIN',item:task})}><strong>{task.title}</strong><small>{time(task.scheduledAt||task.dueAt!)}{task.priority==='URGENT'?' · Urgente':task.priority==='HIGH'?' · Alta prioridade':''}</small></button></div>)}
   </>}
   <p className="calendar-reminder-hint"><Bell size={13}/>Lembretes nas notificações, com a Arcádia aberta.</p>
  </aside></div>
  <button className="text-button" onClick={actions.back}><ArrowLeft size={14}/>Voltar</button>
 </section>;
}
