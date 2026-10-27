/** Event-driven watch: baseline before listeners, then reconcile the subscription gap. */
export async function watchActivity({baseline,subscribe,fetchPage,snapshot,onReceipt,onReset,onError,projectId,signal,schedule=fn=>setTimeout(fn,180),cancel=clearTimeout}){
 let disposed=false,busy=false,pending=false,timer,cursor=0,epoch=0;const stops=[];
 const reconcile=async()=>{
  timer=undefined;if(disposed||busy||!snapshot())return;busy=true;pending=false;
  try{for(let page=0;page<4&&!disposed;page++){
   const generation=epoch,result=await fetchPage({after:cursor,projectId,limit:100});if(disposed)return;if(generation!==epoch){pending=true;break}
   const current=snapshot();if(!current){pending=true;break}
   for(const receipt of result.items)onReceipt(receipt,current);cursor=result.cursor;
   if(!result.truncated)break;if(page===3)pending=true;
  }}catch{if(!disposed){onReset();onError();pending=false}}finally{busy=false;if(pending&&!disposed&&snapshot())wake(false)}
 };
 function wake(reset=true){if(disposed)return;if(reset){epoch++;onReset()}pending=true;if(!busy){cancel(timer);timer=schedule(reconcile)}}
 const stop=()=>{if(disposed)return;disposed=true;cancel(timer);stops.splice(0).forEach(fn=>fn());signal?.removeEventListener('abort',stop);onReset()};
 signal?.addEventListener('abort',stop,{once:true});if(signal?.aborted)stop();
 try{cursor=(await baseline()).cursor;if(disposed)return{stop,wake};
  for(const channel of ['arcadia://activity-created','arcadia://workspace-changed','arcadia://knowledge-changed','arcadia://project-changed']){const off=await subscribe(channel,()=>wake());if(disposed){off();break}stops.push(off)}
  if(!disposed)wake(false);
 }catch{if(!disposed){stop();onError()}}
 return{stop,wake:()=>wake(false)};
}
