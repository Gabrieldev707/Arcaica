import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {Box3,Matrix4,Vector3,Raycaster,DoubleSide} from 'three';
import {loadGLB} from './frontend-completion-geometry.mjs';
import {loadLifeModules} from './character-life-test-loader.mjs';

const {natureLayout:layout,botanicalLayout:{botanicalCompositions},sectorAlphaLayout:{reinoSlots,alphaConnections}}=await loadLifeModules(['src/world/nature/natureLayout.ts','src/world/botanicalLayout.ts','src/world/sectorAlphaLayout.ts']);
const {naturePack:pack,naturePlacements,naturePlacementBounds,natureClearances}=layout;
const bundle=readFileSync('public'+pack.url),scene=await loadGLB('public'+pack.url),checks=[];
const jsonLength=bundle.readUInt32LE(12),gltf=JSON.parse(bundle.subarray(20,20+jsonLength).toString());
const rootFor=name=>scene.getObjectByName(pack.models[name].node);
function vertices(root){const result=[],v=new Vector3();root.updateWorldMatrix(true,true);root.traverse(o=>{if(!o.isMesh)return;const a=o.geometry.attributes.position;for(let i=0;i<a.count;i++)result.push(v.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld).clone());});return result;}
const prototypeVertices=Object.fromEntries(Object.keys(pack.models).map(name=>[name,vertices(rootFor(name))]));
function matrix(p){return new Matrix4().makeRotationY(p.rotation).scale(new Vector3(p.scale,p.scale,p.scale)).setPosition(...p.position);}
function placedVertices(p){const m=matrix(p);return prototypeVertices[p.asset].map(v=>v.clone().applyMatrix4(m));}
function gate(name,work){test(name,async context=>{try{const details=await work();if(details?.status==='NOT_RUN'){checks.push({name,status:'SKIP',details});context.skip(details.reason);return;}checks.push({name,status:'PASS',details});}catch(error){checks.push({name,status:'FAIL',error:String(error.stack)});throw error;}});}
after(()=>{mkdirSync('review/vegetation-refinement',{recursive:true});writeFileSync('review/vegetation-refinement/unit.json',JSON.stringify({at:new Date().toISOString(),status:checks.some(c=>c.status==='FAIL')?'FAIL':'PASS',coverageComplete:checks.every(c=>c.status==='PASS'),checks},null,2));});
const expectedAssets=['NormalTree_2','NormalTree_3','PineTree_1','PineTree_3','NormalTree_2_Far','NormalTree_3_Far','PineTree_1_Far','PineTree_3_Far','Bush_Large','Bush_Large_Flowers','Flower_1_Clump','Flower_2_Clump','Grass_Small','Rock_1','Rock_3','Rock_5'];

