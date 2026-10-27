/** One owner for each dismissal. Back history remains a separate operation. */
export class DismissStack {
 entries=[]; sequence=0;
 register(entry){
  if(entry.group==='TRANSIENT')for(const peer of [...this.entries])if(peer.group===entry.group){this.remove(peer);peer.close()}
  const owned={...entry,sequence:++this.sequence};this.entries.push(owned);
  return ()=>this.remove(owned);
 }
 remove(entry){this.entries=this.entries.filter(item=>item!==entry)}
 top(){return this.entries.reduce((top,item)=>!top||item.priority>top.priority||(item.priority===top.priority&&item.sequence>top.sequence)?item:top,undefined)}
 dismissTop(){const top=this.top();if(!top)return false;if(top.canClose?.()===false)return true;this.remove(top);top.close();return true}
}
export function closeSurfaceFrame(current,history){
 const panorama={navigation:{page:'home',mode:'PANORAMA'},context:{surface:'PANORAMA'},selectedAgentId:undefined};
 if(current.navigation.page==='home'&&current.navigation.mode==='PANORAMA')return {frame:current,history};
 for(let i=history.length-1;i>=0;i--){const frame=history[i];if(frame.navigation.page==='home'&&(current.navigation.page!=='home'||frame.navigation.mode==='PANORAMA'))return {frame,history:history.slice(0,i)}}
 return {frame:panorama,history:[]};
}
