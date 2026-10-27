import {useSyncExternalStore} from 'react';
import {arcadiaApi,isTauri} from '../backend/arcadiaApi';
import type {BackendActivity,CalendarInput,CalendarItem,FileInput,FileReference,NoteInput,PersonalNote,PersonalNotification,PersonalTask,TaskInput,TodayProjection} from '../backend/types';

interface PersonalState {tasks:PersonalTask[];notes:PersonalNote[];files:FileReference[];calendar:CalendarItem[];notifications:PersonalNotification[];activities:BackendActivity[];today?:TodayProjection;hasMoreTasks:boolean;hasMoreNotes:boolean;hasMoreFiles:boolean;hasMoreNotifications:boolean;loading:boolean;loaded:boolean;error?:string}
let state:PersonalState={tasks:[],notes:[],files:[],calendar:[],notifications:[],activities:[],hasMoreTasks:false,hasMoreNotes:false,hasMoreFiles:false,hasMoreNotifications:false,loading:false,loaded:false};
const listeners=new Set<()=>void>();let sequence=0;
function publish(patch:Partial<PersonalState>){state={...state,...patch};listeners.forEach(listener=>listener())}
export function usePersonal(){return useSyncExternalStore(listener=>{listeners.add(listener);return()=>listeners.delete(listener)},()=>state)}
export function personalSnapshot(){return state}
function calendarWindow(){const now=new Date();const start=new Date(now.getFullYear(),now.getMonth()-1,1).toISOString();const end=new Date(now.getFullYear(),now.getMonth()+4,1).toISOString();return {start,end}}
export const personalActions={
 async refresh(){if(!isTauri())return;const current=++sequence;publish({loading:true,error:undefined});const {start,end}=calendarWindow();try{
  await arcadiaApi.personal.notifications.syncDue();const [tasks,notes,files,calendar,notifications,activities,today]=await Promise.all([arcadiaApi.personal.tasks.list(),arcadiaApi.personal.notes.list(),arcadiaApi.personal.files.list(),arcadiaApi.personal.calendar.list(start,end),arcadiaApi.personal.notifications.list(),arcadiaApi.activity(),arcadiaApi.personal.today()]);
  if(current===sequence)publish({tasks,notes,files,calendar,notifications,activities,today,hasMoreTasks:tasks.length===100,hasMoreNotes:notes.length===100,hasMoreFiles:files.length===100,hasMoreNotifications:notifications.length===100,loading:false,loaded:true});
 }catch{if(current===sequence)publish({loading:false,error:'Não foi possível carregar os dados pessoais locais.'})}},
 async more(kind:'tasks'|'notes'|'files'){if(!isTauri()||state.loading)return;const current=++sequence;publish({loading:true,error:undefined});try{const offset=state[kind].length;const list=await arcadiaApi.personal[kind].list(100,offset);if(current===sequence)publish({[kind]:[...state[kind],...list],[`hasMore${kind[0].toUpperCase()+kind.slice(1)}`]:list.length===100,loading:false})}catch{if(current===sequence)publish({loading:false,error:'Não foi possível carregar mais registros.'})}},
 async moreNotifications(){if(!isTauri()||state.loading)return;const current=++sequence;publish({loading:true,error:undefined});try{const list=await arcadiaApi.personal.notifications.list(100,state.notifications.length);if(current===sequence)publish({notifications:[...state.notifications,...list],hasMoreNotifications:list.length===100,loading:false})}catch{if(current===sequence)publish({loading:false,error:'Não foi possível carregar mais notificações.'})}},
 async task(input:TaskInput){const value=await arcadiaApi.personal.tasks.save(input);await personalActions.refresh();return value},
 async note(input:NoteInput){const value=await arcadiaApi.personal.notes.save(input);await personalActions.refresh();return value},
 async file(input:FileInput){const value=await arcadiaApi.personal.files.save(input);await personalActions.refresh();return value},
 async calendar(input:CalendarInput){const value=await arcadiaApi.personal.calendar.save(input);await personalActions.refresh();return value},
 async archive(kind:'NOTE'|'FILE'|'CALENDAR',id:string,revision:string){await arcadiaApi.personal.archive(kind,id,revision);await personalActions.refresh()},
 async markNotification(id:string,dismiss=false,read=true){await arcadiaApi.personal.notifications.mark(id,dismiss,read);await personalActions.refresh()},
 async markAllNotifications(){await arcadiaApi.personal.notifications.markAll();await personalActions.refresh()},
};
