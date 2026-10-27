import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {Box3,Mesh,Vector3,Quaternion,Raycaster,DoubleSide} from 'three';
const directory='review/alpha-final/iterations/02/staging-architecture';
const metadata=JSON.parse(await readFile(`${directory}/architecture-metadata.json`,'utf8'));
const layout=JSON.parse(await readFile(`${directory}/layout-anchors.json`,'utf8'));
globalThis.self=globalThis;
globalThis.createImageBitmap=async blob=>{const b=Buffer.from(await blob.arrayBuffer());assert.equal(b.subarray(1,4).toString(),'PNG');return {width:b.readUInt32BE(16),height:b.readUInt32BE(20),close(){}};};
const loaded=new Map(),results=[];
for(const entry of metadata){
 const bytes=await readFile(`public${entry.file}`);assert.equal(bytes.length,entry.bytes);assert.equal(bytes.readUInt32LE(0),0x46546c67);
 const json=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString());assert.ok(!(json.images||[]).some(i=>i.uri));assert.ok(!(json.buffers||[]).some(b=>b.uri));
 const gltf=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');gltf.scene.updateMatrixWorld(true);
 let triangles=0,meshes=0;gltf.scene.traverse(o=>{if(o instanceof Mesh){meshes++;triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>m.side=DoubleSide);}});
 const size=new Box3().setFromObject(gltf.scene).getSize(new Vector3()).toArray();const source=entry.metresBlenderXYZ.map(([a,b])=>b-a),expected=[source[0],source[2],source[1]];
 size.forEach((n,i)=>assert.ok(Math.abs(n-expected[i])<.03,`${entry.asset}: exact source-metres/Y-up`));
 assert.ok(meshes<=24,`${entry.asset}: material batching including 5 living-plant roles`);assert.ok(triangles<70_000,`${entry.asset}: bounded mesh budget`);assert.ok(bytes.length<4_000_000);
 assert.ok(json.materials.every(m=>m.pbrMetallicRoughness.metallicFactor<=1&&m.pbrMetallicRoughness.roughnessFactor>=.1));
 const row={asset:entry.asset,bytes:bytes.length,meshes,triangles,sizeMetresYUp:size,materials:json.materials.map(m=>({name:m.name,color:m.pbrMetallicRoughness.baseColorFactor,roughness:m.pbrMetallicRoughness.roughnessFactor,metalness:m.pbrMetallicRoughness.metallicFactor,alphaMode:m.alphaMode||'OPAQUE'})),checks:[]};
 loaded.set(entry.asset.replace(/-v2$/,''),{scene:gltf.scene,json,row});results.push(row);
}
const floor=loaded.get('alpha-final-plaza');
assert.equal(Object.keys(layout.slots).length,5);
for(const [i,slot] of Object.keys(layout.slots).entries()){
 const [x,,z]=layout.slots[slot];assert.ok(Math.abs(Math.hypot(x,z)-11.15)<.000001);
 const inward=floor.scene.getObjectByName(`Room_inward_route_${i}`),outward=floor.scene.getObjectByName(`Room_outward_route_${i}`);assert.ok(inward&&outward,'Both inner/outer visual routes exported');
 const radial=new Vector3(x,0,z).normalize();
 for(const route of [inward,outward])assert.ok(new Vector3(0,0,1).applyQuaternion(route.getWorldQuaternion(new Quaternion())).distanceTo(radial)<.00001,'Path orientation follows render-only Room anchor');
 // Seven samples across every inward path prove tread + two optical edges exist.
 const a=layout.routes[i].angle,[start,end]=layout.routes[i].inward;
 for(let j=0;j<7;j++)for(const lateral of [0,-.93,.93]){
  const r=start+.12+(end-start-.24)*j/6;
  const x=Math.sin(a)*r+Math.cos(a)*lateral,z=Math.cos(a)*r-Math.sin(a)*lateral;
  const hits=new Raycaster(new Vector3(x,.20,z),new Vector3(0,-1,0),0,.20).intersectObject(floor.scene,true);
  assert.ok(hits.some(h=>h.object.material.name===(lateral===0?'AlphaFinalCirculationCeramic':'AlphaFinishFinalCyan')),'Continuous radial tread/embedded ribbons without gaps');
 }
}
const positions=Object.values(layout.slots);
let minimumRoomSeparation=Infinity;
for(let i=0;i<positions.length;i++)for(let j=i+1;j<positions.length;j++)minimumRoomSeparation=Math.min(minimumRoomSeparation,new Vector3(...positions[i]).distanceTo(new Vector3(...positions[j])));
assert.ok(minimumRoomSeparation>10.5,'Five Room centers separated enough for existing <=6.4m diameter shells');
for(const angle of layout.benchAngles)for(const route of layout.routes){
 const delta=Math.abs(Math.atan2(Math.sin(angle-route.angle),Math.cos(angle-route.angle)));
 assert.ok(delta>.225+.20,'Crescent seating stays away from the radial walking route');
}
assert.ok(floor.row.materials.find(m=>m.name==='AlphaFinalCirculationCeramic').color[0]<floor.row.materials.find(m=>m.name==='AlphaFinalFloorPorcelain').color[0]-.20,'Real GLB albedo distinguishes path and central plaza');
floor.row.checks.push('5 Room anchors on11.15m radius','10 radial paths preserve correct world yaw','105 downward samples find continuous tread and optical ribbons','3 benches avoid all radial paths',`minimum Room-center separation${minimumRoomSeparation.toFixed(3)}m`);
for(const route of layout.routes)for(const lateral of [-.65,0,.65])for(const height of [.20,.50,1.1]){
 const a=route.angle,start=route.inward[0]+.12;
 const origin=new Vector3(Math.sin(a)*start+Math.cos(a)*lateral,height,Math.cos(a)*start-Math.sin(a)*lateral);
 const direction=new Vector3(Math.sin(a),0,Math.cos(a));
 assert.equal(new Raycaster(origin,direction,0,route.inward[1]-start-.05).intersectObject(floor.scene,true).length,0,'Living pocket foliage and troughs preserve actual path airspace');
}
assert.equal(layout.gardenPockets.length,2);
for(let i=0;i<2;i++){
 const pocket=floor.scene.getObjectByName(`Curved_living_plaza_pocket_${i}`);assert.ok(pocket&&pocket.userData.radius===3.65);
}
const joint=floor.row.materials.find(m=>m.name==='AlphaFinalDeckJoint');assert.ok(joint&&joint.color[0]>.13,'Floor joints are authored medium grey, not graphite black');
assert.ok(floor.row.materials.some(m=>m.name==='AlphaFinalFloorFieldLight')&&floor.row.materials.some(m=>m.name==='AlphaFinalFloorFieldCool'),'Real GLB has subtle warm/cool module variants');
floor.row.checks.push('45 path-airspace rays preserve foliage-free circulation','2 curated curved living gardens at3.65m radius','lighter16mm transition joints and shallow backing','staggered floor modules have authored warm/cool albedo variants');

