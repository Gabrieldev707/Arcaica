import {test} from 'node:test';
import assert from 'node:assert/strict';
import {monthCells,dayKey,itemsOnDay,taskPinsOnDay} from '../src/personal/calendarModel.mjs';

test('month grid includes every day, leading days, leap day and year transition',()=>{
 const cells=monthCells(new Date(2028,1,1));
 assert.equal(cells.length,42);assert.equal(cells[0].getDay(),1);
 assert.equal(cells.filter(date=>date.getMonth()===1).length,29);
 assert.ok(monthCells(new Date(2026,11,1)).some(date=>date.getFullYear()===2027));
 assert.equal(new Set(cells.map(dayKey)).size,42);
});
test('spanning event appears on covered days but not exclusive end day',()=>{
 const items=[{id:'span',startsAt:'2026-10-14T12:00:00',endsAt:'2026-10-16T00:00:00',status:'CONFIRMED'}];
 assert.equal(itemsOnDay(items,'2026-10-14').length,1);
 assert.equal(itemsOnDay(items,'2026-10-15').length,1);
 assert.equal(itemsOnDay(items,'2026-10-16').length,0);
 assert.equal(itemsOnDay([{...items[0],status:'CANCELLED'}],'2026-10-14').length,0);
});
test('pins use scheduled date or deadline and hide completed/cancelled Tasks',()=>{
 const tasks=[{id:'a',scheduledAt:'2026-10-14T09:00:00',dueAt:'2026-10-15T09:00:00',status:'TODO'},
 {id:'b',dueAt:'2026-10-14T11:00:00',status:'DONE'},
 {id:'c',dueAt:'2026-10-14T13:00:00',status:'TODO'}];
 assert.deepEqual(taskPinsOnDay(tasks,'2026-10-14').map(task=>task.id),['a','c']);
 assert.equal(taskPinsOnDay(tasks,'2026-10-15').length,0);
});
