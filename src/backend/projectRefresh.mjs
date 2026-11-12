/** Coalesce event bursts and serialize reads, retaining one refresh after an in-flight read. */
export function createRefreshQueue(work) {
 let pending=false,disposed=false,active;
 function refresh() {
   if(disposed)return Promise.resolve();
   pending=true;
   if(!active)active=Promise.resolve().then(async()=>{
    let failed=false,failure;
    while(pending&&!disposed){
     pending=false;
     try{await work();}catch(error){failed=true;failure=error;}
    }
    if(failed)throw failure;
   }).finally(()=>{active=undefined;if(pending&&!disposed)return refresh();});
   return active;
  }
 return {
  refresh,
  dispose(){disposed=true;pending=false;},
 };
}

/** project-changed uses entityId; workspace-monitor denotes a shared workspace change. */
export function projectEventApplies(payload,projectId,entityIsProject=false) {
 if(typeof payload?.projectId==='string')return payload.projectId===projectId;
 if(entityIsProject&&typeof payload?.entityId==='string'&&payload.entityId!=='workspace-monitor')return payload.entityId===projectId;
 return true;
}
