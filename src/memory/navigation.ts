import {actions} from '../core/store';
import type {SourceRef} from './types';
export function openSource(source:SourceRef){actions.openRecord('memory','source:'+JSON.stringify(source),source.projectId)}
export function sourceFromRoute(id?:string):SourceRef|undefined {
 if(!id?.startsWith('source:')||id.length>2048)return;
 try{
  const r=JSON.parse(id.slice(7)) as Partial<SourceRef>;
  const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if(!r||typeof r!=='object'||![r.sourceId,r.documentId,r.revisionId].every(v=>typeof v==='string'&&uuid.test(v))||typeof r.hash!=='string'||!/^[0-9a-f]{64}$/i.test(r.hash))return;
  const {start,end}=r;
  if(typeof start!=='number'||typeof end!=='number'||!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||end<start||end-start>8192)return;
  if(r.projectId!=null&&(typeof r.projectId!=='string'||!uuid.test(r.projectId)))return;
  if(!['CURRENT','STALE','UNAVAILABLE'].includes(r.freshness||''))return;
  return r as SourceRef;
 }catch{return}
}
