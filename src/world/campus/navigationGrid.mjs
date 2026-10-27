// Conservative square footprints. A valid route always stays inside the map and outside inflated scenery.
const cache=new WeakMap();
const valid=(g,p,r)=>!!g&&Number.isFinite(r)&&r>=0&&r<=4&&p?.length===2&&p.every(Number.isFinite)&&p.every(v=>v-r>=-g.half&&v+r<g.half);
const cell=(g,v)=>Math.floor((v+g.half)/g.cell),center=(g,i)=>-g.half+(i+.5)*g.cell;
export function pointFree(g,p,r=0){
 if(!valid(g,p,r))return false;
 const [x,z]=p,loX=Math.max(0,cell(g,x-r)),hiX=Math.min(g.size-1,cell(g,x+r)),loZ=Math.max(0,cell(g,z-r)),hiZ=Math.min(g.size-1,cell(g,z+r));
 for(let j=loZ;j<=hiZ;j++)for(let i=loX;i<=hiX;i++)if(g.blocked[j*g.size+i])return false;
 return true;
}
function intersects(a,b,x0,z0,x1,z1){
 let lo=0,hi=1;for(const [start,delta,min,max]of [[a[0],b[0]-a[0],x0,x1],[a[1],b[1]-a[1],z0,z1]]){
  if(Math.abs(delta)<1e-12){if(start<min||start>max)return false;continue}
  let u=(min-start)/delta,v=(max-start)/delta;if(u>v)[u,v]=[v,u];lo=Math.max(lo,u);hi=Math.min(hi,v);if(lo>hi)return false;
 }return true;
}
export function validateSegments(g,points,r=0){
 if(!points?.length||points.some(p=>!pointFree(g,p,r)))return false;
 for(let n=1;n<points.length;n++){
  const a=points[n-1],b=points[n],i0=Math.max(0,cell(g,Math.min(a[0],b[0])-r)),i1=Math.min(g.size-1,cell(g,Math.max(a[0],b[0])+r)),j0=Math.max(0,cell(g,Math.min(a[1],b[1])-r)),j1=Math.min(g.size-1,cell(g,Math.max(a[1],b[1])+r));
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++)if(g.blocked[j*g.size+i]){
   const x=-g.half+i*g.cell,z=-g.half+j*g.cell;if(intersects(a,b,x-r,z-r,x+g.cell+r,z+g.cell+r))return false;
  }
 }return true;
}
function clearance(g,r){
 let entry=cache.get(g);if(!entry||entry.revision!==g.revision){entry={revision:g.revision,radii:new Map()};cache.set(g,entry)}
 if(entry.radii.has(r))return entry.radii.get(r);
 const blocked=new Uint8Array(g.size*g.size);for(let j=0;j<g.size;j++)for(let i=0;i<g.size;i++)if(!pointFree(g,[center(g,i),center(g,j)],r))blocked[j*g.size+i]=1;
 if(entry.radii.size>=8)entry.radii.delete(entry.radii.keys().next().value);entry.radii.set(r,blocked);return blocked;
}
export function snapPoint(g,p,r=0){
 if(!valid(g,p,r))return null;if(pointFree(g,p,r))return [...p];
 const i=cell(g,p[0]),j=cell(g,p[1]),blocked=clearance(g,r),limit=Math.min(24,g.size);
 for(let ring=1;ring<limit;ring++)for(let dz=-ring;dz<=ring;dz++)for(let dx=-ring;dx<=ring;dx++){
  if(Math.max(Math.abs(dx),Math.abs(dz))!==ring)continue;const x=i+dx,z=j+dz;if(x>=0&&z>=0&&x<g.size&&z<g.size&&!blocked[z*g.size+x])return[center(g,x),center(g,z)];
 }return null;
}
export function findRoute(g,from,to,r=0){
 const fail=status=>({status,points:[],revision:g?.revision});
 if(!g)return fail('NAV_NOT_READY');if(!valid(g,from,r)||!valid(g,to,r))return fail('OUT_OF_BOUNDS');
 const a=snapPoint(g,from,r),b=snapPoint(g,to,r);if(!a||!b)return fail('NO_PATH');
 // Short local manoeuvres can use their exact validated endpoints, without a detour through cell centres.
 if(Math.hypot(a[0]-b[0],a[1]-b[1])<=2.5&&validateSegments(g,[a,b],r))return{status:'READY',points:[a,b],revision:g.revision};
 const si=cell(g,a[0]),sj=cell(g,a[1]),gi=cell(g,b[0]),gj=cell(g,b[1]),start=sj*g.size+si,goal=gj*g.size+gi,blocked=clearance(g,r);
 const scores=new Float32Array(g.size*g.size).fill(Infinity),parents=new Int32Array(scores.length).fill(-1),closed=new Uint8Array(scores.length),heap=[];
 const h=k=>Math.hypot(k%g.size-gi,Math.floor(k/g.size)-gj);
 const push=(key,f)=>{let i=heap.push({key,f})-1;while(i>0){const p=(i-1)>>1;if(heap[p].f<=heap[i].f)break;[heap[p],heap[i]]=[heap[i],heap[p]];i=p}};
 const pop=()=>{const first=heap[0],last=heap.pop();if(heap.length){heap[0]=last;let i=0;for(;;){let m=i,l=i*2+1,q=l+1;if(l<heap.length&&heap[l].f<heap[m].f)m=l;if(q<heap.length&&heap[q].f<heap[m].f)m=q;if(m===i)break;[heap[m],heap[i]]=[heap[i],heap[m]];i=m}}return first.key};
 scores[start]=0;push(start,h(start));let found=false,budget=120000;
 while(heap.length&&budget-->0){const k=pop();if(closed[k])continue;closed[k]=1;if(k===goal){found=true;break}const i=k%g.size,j=Math.floor(k/g.size);
  for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){
   if(!dx&&!dz)continue;const x=i+dx,z=j+dz;if(x<0||z<0||x>=g.size||z>=g.size)continue;const n=z*g.size+x;
   if(closed[n]||blocked[n]||(dx&&dz&&(blocked[j*g.size+x]||blocked[z*g.size+i])))continue;
   const score=scores[k]+(dx&&dz?Math.SQRT2:1)*(g.cost[k]+g.cost[n])/2;
   if(score<scores[n]){scores[n]=score;parents[n]=k;push(n,score+h(n))}
  }
 }
 if(!found)return fail('NO_PATH');const cells=[];for(let k=goal;k!==-1;k=parents[k])cells.push([center(g,k%g.size),center(g,Math.floor(k/g.size))]);cells.reverse();
 const points=[a,...cells,b],simplified=[points[0]];
 for(let i=1;i<points.length-1;i++){const last=simplified.at(-1),next=points[i+1],p=points[i];if(Math.abs((p[0]-last[0])*(next[1]-p[1])-(p[1]-last[1])*(next[0]-p[0]))>1e-8)simplified.push(p)}simplified.push(b);
 const safe=validateSegments(g,simplified,r)?simplified:points;if(!validateSegments(g,safe,r))return fail('NO_PATH');
 return {status:'READY',points:safe,revision:g.revision};
}
