import {readFile} from 'node:fs/promises';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {Box3,Vector3,Matrix4,Euler} from 'three';

// Geometry-only Node harness. Bitmap dimensions are decoded from the actual
// PNG/JPEG header; this does not stand in for visual/material QA in Chrome.
export async function loadGLB(file){
 globalThis.self=globalThis;
 globalThis.createImageBitmap=async(blob)=>{const b=Buffer.from(await blob.arrayBuffer());let width=1,height=1;
  if(b.subarray(1,4).toString()==='PNG'){width=b.readUInt32BE(16);height=b.readUInt32BE(20);}
  else if(b[0]===255&&b[1]===216){for(let i=2;i<b.length-9;){if(b[i]!==255){i++;continue;}const marker=b[i+1],length=b.readUInt16BE(i+2);if([192,193,194].includes(marker)){height=b.readUInt16BE(i+5);width=b.readUInt16BE(i+7);break;}i+=length+2;}}
  return{width,height,close(){}};};
 const b=await readFile(file),gltf=await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'');gltf.scene.updateMatrixWorld(true);return gltf.scene;
}

// AABB is a conservative broad-phase in world metres. Per-mesh bounds, rather
// than one bounding box for a whole Room, avoid treating aisles as furniture.
const bodyVertices=new WeakMap();
export function worldBodyBounds(p,geometry=p.geometry){
 if(!geometry)throw new Error('Actual body geometry required');let vertices=bodyVertices.get(geometry);
 if(!vertices){geometry.updateMatrixWorld(true);vertices=[];const v=new Vector3();geometry.traverse(o=>{if(!o.isMesh)return;const attribute=o.geometry.attributes.position;for(let i=0;i<attribute.count;i++){v.fromBufferAttribute(attribute,i).applyMatrix4(o.matrixWorld);vertices.push(v.x,v.y,v.z);}});bodyVertices.set(geometry,vertices);}
 const scale=p.scale??1,matrix=new Matrix4().makeRotationFromEuler(new Euler(p.lean??0,p.yaw??0,p.roll??0));matrix.scale(new Vector3(scale,scale,scale));matrix.setPosition(p.x??0,p.y??0,p.z??0);const box=new Box3(),v=new Vector3();
 for(let i=0;i<vertices.length;i+=3)box.expandByPoint(v.set(vertices[i],vertices[i+1],vertices[i+2]).applyMatrix4(matrix));return box;
}
export function signedBoxClearance(a,b){
 const gap=['x','y','z'].map(k=>Math.max(a.min[k]-b.max[k],b.min[k]-a.max[k]));
 if(gap.some(v=>v>0))return Math.hypot(...gap.map(v=>Math.max(0,v)));
 return Math.max(...gap);
}
export function minBodyClearance(a,b,geometry){return signedBoxClearance(worldBodyBounds(a,geometry),worldBodyBounds(b,geometry));}
const islandCache=new WeakMap();
// Material batching joins unrelated objects. Split its triangle connectivity
// before clearance, otherwise one batch would incorrectly fill a whole aisle.
function meshIslands(geometry){
 if(islandCache.has(geometry))return islandCache.get(geometry);
 const p=geometry.attributes.position,ids=geometry.index,parents=Array.from({length:p.count},(_,i)=>i),weld=new Map();
 const find=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};const union=(a,b)=>{parents[find(a)]=find(b);};
 for(let i=0;i<p.count;i++){const key=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*1e5)).join(',');if(weld.has(key))union(i,weld.get(key));else weld.set(key,i);}
 const count=ids?.count??p.count;for(let i=0;i<count;i+=3){const a=ids?ids.getX(i):i,b=ids?ids.getX(i+1):i+1,c=ids?ids.getX(i+2):i+2;union(a,b);union(b,c);}
 const groups=new Map();for(let i=0;i<p.count;i++){const root=find(i);if(!groups.has(root))groups.set(root,new Box3());groups.get(root).expandByPoint(new Vector3().fromBufferAttribute(p,i));}
 const result=[...groups.values()];islandCache.set(geometry,result);return result;
}
export function furnitureBounds(scene){
 scene.updateMatrixWorld(true);const bounds=[];scene.traverse(o=>{if(!o.isMesh||!o.visible||o.userData.clearanceIgnore)return;
  // A single welded curved rail/glazing sheet surrounds empty space. Its
  // enclosing AABB is not a solid obstacle: conservatively bound each actual
  // triangle instead. The rail remains tested, not ignored.
  if(!Array.isArray(o.material)&&/^(Glass|PolishedMetal|PresenceLED)$/.test(o.material.name)){
   const p=o.geometry.attributes.position,ids=o.geometry.index,count=ids?.count??p.count;
   for(let i=0;i<count;i+=3){const box=new Box3();for(let j=0;j<3;j++)box.expandByPoint(new Vector3().fromBufferAttribute(p,ids?ids.getX(i+j):i+j).applyMatrix4(o.matrixWorld));bounds.push({name:o.name,island:i/3,box});}
  }else meshIslands(o.geometry).forEach((box,island)=>bounds.push({name:o.name,island,box:box.clone().applyMatrix4(o.matrixWorld)}));
 });return bounds;
}
export function furnitureIntersections(p,scene){const body=worldBodyBounds(p);return furnitureBounds(scene).filter(part=>signedBoxClearance(body,part.box)<0).map(part=>part.name);}
export function cellClearance(samples,scene){const furniture=furnitureBounds(scene);let minimum=Infinity;for(const p of samples){const body=worldBodyBounds(p);for(const part of furniture)minimum=Math.min(minimum,signedBoxClearance(body,part.box));}return{minimum};}
