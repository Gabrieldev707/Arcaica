export function worldActors(agents,persistent){
 const ids=new Set(),actors=new Set();return agents.filter(a=>{
  if(!a.roomId||a.status==='ARCHIVED'||persistent&&(!a.embodimentEnabled||!a.actorKey))return false;
  const key=a.actorKey||a.id;if(ids.has(a.id)||actors.has(key))return false;ids.add(a.id);actors.add(key);return true;
 });
}
export class ActorRegistry{
 constructor(){this.owners=new Map();}
 claim(id,owner){const current=this.owners.get(id);if(current&&current!==owner)return false;this.owners.set(id,owner);return true;}
 release(id,owner){if(this.owners.get(id)===owner)this.owners.delete(id);}
}
