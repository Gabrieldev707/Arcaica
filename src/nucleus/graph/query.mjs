export function stateForRequest(state,request){
 return state.requestKey===JSON.stringify(request)?state:{snapshot:undefined,loading:true,error:undefined};
}
export function graphChangeMode(channel,payload){
 // Only operational hints are quiet. All access/unknown changes fail closed.
 return channel==='arcadia://index-status-changed'||['arcadia://workspace-changed','arcadia://activity-created'].includes(channel)&&payload?.entityId==='workspace-monitor'?'REFRESH':'INVALIDATE';
}
export async function prepareGraphWatch(subscribe,channels,changed){
 const results=await Promise.allSettled(channels.map(channel=>subscribe(channel,changed)));
 const stops=results.filter(result=>result.status==='fulfilled').map(result=>result.value);
 const stop=()=>stops.forEach(unsubscribe=>unsubscribe());
 if(results.some(result=>result.status==='rejected')){stop();throw Error('Change subscription unavailable')}
 return stop;
}
export function createGraphQuery(fetcher){
 let generation=0,disposed=false,value={snapshot:undefined,loading:false,error:undefined};
 const listeners=new Set();
 const publish=next=>{value=next;listeners.forEach(fn=>fn())};
 async function fetch(request,quiet){
  if(disposed)return;const ticket=++generation;
  const requestKey=JSON.stringify(request);
  const snapshot=quiet&&value.requestKey===requestKey?value.snapshot:undefined;
  publish({requestKey,snapshot,loading:!snapshot,error:undefined});
  try{let next=await fetcher(request);if(!disposed&&ticket===generation){
   if(snapshot){for(const key of ['nodes','edges','meta'])if(JSON.stringify(snapshot[key])===JSON.stringify(next[key]))next={...next,[key]:snapshot[key]};if(next.revision===snapshot.revision&&next.nodes===snapshot.nodes&&next.edges===snapshot.edges&&next.meta===snapshot.meta)next=snapshot}
   publish({requestKey,snapshot:next,loading:false,error:undefined});
  }}
  catch(error){if(!disposed&&ticket===generation)publish({requestKey,snapshot:undefined,loading:false,error:typeof error?.message==='string'?error.message:'Não foi possível carregar o mapa local.'})}
 }
 return {
  get snapshot(){return value.snapshot},
  getState:()=>value,
  subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn)},
  invalidate(){generation++;publish({snapshot:undefined,loading:false,error:undefined})},
  fail(request){generation++;publish({requestKey:JSON.stringify(request),snapshot:undefined,loading:false,error:'Não foi possível acompanhar mudanças de acesso. Reabra o Núcleo para tentar novamente.'})},
  dispose(){disposed=true;generation++;listeners.clear();value={snapshot:undefined,loading:false,error:undefined}},
  load:request=>fetch(request,false),
  refresh:request=>fetch(request,true),
 };
}
