export function createActivation(){
 let observation;
 return {
  observe(event){if(event.kind!=='QUERY_EXPLICIT'&&event.kind!=='QUERY_COMPLETED'&&event.kind!=='SOURCE_READ')return;observation={ids:[...new Set(event.ids)].slice(0,500),at:event.at}},
  clear(){observation=undefined},
  sample(now,reduced=false){const elapsed=observation?Math.max(0,now-observation.at):8401,active=!!observation&&elapsed<=8400&&!reduced;return {active,staticHighlight:!!observation&&elapsed<=8400&&reduced,ids:observation&&elapsed<=8400?observation.ids:[],expiresAt:observation&&elapsed<=8400?observation.at+8400:undefined,progress:Math.min(1,elapsed/8400),phase:elapsed<800?0:elapsed<4800?1:elapsed<6800?2:3}}
 };
}