gate('bundle is self-contained, bounded in size and matches its integrity manifest',()=>{
 assert.deepEqual(pack,JSON.parse(readFileSync('public/assets/ultimate-nature/manifest.json','utf8')),'source catalog and public integrity manifest must match');
 assert.deepEqual(Object.keys(pack.models).sort(),expectedAssets.sort());assert.equal(bundle.length,pack.bytes);assert.equal(createHash('sha256').update(bundle).digest('hex'),pack.sha256);assert.ok(bundle.length<12*1024*1024);
 assert.ok(gltf.buffers.every(buffer=>!buffer.uri));assert.ok(gltf.images.every(image=>image.bufferView!==undefined&&!image.uri));assert.equal(pack.schema,'arcadia.nature-pack.v1');
 return {models:expectedAssets.length,bytes:bundle.length,sha256:pack.sha256};
});
gate('all named prototypes have exact finite geometry, tight grounded bounds and catalogued primitive counts',()=>{
 let triangles=0,primitives=0;
 for(const [name,model]of Object.entries(pack.models)){
  const root=rootFor(name);assert.ok(root,model.node);assert.equal(scene.children.filter(o=>o.name===model.node).length,1);
  const box=new Box3().setFromPoints(prototypeVertices[name]);for(let i=0;i<3;i++){assert.ok(Math.abs(box.min.toArray()[i]-model.bounds.min[i])<1e-4,name+' min '+i);assert.ok(Math.abs(box.max.toArray()[i]-model.bounds.max[i])<1e-4,name+' max '+i);}
  const baseRadius=Math.max(...prototypeVertices[name].filter(v=>v.y<=box.max.y*.1+1e-6).map(v=>Math.hypot(v.x,v.z)));assert.ok(Math.abs(baseRadius-model.baseRadius)<1e-5,name+' base metadata');
  assert.ok(Math.abs(box.min.y)<1e-4,name+' floats above normalized ground');assert.ok(prototypeVertices[name].every(v=>v.toArray().every(Number.isFinite)));
  let n=0,t=0;root.traverse(o=>{if(!o.isMesh)return;n++;const size=o.geometry.index?.count??o.geometry.attributes.position.count;assert.equal(size%3,0);t+=size/3;});assert.equal(n,model.primitives,name);assert.equal(t,model.triangles,name);triangles+=t;primitives+=n;
 }
 return {triangles,primitives};
});
gate('textures retain source provenance and dimensions with cutouts instead of transparent foliage',()=>{
 assert.equal(pack.textures.length,gltf.images.length);for(const texture of pack.textures){assert.match(texture.source.sha256,/^[a-f0-9]{64}$/);assert.ok(texture.source.path.startsWith('Ultimate Stylized Nature - May 2022/'));assert.ok(texture.size.every((size,i)=>size>0&&size<=texture.originalSize[i]&&size<=1024));}
 assert.ok(gltf.materials.every(m=>m.alphaMode!=='BLEND'));assert.ok(gltf.materials.some(m=>m.alphaMode==='MASK'));
 return {textures:pack.textures.length,alphaModes:[...new Set(gltf.materials.map(m=>m.alphaMode??'OPAQUE'))]};
});
gate('placements are deterministic, finite, uniquely identified and quality tiers remain monotone',()=>{
 const counts={};for(const world of ['CAMPUS','VESSEL']){
  const levels=['PERFORMANCE','BALANCED','HIGH'].map(graphics=>{const p=naturePlacements(world,graphics);assert.deepEqual(p,naturePlacements(world,graphics));assert.equal(new Set(p.map(x=>x.id)).size,p.length);for(const x of p){assert.ok(pack.models[x.asset]);assert.ok(x.position.length===3&&x.position.every(Number.isFinite));assert.ok(Number.isFinite(x.rotation)&&Number.isFinite(x.scale)&&x.scale>0);assert.ok([0,1,2].includes(x.tier));}return p;});
  levels.forEach((items,i)=>{if(i)for(const p of levels[i-1])assert.ok(items.some(x=>x.id===p.id));});assert.deepEqual(naturePlacements(world,'AUTO'),levels[1]);counts[world]=levels.map(p=>p.length);
 }
 return {profiles:['PERFORMANCE','BALANCED','HIGH'],counts};
});
gate('published placement bounds contain every transformed original vertex and match Three matrix algebra',()=>{
 for(const world of ['CAMPUS','VESSEL'])for(const p of naturePlacements(world,'HIGH')){
  const b=naturePlacementBounds(p),source=pack.models[p.asset].bounds,expected=new Box3(new Vector3(...source.min),new Vector3(...source.max)).applyMatrix4(matrix(p));
  for(let i=0;i<3;i++){assert.ok(Math.abs(b.min[i]-expected.min.toArray()[i])<1e-5,p.id);assert.ok(Math.abs(b.max[i]-expected.max.toArray()[i])<1e-5,p.id);}
  const expanded=expected.clone().expandByScalar(1e-5);assert.ok(placedVertices(p).every(v=>expanded.containsPoint(v)),p.id);
 }
});
gate('all solid forest footprints remain outside both the walk square and camera disk',()=>{
 const placements=naturePlacements('CAMPUS','HIGH').filter(p=>p.role==='forest');assert.ok(placements.length);
 for(const p of placements){const b=naturePlacementBounds(p);assert.ok(b.min[0]>natureClearances.walkHalf||b.max[0]<-natureClearances.walkHalf||b.min[2]>natureClearances.walkHalf||b.max[2]<-natureClearances.walkHalf,p.id+' intrudes into nav square');const x=Math.max(b.min[0],Math.min(0,b.max[0])),z=Math.max(b.min[2],Math.min(0,b.max[2]));assert.ok(Math.hypot(x,z)>natureClearances.cameraRadius,p.id+' intrudes into camera disk');}
 return {solidForestPlacements:placements.length};
});
function distanceSegment(p,a,b){const x=b[0]-a[0],z=b[1]-a[1],d=x*x+z*z,u=d?Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*z)/d)):0;return Math.hypot(p[0]-a[0]-u*x,p[1]-a[1]-u*z);}
gate('meadow details clear the plaza, bridge approaches, radial roads and five actual buildings',async()=>{
 const buildings=[];for(const asset of ['castle-v4','tower-v7','forge-v5','arena-v4','guild-v4'])buildings.push({asset,box:new Box3().setFromObject(await loadGLB('public/assets/arcadia/campus-reino-'+asset+'.glb'))});
 const roads=[...Object.values(reinoSlots).map(p=>[p[0],p[2]]),[0,34]];let minimumRoad=Infinity;
 for(const p of naturePlacements('CAMPUS','HIGH').filter(p=>p.role==='meadow')){
  assert.ok(['flower','grass'].includes(pack.models[p.asset].kind),p.id);const b=naturePlacementBounds(p),radius=Math.max(...placedVertices(p).map(v=>Math.hypot(v.x-p.position[0],v.z-p.position[2])));assert.ok(Math.hypot(p.position[0],p.position[2])-radius>natureClearances.plazaRadius,p.id+' plaza');
  for(const to of roads){const gap=distanceSegment([p.position[0],p.position[2]],[0,0],to)-radius;minimumRoad=Math.min(minimumRoad,gap);assert.ok(gap>1.3,p.id+' road gap '+gap);}
  for(const {asset,box}of buildings)assert.ok(b.max[0]<box.min.x-.1||b.min[0]>box.max.x+.1||b.max[2]<box.min.z-.1||b.min[2]>box.max.z+.1,p.id+' building '+asset);
 }
 return {minimumRoadEdgeDistance:minimumRoad};
});
gate('forest bases rest on the existing vista terrain rather than floating on flat world zero',async()=>{
 const vista=await loadGLB('public/assets/arcadia/campus-reino-vista-v5.glb'),ground=[];vista.traverse(o=>{if(o.isMesh&&o.material.name==='ReinoVistaTerrain'){o.material.side=DoubleSide;ground.push(o);}});assert.ok(ground.length);
 const ray=new Raycaster();let maxError=0;for(const p of naturePlacements('CAMPUS','HIGH').filter(p=>p.role==='forest')){ray.set(new Vector3(p.position[0],50,p.position[2]),new Vector3(0,-1,0));const hit=ray.intersectObjects(ground,true)[0];assert.ok(hit,p.id+' no terrain');const error=Math.abs(p.position[1]-hit.point.y);maxError=Math.max(maxError,error);assert.ok(error<.025,p.id+' ground error '+error);}
 return {maxBaseErrorMetres:maxError};
});
gate('planter roots fit the six retained pots, crowns remain bounded and plants keep authored proportions',async()=>{
 const pots=botanicalCompositions.flatMap((family,f)=>family.map((p,i)=>({...p,id:`planter-${f}-${i}`,x:Math.sin(p.angle)*p.radius,z:Math.cos(p.angle)*p.radius})));
 for(const family of ['broad','fern','canopy']){const original=await loadGLB(`public/assets/arcadia/alpha-finish-botanical-${family}.glb`),soil=new Box3().setFromObject(original.getObjectByName('Recessed_soil'));assert.ok(Math.abs(soil.max.y-natureClearances.soilHeight)<1e-5);for(const name of ['Planter_fine_machined_lip','Rounded_architectural_planter'])assert.ok(original.getObjectByName(name));}
 for(const p of naturePlacements('VESSEL','HIGH').filter(p=>p.role==='planter')){const pot=pots.find(pot=>p.id===pot.id||p.id.startsWith(pot.id+'-'));assert.ok(pot,p.id);assert.ok(Math.abs(p.position[1]-(-.11+natureClearances.soilHeight*pot.scale))<1e-6,p.id);const height=pack.models[p.asset].bounds.max[1]*p.scale;
  for(const v of placedVertices(p)){const radial=Math.hypot(v.x-pot.x,v.z-pot.z);assert.ok(radial<=.68*pot.scale+1e-5,p.id+' crown envelope');if(v.y<=p.position[1]+height*.1+1e-6)assert.ok(radial<=natureClearances.soilRadius*pot.scale+1e-5,p.id+' root spills outside soil');}
  if(/^planter-\d-\d$/.test(p.id)){assert.ok(height>=.55*pot.scale,p.id+' foliage too small');assert.ok(height<=1.81*pot.scale,p.id+' foliage too tall');assert.equal(pack.models[p.asset].kind==='bush',false,p.id+' broad-root bush does not fit pot');}}
 assert.equal(naturePlacements('VESSEL','HIGH').filter(p=>/^planter-\d-\d$/.test(p.id)).length,6);
 return {retainedContainers:6};
});
gate('central flowers stay inside the two existing soil pockets and away from outer door/ring routes',()=>{
 for(const p of naturePlacements('VESSEL','HIGH')){
  const b=naturePlacementBounds(p);assert.ok(Math.max(Math.hypot(b.min[0],b.min[2]),Math.hypot(b.max[0],b.max[2]))<16.35,p.id+' reaches access corridor');
  if(p.role!=='pocket')continue;const centre=p.id.startsWith('pocket-0-')?1.76:3.10;for(const v of placedVertices(p)){const r=Math.hypot(v.x,v.z),a=Math.atan2(Math.sin(Math.atan2(v.x,v.z)-centre),Math.cos(Math.atan2(v.x,v.z)-centre));assert.ok(r>=3.416&&r<=3.894,p.id+' radial soil');assert.ok(Math.abs(a)<=.149,p.id+' angular soil');assert.ok(v.y>=.371,p.id+' below soil');}
 }
 assert.equal(alphaConnections.length,4);return {pocketFlowers:naturePlacements('VESSEL','HIGH').filter(p=>p.role==='pocket').length};
});
gate('optional original ZIP provenance independently verifies every selected source and texture',()=>{
 const archive=process.env.ARCADIA_NATURE_SOURCE_ARCHIVE;if(!archive)return {status:'NOT_RUN',reason:'Set ARCADIA_NATURE_SOURCE_ARCHIVE to verify source ZIP; bundle integrity is checked separately'};
 const script='import json,hashlib,zipfile,sys\nm=json.load(open(sys.argv[2],encoding="utf-8"))\nwith zipfile.ZipFile(sys.argv[1]) as z:\n for item in list(m["models"].values())+m["textures"]:\n  s=item["source"];assert hashlib.sha256(z.read(s["path"])).hexdigest()==s["sha256"],s["path"]\nprint("source provenance verified")';
 const result=spawnSync('python',['-c',script,archive,'public/assets/ultimate-nature/manifest.json'],{encoding:'utf8',timeout:120000,windowsHide:true});assert.equal(result.status,0,result.stdout+result.stderr);return {models:Object.keys(pack.models).length,textures:pack.textures.length,sourceArchive:pack.sourceArchive};
});

