import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Vector3,Box3} from 'three';
import {loadGLB} from './frontend-completion-geometry.mjs';

const out='review/vegetation-refinement';mkdirSync(out,{recursive:true});
const primary='public/assets/arcadia/campus-reino-market-v13.glb';
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const primaryHash=digest(readFileSync(primary));
if(primaryHash!=='dc699109ce19159d10602c398cbd0c84f3606872986900fa795844ca4a6c5194')throw Error('The protected principal tree changed; inspect before rebuilding');
function parse(file){const b=readFileSync(file),length=b.readUInt32LE(12);return {json:JSON.parse(b.subarray(20,20+length).toString()),bin:b.subarray(28+length),original:b};}
function islands(mesh){
 const geometry=mesh.geometry,p=geometry.attributes.position,index=geometry.index,count=p.count,parents=new Int32Array(count),world=new Float32Array(count*3),weld=new Map(),v=new Vector3();
 for(let i=0;i<count;i++)parents[i]=i;
 const find=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
 const join=(a,b)=>{parents[find(a)]=find(b);};
 for(let i=0;i<count;i++){v.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld);world.set(v.toArray(),i*3);const key=[v.x,v.y,v.z].map(x=>Math.round(x*1e4)).join(',');if(weld.has(key))join(i,weld.get(key));else weld.set(key,i);}
 const total=index?.count??count;
 for(let i=0;i<total;i+=3){const a=index?index.getX(i):i,b=index?index.getX(i+1):i+1,c=index?index.getX(i+2):i+2;join(a,b);join(b,c);}
 const groups=new Map();
 for(let i=0;i<count;i++){const id=find(i);let g=groups.get(id);if(!g){g={box:new Box3(),vertices:[],indices:[]};groups.set(id,g);}g.box.expandByPoint(v.fromArray(world,i*3));g.vertices.push(i);}
 for(let i=0;i<total;i+=3){const a=index?index.getX(i):i;groups.get(find(a)).indices.push(a,index?index.getX(i+1):i+1,index?index.getX(i+2):i+2);}
 return [...groups.values()].map(g=>({...g,world,size:g.box.getSize(new Vector3()),centre:g.box.getCenter(new Vector3())}));
}
function hill(x,z){const d=Math.hypot(x,z+36);if(d>=13.5)return 0;let t=1-Math.max(0,d-5.8)/7.7;t=t*t*(3-2*t);return 3.4*t;}
function centreAtBase(g){const ys=g.box.min.y+.04,xs=[],zs=[];for(const i of g.vertices)if(g.world[i*3+1]<=ys){xs.push(g.world[i*3]);zs.push(g.world[i*3+2]);}return [xs.reduce((s,v)=>s+v,0)/xs.length,zs.reduce((s,v)=>s+v,0)/zs.length];}
function cleanGLB(source,destination,keptIndices,stats){
 const {json:d,bin,original}=parse(source),buffers=[bin];let cursor=bin.length;
 for(const mesh of d.meshes){
  const result=[];
  for(const prim of mesh.primitives){
   const material=d.materials[prim.material].name,key=mesh.name+'|'+material;
   if(/^ReinoLeaf/.test(material)||material==='ReinoBark')continue;
   if(keptIndices.has(key)){
    const indices=keptIndices.get(key);if(!indices.length)continue;
    const align=(4-cursor%4)%4;if(align){buffers.push(Buffer.alloc(align));cursor+=align;}
    const data=Buffer.from(Uint32Array.from(indices).buffer);const view=d.bufferViews.length;
    d.bufferViews.push({buffer:0,byteOffset:cursor,byteLength:data.length,target:34963});buffers.push(data);cursor+=data.length;
    const accessor=d.accessors.length;d.accessors.push({bufferView:view,componentType:5125,count:indices.length,type:'SCALAR',min:[Math.min(...indices)],max:[Math.max(...indices)]});
    prim.indices=accessor;
   }
   result.push(prim);
  }
  mesh.primitives=result;
 }
 // Keep node transforms, animation and non-vegetation attributes byte-for-byte; compact only unreachable data.
 for(const node of d.nodes)if(node.mesh!==undefined&&!d.meshes[node.mesh].primitives.length)delete node.mesh;
 const meshIds=[...new Set(d.nodes.filter(n=>n.mesh!==undefined).map(n=>n.mesh))];const meshMap=new Map(meshIds.map((id,i)=>[id,i]));
 d.meshes=meshIds.map(id=>d.meshes[id]);for(const n of d.nodes)if(n.mesh!==undefined)n.mesh=meshMap.get(n.mesh);
 const used=new Set();for(const m of d.meshes)for(const p of m.primitives){Object.values(p.attributes).forEach(a=>used.add(a));if(p.indices!==undefined)used.add(p.indices);for(const t of p.targets??[])Object.values(t).forEach(a=>used.add(a));}
 for(const a of d.animations??[])for(const s of a.samplers){used.add(s.input);used.add(s.output);}for(const s of d.skins??[])if(s.inverseBindMatrices!==undefined)used.add(s.inverseBindMatrices);
 const ids=[...used].sort((a,b)=>a-b),map=new Map(ids.map((id,i)=>[id,i]));d.accessors=ids.map(id=>d.accessors[id]);
 for(const m of d.meshes)for(const p of m.primitives){for(const key of Object.keys(p.attributes))p.attributes[key]=map.get(p.attributes[key]);if(p.indices!==undefined)p.indices=map.get(p.indices);for(const t of p.targets??[])for(const k of Object.keys(t))t[k]=map.get(t[k]);}
 for(const a of d.animations??[])for(const s of a.samplers){s.input=map.get(s.input);s.output=map.get(s.output);}for(const s of d.skins??[])if(s.inverseBindMatrices!==undefined)s.inverseBindMatrices=map.get(s.inverseBindMatrices);
 const joined=Buffer.concat(buffers),views=new Set();for(const a of d.accessors){if(a.bufferView!==undefined)views.add(a.bufferView);if(a.sparse){views.add(a.sparse.indices.bufferView);views.add(a.sparse.values.bufferView);}}for(const i of d.images??[])if(i.bufferView!==undefined)views.add(i.bufferView);
 const remap=new Map(),parts=[],newViews=[];let length=0;
 for(const id of [...views].sort((a,b)=>a-b)){const view=d.bufferViews[id],pad=(4-length%4)%4;if(pad){parts.push(Buffer.alloc(pad));length+=pad;}remap.set(id,newViews.length);newViews.push({...view,buffer:0,byteOffset:length});const data=joined.subarray(view.byteOffset??0,(view.byteOffset??0)+view.byteLength);parts.push(data);length+=data.length;}
 for(const a of d.accessors){if(a.bufferView!==undefined)a.bufferView=remap.get(a.bufferView);if(a.sparse){a.sparse.indices.bufferView=remap.get(a.sparse.indices.bufferView);a.sparse.values.bufferView=remap.get(a.sparse.values.bufferView);}}for(const i of d.images??[])if(i.bufferView!==undefined)i.bufferView=remap.get(i.bufferView);
 d.bufferViews=newViews;d.buffers=[{byteLength:length}];d.asset.extras={...d.asset.extras,secondaryVegetationRemoved:true,protectedPrincipalTree:primaryHash};
 const data=Buffer.concat(parts),padded=Buffer.concat([data,Buffer.alloc((4-data.length%4)%4)]),text=Buffer.from(JSON.stringify(d)),textPad=Buffer.concat([text,Buffer.alloc((4-text.length%4)%4,32)]),header=Buffer.alloc(12),j=Buffer.alloc(8),b=Buffer.alloc(8);
 header.writeUInt32LE(0x46546c67);header.writeUInt32LE(2,4);header.writeUInt32LE(28+textPad.length+padded.length,8);j.writeUInt32LE(textPad.length);j.writeUInt32LE(0x4e4f534a,4);b.writeUInt32LE(padded.length);b.writeUInt32LE(0x004e4942,4);
 writeFileSync(destination,Buffer.concat([header,j,textPad,b,padded]));return {source,destination,sourceHash:digest(original),hash:digest(readFileSync(destination)),bytesBefore:original.length,bytesAfter:existsSync(destination)?readFileSync(destination).length:0,...stats};
}
const placements=[],reports=[];
for(const [zone,name,next]of [['village','campus-reino-land-v14','campus-reino-land-v15-nature'],['horizon','campus-reino-vista-v5','campus-reino-vista-v6-nature']]){
 const source='public/assets/arcadia/'+name+'.glb',scene=await loadGLB(source),meshes=[];scene.traverse(o=>{if(o.isMesh)meshes.push(o);});
 const trees=[],leaves=[],keptIndices=new Map();let removedComponents=0;
 for(const mesh of meshes){const mat=mesh.material.name;if(!/^Reino(?:Bark|Leaf|FlowerYellow)/.test(mat))continue;const groups=islands(mesh);
  if(/^ReinoBark/.test(mat)){
   const keep=[];
   for(const g of groups){
    const small=g.size.y<.4&&Math.max(g.size.x,g.size.z)<.22;
    if(mat==='ReinoBarkDark'&&small){keep.push(...g.indices);continue;}
    const [x,z]=centreAtBase(g),base=g.box.min.y;
    const rooted=zone==='horizon'||Math.abs(base-hill(x,z))<.3;
    if(rooted&&g.size.y>(zone==='horizon'?.4:1.1)&&g.size.y>Math.max(g.size.x,g.size.z)*.85){
     const kind=mat==='ReinoBarkDark'?'pine':'broad';const factor=zone==='horizon'?(kind==='pine'?.2:.4):(kind==='pine'?.75:.55);
     const height=Math.max(2.6,Math.min(8.5,g.size.y/factor));if(!trees.some(t=>Math.hypot(t.x-x,t.z-z)<.5))trees.push({x,z,y:base,height,kind});
    }
   }
   if(mat==='ReinoBarkDark')keptIndices.set(mesh.name+'|'+mat,keep);
  }else if(/^ReinoLeaf/.test(mat)){
   for(const g of groups){const ground=hill(g.centre.x,g.centre.z);if(zone==='village'&&g.box.min.y-ground<.6&&g.box.max.y-ground<1.8&&g.size.y>.1)leaves.push(g);}
  }else if(mat==='ReinoFlowerYellow'){
   const keep=[];for(const g of groups){if(g.size.y>.25&&Math.max(g.size.x,g.size.z)>.35&&g.box.min.y>hill(g.centre.x,g.centre.z)+.5)removedComponents++;else keep.push(...g.indices);}keptIndices.set(mesh.name+'|'+mat,keep);
  }
 }
 const bushes=[];
 for(const g of leaves.sort((a,b)=>b.size.lengthSq()-a.size.lengthSq())){
  const x=g.centre.x,z=g.centre.z;if(trees.some(t=>Math.hypot(t.x-x,t.z-z)<.8&&g.box.min.y>t.y+.4))continue;
  const nearby=bushes.find(p=>Math.hypot(p.x-x,p.z-z)<.9);if(nearby){nearby.height=Math.max(nearby.height,g.box.max.y-nearby.y);nearby.radius=Math.max(nearby.radius,Math.max(g.size.x,g.size.z)*.5);}
  else bushes.push({x,z,y:hill(x,z),height:g.box.max.y-hill(x,z),radius:Math.max(g.size.x,g.size.z)*.5});
 }
 trees.forEach((t,i)=>placements.push({id:zone+'-tree-'+i,zone,...t}));bushes.forEach((b,i)=>placements.push({id:zone+'-bush-'+i,zone,kind:'bush',...b}));
 const report=cleanGLB(source,'public/assets/arcadia/'+next+'.glb',keptIndices,{trees:trees.length,bushes:bushes.length,autumnLobesRemoved:removedComponents});reports.push(report);console.log(JSON.stringify(report));
}
const result={schema:'arcadia.secondary-vegetation.v1',protectedPrincipal:{path:primary,sha256:primaryHash},sources:reports,placements};
writeFileSync(out+'/replacement-layout.json',JSON.stringify(result,null,2));writeFileSync('src/world/nature/secondaryPlacements.json',JSON.stringify(result,null,2));
console.log(JSON.stringify({total:placements.length,byKind:Object.fromEntries(['pine','broad','bush'].map(kind=>[kind,placements.filter(p=>p.kind===kind).length]))}));
