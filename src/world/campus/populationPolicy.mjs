/** Existing embodied identities only. No quota can create or wake an Agent. */
export function selectCampusWalkers(agents,existingActors,{max=5}={}){
 const mounted=new Set(existingActors.map(a=>a.id)),seen=new Set();
 return [...agents].sort((a,b)=>(a.actorKey||a.id).localeCompare(b.actorKey||b.id)).filter(a=>{
  if(!mounted.has(a.id)||!a.roomId||['ARCHIVED','DISABLED'].includes(a.status)||!a.actorKey||a.embodimentEnabled!==true||!['IDLE','THINKING','SUCCESS'].includes(a.presence)||a.currentMissionId||seen.has(a.actorKey))return false;
  seen.add(a.actorKey);return true;
 }).slice(0,Math.max(0,Math.min(5,Math.floor(max)))).map(a=>a.id);
}
