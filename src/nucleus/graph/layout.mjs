function rng(seed){let n=seed>>>0;return()=>{n=(n*1664525+1013904223)>>>0;return n/4294967296}}
function hash(s){let n=2166136261;for(const ch of s)n=Math.imul(n^ch.charCodeAt(0),16777619);return n>>>0}
/** Layout identity excludes progress/labels so refresh cannot restart the scene. */
export function graphTopology(snapshot){return JSON.stringify({nodes:snapshot.nodes.map(({id,kind,projectIds})=>({id,kind,projectIds})),edges:snapshot.edges.map(({id,from,to,state})=>({id,from,to,state}))})}
// An airy, tapered volume: open the middle and depth without box-shaped tips.
function organicPoint(random,extent){
 const angle=random()*Math.PI*2,z=random()*2-1,r=Math.cbrt(.16+random()*.84),ring=Math.sqrt(1-z*z);
 const x=Math.cos(angle)*ring*r;
 return [x*extent,Math.sin(angle)*ring*r*extent*.54*(1-.96*x*x)+Math.sin(x*3.1)*extent*.07,z*r*extent*.36+Math.sin(angle*2)*extent*.04];
}
export function layoutGraph(snapshot){
 const nodes=[...new Map(snapshot.nodes.map(n=>[n.id,n])).values()].sort((a,b)=>a.id.localeCompare(b.id)).slice(0,500);
 const positions={};for(const node of nodes){
  const group=node.kind==='PROJECT'?node.id.slice(8):[...(node.projectIds||[])].sort()[0];
  const center=rng(hash(group?'project:'+group:'personal:local'));
  const p=group?organicPoint(center,2.15):[0,0,.4];
  if(node.kind!=='PROJECT'&&node.kind!=='PERSONAL'){const delta=organicPoint(rng(hash(node.id)),.6);p[0]+=delta[0];p[1]+=delta[1]*1.5;p[2]+=delta[2]*1.6}
  positions[node.id]=p;
 }
 const links=snapshot.edges.filter(e=>positions[e.from]&&positions[e.to]).slice(0,1000);
 return {positions,links,selectableIds:nodes.map(n=>n.id)};
}
let ambient;
/** Decorative web only: no IDs, record labels or inferred knowledge relations. */
export function ambientNetwork(){
 if(ambient)return ambient;
 const random=rng(6317),points=[],pairs=[],keys=new Set();
 for(let i=0;i<280;i++){
  const p=organicPoint(random,9.6);points.push(p);
  const nearest=points.slice(0,-1).map((a,j)=>({j,d:a.reduce((n,v,k)=>n+(v-p[k])**2,0)})).sort((a,b)=>a.d-b.d).slice(0,3);
  for(const {j}of nearest){const key=j+':'+i;if(!keys.has(key)){keys.add(key);pairs.push([j,i])}}
 }
 const segments=[],progress=[],edgeIndex=[];
 for(let i=0;i<pairs.length;i++){
  const [a,b]=pairs[i],A=points[a],B=points[b],bend=[(random()-.5)*.4,(random()-.5)*.65,(random()-.5)*.5];
  const at=t=>A.map((v,k)=>v+(B[k]-v)*t+bend[k]*Math.sin(t*Math.PI));
  for(let j=0;j<5;j++){segments.push(...at(j/5),...at((j+1)/5));progress.push(j/5,(j+1)/5);edgeIndex.push(i,i)}
 }
 ambient={positions:new Float32Array(points.flat()),segments:new Float32Array(segments),progress:new Float32Array(progress),edgeIndex:new Float32Array(edgeIndex)};return ambient;
}
