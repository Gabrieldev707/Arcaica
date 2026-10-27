/** Ephemeral scene cache; identity movement survives switching between tour and yard wrappers. */
export function createWalkerCache(factory,{limit=512,ttlMs=30000}={}){
 const entries=new Map();
 return{get size(){return entries.size},get(key,radius,now=Date.now()){
  for(const[k,e]of entries)if(!e.refs&&now-e.touched>ttlMs)entries.delete(k);
  let entry=entries.get(key);if(!entry){if(entries.size>=limit){const old=[...entries].find(([,e])=>!e.refs);if(!old)throw Error('Campus actor capacity reached');entries.delete(old[0])}entry={key,walker:factory(key,radius),refs:0,touched:now,mode:undefined};entries.set(key,entry)}entry.touched=now;return entry;
 },retain(entry,mode){if(entry.mode!==mode){entry.walker.walk=null;entry.walker.speed=0;entry.walker.accel=0;entry.walker.status='WAITING';entry.mode=mode}entry.refs++;return()=>{entry.refs=Math.max(0,entry.refs-1);entry.touched=Date.now()}},clear(){entries.clear()}};
}