gate('principal tree is unchanged and terrain/building geometry survives secondary vegetation replacement byte for byte',()=>{
 const source=JSON.parse(readFileSync('src/world/nature/secondaryPlacements.json','utf8'));
 assert.equal(createHash('sha256').update(readFileSync(source.protectedPrincipal.path)).digest('hex'),source.protectedPrincipal.sha256);
 assert.ok(readFileSync('src/world/campus/reinoLayout.ts','utf8').includes('campus-reino-market-v13.glb'));
 function parse(file){const b=readFileSync(file),n=b.readUInt32LE(12);return {d:JSON.parse(b.subarray(20,20+n)),bin:b.subarray(28+n)};}
 function bytes(g,id){const a=g.d.accessors[id],v=g.d.bufferViews[a.bufferView];assert.equal(a.sparse,undefined);const components={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}[a.type],size={5120:1,5121:1,5122:2,5123:2,5125:4,5126:4}[a.componentType]*components,stride=v.byteStride??size,offset=(v.byteOffset??0)+(a.byteOffset??0),rows=[];for(let i=0;i<a.count;i++)rows.push(g.bin.subarray(offset+i*stride,offset+i*stride+size));return Buffer.concat(rows);}
 let preserved=0;
 for(const pair of source.sources){
  const old=parse(pair.source),next=parse(pair.destination),nodes=g=>g.d.nodes.map(n=>{const copy={...n};delete copy.mesh;return copy;});assert.deepEqual(nodes(next),nodes(old));
  for(const mesh of old.d.meshes)for(const prim of mesh.primitives){
   const material=old.d.materials[prim.material].name;if(/^Reino(?:Leaf|Bark|FlowerYellow)/.test(material))continue;
   const other=next.d.meshes.find(m=>m.name===mesh.name)?.primitives.find(p=>next.d.materials[p.material].name===material);assert.ok(other,mesh.name+' '+material);
   assert.deepEqual(Object.keys(other.attributes),Object.keys(prim.attributes));for(const name of Object.keys(prim.attributes))assert.deepEqual(bytes(next,other.attributes[name]),bytes(old,prim.attributes[name]),mesh.name+' '+name);
   if(prim.indices!==undefined)assert.deepEqual(bytes(next,other.indices),bytes(old,prim.indices));preserved++;
  }
  for(const mesh of next.d.meshes)for(const prim of mesh.primitives)assert.ok(!/^ReinoLeaf|^ReinoBark$/.test(next.d.materials[prim.material].name));
 }
 assert.ok(preserved>10);return {principalSha256:source.protectedPrincipal.sha256,preservedPrimitives:preserved};
});

