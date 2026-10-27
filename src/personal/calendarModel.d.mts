import type {CalendarItem,PersonalTask} from '../backend/types';
export function dayKey(value:Date|string):string;
export function monthCells(month:Date):Date[];
export function itemsOnDay(items:CalendarItem[],key:string):CalendarItem[];
export function taskPinsOnDay(tasks:PersonalTask[],key:string):PersonalTask[];
