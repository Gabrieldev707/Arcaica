import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {spawn} from 'node:child_process';
const root='review/character-life-memory-command-2026-10-11/memory/listener-diagnostic-v2';await mkdir(root,{recursive:true});
let code=await readFile('scripts/character-life-memory-driver-control.mjs','utf8');
// Passive tracker: native listener identity/options are unchanged; only weak target refs persist.
code=code.replace("await page.exposeBinding('__recordMemoryControl'",`await page.addInitScript(()=>{
 const nativeAdd=EventTarget.prototype.addEventListener,targets=new WeakMap(),records=[];
 EventTarget.prototype.addEventListener=function(type,callback,options){
  let record=targets.get(this);if(!record){record={ref:new WeakRef(this),kind:this.constructor?.name??'EventTarget',tag:this instanceof Element?this.tagName:null};targets.set(this,record);records.push(record);}
  return nativeAdd.call(this,type,callback,options);
 };
 window.__listenerAuditTargets=()=>{const seen=new Set(),result=records.flatMap((r,i)=>{const target=r.ref.deref();if(!target)return[];seen.add(target);return[{id:i,kind:r.kind,tag:r.tag,target}];});for(const target of document.querySelectorAll('*'))if(!seen.has(target))result.push({id:'dom-'+result.length,kind:target.constructor.name,tag:target.tagName,target});return result;};
});
let peak=0;const listenerAudits=[];
async function auditTargets(stage,dom){
 const group='listener-audit',evaluated=await cdp.send('Runtime.evaluate',{expression:'window.__listenerAuditTargets()',objectGroup:group}),props=await cdp.send('Runtime.getProperties',{objectId:evaluated.result.objectId,ownProperties:true}),targets=[];
 try{for(const p of props.result){if(!/^\\d+$/.test(p.name)||!p.value?.objectId)continue;
  const fields=(await cdp.send('Runtime.getProperties',{objectId:p.value.objectId,ownProperties:true})).result,field=name=>fields.find(f=>f.name===name)?.value;
  const target=field('target');if(!target?.objectId)continue;
  const actual=await cdp.send('DOMDebugger.getEventListeners',{objectId:target.objectId}),types={},handles=new Set();for(const l of actual.listeners){types[l.type]=(types[l.type]??0)+1;if(l.handler?.objectId)handles.add(l.handler.objectId);if(l.originalHandler?.objectId)handles.add(l.originalHandler.objectId);}for(const objectId of handles)await cdp.send('Runtime.releaseObject',{objectId});
  if(actual.listeners.length)targets.push({id:field('id')?.value,kind:field('kind')?.value,tag:field('tag')?.value,count:actual.listeners.length,types});
 }}finally{await cdp.send('Runtime.releaseObjectGroup',{objectGroup:group});}
 listenerAudits.push({stage,dom,targets,totalActualNativeListeners:targets.reduce((n,t)=>n+t.count,0)});await writeFile(out+'/listener-audits.json',JSON.stringify(listenerAudits,null,2));
}
await page.exposeBinding('__recordMemoryControl'`);
code=code.replace("samples.push({stage,heap,dom,...result.value});","samples.push({stage,heap,dom,...result.value}); if(stage==='cycle-0'||stage.startsWith('settle-')||dom.jsEventListeners>peak){await auditTargets(stage,dom);peak=Math.max(peak,dom.jsEventListeners);}");
const path='scripts/character-life-memory-listener-audit-generated.mjs';await writeFile(path,code);
const exit=await new Promise((resolve,reject)=>{const child=spawn(process.execPath,[path,root+'/trial-1','60','http://127.0.0.1:1425'],{windowsHide:true,stdio:'inherit'});child.once('error',reject);child.once('close',resolve);});if(exit!==0)process.exitCode=exit;
