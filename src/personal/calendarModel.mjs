export function dayKey(value){
 const date=value instanceof Date?value:new Date(value);
 return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
}
export function monthCells(month){
 const first=new Date(month.getFullYear(),month.getMonth(),1,12);
 const offset=(first.getDay()+6)%7;
 return Array.from({length:42},(_,index)=>new Date(first.getFullYear(),first.getMonth(),1-offset+index,12));
}
export function itemsOnDay(items,key){
 const from=new Date(`${key}T00:00:00`),to=new Date(from.getFullYear(),from.getMonth(),from.getDate()+1);
 return items.filter(item=>item.status!=='CANCELLED'&&!item.cancelledAt&&new Date(item.startsAt)<to&&new Date(item.endsAt)>from)
  .sort((a,b)=>Number(b.allDay)-Number(a.allDay)||new Date(a.startsAt)-new Date(b.startsAt));
}
export function taskPinsOnDay(tasks,key){
 return tasks.filter(task=>!['DONE','CANCELLED'].includes(task.status)&&(task.scheduledAt||task.dueAt)&&dayKey(task.scheduledAt||task.dueAt)===key);
}
