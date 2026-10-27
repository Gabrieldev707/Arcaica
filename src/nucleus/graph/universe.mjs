// Presentation coordinates only. All identities and relations come from the snapshot.
function hash(value){let n=2166136261;for(const ch of value)n=Math.imul(n^ch.charCodeAt(0),16777619);return n>>>0}
function rng(seed){let n=seed>>>0;return()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296}}
function offset(id,radius){const random=rng(hash(id)),a=random()*Math.PI*2,z=random()*2-1,r=radius*(.4+.6*Math.cbrt(random())),ring=Math.sqrt(1-z*z);return [Math.cos(a)*ring*r,Math.sin(a)*ring*r,z*r]}
function anchor(project){if(!project)return [0,-2,-19];const random=rng(hash('sector:'+project)),angle=(random()-.5)*2.05,r=24+random()*22;return [Math.sin(angle)*r,(random()-.5)*23,-10-Math.cos(angle)*r]}
export function universeLayout(snapshot){
 const nodes=[...new Map(snapshot.nodes.map(n=>[n.id,n])).values()].sort((a,b)=>a.id.localeCompare(b.id)).slice(0,500),positions={},ids=new Set(nodes.map(n=>n.id));
 const group=n=>n.kind==='PROJECT'?n.id.slice(8):[...(n.projectIds||[])].sort()[0];
 for(const n of nodes){const p=anchor(group(n));if(!['PROJECT','PERSONAL'].includes(n.kind)){const delta=offset(n.id,n.kind==='SOURCE'?5.8:4.5);for(let k=0;k<3;k++)p[k]+=delta[k]}positions[n.id]=p}
 // Document/source proximity follows recorded edges, never semantic guesswork.
 for(const n of nodes){if(n.kind!=='DOCUMENT')continue;const parent=snapshot.edges.find(e=>e.to===n.id&&e.from.startsWith('source:')&&ids.has(e.from));if(parent){const delta=offset(n.id,3.4);positions[n.id]=positions[parent.from].map((v,k)=>v+delta[k])}}
 return {positions,selectableIds:nodes.map(n=>n.id),links:snapshot.edges.filter(e=>ids.has(e.from)&&ids.has(e.to)).slice(0,1000)};
}
let backdrop;
/** Distant stars only. No fake entities, relationships or execution pulses. */
export function universeBackdrop(){if(backdrop)return backdrop;const random=rng(72831),points=[];for(let i=0;i<1300;i++){const a=random()*Math.PI*2,z=random()*2-1,r=24+Math.cbrt(random())*110,ring=Math.sqrt(1-z*z);points.push(Math.cos(a)*ring*r,Math.sin(a)*ring*r,z*r-22)}backdrop={positions:new Float32Array(points)};return backdrop}
export function constellationDust(snapshot,positions){const points=[];for(const node of snapshot.nodes.filter(n=>n.kind==='PROJECT'||n.kind==='PERSONAL').slice(0,12)){const center=positions[node.id];if(!center)continue;for(let i=0;i<55;i++){const delta=offset(node.id+':dust:'+i,7);points.push(...center.map((v,k)=>v+delta[k]))}}return new Float32Array(points)}
export function travelPosition(position,direction,distance){if(!position.every(Number.isFinite)||!direction.every(Number.isFinite)||!Number.isFinite(distance))return position.every(Number.isFinite)?[...position]:[0,0,12];const length=Math.hypot(...direction);if(!length)return [...position];const p=position.map((v,k)=>v+direction[k]/length*Math.max(-50,Math.min(50,distance))),r=Math.hypot(...p);return r>120?p.map(v=>v*120/r):p}
