import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {Box3,Mesh,Vector3,Raycaster,DoubleSide} from 'three';
const out='review/alpha-refinement/access',metadata=JSON.parse(fs.readFileSync(`${out}/staging/metadata.json`,'utf8')),results=[];
function check(name,pass,detail){results.push({name,pass:!!pass,detail});if(!pass)throw new Error(name);}
globalThis.self=globalThis;
globalThis.createImageBitmap=async blob=>{const b=Buffer.from(await blob.arrayBuffer());return {width:b.readUInt32BE(16),height:b.readUInt32BE(20),close(){}};};
async function load(asset){
 const b=fs.readFileSync(`public/assets/arcadia/${asset}.glb`),j=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString()),g=await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'');
 g.scene.updateMatrixWorld(true);let triangles=0,meshes=0,solids=[];
 g.scene.traverse(o=>{if(!(o instanceof Mesh))return;meshes++;o.material.side=DoubleSide;const p=o.geometry.attributes.position,idx=o.geometry.index;triangles+=(idx?.count??p.count)/3;
  if(o.material.transparent)return;
  for(let i=0;i<(idx?.count??p.count);i+=3){const v=[0,1,2].map(k=>new Vector3().fromBufferAttribute(p,idx?idx.getX(i+k):i+k).applyMatrix4(o.matrixWorld).toArray());if(Math.max(...v.map(a=>a[1]))<.09||Math.min(...v.map(a=>a[1]))>2.55)continue;solids.push(v);}
 });
 return {scene:g.scene,json:j,solids,metrics:{asset,bytes:b.length,triangles,meshes,materials:j.materials.length,textures:j.textures?.length??0,bounds:new Box3().setFromObject(g.scene)}};
}
const before=await load('alpha-final-access-v3'),after=await load('alpha-refinement-access');
check('Original GLB byte-identical',createHash('sha256').update(fs.readFileSync(metadata.source)).digest('hex')===metadata.sourceSHA256,metadata.sourceSHA256);
check('Source Blender and immutable source metadata present',fs.existsSync('assets/blender/alpha-refinement-access.blend')&&metadata.sourceUnchanged,metadata);
check('Exact inherited outer footprint',before.metrics.bounds.min.distanceTo(after.metrics.bounds.min)<.00001&&before.metrics.bounds.max.distanceTo(after.metrics.bounds.max)<.00001,{before:before.metrics.bounds,after:after.metrics.bounds});
check('Existing physical door anchor and axial scale',after.scene.children.some(o=>o.userData.far_leaf_anchor_m===6.06&&o.userData.runtime_z_scale===.62),metadata);
check('All nine PBR roles reused without extra material families',after.json.materials.length===9&&before.json.materials.every(m=>after.json.materials.some(n=>n.name===m.name)),after.json.materials.map(m=>m.name));
check('Material distinctions remain physical',after.json.materials.some(m=>m.name==='AlphaFinalAnodizedMetal'&&m.pbrMetallicRoughness.metallicFactor>.7)&&after.json.materials.some(m=>m.name==='AlphaFinalSatinShell'&&m.pbrMetallicRoughness.metallicFactor<.03),after.metrics);
check('Bounded static batching',after.metrics.meshes===9&&after.metrics.triangles<30000,after.metrics);
let rays=0;
for(const x of [-1.47,-1.1,0,1.1,1.47])for(const y of [.091,.45,1.3,2.3,2.55]){
 const hits=new Raycaster(new Vector3(x,y,-.165),new Vector3(0,0,1),0,6.45).intersectObject(after.scene,true);rays++;
 check(`Passage remains open x${x}/y${y}`,hits.length===0,{rays,hits:hits.map(h=>({name:h.object.name,at:h.point.toArray()}))});
}
function edge(p,a,b){const dx=b[0]-a[0],dz=b[2]-a[2],u=Math.max(0,Math.min(1,((p.x-a[0])*dx+(p.z-a[2])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(p.x-a[0]-u*dx,p.z-a[2]-u*dz);}
function distance(p,v){const cross=(a,b)=>((b[0]-a[0])*(p.z-a[2])-(b[2]-a[2])*(p.x-a[0])),s=[cross(v[0],v[1]),cross(v[1],v[2]),cross(v[2],v[0])],area=(v[1][0]-v[0][0])*(v[2][2]-v[0][2])-(v[1][2]-v[0][2])*(v[2][0]-v[0][0]);if(Math.abs(area)>1e-10&&(s.every(x=>x>=0)||s.every(x=>x<=0)))return 0;return Math.min(edge(p,v[0],v[1]),edge(p,v[1],v[2]),edge(p,v[2],v[0]));}
let minimum=Infinity,worst,sourceMinimum=Infinity;
// Real triangles in world axial scale. Three lanes span 2.2m of the 2.94m aperture.
for(const lane of [-1.1,0,1.1])for(let z=-.1;z<=6.25*.62;z+=.018){
 const p={x:lane,z};
 for(const v of after.solids){const d=distance(p,v.map(a=>[a[0],a[1],a[2]*.62]));if(d<minimum){minimum=d;worst={lane,z,triangle:v};}}
 for(const v of before.solids)sourceMinimum=Math.min(sourceMinimum,distance(p,v.map(a=>[a[0],a[1],a[2]*.62])));
}
check('Full radial passage clears actual solid triangles for0.28m Agent radius',minimum>.28,{minimumMetres:minimum,sourceMinimumMetres:sourceMinimum,bodyRadiusMetres:.28,lanes:[-1.1,0,1.1],worst});
check('No meaningful regression in inherited physical aperture',minimum>=sourceMinimum-.015,{minimum,sourceMinimum});
const report={passed:true,generatedAt:new Date().toISOString(),scope:'CPU realGLB/triangles geometry only. Visual acceptance and runtime FPS remain app integration checks.',results,assets:[before.metrics,after.metrics],minimumTriangleClearanceMetres:minimum};
fs.writeFileSync(`${out}/access-qa.json`,JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
