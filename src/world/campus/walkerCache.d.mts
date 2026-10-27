import type {Walker} from './Walker';
export interface WalkerEntry{key:string;walker:Walker;refs:number;touched:number;mode?:string}
export function createWalkerCache(factory:(key:string,radius:number)=>Walker,options?:{limit?:number;ttlMs?:number}):{readonly size:number;get(key:string,radius:number,now?:number):WalkerEntry;retain(entry:WalkerEntry,mode:string):()=>void;clear():void};