gate('secondary trunks and bushes block actual positions, keep origin clear and retain a reachable open plaza',async()=>{
 const {reinoNav:nav}=await loadLifeModules(['src/world/campus/reinoNav.ts']);
 const obstacles=layout.secondaryObstacles();assert.equal(obstacles.length,250);const ground=(x,z)=>{const d=Math.hypot(x,z+36);if(d>=13.5)return 0;let t=1-Math.max(0,d-5.8)/7.7;t=t*t*(3-2*t);return 3.4*t;};
 nav.clearReinoNav();try{
  nav.buildReinoNav([],ground,'secondary-vegetation-regression');let checked=0;
  for(const o of obstacles){const [x,y,z]=o.position;if(Math.abs(x)>44||Math.abs(z)>44||Math.abs(y-ground(x,z))>.2||o.bounds.max[1]-ground(x,z)<.14)continue;assert.equal(nav.navFree(x,z,0),false,o.id+' root is traversable');checked++;}
  assert.ok(checked>50);assert.equal(nav.navFree(0,0,.25),true,'prototype caused phantom obstacle at origin');
  const route=nav.navReadyRoute([0,0],[0,5],.25);assert.ok(route.points.length>=2);assert.ok(nav.navSegments(route.points,.25));
  for(const o of obstacles){assert.ok(o.radius>0&&Number.isFinite(o.radius));for(let i=0;i<3;i++){assert.ok(o.crown.min[i]>=o.bounds.min[i]-1e-5,o.id+' crown min');assert.ok(o.crown.max[i]<=o.bounds.max[i]+1e-5,o.id+' crown max');}}
  return {checkedRoots:checked,obstacles:obstacles.length,plazaRoutePoints:route.points.length};
 }finally{nav.clearReinoNav();}
});