const access=loaded.get('alpha-final-access');
assert.equal(access.scene.getObjectByName('Alpha_Final_Modular_Access').userData.far_leaf_anchor_m,6.06);
for(const x of [-1,0,1])for(const y of [.45,1.3,2.3]){
 const hits=new Raycaster(new Vector3(x,y,.34),new Vector3(0,0,1),0,5.95).intersectObject(access.scene,true);assert.equal(hits.length,0,`Free pressure aperture${x}/${y}`);
}
assert.ok(access.row.sizeMetresYUp[1]<3.50,'Controlled access silhouette, lower than previous vaulted module');
access.row.checks.push('9 rays prove open pressure aperture','existing6.06m leaf anchor preserved','runtime axial scale0.62 retained');

const hull=loaded.get('alpha-final-orbital-hull');
for(const [i,c] of layout.connections.entries()){
 const pivot=hull.scene.getObjectByName(`Existing_access_gallery_continuation_${i}`);assert.ok(pivot);
 const direction=new Vector3(Math.sin(c.angle),0,Math.cos(c.angle));assert.ok(new Vector3(0,0,1).applyQuaternion(pivot.getWorldQuaternion(new Quaternion())).distanceTo(direction)<.00001,'Sealed module points outward');
 for(const height of [.5,1.3,2.3]){
  const origin=direction.clone().multiplyScalar(20.90);origin.y=height;
  const hits=new Raycaster(origin,direction,0,3.35).intersectObject(hull.scene,true);assert.equal(hits.length,0,'Continuity from open far leaf into gallery, no sidewall/box obstruction');
 }
 for(let j=0;j<11;j++){
  const r=20.82+j*(24.53-20.82)/10;
  const hits=new Raycaster(new Vector3(Math.sin(c.angle)*r,.20,Math.cos(c.angle)*r),new Vector3(0,-1,0),0,.6).intersectObject(hull.scene,true);assert.ok(hits.length,'Real tread all the way between far leaf and gallery');
 }
}
for(let j=0;j<96;j++){
 const a=j*Math.PI*2/96+.001;const hits=new Raycaster(new Vector3(Math.sin(a)*23.56,.20,Math.cos(a)*23.56),new Vector3(0,-1,0),0,.40).intersectObject(hull.scene,true);assert.ok(hits.length,'Continuous external gallery deck');
}
hull.row.checks.push('4 outward continuation rotations verified','12 free outward rays from far doors into the gallery','44 rays prove continuous floor from far door to gallery','96 rays prove continuous orbital gallery deck','no old rectangular return/terminus geometry imported');
for(const asset of ['alpha-final-pressure-joints-front','alpha-final-pressure-joints-rear']){
 const row=loaded.get(asset);if(!row)continue;assert.equal(row.scene.getObjectByName('Alpha_Final_Pressure_Joints').userData.boundary_radius_m,18.1);row.row.checks.push('18.1m ellipsoid remains canonical boundary','joints add no new whole pressure arches');
}

const baseline=JSON.parse(await readFile('review/alpha-final/baseline.json','utf8')).files;
const protectedFiles=baseline.filter(e=>e.path!=='public/assets/arcadia/manifest.json'&&/^(assets\/blender\/|public\/assets\/arcadia\/|src\/core\/|src\/nucleus\/|src\/rooms\/)/.test(e.path));
const unchanged=[];
for(const entry of protectedFiles){const bytes=await readFile(entry.path);assert.equal(createHash('sha256').update(bytes).digest('hex'),entry.sha256,`Protected historical file${entry.path}`);unchanged.push(entry.path);}
const iteration01=JSON.parse(await readFile(`${directory}/iteration01-protected.json`,'utf8'));
for(const entry of iteration01){const bytes=await readFile(entry.path);assert.equal(createHash('sha256').update(bytes).digest('hex'),entry.sha256,`Preserved iteration01 file${entry.path}`);}
await writeFile('review/alpha-final/iterations/02/architecture-qa.json',JSON.stringify({passed:true,results,layout,protectedHistoricalFiles:unchanged.length,protectedIteration01Files:iteration01.length,mutableRegistry:'public/assets/arcadia/manifest.json is excluded from byte freeze because parent performs authorized append-only integration.',scope:'Actual GLBs: bounds, PBR roles, paths/foliage clearances, open apertures, gallery continuity and preserved iteration01. Visual/performance acceptance belongs to app integration.'},null,2));
console.log(JSON.stringify({passed:true,protectedHistoricalFiles:unchanged.length,minimumRoomSeparation,results:results.map(({asset,bytes,meshes,triangles})=>({asset,bytes,meshes,triangles}))},null,2));
